import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BattleSession} from '../src/battle.js';
import {ARTIFACTS_C,ARTIFACTS_D,ARTIFACTS_F} from '../src/artifacts.js';
import {defaultBalance,loadBalance,validateBalance} from '../src/balance.js';
import {facePower} from '../src/faceWords.js';
import type {CombatantSnapshot,PendingAction} from '@samopalka/shared';
const players=[{id:'a',heroId:'adept' as const},{id:'b',heroId:'warrior' as const},{id:'c',heroId:'healer' as const},{id:'d',heroId:'knight' as const}];
const game=()=>new BattleSession(players,()=>1000,()=>1,()=>0);
const entities=(g:BattleSession)=>(g as unknown as {combatants:Map<string,CombatantSnapshot>}).combatants;
const actor=(g:BattleSession,id='a')=>entities(g).get(id)!;
const grant=(g:BattleSession,row:number)=>g.debugGrantArtifact({playerId:'a',artifactId:`artifact-v4-${String(row).padStart(3,'0')}`,faceIndex:0});
function choose(g:BattleSession,row:number){grant(g,row);g.roll('a','a');g.choose('a',0,'a');}
function pick(g:BattleSession,id:string){assert.ok(g.snapshot().availableTargetIds.includes(id));g.target('a',id,'a');}
const action=(value:number,...words:string[]):PendingAction=>({kind:'strike',value,label:'',words});
test('§6/7/19 displayed side six keeps index zero, turn serial and strength survive snapshots',()=>{
 const g=game(),start=g.snapshot(),base=start.diceFaces!.a![0]!.value;
 const status=(mode:string)=>g.debugApplyStatus({id:'a',kind:'strength',amount:3,mode});
 status('add');
 assert.ok(g.snapshot().combatants.find(c=>c.id==='a')!.effects?.some(e=>e.kind==='strength'&&e.amount===3));
 assert.equal(g.snapshot().diceFaces!.a![0]!.value,base+3);
 status('clear');assert.equal(g.snapshot().diceFaces!.a![0]!.value,base);
 grant(g,352);assert.deepEqual(g.snapshot().rolls,null);
 g.roll('a','A');const state=g.snapshot();
 assert.equal(state.turnSerial,start.turnSerial);assert.ok(state.turnSerial);
 assert.deepEqual(state.rolls,[1,1]);assert.match(state.events.at(-1)!.text,/6, 6/);
 assert.equal(state.diceFaces!.a![0]!.value,6);
});

test('§20 live modifiers update snapshot descriptions without changing base power',()=>{
 for(const [row,label] of [[47,'Скорбь'],[66,'Энергия'],[87,'Кровожадность']] as const){
   const g=game(),a=actor(g),b=actor(g,'b');grant(g,row);a.mana=0;
   const face=()=>g.snapshot().diceFaces!.a![0]!;
   const original=face().value;
   if(row===47){b.hp=0;b.alive=false;}else if(row===66)a.mana=1;else b.hp--;
   assert.ok(face().note?.includes(label+' +1'));assert.equal(face().value,original);
   assert.equal(facePower(face(),a,b,[...entities(g).values()]),original+1);
 }
});

