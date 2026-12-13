import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BattleSession} from '../src/battle.js';
import {defaultBalance,loadBalance} from '../src/balance.js';
import type {CombatantSnapshot} from '@samopalka/shared';
const players=[{id:'a',heroId:'adept' as const},{id:'b',heroId:'warrior' as const}];
for(const [hp,expected] of [[4,4],[5,4],[10,2]])test(`F: §14 Mercy includes half HP at ${hp}/10`,()=>{
 const g=new BattleSession(players,()=>1000,()=>1,()=>0);const entities=(g as unknown as {combatants:Map<string,CombatantSnapshot>}).combatants;
 const a=entities.get('a')!,b=entities.get('b')!;a.maxHp=20;a.hp=5;b.maxHp=10;b.hp=hp!;
 g.debugGrantArtifact({playerId:'a',artifactId:'artifact-v4-227',faceIndex:0});g.roll('a','a');g.choose('a',0,'a');g.target('a','b','a');
 assert.equal(b.hp,hp!-expected!);assert.equal(a.hp,5+expected!);
});
test('F: 347-card balance migrates without losing custom settings',()=>{const old=defaultBalance();for(const id of ['artifact-v4-227','artifact-v4-145','artifact-v4-278'])delete old.artifacts[id];old.artifacts['art-013']!.faceValue=9;const b=loadBalance(old);assert.equal(b.artifacts['art-013']!.faceValue,9);assert.equal(b.artifacts['artifact-v4-227']!.faceValue,2);});

