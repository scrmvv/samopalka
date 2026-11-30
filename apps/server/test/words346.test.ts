import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BattleSession} from '../src/battle.js';
import {FOES,type FoeDefinition} from '../src/foes.js';
import {addEffect,statusValue} from '../src/effectRules.js';
import type {CombatantSnapshot,DiceFace} from '@samopalka/shared';

// Deterministic fixtures exercise the live BattleSession, not duplicated formulas.
type Internals={combatants:Map<string,CombatantSnapshot>;foeDefinitions:Map<string,FoeDefinition>;artifactFaces:Map<string,DiceFace[]>;harm(c:CombatantSnapshot,n:number,label:string,opts?:{sourceId?:string;strikeWord?:boolean;poison?:boolean}):number;applyStartOfTurn(c:CombatantSnapshot):void;applyEndOfTurn(c:CombatantSnapshot):void;attackByEnemy(c:CombatantSnapshot,t:CombatantSnapshot):void;bossPhase(roll?:number):void;prepareTurn(first?:boolean,skipAllies?:boolean):void;scatterCandidates(id:string):string[];phase:string;pendingBossAction:boolean;pendingNextTurn:boolean;deadlineAt:number|null;floorSpellCasts:number;setupEnemies():void};
function fixture(n=4){
 let now=1000,die=1,pick=0;
 const ids=['a','b','c','d','e','f'].slice(0,n);
 const g=new BattleSession(ids.map(id=>({id,heroId:'adept' as const})),()=>now,()=>die,len=>pick%len);
 const i=g as unknown as Internals;
 const e=(id:string)=>i.combatants.get(id)!;
 for(const c of i.combatants.values()){c.hp=c.maxHp=60;c.shield=0;c.effects=[];}
 const foe=(id:string,name:string)=>{const def=FOES.find(f=>f.name===name)!;i.foeDefinitions.set(id,def);const c=e(id);c.name=name;c.hp=c.maxHp=60;c.alive=true;c.effects=[];c.shield=0;return c;};
 const tick=()=>{now=(g.snapshot().deadlineAt??now)+1;g.tick(()=>true,id=>id);};
 const bossTick=()=>{i.phase='enemy';i.pendingNextTurn=false;i.pendingBossAction=true;i.deadlineAt=now;tick();};
 return {g,i,e,foe,tick,bossTick,ids,setDie:(n:number)=>{die=n;},setPick:(n:number)=>{pick=n;}};
}