test('C1: modifier thresholds, pre-action values, all living wounded and deceased hero count',()=>{
 const g=game(),a=actor(g),b=actor(g,'b'),c=actor(g,'c');a.maxHp=10;a.hp=4;a.shield=3;a.mana=2;b.maxHp=10;b.hp=10;c.alive=false;c.hp=0;const table=[a,b,c];
 assert.equal(facePower(action(2,'сталь','упреждение'),a,b,table),10);
 assert.equal(facePower(action(2,'издыхание','милость'),a,b,table),4);
 b.hp=4;assert.equal(facePower(action(2,'издыхание','милость'),a,b,table),8);
 b.hp=5;assert.equal(facePower(action(2,'милость'),a,b,table),4); // 3.4.7 §14 includes exactly half HP.
 assert.equal(facePower(action(0,'энергия','кровожадность','скорбь'),a,b,table),5);
 assert.equal(facePower(action(2,'эго'),a,a,table),4);assert.equal(facePower(action(2,'эго'),a,b,table),2);
});
test('C1: Steel face strikes with own shield without consuming shield',()=>{const g=game(),a=actor(g),b=actor(g,'b');a.shield=3;b.hp=b.maxHp=20;choose(g,30);pick(g,'b');assert.equal(b.hp,16);assert.equal(a.shield,3);});
test('C1: preempt uses target HP before combined shield and healing',()=>{const g=game(),b=actor(g,'b');choose(g,34);pick(g,'b');assert.equal(b.shield,2);});
test('C1: energy mana, self shield and self dodge resolve without target',()=>{for(const [row,mana,shield] of [[66,4,0],[239,2,8]]){const g=game(),a=actor(g);a.mana=2;choose(g,row!);assert.equal(a.mana,mana);assert.equal(a.shield,shield);assert.notEqual(g.snapshot().phase,'target');}});
test('C1: all heroes affects only heroes; all wounded excludes full health and dead',()=>{const g=game();for(const c of entities(g).values())if(c.kind==='hero'){c.maxHp=20;c.hp=15;}choose(g,255);for(const c of entities(g).values())if(c.kind==='hero')assert.equal(c.hp,17);const h=game();const a=actor(h),b=actor(h,'b'),c=actor(h,'c');a.maxHp=20;a.hp=10;b.maxHp=b.hp=20;c.hp=0;c.alive=false;choose(h,42);assert.equal(a.hp,12);assert.equal(b.hp,20);assert.equal(c.hp,0);});
test('C1: stun compares HP before attack and heavy rejects distant targets',()=>{const g=game(),a=actor(g),b=actor(g,'b');a.maxHp=20;a.hp=5;b.maxHp=20;b.hp=6;choose(g,240);pick(g,'b');assert.equal(b.hp,2);assert.ok(!b.effects?.some(e=>e.kind==='stun'));const h=game();choose(h,97);assert.ok(!h.snapshot().availableTargetIds.includes('c'));const distant=[...entities(h).values()].find(x=>x.kind==='monster'&&x.ownerId==='c');if(distant)assert.ok(!h.snapshot().availableTargetIds.includes(distant.id));});
test('C1: regeneration and strengthening are applied to selected target',()=>{const g=game(),b=actor(g,'b');b.maxHp=20;b.hp=10;choose(g,188);pick(g,'b');assert.equal(b.hp,11);assert.equal(b.effects?.find(e=>e.kind==='regeneration')?.amount,1);const h=game();const before=h.snapshot().diceFaces!.b![0]!.value;choose(h,143);pick(h,'b');assert.equal(h.snapshot().diceFaces!.b![0]!.value,before+1);});
test('C: every admitted card goes through actual grant, choose and target path',()=>{for(const card of ARTIFACTS_C){
 const g=game();g.debugGrantArtifact({playerId:'a',artifactId:card.id,faceIndex:0});g.roll('a','a');let chosen=false;
 for(let i=0;i<30;i++){
  const state=g.snapshot();if(state.phase==='choose'&&!chosen){g.choose('a',0,'a');chosen=true;continue;}
  if(state.phase==='target'){const id=state.availableTargetIds[0];assert.ok(id,card.id);g.target('a',{targetId:id,scatterIds:(state.scatterCandidates?.[id]??[]).slice(0,2)},'a');continue;}
  break;
 }
 assert.notEqual(g.snapshot().phase,'target',card.id);assert.notEqual(g.snapshot().phase,'choose',card.id);assert.ok(g.snapshot().inventories!.a!.some(x=>x.id===card.id));
}});
test('C1: disk migration preserves B parameters and rejects incomplete C1 schema',()=>{const old=defaultBalance();for(const c of [...ARTIFACTS_C,...ARTIFACTS_D,...ARTIFACTS_F])delete old.artifacts[c.id];old.artifacts['artifact-v4-059']!.amount=8;old.revision=19;const b=loadBalance(old);assert.equal(b.revision,19);assert.equal(b.artifacts['artifact-v4-059']!.amount,8);for(const c of ARTIFACTS_C)assert.deepEqual(b.artifacts[c.id],defaultBalance().artifacts[c.id]);delete b.artifacts[ARTIFACTS_C[0]!.id];assert.throws(()=>loadBalance(b));assert.throws(()=>validateBalance(old));});