type Internals={combatants:Map<string,CombatantSnapshot>;prepareTurn(first?:boolean,skipAllies?:boolean):void;harm(c:CombatantSnapshot,n:number,label:string,options?:{sourceId?:string;strikeWord?:boolean;poison?:boolean}):number;checkTerminal():boolean;activeIndex:number;livingEnemies():CombatantSnapshot[];foeDefinitions:Map<string,{floor:number;boss:boolean;name:string}>;monsterAction(c:CombatantSnapshot,id:string):void;foeFaceChanges:Map<string,number>};
const i=(g:BattleSession)=>g as unknown as Internals;
const entity=(g:BattleSession,id:string)=>i(g).combatants.get(id)!;
const allies=(g:BattleSession,owner='a')=>[...i(g).combatants.values()].filter(c=>c.kind==='ally'&&c.ownerId===owner&&c.alive);
function grantSummon(g:BattleSession,row=145,owner='a'){
 g.debugGrantArtifact({playerId:owner,artifactId:`artifact-v4-${row}`});return g.snapshot().inventories![owner]!.at(-1)!.instanceId;
}
function summon(g:BattleSession,row=145){const item=grantSummon(g,row);g.useArtifact('a',item);return {item,ally:allies(g).at(-1)!};}
function setup(){let now=1000;let pick=0;const g=new BattleSession(players,()=>now,()=>1,n=>pick%n);return {g,advance:()=>{now+=61000;g.tick(()=>true,id=>id);},pick:(n:number)=>{pick=n;}};}
test('F: summon both source tiers, never bosses, one-use instances, two allies coexist',()=>{
 const {g,pick}=setup();pick(1);const first=summon(g,145);pick(3);const third=summon(g,278);
 assert.equal(i(g).foeDefinitions.get(first.ally.id)!.floor,1);assert.equal(i(g).foeDefinitions.get(third.ally.id)!.floor,3);
 assert.ok([first.ally,third.ally].every(c=>!i(g).foeDefinitions.get(c.id)!.boss&&c.hp===c.maxHp&&c.ownerId==='a'));
 assert.equal(allies(g).length,2);assert.ok(g.snapshot().inventories!.a!.every(c=>c.spent));assert.throws(()=>g.useArtifact('a',first.item));
 assert.ok(i(g).livingEnemies().every(c=>c.kind!=='ally'));assert.notEqual(first.ally.id,third.ally.id);
});
test('F: summon cards choose every nonboss definition from their own floor',()=>{
 for(const [row,floor,count] of [[145,1,2],[278,3,4]]){
  const names=new Set<string>();for(let n=0;n<count!;n++){const {g,pick}=setup();pick(n);const {ally}=summon(g,row);names.add(ally.name);assert.equal(i(g).foeDefinitions.get(ally.id)!.floor,floor);}
  assert.equal(names.size,count);
 }
});
test('F: shield interception, overflow, two allies in order, poison bypasses',()=>{
 const {g}=setup();const a=entity(g,'a');a.hp=a.maxHp=20;a.shield=2;
 const {ally:first}=summon(g);const {ally:second}=summon(g);first.hp=3;second.hp=4;
 i(g).harm(a,2,'strike',{sourceId:'boss',strikeWord:true});assert.equal(a.hp,20);assert.equal(first.hp,1);assert.equal(a.shield,2);
 i(g).harm(a,2,'poison',{sourceId:'boss',poison:true});assert.equal(a.hp,18);assert.equal(first.hp,1);
 i(g).harm(a,8,'strike',{sourceId:'boss',strikeWord:true});assert.equal(first.alive,false);assert.equal(second.alive,false);assert.equal(a.shield,0);assert.equal(a.hp,17);
});
test('F: normal turn progression, allied turns before dice, only owner can select targets',()=>{
 const {g,advance}=setup();entity(g,'a').hp=entity(g,'a').maxHp=50;entity(g,'b').hp=entity(g,'b').maxHp=50;
 const {ally:first}=summon(g);const {ally:second}=summon(g);first.hp=first.maxHp=30;second.hp=second.maxHp=30;
 g.pass('a','a');for(let n=0;n<10&&g.activePlayer()!=='b';n++)advance();assert.equal(g.activePlayer(),'b');g.pass('b','b');
 for(let n=0;n<10&&g.snapshot().phase!=='summon';n++)advance();assert.equal(g.snapshot().phase,'summon');assert.equal(g.snapshot().activeSummonId,first.id);
 const boss=entity(g,'boss');boss.hp=boss.maxHp=30;const hp=boss.hp;
 assert.throws(()=>g.roll('a','a'));assert.throws(()=>g.target('b','boss','b'));assert.throws(()=>g.target('a','a','a'));assert.throws(()=>g.target('a',second.id,'a'));assert.equal(boss.hp,hp);
 g.target('a','boss','a');assert.equal(boss.hp,hp-2);assert.equal(g.snapshot().activeSummonId,second.id);g.target('a','boss','a');assert.equal(boss.hp,hp-4);assert.equal(g.snapshot().phase,'roll');assert.equal(g.snapshot().activePlayerId,'a');
});
test('F: effects on ally influence its own turn, and normal spells can select it',()=>{
 const {g}=setup();const {ally}=summon(g);const a=entity(g,'a');a.mana=3;ally.hp=2;
 assert.ok(g.snapshot().spells!.a!.find(s=>s.id==='hero-adept-shield2')!.targets.includes(ally.id));g.castSpell('a','hero-adept-shield2',ally.id);assert.equal(ally.shield,2);
 g.debugApplyStatus({id:ally.id,kind:'weakness',amount:1,mode:'add'});g.debugApplyStatus({id:ally.id,kind:'poison',amount:1,mode:'add'});
 i(g).prepareTurn();const boss=entity(g,'boss');const hp=boss.hp;g.target('a','boss','a');assert.equal(boss.hp,hp-1);assert.equal(ally.hp,1);assert.ok(!ally.effects!.some(e=>e.kind==='weakness'));
});
test('F: living summons persist with HP, effects and modified printed action across actual floor transition',()=>{
 const {g,pick}=setup();pick(1);const {ally}=summon(g,278);ally.hp=2;ally.shield=1;g.debugApplyStatus({id:ally.id,kind:'poison',amount:1,mode:'add'});i(g).foeFaceChanges.set(ally.id,-1);
 for(const c of i(g).livingEnemies()){c.hp=0;c.alive=false;}g.pass('a','a');assert.equal(g.snapshot().phase,'rest');g.finishCamp();while(!g.snapshot().rewardDraft!.completed)g.claimReward(g.snapshot().rewardDraft!.playerId!,'maxhp');g.continueFloor();
 const after=entity(g,ally.id);assert.equal(after.hp,2);assert.equal(after.shield,1);assert.equal(after.effects![0]!.kind,'poison');assert.equal(i(g).foeFaceChanges.get(ally.id),-1);assert.equal(i(g).foeDefinitions.get(ally.id)!.floor,3);assert.equal(g.snapshot().floor,2);
});
test('F: dead owner retains command, all dead heroes do not finish game, enemies target surviving allies',()=>{
 const {g,advance}=setup();const {ally}=summon(g);ally.hp=ally.maxHp=30;
 const a=entity(g,'a'),b=entity(g,'b');i(g).harm(a,100,'poison',{poison:true});i(g).harm(b,100,'poison',{poison:true});assert.equal(a.alive,false);assert.equal(b.alive,false);assert.equal(i(g).checkTerminal(),false);
 i(g).prepareTurn();assert.equal(g.snapshot().phase,'summon');assert.equal(g.snapshot().activePlayerId,'a');const boss=entity(g,'boss');boss.hp=boss.maxHp=30;g.target('a','boss','a');assert.equal(boss.hp,28);assert.equal(g.snapshot().phase,'enemy');
 for(let n=0;n<15&&g.snapshot().phase!=='summon'&&g.snapshot().phase!=='finished';n++)advance();assert.equal(g.snapshot().phase,'summon');assert.ok(ally.hp<30);assert.equal(g.snapshot().activePlayerId,'a');
 i(g).harm(ally,100,'poison',{poison:true});assert.equal(i(g).checkTerminal(),true);assert.equal(g.snapshot().result!.reason,'party_wiped');
});
test('F: ally timeout acts once, owner death does not grant hero dice',()=>{
 const {g,advance}=setup();const {ally}=summon(g);ally.hp=ally.maxHp=30;i(g).harm(entity(g,'a'),100,'poison',{poison:true});i(g).prepareTurn();const hp=entity(g,'boss').hp;
 advance();assert.equal(g.snapshot().phase,'enemy');assert.equal(entity(g,'boss').hp,hp);assert.throws(()=>g.roll('a','a'));
});
test('F: old Mercy-only balance and full 350-card catalogue migrate exactly',()=>{
 const old=defaultBalance();delete old.artifacts['artifact-v4-145'];delete old.artifacts['artifact-v4-278'];old.artifacts['artifact-v4-227']!.faceValue=8;
 const b=loadBalance(old);assert.equal(Object.keys(b.artifacts).length,350);assert.equal(b.artifacts['artifact-v4-227']!.faceValue,8);assert.ok(b.artifacts['artifact-v4-145']);assert.ok(b.artifacts['artifact-v4-278']);
});
test('F: summon clears final enemy after both heroes die, existing camp restores heroes',()=>{
 const {g}=setup();const {ally}=summon(g);ally.hp=ally.maxHp=20;
 i(g).harm(entity(g,'a'),100,'poison',{poison:true});i(g).harm(entity(g,'b'),100,'poison',{poison:true});
 for(const c of i(g).livingEnemies())if(c.id!=='boss'){c.alive=false;c.hp=0;}
 entity(g,'boss').hp=1;i(g).prepareTurn();g.target('a','boss','a');assert.equal(g.snapshot().phase,'rest');
 g.finishCamp();assert.ok(entity(g,'a').alive&&entity(g,'b').alive);assert.equal(ally.hp,20);
});
test('F: stun skips allied turn, next ally then owner; double turn can target a summoned figure',()=>{
 const {g}=setup();const {ally:first}=summon(g);const {ally:second}=summon(g);first.hp=first.maxHp=20;second.hp=second.maxHp=20;
 const a=entity(g,'a');a.mana=10;g.debugGrantArtifact({playerId:'a',artifactId:'spellcard-338'});g.castSpell('a','spell-spellcard-338',second.id);
 g.debugApplyStatus({id:first.id,kind:'stun',amount:1,mode:'add'});i(g).prepareTurn();assert.equal(g.snapshot().activeSummonId,second.id);
 const boss=entity(g,'boss');boss.hp=boss.maxHp=20;g.target('a','boss','a');assert.equal(g.snapshot().activeSummonId,second.id);g.target('a','boss','a');assert.equal(boss.hp,16);assert.equal(g.snapshot().phase,'roll');
});
test('F: leaving room removes own summons; no orphan controller',()=>{
 const {g}=setup();const {ally}=summon(g);i(g).prepareTurn();assert.equal(g.snapshot().phase,'summon');g.remove('a','a');assert.ok(!g.snapshot().combatants.some(c=>c.id===ally.id));assert.equal(g.snapshot().activeSummonId,null);
});

test('F: TEST panel poison can kill the owner without killing the summoned monster',()=>{
 const {g,advance}=setup();const {ally}=summon(g);
 g.debugSetStat({id:'a',field:'hp',value:1});
 g.debugSetStat({id:'a',field:'shield',value:0});
 g.debugApplyStatus({id:'a',kind:'poison',amount:2,mode:'add'});
 g.debugSetFace({playerId:'a',index:0,word:'empty',value:0});
 g.debugSetRoll({first:1,second:1});g.choose('a',0,'a');
 if(g.snapshot().phase==='spell')g.finishTurn('a','a');
 assert.equal(entity(g,'a').alive,false);assert.equal(ally.alive,true);
 assert.notEqual(g.snapshot().phase,'finished');
 for(let t=0;t<20&&g.snapshot().phase!=='summon';t++){
   if(g.snapshot().phase==='roll'&&g.snapshot().activePlayerId==='b')g.pass('b','b');else advance();
 }
 assert.equal(g.snapshot().phase,'summon');assert.equal(g.snapshot().activePlayerId,'a');assert.equal(g.snapshot().activeSummonId,ally.id);
});
