import {test} from 'node:test';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import type {CombatantSnapshot,DiceFace} from '@samopalka/shared';
import {BalanceStore,defaultBalance,loadBalance,validateBalance} from '../src/balance.js';
import {WORD_ROWS} from '../src/balanceContent.js';
import {BattleSession} from '../src/battle.js';

const immortal='spell-spellcard-305';
function fixture(balance=defaultBalance()){
  const g=new BattleSession(['a','b','c'].map(id=>({id,heroId:'adept' as const})),()=>1000,()=>1,()=>0,undefined,balance);
  const core=g as unknown as {
    combatants:Map<string,CombatantSnapshot>;
    artifactFaces:Map<string,DiceFace[]>;
    attackByEnemy(enemy:CombatantSnapshot,target:CombatantSnapshot):void;
    harm(target:CombatantSnapshot,value:number,label:string):void;
  };
  const actor=(id:string)=>core.combatants.get(id)!;
  const grant=(n:string)=>g.debugGrantArtifact({playerId:'a',artifactId:'spellcard-'+n});
  return {g,core,actor,grant};
}

test('4.6B: changed word factors and multipliers agree in targeting and applied shield',()=>{
  for(const [key,word,target,expected] of [
    ['steel','сталь','b',7],['energy','энергия','b',10],['grief','скорбь','b',4],
    ['bloodlust','кровожадность','b',7],['dying','издыхание','b',3],
    ['mercy','милость','b',3],['preempt','упреждение','b',3],['ego','эго','a',3]
  ] as const){
    const b=defaultBalance(),row=b.effects[key]!;
    row[Object.keys(row)[0]!]=3;
    const {g,actor,core}=fixture(validateBalance(b));
    const a=actor('a'),other=actor('b');
    a.mana=3;a.shield=2;a.hp=1;
    if(key!=='preempt')other.hp=1;
    actor('c').alive=false;actor('c').hp=0;
    const faces=g.snapshot().diceFaces!.a!;
    faces[0]={kind:'shield',value:1,label:'Щит 1',words:['щит',word]};
    core.artifactFaces.set('a',faces);
    if(key==='energy')assert.match(g.snapshot().diceFaces!.a![0].label,/Энергия \+9/);
    g.debugSetRoll({first:1,second:1});g.choose('a',0,'a');
    assert.equal(g.snapshot().targetPowers![target],expected,key);
    const before=actor(target).shield;
    g.target('a',target,'a');
    assert.equal(actor(target).shield-before,expected,key);
  }
});

test('4.6B: steel and preempt spells use party word settings and preserve full HP condition',()=>{
  const b=defaultBalance(),old=fixture(b);
  b.effects.steel!.factor=3;b.effects.preempt!.multiplier=4;
  for(const [f,steel,preempt] of [[old,2,4],[fixture(b),6,8]] as const){
    const {g,actor,grant}=f;
    grant('025');grant('194');actor('a').mana=20;actor('a').shield=2;
    const target=actor('monster:1:a');target.hp=target.maxHp=50;
    g.castSpell('a','spell-spellcard-025',target.id);assert.equal(target.hp,50-steel);
    target.hp=50;
    g.castSpell('a','spell-spellcard-194',target.id);assert.equal(target.hp,50-preempt);
    g.castSpell('a','spell-spellcard-194',target.id);assert.equal(target.hp,50-preempt-2);
  }
});

test('4.6B: Sphinx uses the configured increment in the bestiary and attacks, including zero',()=>{
  for(const factor of [0,3]){
    const b=defaultBalance();b.foes.foe_24!.abilities.absorption=factor;
    const {g,actor,core}=fixture(validateBalance(b));
    g.debugReplaceFoe({id:'boss',foeId:'foe_24'});
    actor('a').mana=4;actor('b').hp=actor('b').maxHp=30;
    for(let i=0;i<2;i++)g.castSpell('a','hero-adept-shield2','a');
    const description=g.snapshot().foeInfo!.boss!.description;
    assert.ok(description.includes('Адсорбер: +'+factor));
    assert.ok(description.includes('Удар, Все герои, '+(2+2*factor)));
    core.attackByEnemy(actor('boss'),actor('b'));
    assert.equal(actor('b').hp,30-2-2*factor);
  }
});

test('4.6B: immortality switch controls protection without per-hit consumption',()=>{
  for(const enabled of [0,1]){
    const b=defaultBalance();b.spells[immortal]!.part0=enabled;
    const {g,grant,actor,core}=fixture(validateBalance(b));
    grant('305');actor('a').mana=3;g.castSpell('a',immortal,'b');
    core.harm(actor('b'),100,'test');core.harm(actor('b'),100,'test');
    assert.equal(actor('b').hp,enabled);
    assert.equal(actor('b').alive,!!enabled);
  }
});

