import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  FACE_WORD_REGISTRY,
  HEROES,
  HERO_DICE,
  defaultHeroFaceWords,
  validateFaceWords,
} from '@samopalka/shared';
import { HeroFaces } from '../../client/src/HeroFaces.js';
import {
  BalanceStore,
  balanceCatalogue,
  defaultBalance,
  heroFaces,
  loadBalance,
  validateBalance,
} from '../src/balance.js';
import { BattleSession } from '../src/battle.js';

test('hero face words: defaults and catalogue integrity', () => {
  const b = defaultBalance();
  const cat = balanceCatalogue();
  assert.ok(cat.faceWords.length >= 40);
  for (const h of HEROES) {
    const words = defaultHeroFaceWords(h.id);
    assert.equal(words.length, 6);
    words.forEach((faceWords, i) => {
      assert.equal(validateFaceWords(faceWords, b.heroes[h.id].faces[i]), null);
    });
    assert.deepEqual(heroFaces(b, h.id), HERO_DICE[h.id]);
    const entry = cat.heroes.find(x => x.id === h.id)!;
    assert.deepEqual(entry.defaultWords, words);
  }
});

test('hero face words: server validation enforces registry and engine compatibility', () => {
  const invalidCases: { words: string[]; value: number; pattern: RegExp }[] = [
    { words: ['выдуманное'], value: 1, pattern: /Неизвестное игровое слово/ },
    { words: ['удар', 'удар'], value: 2, pattern: /повторно/ },
    { words: ['удар', 'щит', 'лечение', 'мана', 'яд', 'слабость', 'рост'], value: 2, pattern: /не более 6/ },
    { words: ['дальность'], value: 1, pattern: /основное действие/ },
    { words: ['яд'], value: 2, pattern: /целевое действие или массовую цель/ },
    { words: ['удар', 'все', 'все герои'], value: 1, pattern: /одно массовое слово/ },
    { words: ['мана', 'все монстры'], value: 1, pattern: /действие или эффект по цели/ },
    { words: ['удар', 'все монстры', 'разброс'], value: 1, pattern: /не сочетаются с массовыми/ },
    { words: ['удар', 'дальность', 'тяжесть'], value: 2, pattern: /взаимно отменяют/ },
    { words: ['воскрешение', 'удар'], value: 1, pattern: /нельзя сочетать/ },
    { words: ['лечение', 'буйство'], value: 2, pattern: /Удар или Казнь/ },
    { words: ['удар', 'эго'], value: 2, pattern: /самого себя/ },
    { words: ['оглушение', 'сталь'], value: 0, pattern: /числовым значением/ },
    { words: ['оглушение'], value: 2, pattern: /грань 6/ },
    { words: ['воскрешение'], value: 0, pattern: /грань 6/ },
    { words: ['воскрешение'], value: 7, pattern: /грань 6/ },
    { words: [], value: 1, pattern: /грань 6/ },
  ];

  for (const { words, value, pattern } of invalidCases) {
    const b = defaultBalance();
    const fw = defaultHeroFaceWords('warrior');
    fw[0] = words;
    b.heroes.warrior.faceWords = fw;
    b.heroes.warrior.faces[0] = value;
    assert.throws(() => validateBalance(b), pattern, `Expected failure for [${words.join(', ')}] = ${value}`);
  }

  // Valid compound, empty, non-numeric, and revive faces pass validation
  const ok = defaultBalance();
  const fw = defaultHeroFaceWords('warrior');
  fw[0] = ['удар', 'яд', 'дальность'];
  ok.heroes.warrior.faces[0] = 3;
  fw[1] = ['оглушение'];
  ok.heroes.warrior.faces[1] = 0;
  fw[2] = [];
  ok.heroes.warrior.faces[2] = 0;
  fw[3] = ['воскрешение', 'перезарядка'];
  ok.heroes.warrior.faces[3] = 2;
  fw[4] = ['лечение', 'эго', 'милость'];
  ok.heroes.warrior.faces[4] = 2;
  fw[5] = ['самощит', 'мана'];
  ok.heroes.warrior.faces[5] = 1;
  ok.heroes.warrior.faceWords = fw;
  const validated = validateBalance(ok);
  assert.deepEqual(validated.heroes.warrior.faceWords, fw);

  // Resetting words back to defaults omits faceWords in canonical output
  const reset = validateBalance({
    ...validated,
    heroes: {
      ...validated.heroes,
      warrior: {
        ...validated.heroes.warrior,
        faces: [...defaultBalance().heroes.warrior.faces],
        faceWords: defaultHeroFaceWords('warrior'),
      },
    },
  });
  assert.equal(reset.heroes.warrior.faceWords, undefined);
});

