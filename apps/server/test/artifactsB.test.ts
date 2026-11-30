import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import type {ArtifactCard,CombatantSnapshot} from '@samopalka/shared';
import {BattleSession} from '../src/battle.js';
import {BalanceStore,defaultBalance,loadBalance,validateBalance} from '../src/balance.js';
import {ARTIFACTS,ARTIFACTS_C,ARTIFACTS_D,ARTIFACTS_F} from '../src/artifacts.js';
import {ARTIFACT_ROWS} from '../src/balanceContent.js';
const ids=[29,59,96,128,165,269].map(n=>`artifact-v4-${String(n).padStart(3,'0')}`);
const players=[{id:'a',heroId:'adept' as const},{id:'b',heroId:'warrior' as const},{id:'c',heroId:'healer' as const},{id:'d',heroId:'knight' as const}];
function game(balance=defaultBalance()){return new BattleSession(players,()=>1000,()=>1,()=>0,undefined,balance);}
const intern=(g:BattleSession)=>g as unknown as {combatants:Map<string,CombatantSnapshot>;floor:number;rewardDeck:ArtifactCard[];rewardOffers:ArtifactCard[]};
const actor=(g:BattleSession,id='a')=>intern(g).combatants.get(id)!;
const grant=(g:BattleSession,n:number,faceIndex?:number)=>g.debugGrantArtifact({playerId:'a',artifactId:`artifact-v4-${String(n).padStart(3,'0')}`,faceIndex});
const card=(n:number)=>ARTIFACTS.find(c=>c.id===`artifact-v4-${String(n).padStart(3,'0')}`)!;