test('4.6B: three-section legacy balance preserves revision and all overrides before loading content defaults',()=>{
  const {heroes,foes}=defaultBalance();
  const legacy={revision:83,heroes,foes};
  heroes.warrior!.hp=41;
  heroes.adept!.hp=26;
  heroes.adept!.maxMana=12;
  heroes.warrior!.faces[0]=9;
  foes.foe_7!.hp=35;
  foes.foe_7!.strength=8;
  foes.foe_7!.abilities.armor=4;
  foes.foe_24!.hp=61;
  foes.foe_24!.strength=7;
  delete foes.foe_24!.abilities.absorption;

  const original=structuredClone(legacy);
  const migrated=loadBalance(legacy);
  assert.deepEqual(legacy,original);
  assert.equal(migrated.revision,83);
  assert.deepEqual(migrated.heroes,original.heroes);
  const expectedFoes=structuredClone(original.foes);
  expectedFoes.foe_24!.abilities.absorption=1;
  assert.deepEqual(migrated.foes,expectedFoes);
  const defaults=defaultBalance();
  assert.deepEqual(migrated.effects,defaults.effects);
  assert.deepEqual(migrated.spells,defaults.spells);
  assert.deepEqual(migrated.artifacts,defaults.artifacts);
  for(const key of ['steel','energy','grief','bloodlust'])assert.equal(migrated.effects[key]!.factor,1);
  for(const key of ['mercy','ego','preempt','dying'])assert.equal(migrated.effects[key]!.multiplier,2);
  assert.deepEqual(loadBalance(migrated),migrated);
});

test('4.6B: migrate disk only, retaining custom data, legacy positive immortality means on',()=>{
  for(const n of [0,1,9,100]){
    const old=defaultBalance();
    old.revision=27;old.heroes.adept!.hp=21;old.effects.poison!.factor=7;
    old.artifacts['art-317']!.uses=6;old.spells[immortal]!.part0=n;
    delete old.foes.foe_24!.abilities.absorption;
    for(const row of WORD_ROWS)delete old.effects[row.id];
    assert.throws(()=>validateBalance(old));
    const migrated=loadBalance(old);
    assert.equal(migrated.spells[immortal]!.part0,Math.min(1,n));
    assert.equal(migrated.foes.foe_24!.abilities.absorption,1);
    assert.equal(migrated.effects.steel!.factor,1);assert.equal(migrated.effects.ego!.multiplier,2);
    assert.equal(migrated.revision,27);assert.equal(migrated.heroes.adept!.hp,21);
    assert.equal(migrated.effects.poison!.factor,7);assert.equal(migrated.artifacts['art-317']!.uses,6);
  }
});

test('4.6B: old and mixed files migrate independently, retain overrides and round-trip',t=>{
  const dir=mkdtempSync(join(tmpdir(),'stage46b-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=join(dir,'balance.json');
  for(const mode of ['old','words','sphinx','mixed','complete']){
    const expected=defaultBalance();
    expected.revision=18;expected.heroes.adept!.hp=25;expected.effects.poison!.factor=5;
    expected.spells[immortal]!.cost=7;expected.artifacts['art-317']!.uses=3;
    const hasSphinx=mode!=='old'&&mode!=='words';
    const hasWords=mode!=='old'&&mode!=='sphinx';
    if(hasSphinx)expected.foes.foe_24!.abilities.absorption=0;
    if(hasWords){expected.effects.energy!.factor=0;expected.effects.ego!.multiplier=7;}
    const raw=structuredClone(expected);
    if(!hasSphinx)delete raw.foes.foe_24!.abilities.absorption;
    if(!hasWords)for(const spec of WORD_ROWS)delete raw.effects[spec.id];
    else if(mode!=='complete'){delete raw.effects.steel;raw.effects.mercy={};}
    raw.spells[immortal]!.part0=42;
    const original=JSON.stringify(raw);
    writeFileSync(file,original);
    const store=new BalanceStore(file);
    assert.deepEqual(store.snapshot(),expected,mode);
    assert.equal(readFileSync(file,'utf8'),original);
    const saved=store.save(store.snapshot());
    assert.deepEqual(new BalanceStore(file).snapshot(),{...expected,revision:19});
    assert.equal(saved.spells[immortal]!.part0,1);
  }
});

test('4.6B: disk migration rejects invalid values and PUT still requires complete binary settings',()=>{
  for(const v of [-1,1.5,101]){
    const b=defaultBalance();b.foes.foe_24!.abilities.absorption=v;assert.throws(()=>validateBalance(b));
  }
  const b=defaultBalance();b.spells[immortal]!.part0=2;assert.throws(()=>validateBalance(b));
  for(const v of [-1,1.5,101]){
    b.spells[immortal]!.part0=v;assert.throws(()=>loadBalance(b));
  }
  b.spells[immortal]!.part0=1;b.effects.ego!.multiplier=0;assert.throws(()=>loadBalance(b));
  delete b.effects.ego;assert.throws(()=>validateBalance(b));
  delete b.effects.poison;assert.throws(()=>loadBalance(b));
});