test('hero face words: persistence, backward compatibility, real battle execution, and active-game isolation', t => {
  const dir = mkdtempSync(join(tmpdir(), 'hero-face-words-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'balance.json');

  // Old 4.5/4.6 file without faceWords loads cleanly
  const legacy = defaultBalance();
  legacy.heroes.warrior.faces[0] = 5;
  writeFileSync(file, JSON.stringify(legacy));
  const store = new BalanceStore(file);
  assert.equal(store.snapshot().heroes.warrior.faces[0], 5);
  assert.equal(store.snapshot().heroes.warrior.faceWords, undefined);

  // Start an active game before editing words
  const before = new BattleSession(
    [{ id: 'p1', heroId: 'warrior' }],
    () => 1000,
    () => 1,
    () => 0,
    undefined,
    store.snapshot(),
  );

  // Save edited words: face 6 -> Удар, Яд, Дальность (3); face 1 -> Самощит, Мана (2); face 5 -> Пусто (0)
  const draft = store.snapshot();
  const fw = defaultHeroFaceWords('warrior');
  fw[0] = ['удар', 'яд', 'дальность'];
  draft.heroes.warrior.faces[0] = 3;
  fw[1] = [];
  draft.heroes.warrior.faces[1] = 0;
  fw[5] = ['самощит', 'мана'];
  draft.heroes.warrior.faces[5] = 2;
  draft.heroes.warrior.faceWords = fw;
  store.save(draft);

  // Reload from disk and verify persistence
  const reloaded = new BalanceStore(file).snapshot();
  assert.deepEqual(reloaded.heroes.warrior.faceWords, fw);

  // Active game started before save is unchanged
  assert.equal(before.snapshot().diceFaces!.p1[0].label, 'Лечение 5');
  assert.equal(before.snapshot().diceFaces!.p1[5].label, 'Пусто');

  // New game uses edited words and applies them in combat
  const after = new BattleSession(
    [{ id: 'p1', heroId: 'warrior' }],
    () => 1000,
    () => 1,
    () => 0,
    undefined,
    reloaded,
  );
  const faces = after.snapshot().diceFaces!.p1;
  assert.equal(faces[0].label, 'Удар, Яд, Дальность, 3');
  assert.equal(faces[1].kind, 'empty');
  assert.equal(faces[1].label, 'Пусто');
  assert.equal(faces[5].label, 'Самощит, Мана, 2');

  // Execute face 6 (Удар, Яд, Дальность, 3) on a monster
  after.roll('p1', 'Воин');
  after.choose('p1', 0, 'Воин');
  const targetId = after.snapshot().availableTargetIds.find(id => id.startsWith('monster:'))!;
  assert.ok(targetId);
  const monsterBefore = after.snapshot().combatants.find(c => c.id === targetId)!;
  after.target('p1', targetId, 'Воин');
  const monsterAfter = after.snapshot().combatants.find(c => c.id === targetId)!;
  assert.equal(monsterAfter.hp, Math.max(0, monsterBefore.hp - 3));
  if (monsterAfter.alive) {
    assert.ok((monsterAfter.effects ?? []).some(e => e.kind === 'poison' && e.amount === 3));
  }

  // Execute face 1 (Самощит, Мана, 2) on a new battle rolling 6 (index 5)
  const selfBattle = new BattleSession(
    [{ id: 'p1', heroId: 'warrior' }],
    () => 1000,
    () => 6,
    () => 0,
    undefined,
    reloaded,
  );
  selfBattle.roll('p1', 'Воин');
  selfBattle.choose('p1', 0, 'Воин');
  const heroAfter = selfBattle.snapshot().combatants.find(c => c.id === 'p1')!;
  assert.equal(heroAfter.shield, 2);
  assert.equal(heroAfter.mana, 2);

  // Resetting hero back to default balance restores default faces and removes faceWords
  const resetDraft = store.snapshot();
  resetDraft.heroes.warrior = defaultBalance().heroes.warrior;
  store.save(resetDraft);
  assert.equal(new BalanceStore(file).snapshot().heroes.warrior.faceWords, undefined);
  assert.deepEqual(heroFaces(loadBalance(new BalanceStore(file).snapshot()), 'warrior'), HERO_DICE.warrior);
});

test('hero face words: HeroFaces UI preserves 6-5-4 / 3-2-1 layout and renders word controls', () => {
  const b = defaultBalance();
  const words = defaultHeroFaceWords('warrior');
  words[0] = ['удар', 'яд'];
  words[1] = ['оглушение'];
  words[4] = ['яд']; // invalid combination to verify inline error
  const values = [3, 0, 2, 2, 1, 0];

  const html = renderToStaticMarkup(createElement(HeroFaces, {
    faces: HERO_DICE.warrior,
    values,
    defaults: b.heroes.warrior.faces,
    words,
    defaultWords: defaultHeroFaceWords('warrior'),
    wordRegistry: FACE_WORD_REGISTRY,
    onChange: () => {},
    onFacesChange: () => {},
  }));

  const slots = html.split('<strong>').slice(1);
  assert.equal(slots.length, 6);
  slots.forEach((slot, idx) => {
    assert.ok(slot.startsWith(`${6 - idx}</strong>`));
    assert.ok(slot.includes(`Добавить слово на грань ${6 - idx}`));
  });
  // Slot 0 (face 6): compound numeric face -> 1 number input
  assert.equal(slots[0].match(/<input/g)?.length ?? 0, 1);
  assert.ok(slots[0].includes('<span>Удар, Яд</span>'));
  // Slot 1 (face 5): non-numeric face (Оглушение) -> 0 number inputs
  assert.equal(slots[1].match(/<input/g)?.length ?? 0, 0);
  assert.ok(slots[1].includes('Числовое значение не используется'));
  // Slot 4 (face 2): invalid combination -> inline alert
  assert.ok(slots[4].includes('role="alert"'));
  assert.ok(slots[4].includes('целевое действие или массовую цель'));
  // Slot 5 (face 1): empty face -> 0 number inputs
  assert.equal(slots[5].match(/<input/g)?.length ?? 0, 0);
  assert.ok(slots[5].includes('<span>Пусто</span>'));
});
