import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BattleSession} from '../src/battle.js';
import {RoomManager} from '../src/rooms.js';
import {addEffect,statusValue} from '../src/effectRules.js';
import {ARTIFACT_SPELLS} from '../src/spells.js';
import type {CombatantSnapshot} from '@samopalka/shared';
function fixture(){
  let now=1000;
  const game=new BattleSession([{id:'a',heroId:'adept'},{id:'b',heroId:'warrior'},{id:'c',heroId:'healer'}],()=>now,()=>4,()=>0);
  const actors=(game as unknown as {combatants:Map<string,CombatantSnapshot>}).combatants;
  return {game,actors,advance:(ms:number)=>{now+=ms;game.tick(()=>true,id=>id);},rest:()=>{for(const a of actors.values())if(a.kind!=='hero'){a.hp=0;a.alive=false;}game.pass('a','a');}};
}
function grant(game:BattleSession,id:string){game.debugGrantArtifact({playerId:'a',artifactId:id});game.debugSetStat({id:'a',field:'mana',value:100});}
test('3.4.5b: host camp transition preserves completed rolls and rolls missing heroes once',()=>{
  const {game,actors,rest}=fixture();actors.get('a')!.hp=1;actors.get('b')!.hp=1;rest();game.rollCamp('a');const hp=actors.get('a')!.hp;
  game.finishCamp();assert.equal(actors.get('a')!.hp,hp);assert.equal(actors.get('b')!.hp,7);assert.equal(game.snapshot().campRest!.results.length,3);assert.equal(game.snapshot().rewardDraft!.offers.length,4);assert.throws(()=>game.finishCamp(),/завершены/);assert.equal(game.snapshot().restTransitionDeadlineAt,null);
});
test('3.4.5b: both transition timers are server authoritative; no premature transitions',()=>{
  const {game,advance,rest}=fixture();rest();assert.equal(game.snapshot().restTransitionDeadlineAt,61000);advance(59999);assert.equal(game.snapshot().campRest!.completed,false);advance(1);assert.equal(game.snapshot().campRest!.completed,true);
  // §16 automatic rolls also get a full results interval, even with no host.
  const results=game.snapshot().campRest!.results;
  assert.equal(results.length,3);assert.equal(game.snapshot().restTransitionDeadlineAt,121000);
  assert.equal(game.snapshot().rewardDraft,null);game.disconnected('a');
  advance(59999);assert.equal(game.snapshot().rewardDraft,null);advance(1);
  assert.deepEqual(game.snapshot().campRest!.results,results);
  while(!game.snapshot().rewardDraft!.completed)game.claimReward(game.snapshot().rewardDraft!.playerId!,'maxhp');
  assert.equal(game.snapshot().restTransitionDeadlineAt,181000);advance(59999);assert.equal(game.snapshot().floor,1);advance(1);assert.equal(game.snapshot().floor,2);assert.equal(game.snapshot().restTransitionDeadlineAt,null);
});
test('§16 removing a disconnected player cannot restart the results timer',()=>{
  const {game,advance,rest}=fixture();
  rest();game.rollCamp('a');game.rollCamp('b');game.rollCamp('c');
  advance(59000);game.remove('a','Host');
  assert.equal(game.snapshot().restTransitionDeadlineAt,61000);
  advance(1000);assert.equal(game.snapshot().rewardDraft!.offers.length,4);
});