test('Artifacts B: all three ranged taunt faces grant printed self-shield, transfer distant monster and reject boss/heroes',()=>{
 for(const [row,power] of [[29,2],[96,3],[165,4]] as const){
  const g=game();const distant=[...intern(g).combatants.values()].find(c=>c.kind==='monster'&&c.ownerId==='c')!;assert.ok(distant);
  assert.throws(()=>grant(g,row),/грань/);grant(g,row,0);assert.equal(g.snapshot().diceFaces!.a![0]!.value,power);
  g.roll('a','a');g.choose('a',0,'a');const targets=g.snapshot().availableTargetIds;assert.ok(targets.includes(distant.id));assert.ok(!targets.includes('boss'));assert.ok(!targets.includes('b'));
  assert.throws(()=>g.target('a','boss','a'));assert.equal(actor(g).shield,0);g.target('a',distant.id,'a');assert.equal(distant.ownerId,'a');assert.equal(actor(g).shield,power);
 }
});
test('Artifacts B: self shield works when no living monsters can be taunted (boss only)',()=>{
 const g=game();grant(g,29,0);for(const c of intern(g).combatants.values())if(c.kind==='monster'){c.alive=false;c.hp=0;}
 g.roll('a','a');g.choose('a',0,'a');assert.equal(actor(g).shield,2);assert.notEqual(g.snapshot().phase,'target');
});
test('Artifacts B: empty mana relics grant capacity only and stack; extra mana survives turn',()=>{
 const g=game();actor(g).mana=1;const max=actor(g).maxMana;grant(g,59);grant(g,128);assert.equal(actor(g).mana,1);assert.equal(actor(g).maxMana,max+3);actor(g).mana=max+3;g.pass('a','a');if(g.snapshot().phase==='spell')g.finishTurn('a','a');assert.equal(actor(g).mana,max+3);
});
test('Artifacts B: combined relic increases current and maximum HP, not current mana',()=>{
 const g=game();const a=actor(g);a.hp=2;a.mana=1;const maxHp=a.maxHp,maxMana=a.maxMana;grant(g,269);assert.equal(a.hp,4);assert.equal(a.maxHp,maxHp+2);assert.equal(a.mana,1);assert.equal(a.maxMana,maxMana+2);
});
test('Artifacts B: edited face and independent HP/mana values enter battle snapshot and do not mutate old session',()=>{
 const b=defaultBalance();const old=game(b);b.artifacts[card(29).id]!.faceValue=5;b.artifacts[card(59).id]!.amount=4;b.artifacts[card(269).id]!.amount=3;b.artifacts[card(269).id]!.manaAmount=7;validateBalance(b);
 const g=game(b);const a=actor(g);const hp=a.hp,mana=a.maxMana;grant(g,29,0);grant(g,59);grant(g,269);assert.equal(a.hp,hp+3);assert.equal(a.maxHp,hp+3);assert.equal(a.maxMana,mana+11);assert.equal(a.mana,0);assert.match(g.snapshot().diceFaces!.a![0]!.label,/5/);
 grant(old,29,0);grant(old,59);assert.equal(old.snapshot().diceFaces!.a![0]!.value,2);assert.equal(actor(old).maxMana,mana+1);
 assert.deepEqual(ARTIFACT_ROWS.find(x=>x.id===card(269).id)!.fields.map(f=>f.key),['amount','manaAmount']);
});
test('Artifacts B: all six cards enter normal tier rewards and can be claimed, persisting into next floor',()=>{
 for(const row of [29,59,96,128,165,269]){
  const g=game(),i=intern(g),c=card(row);i.floor=c.tier;for(const e of i.combatants.values())if(e.kind!=='hero'){e.alive=false;e.hp=0;}g.pass('a','a');g.finishCamp();
  const pool=[...i.rewardOffers,...i.rewardDeck];const offer=pool.find(x=>x.id===c.id)!;assert.ok(offer,`missing ${row}`);assert.ok(pool.every(x=>x.tier===c.tier));
  // Move an actual generated deck card into the offer window, without creating a synthetic card.
  if(!i.rewardOffers.includes(offer)){i.rewardDeck=i.rewardDeck.filter(x=>x.id!==offer.id);i.rewardDeck.push(i.rewardOffers.pop()!);i.rewardOffers.push(offer);}
  const picker=g.snapshot().rewardDraft!.playerId!;const p=actor(g,picker),maxMana=p.maxMana,maxHp=p.maxHp;g.claimReward(picker,c.id,c.kind==='face'?0:undefined);
  while(!g.snapshot().rewardDraft!.completed)g.claimReward(g.snapshot().rewardDraft!.playerId!,'maxhp');g.continueFloor();assert.equal(g.snapshot().floor,c.tier+1);assert.ok(g.snapshot().inventories![picker]!.some(x=>x.id===c.id));
  if(c.kind==='face')assert.equal(g.snapshot().diceFaces![picker]![0]!.value,c.face!.value);if(c.kind==='maxmana')assert.equal(p.maxMana,maxMana+c.amount!);if(c.kind==='hpmaxmana'){assert.equal(p.maxHp,maxHp+c.amount!);assert.equal(p.maxMana,maxMana+c.manaAmount!);}
 }
});
test('Artifacts B: legacy 157-card disk balance migrates, keeps old settings/revision, saves and reloads with backup',()=>{
 const old=defaultBalance();for(const id of [...ids,...ARTIFACTS_C.map(c=>c.id),...ARTIFACTS_D.map(c=>c.id),...ARTIFACTS_F.map(c=>c.id)])delete old.artifacts[id];old.revision=12;old.artifacts['art-013']!.faceValue=9;old.heroes.adept.hp=35;old.spells['hero-adept-shield2']!.cost=5;old.effects.poison!.factor=2;
 const dir=mkdtempSync(join(tmpdir(),'artifacts-b-'));try{const file=join(dir,'balance.json');const raw=JSON.stringify(old);writeFileSync(file,raw);const store=new BalanceStore(file),b=store.snapshot();assert.equal(b.revision,12);assert.equal(b.artifacts['art-013']!.faceValue,9);assert.equal(b.heroes.adept.hp,35);assert.equal(b.spells['hero-adept-shield2']!.cost,5);assert.equal(b.effects.poison!.factor,2);for(const id of ids)assert.deepEqual(b.artifacts[id],defaultBalance().artifacts[id]);assert.equal(readFileSync(file,'utf8'),raw);assert.throws(()=>store.save(old));b.artifacts[card(269).id]!.manaAmount=8;const saved=store.save(b);assert.equal(saved.revision,13);assert.deepEqual(new BalanceStore(file).snapshot(),saved);assert.equal(readFileSync(file+'.bak','utf8'),raw);}finally{rmSync(dir,{recursive:true,force:true});}
});
test('Artifacts B: migration rejects corrupt legacy rows, unknown rows and incomplete current balances',()=>{
 const old=defaultBalance();for(const id of [...ids,...ARTIFACTS_C.map(c=>c.id),...ARTIFACTS_D.map(c=>c.id),...ARTIFACTS_F.map(c=>c.id)])delete old.artifacts[id];const missing=structuredClone(old);delete missing.artifacts['art-013'];assert.throws(()=>loadBalance(missing));const extra=structuredClone(old);extra.artifacts.extra={amount:1};assert.throws(()=>loadBalance(extra));const invalid=structuredClone(old);invalid.artifacts['art-013']!.faceValue=-1;assert.throws(()=>loadBalance(invalid));const partial=defaultBalance();delete partial.artifacts[ids[0]!];assert.throws(()=>loadBalance(partial));
});
