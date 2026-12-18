import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import type {CombatantSnapshot} from '@samopalka/shared';
import {BalanceStore,defaultBalance,loadBalance,validateBalance} from '../src/balance.js';
import {ARTIFACT_ROWS,SPELL_ROWS,effectiveArtifacts,effectiveSpells} from '../src/balanceContent.js';
import {ARTIFACTS_C,ARTIFACTS_D,ARTIFACTS_F} from '../src/artifacts.js';
import {BattleSession} from '../src/battle.js';
import {RoomManager} from '../src/rooms.js';
import * as React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

const mana='artifact-v4-077',free='spellpassive-278',heal='spell-spellcard-009';
function fixture(balance=defaultBalance()){
  let now=1000;
  const g=new BattleSession([{id:'a',heroId:'adept'},{id:'b',heroId:'warrior'}],()=>now,()=>1,()=>0,undefined,balance);
  const core=g as unknown as {combatants:Map<string,CombatantSnapshot>;harm(c:CombatantSnapshot,n:number,label:string):void};
  const actor=(id='a')=>core.combatants.get(id)!;
  const grant=(artifactId:string,playerId='a')=>{
    g.debugGrantArtifact({artifactId,playerId});
    return g.snapshot().inventories![playerId]!.at(-1)!.instanceId;
  };
  const item=(instance:string,id='a')=>g.snapshot().inventories![id]!.find(i=>i.instanceId===instance)!;
  const spell=(id=heal)=>g.snapshot().spells!.a!.find(s=>s.id===id)!;
  const pass=()=>{
    const id=g.activePlayer()!;
    g.pass(id,id);
    for(let i=0;i<20&&g.snapshot().phase==='enemy';i++){
      now=g.snapshot().deadlineAt!+1;g.tick(()=>true,x=>x);
    }
  };
  return {g,core,actor,grant,item,spell,pass};
}

test('4.6A: only 16 consumables, two automatic items and seven spells have limits',()=>{
  const b=defaultBalance();
  const ids=ARTIFACT_ROWS.filter(r=>r.fields.some(f=>f.key==='uses')).map(r=>r.id).sort();
  const consumables=effectiveArtifacts(b).filter(a=>a.kind==='consumable');
  assert.equal(consumables.length,16);
  assert.equal(ARTIFACT_ROWS.filter(r=>r.fields.length).length,273);
  assert.deepEqual(ids,[...consumables.map(a=>a.id),free,'artifact-v4-348'].sort());
  assert.deepEqual(SPELL_ROWS.filter(r=>r.fields.some(f=>f.key==='usesPerTurn')).map(r=>r.id).sort(),
    ['009','010','011','025','040','054','094'].map(n=>'spell-spellcard-'+n));
  for(const row of [...ARTIFACT_ROWS,...SPELL_ROWS])for(const f of row.fields){
    if(f.key==='uses'||f.key==='usesPerTurn')assert.deepEqual([f.value,f.min,f.max],[1,1,10]);
  }
  for(const invalid of [0,-1,11,1.5,'2',null,Infinity]){
    const bad=defaultBalance();
    (bad.artifacts[mana] as Record<string,unknown>).uses=invalid;
    assert.throws(()=>validateBalance(bad));
    (bad.spells[heal] as Record<string,unknown>).usesPerTurn=invalid;
    bad.artifacts[mana]!.uses=1;
    assert.throws(()=>validateBalance(bad));
  }
  b.artifacts['artifact-v4-139']!.uses=2;assert.throws(()=>validateBalance(b));
});