test('3.4.5b: only host can finish camp through room manager',()=>{
  const m=new RoomManager(undefined,undefined,undefined,false,undefined,()=>0);const {code}=m.create({nickname:'Host',name:'test',maxPlayers:2,token:'abcdefghijklmnop1'},'h');m.join({code,nickname:'Guest',token:'abcdefghijklmnop2'},'g');m.chooseHero('h','warrior');m.chooseHero('g','healer');m.setReady('h',true);m.setReady('g',true);m.start('h');
  const g=(m as unknown as {rooms:Map<string,{game:BattleSession}>}).rooms.get(code)!.game;for(const c of (g as unknown as {combatants:Map<string,CombatantSnapshot>}).combatants.values())if(c.kind!=='hero'){c.alive=false;c.hp=0;}g.debugSetFace({playerId:g.activePlayer()!,index:0,word:'empty',value:0});g.debugSetRoll({first:1,second:1});m.selectDice('h',0);assert.throws(()=>m.finishCamp('g'));m.finishCamp('h');assert.equal(m.snapshot(code)!.game!.campRest!.completed,true);
});
test('3.4.5b: shield cleanse requires allocation, rejects invalid without paying or shielding',()=>{
  const {game,actors}=fixture();grant(game,'spellcard-095');const b=actors.get('b')!;addEffect(b,'poison',3);addEffect(b,'weakness',2);addEffect(b,'petrified',1);
  const option=game.snapshot().spells!.a!.find(s=>s.id==='spell-spellcard-095')!;assert.equal(option.cleansePoints,2);assert.ok(option.targets.includes('b'));
  assert.throws(()=>game.castSpell('a',option.id,'b'),/Выберите/);assert.throws(()=>game.castSpell('a',option.id,'b',false,{b:{petrified:1,poison:1}}),/распределение/);assert.equal(actors.get('a')!.mana,100);assert.equal(b.shield,0);assert.equal(statusValue(b,'poison'),3);
  game.castSpell('a',option.id,'b',false,{b:{weakness:2}});assert.equal(actors.get('a')!.mana,98);assert.equal(b.shield,2);assert.equal(statusValue(b,'weakness'),0);assert.equal(statusValue(b,'poison'),3);assert.equal(statusValue(b,'petrified'),1);
});
test('3.4.5b: mass cleanse allocates independently, all validated before any healing',()=>{
  const {game,actors}=fixture();grant(game,'spellcard-320');const a=actors.get('a')!,b=actors.get('b')!;a.hp=1;b.hp=1;addEffect(a,'poison',4);addEffect(b,'weakness',3);addEffect(b,'poison',1); // §18 only b needs a manual choice.
  const id='spell-spellcard-320';assert.deepEqual(game.snapshot().spells!.a!.find(s=>s.id===id)!.cleanseAllHeroIds,['a','b','c']);
  assert.throws(()=>game.castSpell('a',id,undefined,false,{a:{poison:2}}),/Выберите/);assert.equal(a.hp,1);assert.equal(b.hp,1);assert.equal(a.mana,100);assert.equal(statusValue(a,'poison'),4);
  game.castSpell('a',id,undefined,false,{a:{poison:2},b:{weakness:2}});assert.equal(a.hp,3);assert.equal(b.hp,3);assert.equal(a.mana,96);assert.equal(statusValue(a,'poison'),2);assert.equal(statusValue(b,'weakness'),1);
});
test('3.4.5b: no negative effects requires no allocation',()=>{const {game,actors}=fixture();grant(game,'spellcard-111');const a=actors.get('a')!;a.hp=1;game.castSpell('a','spell-spellcard-111','a');assert.equal(a.hp,3);assert.equal(a.mana,98);});
test('3.4.5b: every card transcribed as once-per-turn blocks a second cast',()=>{
  const definitions=ARTIFACT_SPELLS.filter(s=>/один раз за ход/iu.test(s.description));assert.equal(definitions.length,7);
  for(const d of definitions){const {game,actors}=fixture();grant(game,d.artifactId!);if(d.id==='spell-spellcard-054')actors.get('monster:1:a')!.hp=1;const option=game.snapshot().spells!.a!.find(s=>s.id===d.id)!;const target=d.target==='self'?'a':d.target==='enemy'?'monster:1:a':option.targets[0];game.castSpell('a',d.id,target);assert.equal(game.snapshot().spells!.a!.find(s=>s.id===d.id)!.available,false,d.id);assert.throws(()=>game.castSpell('a',d.id,target),/лимит/,d.id);}
});