type Internal={harm:(c:CombatantSnapshot,n:number,label:string,opts?:{poison?:boolean})=>number;applyStartOfTurn:(c:CombatantSnapshot)=>void;expireCasterEffects:(id:string)=>void;prepareTurn:()=>void;cleanseSelected:(c:CombatantSnapshot,n:number,raw:unknown,label:string)=>void};
const internal=(g:BattleSession)=>g as unknown as Internal;
const finish=(g:BattleSession)=>{if(g.snapshot().phase==='spell')g.finishTurn('a','a');};
test('C: Fat increases capacity before healing and resets after death',()=>{const g=game(),b=actor(g,'b');b.hp=b.maxHp=10;choose(g,113);pick(g,'b');assert.equal(b.maxHp,12);assert.equal(b.hp,12);internal(g).harm(b,100,'test',{poison:true});assert.equal(b.alive,false);assert.equal(b.maxHp,10);});
test('C: self Fat, self heal and self shield apply in order',()=>{const g=game(),a=actor(g);a.hp=a.maxHp=10;choose(g,309);assert.equal(a.maxHp,15);assert.equal(a.hp,15);assert.equal(a.shield,5);});
test('C: pure execution excludes higher HP and ignores shield/dodge',()=>{const g=game(),b=actor(g,'b'),d=actor(g,'d');b.hp=3;b.shield=100;b.effects=[{kind:'dodge',amount:3}];d.hp=4;choose(g,78);assert.ok(g.snapshot().availableTargetIds.includes('b'));assert.ok(!g.snapshot().availableTargetIds.includes('d'));assert.throws(()=>g.target('a','d','a'));pick(g,'b');assert.equal(b.alive,false);assert.equal(b.hp,0);});
test('C: strike plus execution checks threshold after the strike',()=>{const g=game(),b=actor(g,'b');b.maxHp=20;b.hp=8;choose(g,293);pick(g,'b');assert.equal(b.alive,false);});
test('C: face immortality survives recipient turn and expires at source turn',()=>{const g=game(),b=actor(g,'b');choose(g,306);pick(g,'b');assert.ok(g.snapshot().combatants.find(c=>c.id==='b')!.effects?.some(e=>e.kind==='immortal'));internal(g).harm(b,100,'test');assert.equal(b.hp,1);internal(g).applyStartOfTurn(b);internal(g).expireCasterEffects('b');internal(g).harm(b,100,'test');assert.equal(b.hp,1);assert.equal(b.alive,true);internal(g).expireCasterEffects('a');assert.ok(!g.snapshot().combatants.find(c=>c.id==='b')!.effects?.some(e=>e.kind==='immortal'));internal(g).harm(b,100,'test');assert.equal(b.alive,false);});
test('C: resurrection supports edited target count and rejects incomplete selections atomically',()=>{const balance=defaultBalance();balance.artifacts['artifact-v4-324']!.faceValue=2;const g=new BattleSession(players,()=>1000,()=>1,()=>0,undefined,balance);for(const id of ['b','c']){const c=actor(g,id);c.hp=0;c.alive=false;}choose(g,324);assert.equal(g.snapshot().pendingAction?.reviveCount,2);assert.throws(()=>g.target('a','b','a'));assert.equal(actor(g,'b').alive,false);g.target('a',{targetId:'b',scatterIds:['c']},'a');assert.equal(actor(g,'b').hp,actor(g,'b').maxHp);assert.equal(actor(g,'c').hp,actor(g,'c').maxHp);});
test('C: scatter uses explicitly selected neighbors and rejects duplicates',()=>{const g=game();choose(g,316);const allowed=g.snapshot().scatterCandidates!.b!;assert.equal(allowed.length,2);assert.throws(()=>g.target('a',{targetId:'b',scatterIds:[allowed[0],allowed[0]]},'a'));assert.equal(actor(g,'b').shield,0);g.target('a',{targetId:'b',scatterIds:allowed},'a');for(const id of ['b',...allowed])assert.equal(actor(g,id).shield,1);});
test('C: §24 all monsters automatically affects enemies and boss only',()=>{
 const g=game(),b=actor(g,'b'),d=actor(g,'d');
 for(const c of entities(g).values())c.maxHp=c.hp=20;
 choose(g,292);
 assert.equal(g.snapshot().pendingAction,null);
 assert.throws(()=>g.target('a',{targetId:'boss',scatterIds:['boss']},'a'));
 assert.throws(()=>g.target('a',{targetId:'boss',scatterIds:['b']},'a'));
 assert.equal(b.hp,20);assert.equal(d.hp,20);
 for(const c of entities(g).values())if(c.kind==='monster'||c.kind==='boss')assert.equal(c.hp,18);
});
test('C: Finte mana applies at roll and again if chosen; same face on both dice triggers twice',()=>{const g=game(),a=actor(g);grant(g,65);g.debugSetRoll({first:1,second:2});assert.equal(a.mana,1);assert.equal(g.snapshot().phase,'choose');g.choose('a',0,'a');assert.equal(a.mana,2);const h=game();grant(h,65);h.roll('a','a');assert.equal(actor(h).mana,2);h.choose('a',0,'a');assert.equal(actor(h).mana,3);});
test('C: targeted Finte requests mandatory target, then returns to original choice; Growth counts each use',()=>{const g=game(),b=actor(g,'b');b.hp=b.maxHp=20;grant(g,300);g.debugSetRoll({first:1,second:2});assert.equal(g.snapshot().pendingAction?.automatic,'finte');assert.throws(()=>g.cancelChoice('a'));assert.throws(()=>g.finishTurn('a','a'));pick(g,'b');assert.equal(b.hp,17);assert.equal(g.snapshot().phase,'choose');assert.equal(g.snapshot().diceFaces!.a![0]!.value,4);g.choose('a',0,'a');pick(g,'b');assert.equal(b.hp,13);assert.equal(g.snapshot().diceFaces!.a![0]!.value,5);});
test('C: Rage repeats same face after kill and cannot be cancelled into another die',()=>{const g=game(),b=actor(g,'b'),d=actor(g,'d');b.hp=2;d.hp=d.maxHp=20;choose(g,81);pick(g,'b');assert.equal(b.alive,false);assert.equal(g.snapshot().pendingAction?.automatic,'rage');assert.throws(()=>g.cancelChoice('a'));pick(g,'d');assert.equal(d.hp,18);assert.notEqual(g.snapshot().phase,'target');});
test('C: Recharge blocks only the same face on next own turn and expires after it',()=>{const g=game();choose(g,270);finish(g);internal(g).prepareTurn();assert.ok(g.snapshot().diceFaces!.a![0]!.blocked);g.debugSetRoll({first:1,second:2});assert.throws(()=>g.choose('a',0,'a'));g.choose('a',1,'a');finish(g);internal(g).prepareTurn();assert.ok(!g.snapshot().diceFaces!.a![0]!.blocked);});
test('C: both rolled recharge faces cannot be chosen, resolve no die effect',()=>{const g=game();choose(g,270);finish(g);internal(g).prepareTurn();g.debugSetRoll({first:1,second:1});assert.notEqual(g.snapshot().phase,'choose');assert.notEqual(g.snapshot().phase,'target');});
test('C: cleansing removes exact face-local decay and recharge, not other faces',()=>{const g=game();choose(g,270);finish(g);internal(g).prepareTurn();g.debugApplyStatus({id:'a',kind:'decay',amount:3,faceIndex:2,mode:'add'});g.debugApplyStatus({id:'a',kind:'decay',amount:2,faceIndex:3,mode:'add'});const options=g.snapshot().cleanseOptions!.a!;assert.ok(options.some(e=>e.key==='recharge:0'));assert.ok(options.some(e=>e.key==='decay:2'));assert.throws(()=>internal(g).cleanseSelected(actor(g),2,{'recharge:0':1,'decay:4':1},'test'));internal(g).cleanseSelected(actor(g),2,{'recharge:0':1,'decay:2':1},'test');assert.ok(!g.snapshot().diceFaces!.a![0]!.blocked);assert.deepEqual(g.snapshot().cleanseOptions!.a!.map(e=>e.key),['decay:3']);});
test('C: Ego modifies cleansing budget, validates before applying shield or heal',()=>{const g=game(),a=actor(g);a.maxHp=20;a.hp=10;a.effects=[{kind:'poison',amount:5}];choose(g,308);assert.equal(g.snapshot().targetPowers!.a,4);assert.throws(()=>g.target('a',{targetId:'a',cleanseSelections:{a:{poison:2}}},'a'));assert.equal(a.hp,10);g.target('a',{targetId:'a',cleanseSelections:{a:{poison:4}}},'a');assert.equal(a.hp,13);assert.equal(a.shield,4);assert.equal(a.effects?.find(e=>e.kind==='poison')?.amount,1);});
test('C: each new face is in its existing tier reward pool and editable fields have exact defaults',()=>{
 for(let tier=1;tier<=5;tier++){
  const g=game(),state=g as unknown as {floor:number;rewardDeck:{id:string}[];rewardOffers:{id:string}[]};state.floor=tier;
  for(const c of entities(g).values())if(c.kind!=='hero'){c.alive=false;c.hp=0;}
  g.pass('a','a');g.finishCamp();const ids=new Set([...state.rewardDeck,...state.rewardOffers].map(c=>c.id));
  for(const c of ARTIFACTS_C.filter(x=>x.tier===tier)){assert.ok(ids.has(c.id),c.id);assert.ok(defaultBalance().artifacts[c.id]);}
 }
});
test('C: absorption adds one damage per actual spell cast on the floor',()=>{
 const g=game(),a=actor(g),monster=[...entities(g).values()].find(c=>c.kind==='monster')!;
 const i=g as unknown as {foeDefinitions:Map<string,import('../src/foes.js').FoeDefinition>;attackByEnemy:(c:CombatantSnapshot,t:CombatantSnapshot)=>void};
 const d=i.foeDefinitions.get(monster.id)!;i.foeDefinitions.set(monster.id,{...d,description:'"Удар, 1"\nПоглощение: +1 за заклинание.'});
 a.mana=20;g.castSpell('a','hero-adept-shield2','b');g.castSpell('a','hero-adept-shield2','b');a.hp=a.maxHp=20;a.shield=0;i.attackByEnemy(monster,a);assert.equal(a.hp,17);
});

