import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import type {ArtifactCard,CombatantSnapshot} from '@samopalka/shared';
import {BattleSession} from '../src/battle.js';
import {RoomManager} from '../src/rooms.js';
import {BalanceStore,balanceCatalogue,defaultBalance,loadBalance} from '../src/balance.js';
import {effectiveArtifacts,effectiveSpells} from '../src/balanceContent.js';
import {ARTIFACTS_C,ARTIFACTS_D,ARTIFACTS_F} from '../src/artifacts.js';
import {ARTIFACT_SPELLS} from '../src/spells.js';
const players=[{id:'a',heroId:'adept' as const},{id:'b',heroId:'warrior' as const},{id:'c',heroId:'healer' as const},{id:'d',heroId:'knight' as const}];
type Internal={combatants:Map<string,CombatantSnapshot>;floor:number;rewardDeck:ArtifactCard[];rewardOffers:ArtifactCard[];faceImmortal:Set<string>};
const inside=(g:BattleSession)=>g as unknown as Internal;
const actor=(g:BattleSession,id='a')=>inside(g).combatants.get(id)!;
const game=(b=defaultBalance(),pick:(n:number)=>number=()=>0)=>new BattleSession(players,()=>1000,()=>1,pick,undefined,b);
const base=defaultBalance();
const cards=effectiveArtifacts(base);
function camp(g:BattleSession,tier:number){inside(g).floor=tier;for(const c of inside(g).combatants.values())if(c.kind!=='hero'){c.alive=false;c.hp=0;}g.pass('a','a');assert.equal(g.snapshot().phase,'rest');g.finishCamp();}
function pickCard(card:ArtifactCard,b=defaultBalance()){
 let next=0,now=1000;const g=new BattleSession(players,()=>now,()=>1,n=>{const idx=next;next=0;return idx<n?idx:0;},undefined,b);
 const deck=g.debugArtifacts().filter(c=>c.tier===card.tier);next=deck.findIndex(c=>c.id===card.id);assert.ok(next>=0);
 camp(g,card.tier);const draft=g.snapshot().rewardDraft!;assert.equal(draft.offers[0]!.id,card.id);
 const owner=draft.playerId!;const face=card.kind==='face'||card.kind==='doubleface';
 g.claimReward(owner,card.id,face?0:undefined);
 assert.ok(!g.snapshot().rewardDraft!.offers.some(c=>c.id===card.id),'picked card still offered');
 while(!g.snapshot().rewardDraft!.completed)g.claimReward(g.snapshot().rewardDraft!.playerId!,'maxhp');
 g.continueFloor();assert.equal(g.snapshot().floor,card.tier+1);
 const item=g.snapshot().inventories![owner]!.find(c=>c.id===card.id);assert.ok(item,card.id);assert.equal(item.kind,card.kind);
 return {g,owner,item,reachOwner(){
  for(const x of inside(g).combatants.values())if(x.kind==='hero'){x.hp=x.maxHp=500;}
  for(let n=0;n<200;n++){
   const state=g.snapshot();if(state.phase==='roll'&&state.activePlayerId===owner)return;
   if(state.phase==='enemy'){now=state.deadlineAt!+1;g.tick(()=>true,id=>id);}
   else if(state.activePlayerId&&['roll','choose','target','spell'].includes(state.phase))g.pass(state.activePlayerId,state.activePlayerId);
   else throw new Error('Unexpected phase '+state.phase);
  }
  throw new Error('Owner did not get a turn');
 }};
}
test('E: all 350 IDs agree between admin catalogue, balance, debug export and tier deck; includes all magic',()=>{
 const expected=cards.map(c=>c.id).sort(),catalogue=balanceCatalogue();assert.equal(expected.length,350);assert.equal(new Set(expected).size,350);
 assert.deepEqual(catalogue.content.artifacts.map(c=>c.id).sort(),expected);assert.deepEqual(Object.keys(catalogue.defaults.artifacts).sort(),expected);assert.deepEqual(game().debugArtifacts().map(c=>c.id).sort(),expected);
 for(let tier=1;tier<=5;tier++){const g=game();camp(g,tier);const pool=[...inside(g).rewardOffers,...inside(g).rewardDeck];assert.equal(new Set(pool.map(c=>c.id)).size,pool.length);assert.deepEqual(pool.map(c=>c.id).sort(),cards.filter(c=>c.tier===tier).map(c=>c.id).sort());}
 assert.equal(cards.filter(c=>c.kind==='spell'||c.kind==='spellpassive').length,60);
});
for(let tier=1;tier<=5;tier++)test(`E: every tier ${tier} card can be drafted, claimed, and retained on the next floor`,()=>{
 for(const c of cards.filter(c=>c.tier===tier)){
  const {g,owner,item}=pickCard(c);if(c.kind==='face')assert.equal(item.faceIndex,0,c.id);
  if(c.kind==='spell')assert.deepEqual(g.snapshot().spells![owner]!.filter(s=>s.artifactId===c.id).map(s=>s.id).sort(),ARTIFACT_SPELLS.filter(s=>s.artifactId===c.id).map(s=>s.id).sort(),c.id);
 }
});
test('E: claimed spell uses edited cost and strength in the next fight, not debug grant',()=>{
 const card=cards.find(c=>c.id==='spellcard-009')!;const b=defaultBalance();b.spells['spell-spellcard-009']!.cost=3;b.spells['spell-spellcard-009']!.part0=5;
 const {g,owner,reachOwner}=pickCard(card,b);reachOwner();const hero=actor(g,owner);hero.hp=1;hero.maxHp=15;hero.mana=3;
 const current=g.activePlayer()!;assert.equal(current,owner);g.castSpell(owner,'spell-spellcard-009');assert.equal(hero.hp,6);assert.equal(hero.mana,0);
});
test('E: claimed magic passive reacts to a spell in the next fight',()=>{
 const card=cards.find(c=>c.id==='spellpassive-026')!;const {g,owner,reachOwner}=pickCard(card);reachOwner();const hero=actor(g,owner);hero.hp=1;hero.maxHp=15;hero.mana=5;
 g.castSpell(owner,'hero-adept-shield2',owner);assert.equal(hero.hp,1+(base.artifacts[card.id]!.amount??0));
});
test('E: each Scatter spell publishes eligible neighbors; selection validated before any mana or effects change',()=>{
 for(const def of ARTIFACT_SPELLS.filter(s=>s.scatter)){
  const g=game();g.debugGrantArtifact({playerId:'a',artifactId:def.artifactId!});actor(g).mana=20;
  for(const x of inside(g).combatants.values()){x.hp=10;x.maxHp=20;}
  const opt=g.snapshot().spells!.a!.find(s=>s.id===def.id)!;
  const target='b',candidates=opt.scatterCandidates![target]!;
  assert.ok(opt.targets.includes(target));assert.ok(opt.scatterAutomatic!.includes(target));
  // §8 strike cannot hit its own caster. Hero neighbors are automatic without summons.
  assert.deepEqual(candidates,def.parts.some(p=>p.word==='strike')?['c']:['a','c']);
  const before=g.snapshot().combatants;
  for(const invalid of [[candidates[0],candidates[0]],[target,candidates[0]],['d']])
    assert.throws(()=>g.castSpell('a',def.id,target,false,undefined,invalid),/Разброса/);
  assert.deepEqual(g.snapshot().combatants,before);
  g.castSpell('a',def.id,target);assert.equal(actor(g).mana,20-opt.cost);
  for(const id of [target,...candidates])assert.ok(g.snapshot().events.some(e=>e.visual?.type==='spell'&&e.visual.targetId===id),`${def.id}: ${id}`);
 }
});
test('E: select non-default monster neighbors; only chosen targets get both parts of Scatter spell',()=>{
 const g=game();g.debugGrantArtifact({playerId:'a',artifactId:'spellcard-336'});actor(g).mana=20;
 for(const x of inside(g).combatants.values())if(x.kind!=='hero'){x.hp=x.maxHp=10;x.shield=0;x.effects=[];}
 const own=actor(g,'monster:1:a');own.hp=0;own.alive=false;
 const opt=g.snapshot().spells!.a!.find(s=>s.id==='spell-spellcard-336')!;const center=opt.targets.find(id=>(opt.scatterCandidates?.[id]?.length??0)>=3)!;assert.ok(center);
 const candidates=opt.scatterCandidates![center]!,chosen=candidates.slice(-2);g.castSpell('a',opt.id,center,false,undefined,chosen);
 for(const id of [center,...chosen]){assert.equal(actor(g,id).hp,9);assert.equal(actor(g,id).effects?.find(e=>e.kind==='poison')?.amount,1);}
 assert.equal(actor(g,candidates[0]!).hp,10);assert.ok(!actor(g,candidates[0]!).effects?.some(e=>e.kind==='poison'));
});
test('E: execution through spell respects HP threshold and ignores shields and immortality like a face',()=>{
 const g=game();g.debugGrantArtifact({playerId:'a',artifactId:'spellcard-127'});actor(g).mana=20;
 const target=actor(g,'monster:1:a');target.hp=5;target.maxHp=10;target.shield=100;inside(g).faceImmortal.add(target.id);
 assert.throws(()=>g.castSpell('a','spell-spellcard-127',target.id),/цель/);assert.equal(actor(g).mana,20);target.hp=4;
 g.castSpell('a','spell-spellcard-127',target.id);assert.equal(target.alive,false);assert.equal(target.hp,0);assert.equal(actor(g).mana,17);
});
test('E: old 157/163/279 card balances preserve every old numeric setting, new defaults and revision on disk',()=>{
 const oldIds=[29,59,96,128,165,269].map(n=>`artifact-v4-${String(n).padStart(3,'0')}`),cIds=ARTIFACTS_C.map(c=>c.id),dIds=ARTIFACTS_D.map(c=>c.id),fIds=ARTIFACTS_F.map(c=>c.id);
 for(const missing of [fIds,[...dIds,...fIds],[...dIds,...cIds,...fIds],[...dIds,...cIds,...oldIds,...fIds]]){
  const old=defaultBalance();old.revision=23;old.heroes.adept.hp=42;old.spells['spell-spellcard-009']!.cost=7;old.effects.poison!.factor=3;old.artifacts['art-013']!.faceValue=9;
  for(const id of missing)delete old.artifacts[id];const dir=mkdtempSync(join(tmpdir(),'artifacts-e-'));try{const file=join(dir,'balance.json'),raw=JSON.stringify(old);writeFileSync(file,raw);const store=new BalanceStore(file),b=store.snapshot();assert.equal(Object.keys(b.artifacts).length,350);for(const [id,value] of Object.entries(old.artifacts))assert.deepEqual(b.artifacts[id],value,id);for(const id of missing)assert.deepEqual(b.artifacts[id],base.artifacts[id],id);assert.deepEqual(b.heroes,old.heroes);assert.deepEqual(b.spells,old.spells);assert.deepEqual(b.effects,old.effects);assert.equal(readFileSync(file,'utf8'),raw);const saved=store.save(b);assert.equal(saved.revision,24);assert.deepEqual(new BalanceStore(file).snapshot(),saved);assert.equal(readFileSync(file+'.bak','utf8'),raw);assert.deepEqual(loadBalance(old),b);}finally{rmSync(dir,{recursive:true,force:true});}
 }
});
test('E: room debug catalogue includes all cards, host-only grants and started game balance remains isolated',()=>{
 let b=defaultBalance();const m=new RoomManager(()=>{},()=>1000,undefined,true,()=>b);
 function room(prefix:string){const h=prefix+'h',guest=prefix+'g';const {code,playerId}=m.create({nickname:'Host',name:'Artifact integration',maxPlayers:2,token:prefix+'abcdefghijklmnop'},h);m.join({code,nickname:'Guest',token:prefix+'qrstuvwxyzabcdef'},guest);m.chooseHero(h,'adept');m.chooseHero(guest,'warrior');m.setReady(h,true);m.setReady(guest,true);m.start(h);return{h,guest,code,playerId};}
 const first=room('x');assert.equal(m.snapshot(first.code)!.debug!.artifacts.length,350);
 b=structuredClone(b);b.artifacts['artifact-v4-059']!.amount=6;b.spells['spell-spellcard-009']!.cost=8;
 const second=room('y');for(const r of [first,second]){
  const input={playerId:r.playerId,artifactId:'artifact-v4-059'};assert.throws(()=>m.debugAction(r.guest,'debug:artifact',input));m.debugAction(r.h,'debug:artifact',input);m.debugAction(r.h,'debug:artifact',{playerId:r.playerId,artifactId:'spellcard-009'});
  const state=m.snapshot(r.code)!.game!,hero=state.combatants.find(c=>c.id===r.playerId)!;assert.equal(hero.maxMana,3+(r===first?1:6));assert.equal(state.spells![r.playerId]!.find(s=>s.id==='spell-spellcard-009')!.cost,r===first?1:8);
 }
});
