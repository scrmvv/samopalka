import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BattleSession} from '../src/battle.js';
import {RoomManager} from '../src/rooms.js';
import {defaultBalance} from '../src/balance.js';
import type {CombatantSnapshot} from '@samopalka/shared';
const players=[{id:'a',heroId:'adept' as const},{id:'b',heroId:'warrior' as const},{id:'c',heroId:'healer' as const},{id:'d',heroId:'knight' as const}];
function fixture(balance=defaultBalance()){
  const game=new BattleSession(players,()=>1000,()=>1,()=>0,undefined,balance);
  const actors=(game as unknown as {combatants:Map<string,CombatantSnapshot>}).combatants;
  return {game,actors};
}
function grant(game:BattleSession,id:string){game.debugGrantArtifact({playerId:'a',artifactId:id});game.debugSetStat({id:'a',field:'mana',value:100});}
test('3.4.5c: Steel zero base gains one damage per caster shield, not target shield; caster retains shield',()=>{
  const {game,actors}=fixture();grant(game,'spellcard-025');const a=actors.get('a')!,b=actors.get('b')!;a.shield=5;b.shield=2;const hp=b.hp;
  game.castSpell('a','spell-spellcard-025','b');assert.equal(b.hp,hp-3);assert.equal(b.shield,0);assert.equal(a.shield,5);assert.equal(a.mana,99);
  assert.throws(()=>game.castSpell('a','spell-spellcard-025','b'),/лимит/);
});
test('3.4.5c: Steel without shields keeps a zero base at zero',()=>{
  const {game,actors}=fixture();grant(game,'spellcard-025');const b=actors.get('b')!;const hp=b.hp;game.castSpell('a','spell-spellcard-025','b');assert.equal(b.hp,hp);
});
test('3.4.5c: Preempt doubles on full HP, then uses original amount on wounded target',()=>{
  const {game,actors}=fixture();grant(game,'spellcard-194');const b=actors.get('b')!;const hp=b.hp;
  game.castSpell('a','spell-spellcard-194','b');assert.equal(b.hp,hp-4);game.castSpell('a','spell-spellcard-194','b');assert.equal(b.hp,hp-6);assert.equal(actors.get('a')!.mana,96);
});
test('3.4.5c: revive one target at full HP, preserves max HP and inventory, rejects living target without paying',()=>{
  const {game,actors}=fixture();grant(game,'spellcard-324');game.debugGrantArtifact({playerId:'b',artifactId:'spellcard-009'});const b=actors.get('b')!;b.maxHp=27;b.hp=0;b.alive=false;
  assert.throws(()=>game.castSpell('a','spell-spellcard-324','c'),/погибших/);assert.equal(actors.get('a')!.mana,100);
  game.castSpell('a','spell-spellcard-324','b');assert.equal(b.hp,27);assert.equal(b.alive,true);assert.equal(actors.get('a')!.mana,94);assert.ok(game.snapshot().inventories!.b!.some(x=>x.id==='spellcard-009'));
});
test('3.4.5c: edited revival count selects distinct dead heroes, not HP',()=>{
  const balance=defaultBalance();balance.spells['spell-spellcard-324']!.part0=2;
  const {game,actors}=fixture(balance);grant(game,'spellcard-324');const b=actors.get('b')!,c=actors.get('c')!;b.hp=c.hp=0;b.alive=c.alive=false;
  const spell=game.snapshot().spells!.a!.find(s=>s.id==='spell-spellcard-324')!;assert.equal(spell.reviveCount,2);
  assert.throws(()=>game.castSpell('a',spell.id,['b','b']),/погибших/);assert.throws(()=>game.castSpell('a',spell.id,['b','d']),/погибших/);assert.throws(()=>game.castSpell('a',spell.id,'b'),/погибших/);assert.equal(actors.get('a')!.mana,100);
  game.castSpell('a',spell.id,['b','c']);assert.equal(b.hp,b.maxHp);assert.equal(c.hp,c.maxHp);assert.ok(b.alive&&c.alive);assert.equal(actors.get('a')!.mana,94);
});
test('3.4.5c: room rejects voluntary skip before roll, choice and target; accepts end after resolved die',()=>{
  const m=new RoomManager(undefined,undefined,undefined,false,undefined,()=>0);const {code,playerId}=m.create({nickname:'Host',name:'test',maxPlayers:2,token:'abcdefghijklmnop1'},'h');m.join({code,nickname:'Guest',token:'abcdefghijklmnop2'},'g');m.chooseHero('h','adept');m.chooseHero('g','warrior');m.setReady('h',true);m.setReady('g',true);m.start('h');
  const game=(m as unknown as {rooms:Map<string,{game:BattleSession}>}).rooms.get(code)!.game;game.debugSetFace({playerId,index:0,word:'strike',value:1});game.debugSetStat({id:playerId,field:'mana',value:3});
  assert.throws(()=>m.passTurn('h'),/Сначала/);game.debugSetRoll({first:1,second:1});assert.throws(()=>m.passTurn('h'),/Сначала/);m.selectDice('h',0);assert.equal(game.snapshot().phase,'target');assert.throws(()=>m.passTurn('h'),/Сначала/);
  m.selectTarget('h',game.snapshot().availableTargetIds.find(id=>id.startsWith('monster:'))!);assert.equal(game.snapshot().phase,'spell');m.passTurn('h');assert.equal(game.snapshot().phase,'enemy');
});
test('3.4.5c: in a two-player battle the last survivor can revive instead of escaping; revived hero returns to turn order',()=>{
  let now=1000;const game=new BattleSession(players.slice(0,2),()=>now,()=>1,()=>0);const i=game as unknown as {combatants:Map<string,CombatantSnapshot>;harm(c:CombatantSnapshot,amount:number,label:string):number;checkTerminal():boolean};
  const a=i.combatants.get('a')!,b=i.combatants.get('b')!;a.hp=a.maxHp=100;b.hp=1;grant(game,'spellcard-324');
  i.harm(b,5,'test');assert.equal(b.alive,false);assert.equal(i.checkTerminal(),false);assert.equal(game.snapshot().canEscape,true);assert.equal(game.snapshot().result,null);
  game.castSpell('a','spell-spellcard-324','b');assert.equal(b.hp,b.maxHp);assert.equal(game.snapshot().canEscape,false);assert.throws(()=>game.escape('a','a'),/последний/);
  game.debugSetFace({playerId:'a',index:0,word:'empty',value:0});game.roll('a','a');game.choose('a',0,'a');game.finishTurn('a','a');
  for(let k=0;k<30&&game.snapshot().phase==='enemy';k++){now=game.snapshot().deadlineAt!+1;game.tick(()=>true,id=>id);}
  assert.equal(game.snapshot().phase,'roll');assert.equal(game.activePlayer(),'b');game.roll('b','b');assert.equal(game.snapshot().phase,'choose');
});
test('3.4.5c: escape is rejected after rolling and only the active living hero may choose it',()=>{
  const {game,actors}=fixture();for(const id of ['b','c','d']){actors.get(id)!.alive=false;actors.get(id)!.hp=0;}
  assert.equal(game.snapshot().canEscape,true);assert.throws(()=>game.escape('b','b'),/другого/);game.roll('a','a');assert.equal(game.snapshot().canEscape,false);assert.throws(()=>game.escape('a','a'),/до броска/);assert.equal(game.snapshot().result,null);
});