test('4.6A: old disk schema migrates, strict PUT rejects missing limits, save/reload/reset and session isolation',t=>{
  const dir=mkdtempSync(join(tmpdir(),'usage-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=join(dir,'balance.json'),old=defaultBalance();
  old.revision=7;old.artifacts[mana]!.amount=8;old.spells[heal]!.cost=2;
  for(const row of Object.values(old.artifacts))delete row.uses;
  for(const row of Object.values(old.spells))delete row.usesPerTurn;
  assert.throws(()=>validateBalance(old));
  writeFileSync(file,JSON.stringify(old));
  const store=new BalanceStore(file),b=store.snapshot(),before=fixture(b);
  assert.equal(b.revision,7);assert.equal(b.artifacts[mana]!.amount,8);assert.equal(b.spells[heal]!.cost,2);
  b.artifacts[mana]!.uses=3;b.spells[heal]!.usesPerTurn=4;
  store.save(b);
  const after=fixture(new BalanceStore(file).snapshot());
  for(const [f,n,k] of [[before,1,1],[after,3,4]] as const){
    f.grant('spellcard-009');assert.equal(f.spell().remainingUses,k);
    assert.equal(f.item(f.grant(mana)).remainingUses,n);
  }
  const reset=defaultBalance();reset.revision=8;
  assert.equal(store.save(reset).artifacts[mana]!.uses,1);
  delete b.artifacts[mana]!.uses;assert.throws(()=>loadBalance(b));
});

test('4.6A: one use by default, repeated uses and independent copies disappear only at zero',()=>{
  for(const uses of [1,3]){
    const b=defaultBalance();b.artifacts[mana]!.uses=uses;
    const {g,grant,item,actor}=fixture(b),id=grant(mana),other=grant(mana);
    for(let i=1;i<=uses;i++){
      g.useArtifact('a',id);
      assert.equal(actor().mana,5*i);
      assert.equal(item(id).remainingUses,uses-i);
      assert.equal(item(id).spent,i===uses);
      assert.equal(g.snapshot().artifactActions!.a!.some(x=>x.instanceId===id&&x.available),i<uses);
      assert.equal(item(other).remainingUses,uses);
    }
    assert.throws(()=>g.useArtifact('a',id));assert.equal(actor().mana,5*uses);
  }
});

test('4.6A: rejected target, invalid face and cancelled selection do not spend a charge',()=>{
  const b=defaultBalance();
  for(const n of [284,213,353])b.artifacts['artifact-v4-'+n]!.uses=2;
  const {g,grant,item,actor}=fixture(b);
  const id=grant('artifact-v4-284'),face=grant('artifact-v4-213'),revive=grant('artifact-v4-353');
  assert.throws(()=>g.useArtifact('a',{instanceId:id,targetId:'a'}));
  assert.throws(()=>g.useArtifact('a',{instanceId:face,faceIndex:6}));
  assert.throws(()=>g.useArtifact('a',{instanceId:revive,targetId:'b'}));
  for(const x of [id,face,revive])assert.equal(item(x).remainingUses,2);
  g.useArtifact('a',{instanceId:id,targetId:'monster:1:a'});assert.equal(item(id).remainingUses,1);
  actor('b').alive=false;actor('b').hp=0;
  g.useArtifact('a',{instanceId:revive,targetId:'b'});assert.equal(item(revive).remainingUses,1);
  assert.throws(()=>g.useArtifact('a',{instanceId:revive,targetId:'b'}));assert.equal(item(revive).remainingUses,1);
  g.useArtifact('a',{instanceId:face,faceIndex:0});assert.equal(item(face).remainingUses,1);
  assert.throws(()=>g.useArtifact('a',{instanceId:face,faceIndex:0}));assert.equal(item(face).remainingUses,1);
});

test('4.6A: partial cleansing validates before spending and preserves a second activation',()=>{
  const b=defaultBalance();b.artifacts['artifact-v4-146']!.uses=2;
  const {g,grant,item,actor}=fixture(b);
  const instanceId=grant('artifact-v4-146');
  actor().effects=[{kind:'poison',amount:22},{kind:'weakness',amount:3}];
  assert.throws(()=>g.useArtifact('a',{instanceId,cleanseSelections:{poison:21}}));
  assert.equal(item(instanceId).remainingUses,2);
  g.useArtifact('a',{instanceId,cleanseSelections:{poison:18,weakness:2}});
  assert.equal(item(instanceId).remainingUses,1);
  g.useArtifact('a',instanceId);assert.equal(item(instanceId).spent,true);
  assert.equal(actor().effects!.length,0);
});

test('4.6A: free cast after a pause has priority, last available cast closes post-dice phase',()=>{
  const b=defaultBalance();b.artifacts[free]!.uses=2;b.spells[heal]!.usesPerTurn=2;
  const {g,grant,item,spell,pass,actor}=fixture(b);
  grant('spellpassive-346');pass();pass();
  const token=grant(free);grant('spellcard-009');
  actor().mana=0;
  g.castSpell('a',heal,undefined,true);assert.equal(item(token).remainingUses,2);
  g.castSpell('a',heal,undefined,true);assert.equal(item(token).remainingUses,1);
  assert.throws(()=>g.castSpell('a',heal,undefined,true),/лимит/);
  assert.equal(spell().remainingUses,0);assert.equal(item(token).remainingUses,1);
  g.debugSetRoll({first:5,second:5});g.choose('a',0,'a');
  assert.equal(g.snapshot().phase,'spell');
  g.castSpell('a','hero-adept-shield2','a',true);
  assert.equal(item(token).spent,true);assert.equal(g.snapshot().phase,'enemy');
});

test('4.6A: self revival consumes one per death, summons one ally per activation',()=>{
  const b=defaultBalance();b.artifacts['artifact-v4-348']!.uses=2;b.artifacts['artifact-v4-145']!.uses=2;
  const {g,core,grant,item,actor}=fixture(b);
  const revive=grant('artifact-v4-348');
  for(const left of [1,0]){
    core.harm(actor(),100,'test');assert.equal(actor().hp,actor().maxHp);assert.equal(item(revive).remainingUses,left);
  }
  const summon=grant('artifact-v4-145');
  for(let i=1;i<=2;i++){
    g.useArtifact('a',summon);
    assert.equal(g.snapshot().combatants.filter(c=>c.kind==='ally').length,i);
    assert.equal(item(summon).remainingUses,2-i);
  }
  assert.throws(()=>g.useArtifact('a',summon));
});

test('4.6A: cast limit resets on next turn and charges survive camp and floor change',()=>{
  const b=defaultBalance();b.artifacts[mana]!.uses=3;b.spells[heal]!.usesPerTurn=2;
  const {g,core,grant,item,actor,spell,pass}=fixture(b);
  const id=grant(mana);grant('spellcard-009');g.useArtifact('a',id);
  for(const left of [1,0]){
    g.castSpell('a',heal);assert.equal(spell().remainingUses,left);assert.equal(spell().available,left>0);
  }
  assert.throws(()=>g.castSpell('a',heal),/лимит/);assert.equal(actor().mana,3);
  pass();pass();assert.equal(g.activePlayer(),'a');assert.equal(spell().remainingUses,2);
  for(const c of core.combatants.values())if(c.kind!=='hero'){c.hp=0;c.alive=false;}
  g.pass('a','a');g.finishCamp();
  while(g.snapshot().rewardDraft?.playerId)g.claimReward(g.snapshot().rewardDraft!.playerId!,'maxhp');
  g.continueFloor();assert.equal(g.snapshot().floor,2);assert.equal(item(id).remainingUses,2);
  g.useArtifact('a',id);assert.equal(item(id).remainingUses,1);
});

test('4.6A: mandatory strike blocks spending, preserves other player defense and does not count as a spell',()=>{
  const b=defaultBalance();b.artifacts[free]!.uses=2;b.spells[heal]!.usesPerTurn=2;b.artifacts['artifact-v4-285']!.uses=2;
  const {g,grant,item,spell}=fixture(b);
  const token=grant(free),defense=grant('artifact-v4-285','b'),ordinary=grant(mana);
  grant('spellpassive-138');grant('spellcard-009');
  assert.throws(()=>g.castSpell('a','hero-adept-shield2','missing',true));assert.equal(item(token).remainingUses,2);
  for(const left of [1,0]){
    g.castSpell('a',heal,undefined,true);
    assert.throws(()=>g.castSpell('a',heal,undefined,true));
    assert.throws(()=>g.useArtifact('a',ordinary));assert.equal(item(ordinary).remainingUses,1);
    assert.throws(()=>g.castSpell('a','spell-react-138','a'));
    if(left===1)g.useArtifact('b',defense);
    assert.equal(item(defense,'b').remainingUses,1);
    g.castSpell('a','spell-react-138','monster:1:a');
    assert.equal(item(token).remainingUses,left);assert.equal(spell().remainingUses,left);
  }
  assert.equal(g.snapshot().spellFree!.a,false);
});

test('4.6A: reconnect restores inventory and turn budget, stale commands cannot spend twice',()=>{
  const b=defaultBalance();b.artifacts[mana]!.uses=3;b.spells[heal]!.usesPerTurn=2;
  const m=new RoomManager(()=>{},()=>1000,undefined,true,()=>b,()=>0);
  const host={nickname:'Host',token:'abcdefghijklmnop1'};
  const {code,playerId}=m.create({...host,name:'Usage',maxPlayers:2},'h');
  m.join({code,nickname:'Guest',token:'abcdefghijklmnop2'},'g');
  m.chooseHero('h','adept');m.chooseHero('g','warrior');m.setReady('h',true);m.setReady('g',true);m.start('h');
  for(const artifactId of [mana,'spellcard-009'])m.debugAction('h','debug:artifact',{playerId,artifactId});
  const view=()=>m.snapshot(code)!.game!;
  const token=(socket='h')=>m.forSocket(m.snapshot(code)!,socket).game!.useTokens![playerId]!;
  const item=()=>view().inventories![playerId]!.find(x=>x.id===mana)!;
  const first=token(),id=item().instanceId;
  assert.throws(()=>m.useArtifact('h',first,'invalid'));assert.equal(token(),first);
  m.useArtifact('h',first,id);assert.throws(()=>m.useArtifact('h',first,id));
  const second=token();m.castSpell('h',second,heal);
  m.disconnect('h');m.join({...host,code},'new');
  assert.throws(()=>m.castSpell('new',second,heal));assert.throws(()=>m.useArtifact('new',first,id));
  assert.equal(item().remainingUses,2);
  assert.equal(view().spells![playerId]!.find(s=>s.id===heal)!.remainingUses,1);
  m.castSpell('new',token('new'),heal);assert.equal(view().combatants.find(c=>c.id===playerId)!.mana,3);
});

test('4.6A: battle board shows actual charges and hides exhausted inventory entries',async t=>{
  // turnSound registers browser listeners on import. This test only renders static markup.
  const globals=globalThis as Record<string,unknown>;
  const previous={React:globals.React,window:globals.window};
  Object.assign(globals,{React,window:{addEventListener(){}}});
  t.after(()=>{for(const [key,value] of Object.entries(previous)){
    if(value===undefined)delete globals[key];else globals[key]=value;
  }});
  const {BattleBoard}=await import('../../client/src/BattleBoard.js');
  const b=defaultBalance();b.artifacts['art-317']!.uses=2;b.spells[heal]!.usesPerTurn=2;
  const {g,grant,actor}=fixture(b);
  const id=grant('art-317');grant('spellcard-009');grant(free);actor().mana=5;
  const render=()=>renderToStaticMarkup(React.createElement(BattleBoard,{
    playerId:'a',online:true,busy:false,error:'',onExit(){},onAction(){},onClearError(){},
    room:{game:g.snapshot(),players:[{id:'a',nickname:'Host',heroId:'adept'},{id:'b',nickname:'Guest',heroId:'warrior'}]} as Parameters<typeof BattleBoard>[0]['room']
  }));
  assert.match(render(),/Целебный эликсир.*?осталось 2\/2/);
  g.useArtifact('a',id);g.castSpell('a',heal);
  const partial=render();
  assert.match(partial,/Целебный эликсир.*?осталось 1\/2/);
  assert.match(partial,/за ход осталось 1\/2/);
  g.useArtifact('a',id);g.castSpell('a',heal);
  const exhausted=render();
  assert.doesNotMatch(exhausted,/battle-artifact-name[^<]*Целебный эликсир/);
  assert.match(exhausted,/за ход осталось 0\/2/);
  const entry=exhausted.split('class="battle-spell-entry"').find(s=>s.includes('за ход осталось 0/2'))!;
  assert.match(entry,/<button[^>]*disabled=""[^>]*>Бесплатно<\/button>/);
});

test('4.6A hotfix: 157, 163, 279, 347, 348, 350 and pre-content disk formats retain all original overrides',()=>{
  const B=[29,59,96,128,165,269].map(n=>'artifact-v4-'+String(n).padStart(3,'0'));
  const [C,D,F]=[ARTIFACTS_C,ARTIFACTS_D,ARTIFACTS_F].map(cards=>cards.map(c=>c.id));
  const expected=defaultBalance();
  expected.revision=37;expected.heroes.adept.hp=49;expected.heroes.warrior.faces[0]=10;
  expected.foes.foe_1.strength=7;expected.artifacts['art-013'].faceValue=8;
  expected.artifacts['art-317'].amount=9;expected.spells[heal].cost=4;expected.effects.poison.factor=3;
  for(const [size,missing] of [
    [157,[...B,...C,...D,...F]],[163,[...C,...D,...F]],[279,[...D,...F]],
    [347,F],[348,F.filter(id=>id!=='artifact-v4-227')],[350,[]]
  ] as const){
    const legacy=structuredClone(expected);
    for(const key of missing)delete legacy.artifacts[key];
    for(const row of Object.values(legacy.artifacts))delete row.uses;
    for(const row of Object.values(legacy.spells))delete row.usesPerTurn;
    assert.equal(Object.keys(legacy.artifacts).length,size);
    assert.deepEqual(loadBalance(legacy),expected);
    delete legacy.artifacts['art-317'];assert.throws(()=>loadBalance(legacy));
  }
  const {heroes,foes,revision}=expected;
  assert.deepEqual(loadBalance({heroes,foes,revision}),{...defaultBalance(),heroes,foes,revision});
});

test('4.6A hotfix: all usage descriptions distinguish total charges from effect strength',()=>{
  for(const n of [2,5,10]){
    const b=defaultBalance();
    for(const a of Object.values(b.artifacts))if(a.uses)a.uses=n;
    for(const s of Object.values(b.spells))if(s.usesPerTurn)s.usesPerTurn=n;
    const cards=effectiveArtifacts(b).filter(c=>c.uses);
    assert.equal(cards.length,18);
    for(const c of cards){
      assert.ok(c.description.includes('Всего применений — '+n),c.id);
      assert.doesNotMatch(c.title+' '+c.description,/Затем сбросьте|один раз бесплатно|СамоВоскрешение, 1/iu);
    }
    const spells=effectiveSpells(b).filter(s=>s.usesPerTurn);
    assert.equal(spells.length,7);
    for(const s of spells){
      assert.ok(s.description.includes('лимит за ход — '+n));
      assert.doesNotMatch(s.description,/один раз за ход|Стоимость: 1 маны/iu);
    }
  }
});

test('4.6A hotfix: free payment is validated before mutation and advances between copies',()=>{
  const {g,actor,grant,item,spell}=fixture();
  grant('spellcard-009');actor().hp=1;actor().mana=5;
  const cast=()=>g.castSpell('a',heal,undefined,true);
  assert.throws(cast,/Бесплатное/);assert.equal(actor().hp,1);assert.equal(spell().remainingUses,1);
  const first=grant(free),second=grant(free);cast();
  assert.equal(item(first).spent,true);assert.equal(item(second).spent,false);
  assert.throws(cast,/лимит/);assert.equal(item(second).spent,false);
  g.castSpell('a','hero-adept-shield2','a',true);
  assert.equal(item(second).spent,true);assert.equal(actor().mana,5);
  assert.throws(()=>g.castSpell('a','hero-adept-shield2','a',true),/Бесплатное/);
  assert.equal(actor().shield,2);
});

test('4.6A hotfix: fatal retaliation consumes one resurrection and final death stays final',()=>{
  const b=defaultBalance();b.artifacts['artifact-v4-348'].uses=2;
  const {g,grant,actor,item,core}=fixture(b);
  const first=grant('artifact-v4-348'),second=grant('artifact-v4-348');
  grant('artifact-v4-037','b');grant('spellcard-011');
  actor().hp=1;actor().mana=5;
  g.castSpell('a','spell-spellcard-011','b');
  assert.equal(item(first).remainingUses,1);assert.equal(actor().hp,actor().maxHp);
  for(const left of [2,1,0]){
    core.harm(actor(),500,'test');
    assert.equal(item(first).spent,true);assert.equal(item(second).remainingUses,left);
    assert.equal(actor().alive,true);
  }
  core.harm(actor(),500,'test');assert.equal(actor().alive,false);assert.equal(actor().hp,0);
});

test('4.6A hotfix: extra turn refreshes cast limit, exhausting the final opportunity advances play',()=>{
  const b=defaultBalance();b.spells[heal].usesPerTurn=2;
  const {g,actor,grant,spell,pass}=fixture(b);
  grant('spellcard-009');g.useArtifact('a',grant('artifact-v4-354'));
  actor().mana=2;g.castSpell('a',heal);g.castSpell('a',heal);
  assert.equal(spell().remainingUses,0);
  pass();assert.equal(g.activePlayer(),'a');assert.equal(spell().remainingUses,2);
  actor().mana=2;g.debugSetRoll({first:5,second:5});g.choose('a',0,'a');
  g.castSpell('a',heal);assert.equal(g.snapshot().phase,'spell');
  g.castSpell('a',heal);assert.equal(g.snapshot().phase,'enemy');
});

test('4.6A hotfix: deadline cannot reject an already authorized forced face halfway through',()=>{
  let armed=false,checks=0;
  const g=new BattleSession([{id:'a',heroId:'adept'},{id:'b',heroId:'warrior'}],
    ()=>armed&&++checks>2?1e9:1000,()=>1,()=>0);
  g.debugGrantArtifact({playerId:'a',artifactId:'artifact-v4-213'});
  const instanceId=g.snapshot().inventories!.a![0].instanceId;
  armed=true;g.useArtifact('a',{instanceId,faceIndex:0});
  assert.equal(g.snapshot().inventories!.a![0].spent,true);
  assert.equal(g.snapshot().combatants.find(c=>c.id==='a')!.mana,1);
});