test('Words: real Призрак blocks a second damage event including poison; poison remains',()=>{
 const {i,foe}=fixture();const ghost=foe('boss','Призрак');
 i.harm(ghost,2,'Удар',{strikeWord:true});addEffect(ghost,'poison',2,'a');
 assert.equal(i.harm(ghost,3,'Удар',{strikeWord:true}),0);assert.equal(i.harm(ghost,2,'Яд',{poison:true}),0);
 i.applyStartOfTurn(ghost);assert.equal(ghost.hp,58);assert.equal(statusValue(ghost,'poison'),2);
 i.applyEndOfTurn(ghost);assert.equal(ghost.hp,58); // no duplicate poison at end
 i.applyStartOfTurn(ghost);assert.equal(ghost.hp,56); // no intervening damage
 assert.equal(i.harm(ghost,3,'Удар',{strikeWord:true}),3);assert.equal(ghost.hp,53);
});
test('Words: fully shielded attack does not spend the ethereal damage window',()=>{
 const {i,foe}=fixture();const ghost=foe('boss','Призрак');ghost.shield=2;
 assert.equal(i.harm(ghost,2,'Удар'),0);assert.equal(ghost.shield,0);
 assert.equal(i.harm(ghost,2,'Удар'),2);assert.equal(i.harm(ghost,2,'Удар'),0);
});
test('Words: execution ignores ethereal protection even after the first damage',()=>{
 const {g,i,e,foe}=fixture();const ghost=foe('boss','Призрак');ghost.hp=5;i.harm(ghost,1,'Удар');e('a').mana=20;
 const card=g.debugArtifacts().find(c=>c.id==='spellcard-127')!;assert.ok(card);
 g.debugGrantArtifact({playerId:'a',artifactId:card.id});const s=g.snapshot().spells!.a!.find(s=>s.artifactId===card.id)!;
 // A ranged execute can explicitly target the boss; if other monsters block a
 // particular catalogue action, remove them without changing the ghost window.
 for(const c of i.combatants.values())if(c.kind==='monster'){c.alive=false;c.hp=0;}
 g.castSpell('a',s.id,'boss');assert.equal(ghost.alive,false);
});
for(const row of [128,198,251,267,337])test(`Words: allMonsters spell ${row} selects optional heroes before charging mana`,()=>{
 const {g,i,e}=fixture();const a=e('a');a.mana=30;
 const artifactId=`spellcard-${row}`;g.debugGrantArtifact({playerId:'a',artifactId});
 const spell=g.snapshot().spells!.a!.find(s=>s.artifactId===artifactId)!;assert.deepEqual(spell.optionalHeroIds,['a','b','c','d']);
 const hp=e('boss').hp,mana=a.mana;
 for(const invalid of [['boss'],['b','b'],['unknown']])assert.throws(()=>g.castSpell('a',spell.id,undefined,false,undefined,invalid));
 assert.equal(a.mana,mana);assert.equal(e('boss').hp,hp);
 g.castSpell('a',spell.id,undefined,false,undefined,['b']);
 const amount=row===337?2:1;
 // 251 also heals all heroes by one: reduce b by the strike, then heal one.
 assert.equal(e('b').hp,60-amount+(row===251?1:0));assert.equal(e('c').hp,60);
 for(const c of i.combatants.values())if(c.kind==='monster'||c.kind==='boss')assert.equal(c.hp,60-amount);
 assert.equal(a.mana,mana-spell.cost);
});
test('Words: a combined Taunt+Strike face permits only ordinary enemies, transfers permanently and retains damage',()=>{
 const {g,i,e}=fixture();const faces=g.snapshot().diceFaces!.a!.map(f=>({...f}));faces[0]={kind:'strike',value:2,label:'Удар, Насмешка, 2',words:['удар','насмешка']};i.artifactFaces.set('a',faces);
 g.roll('a','a');g.choose('a',0,'a');const targets=g.snapshot().availableTargetIds;assert.ok(targets.includes('monster:1:c'));assert.ok(!targets.includes('boss'));assert.ok(!targets.includes('b'));
 assert.throws(()=>g.target('a','b','a'));g.target('a','monster:1:c','a');assert.equal(e('monster:1:c').ownerId,'a');assert.equal(e('monster:1:c').hp,58);
});
test('Words: absorption counts successful real spells, not failed attempts, and resets for the next floor',()=>{
 const {g,i,e,foe}=fixture();const m=foe('monster:1:a','Мертвец');const def=i.foeDefinitions.get(m.id)!;
 assert.ok(!FOES.some(f=>f.description.includes('Поглощение'))); // no live catalogue foe uses this trait
 i.foeDefinitions.set(m.id,{...def,description:'"Удар, 2"\nПоглощение: +1 за заклинание.'});e('a').mana=20;
 assert.throws(()=>g.castSpell('a','hero-adept-shield2','unknown'));assert.equal(i.floorSpellCasts,0);
 g.castSpell('a','hero-adept-shield2','b');g.castSpell('a','hero-adept-shield2','b');assert.equal(i.floorSpellCasts,2);
 i.attackByEnemy(m,e('a'));assert.equal(e('a').hp,56);
 i.setupEnemies();assert.equal(i.floorSpellCasts,0);
});
test('Words: scatter follows same and neighboring seats, excludes distant seats and duplicates',()=>{
 const {i,e}=fixture(6);assert.deepEqual(i.scatterCandidates('a'),['f','b']);
 assert.deepEqual(new Set(i.scatterCandidates('monster:1:a')),new Set(['monster:1:b','monster:1:f']));
 assert.equal(i.scatterCandidates('boss').length,6);
 e('monster:1:c').ownerId='a';assert.ok(i.scatterCandidates('monster:1:a').includes('monster:1:c'));
 e('monster:1:f').alive=false;e('monster:1:f').hp=0;assert.ok(!i.scatterCandidates('monster:1:a').includes('monster:1:f'));
});
test('Words: summoned Tusha chooses two legal spread targets; invalid choices are atomic',()=>{
 const {g,i,e,setPick}=fixture();setPick(2);g.debugGrantArtifact({playerId:'a',artifactId:'artifact-v4-278'});g.useArtifact('a',g.snapshot().inventories!.a!.at(-1)!.instanceId);
 const ally=[...i.combatants.values()].find(c=>c.kind==='ally')!;assert.equal(ally.name,'Туша');i.prepareTurn();assert.equal(g.snapshot().phase,'summon');
 const targets=g.snapshot().scatterCandidates!.boss!;assert.equal(targets.length,4);const chosen=targets.slice(1,3);
 assert.throws(()=>g.target('a','boss','a'));assert.throws(()=>g.target('a',{targetId:'boss',scatterIds:[chosen[0],chosen[0]]},'a'));assert.equal(e('boss').hp,60);
 g.target('a',{targetId:'boss',scatterIds:chosen},'a');assert.equal(e('boss').hp,59);
 for(const id of targets)assert.equal(e(id).hp,chosen.includes(id)?59:60);
});
test('Words: generic Death trait kills an arbitrary foe after action regardless of shield or dodge',()=>{
 const {i,e,foe}=fixture();const m=foe('monster:1:a','Мертвец');const def=i.foeDefinitions.get(m.id)!;
 i.foeDefinitions.set(m.id,{...def,description:'"Удар, Смерть, 2"'});m.shield=30;addEffect(m,'dodge',1);i.attackByEnemy(m,e('a'));assert.equal(e('a').hp,58);assert.equal(m.alive,false);
});
test('Words: Death-only face kills its user even with shield',()=>{
 const {g,i,e}=fixture();const faces=g.snapshot().diceFaces!.a!.map(f=>({...f}));faces[0]={kind:'special',value:0,label:'Смерть',words:['смерть']};i.artifactFaces.set('a',faces);e('a').shield=30;
 g.roll('a','a');g.choose('a',0,'a');assert.equal(e('a').alive,false);
});
test('Words: boss first victim is first hero; that victim rolls next target clockwise, wrong player rejected',()=>{
 const {g,e,foe,bossTick,setDie}=fixture();foe('boss','Палач');bossTick();assert.equal(e('a').hp,57);assert.equal(g.snapshot().bossRollPlayerId,null);
 bossTick();assert.equal(g.snapshot().bossRollPlayerId,'a');assert.throws(()=>g.roll('b','b'));setDie(3);g.roll('a','a');assert.equal(e('d').hp,57);assert.equal(g.snapshot().bossRollPlayerId,null);assert.throws(()=>g.roll('a','a'));
 bossTick();assert.equal(g.snapshot().bossRollPlayerId,'d');setDie(2);g.roll('d','d');assert.equal(e('b').hp,57);
});
test('Words: boss roll starts at next living hero when previous victim dies, timeout rolls once',()=>{
 const {g,e,foe,bossTick,tick,setDie}=fixture();foe('boss','Палач');bossTick();e('a').hp=0;e('a').alive=false;
 bossTick();assert.equal(g.snapshot().bossRollPlayerId,'b');setDie(1);tick();assert.equal(e('c').hp,57);assert.equal(g.snapshot().bossRollPlayerId,null);
});
test('Words: actual turn sequence reaches boss roll and only previous target can roll',()=>{
 const {g,foe,tick,e}=fixture(2);foe('boss','Палач');
 for(let k=0;k<4;k++){
  const id=g.snapshot().activePlayerId!;assert.equal(g.snapshot().phase,'roll');g.pass(id,id);
  for(let n=0;n<12&&g.snapshot().phase==='enemy'&&!g.snapshot().bossRollPlayerId;n++)tick();
 }
 assert.equal(g.snapshot().bossRollPlayerId,'a');const before=e('b').hp;g.roll('a','a');assert.equal(e('b').hp,before-3);
});