// Follow the real roll -> choose -> enemy tick path; debug changes only the
// encounter setup, not the status itself. This catches regressions hidden by
// tests that insert an effect directly into a combatant.
import {FOES} from '../src/foes.js';
function statusEncounter(foeName:string){
 let now=1000;
 const g=new BattleSession([{id:'a',heroId:'warrior'},{id:'b',heroId:'knight'}],()=>now,()=>1,()=>0);
 const foe=FOES.find(f=>f.name===foeName)!;
 for(const id of ['a','b']){g.debugSetStat({id,field:'maxHp',value:30});g.debugSetStat({id,field:'hp',value:id==='a'?30:25});g.debugSetFace({playerId:id,index:0,word:'empty',value:0});}
 g.debugReplaceFoe({id:foe.boss?'boss':'monster:1:a',foeId:foe.id});
 const turn=(id:string)=>{g.roll(id,id);g.choose(id,0,id);if(g.snapshot().phase==='spell')g.finishTurn(id,id);};
 const tick=()=>{now+=2000;g.tick(()=>true,id=>id);};
 const hero=()=>g.snapshot().combatants.find(c=>c.id==='a')!;
 return {g,hero,turn,tick,foe};
}
for(const [name,kind,amount] of [['Крыса','poison',1],['Некромант','weakness',1],['Полуденница','sleep',1],['Труповозка','poison',1],['Тень','weakness',2]] as const){
 test(`C hotfix: ${name} applies ${kind} to hero via enemy tick and publishes it`,()=>{
  const {g,hero,turn,tick}=statusEncounter(name);
  turn('a');assert.equal(g.snapshot().phase,'enemy');tick();
  const effect=hero().effects?.find(e=>e.kind===kind);assert.equal(effect?.amount,amount);assert.equal(effect?.sourceId,'monster:1:a');
  assert.ok(g.snapshot().events.some(e=>e.visual?.targetId==='a'&&e.kind==='action'));
  if(name==='Труповозка')assert.equal(hero().effects?.find(e=>e.kind==='weakness')?.amount,1);
 });
}
test('C hotfix: poison remains visible on next own turn and ticks at turn end',()=>{
 const {g,hero,turn,tick}=statusEncounter('Крыса');
 turn('a');tick();tick();assert.equal(g.snapshot().activePlayerId,'b');turn('b');tick();tick();tick();
 assert.equal(g.snapshot().activePlayerId,'a');assert.equal(g.snapshot().phase,'roll');assert.equal(hero().effects?.find(e=>e.kind==='poison')?.amount,1);
 const hp=hero().hp;turn('a');assert.equal(hero().hp,hp-1);assert.equal(hero().effects?.find(e=>e.kind==='poison')?.amount,1);
});
test('C hotfix: paralysis from Death Knight boss is sent to strongest hero',()=>{
 const {g,hero,turn,tick}=statusEncounter('Рыцарь смерти');
 turn('a');tick();tick();turn('b');tick();tick();
 assert.equal(hero().effects?.find(e=>e.kind==='paralysis')?.amount,1);assert.equal(hero().effects?.find(e=>e.kind==='paralysis')?.sourceId,'boss');
});
test('C hotfix: legacy artifact and structured Finte both publish poison and weakness on hero targets',()=>{
 for(const id of ['art-053',ARTIFACTS_C.find(c=>c.face?.words?.includes('финт')&&c.face.words.includes('яд')&&c.face.words.includes('слабость'))!.id]){
  const g=game(),b=actor(g,'b');b.hp=b.maxHp=30;
  g.debugGrantArtifact({playerId:'a',artifactId:id,faceIndex:0});g.debugSetRoll({first:1,second:2});
  if(g.snapshot().phase==='choose')g.choose('a',0,'a');
  assert.equal(g.snapshot().phase,'target');g.target('a','b','a');
  const snapshot=g.snapshot().combatants.find(c=>c.id==='b')!;
  assert.equal(snapshot.effects?.find(e=>e.kind==='poison')?.amount,1,id);assert.equal(snapshot.effects?.find(e=>e.kind==='weakness')?.amount,1,id);
 }
});

test('confirmed Steel and Grief add one per shield or dead hero, not base N',()=>{const g=game(),a=actor(g),b=actor(g,'b'),c=actor(g,'c'),d=actor(g,'d');a.shield=3;c.alive=false;c.hp=0;d.alive=false;d.hp=0;assert.equal(facePower(action(1,'щит','сталь'),a,b,[a,b,c,d]),4);assert.equal(facePower(action(3,'сталь'),a,b,[a,b,c,d]),6);assert.equal(facePower(action(3,'скорбь'),a,b,[a,b,c,d]),5);assert.equal(a.shield,3);});
