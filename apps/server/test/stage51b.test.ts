import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BattleSession} from '../src/battle.js';
import {defaultBalance} from '../src/balance.js';
import {addEffect,statusValue} from '../src/effectRules.js';
import type {CombatantSnapshot} from '@samopalka/shared';

const m=(owner:string)=>'monster:1:'+owner;
function fixture(size=4,balance=defaultBalance()){
  let now=1000,pick=0;
  const players=['a','b','c','d','e','f'].slice(0,size).map(id=>({id,heroId:'adept' as const}));
  const g=new BattleSession(players,()=>now,()=>1,n=>pick%n,undefined,balance);
  const core=g as unknown as {
    combatants:Map<string,CombatantSnapshot>;
    summonAlly(owner:string,tier:number):void;
    prepareTurn():void;
  };
  const actor=(id:string)=>core.combatants.get(id)!;
  for(const c of core.combatants.values())c.hp=c.maxHp=30;
  const grant=(artifactId:string,playerId='a')=>{
    g.debugGrantArtifact({playerId,artifactId,faceIndex:0});
    return g.snapshot().inventories![playerId]!.at(-1)!.instanceId;
  };
  const face=(id:string)=>{grant(id);g.roll('a','A');g.choose('a',0,'A');};
  const summon=(owner:string,tusha=false)=>{
    pick=tusha?2:0;core.summonAlly(owner,tusha?3:1);pick=0;
    const ally=[...core.combatants.values()].at(-1)!;
    ally.hp=ally.maxHp=30;
    return ally.id;
  };
  const die=(id:string)=>{actor(id).hp=0;actor(id).alive=false;};
  const tick=()=>{now=g.snapshot().deadlineAt!+1;g.tick(()=>true,id=>id);};
  const spent=(instanceId:string)=>g.snapshot().inventories!.a!.find(x=>x.instanceId===instanceId)!.spent;
  const targets=(id:string)=>g.snapshot().scatterCandidates![id]!;
  return {g,actor,core,grant,face,summon,die,tick,spent,targets};
}

test('§7 each summon and its owner get distinct prompts, reconnect preserves the active prompt',()=>{
  const {g,core,summon}=fixture();
  summon('a');summon('a');core.prepareTurn();
  const first=g.snapshot().turnSerial!;
  g.disconnected('a');g.reconnected('a');
  assert.equal(g.snapshot().turnSerial,first);
  g.target('a',m('a'),'A');assert.equal(g.snapshot().turnSerial,first+1);
  g.target('a',m('a'),'A');assert.equal(g.snapshot().turnSerial,first+2);
  g.roll('a','A');assert.equal(g.snapshot().turnSerial,first+2);
});

test('§8 automatic neighbors on self and other heroes skip dead seats and deduplicate two-player rings',()=>{
  for(const [id,expected] of [['a',['d','b']],['b',['a','d']]] as const){
    const {g,actor,face,die,targets}=fixture();
    die('c');face('artifact-v4-316');
    assert.deepEqual(targets(id),expected);assert.ok(g.snapshot().scatterAutomatic!.includes(id));
    g.target('a',id,'A');
    for(const hero of [id,...expected])assert.equal(actor(hero).shield,1);
    assert.equal(actor('c').shield,0);
  }
  const {g,actor,face,targets}=fixture(2);face('art-110');
  assert.deepEqual(targets('a'),['b']);g.target('a','a','A');assert.equal(actor('b').shield,1);
});

test('§8 self strike cannot be introduced through automatic neighbors or forged IDs',()=>{
  const {g,actor,face,targets}=fixture();face('art-035');
  assert.ok(!g.snapshot().availableTargetIds.includes('a'));
  assert.deepEqual(targets('b'),['c']);
  assert.throws(()=>g.target('a',{targetId:'b',scatterIds:['a']},'A'));
  g.target('a','b','A');
  assert.equal(actor('a').hp,30);assert.equal(actor('b').hp,29);assert.equal(actor('c').hp,29);
});

test('§8–9 hero with nearby summons requires two explicit distinct IDs, including same-name allies',()=>{
  const {g,actor,face,summon,targets}=fixture(6);
  const first=summon('a'),second=summon('a'),next=summon('b'),far=summon('d');
  assert.equal(actor(first).name,actor(second).name);
  face('artifact-v4-316');
  assert.deepEqual(targets('a'),['f','b',first,second,next]);
  assert.ok(!g.snapshot().scatterAutomatic!.includes('a'));
  for(const scatterIds of [undefined,[first],[first,first],[next,far],[first,second,'b']])
    assert.throws(()=>g.target('a',{targetId:'a',scatterIds},'A'));
  assert.equal(actor('a').shield,0);
  g.target('a',{targetId:'a',scatterIds:[second,next]},'A');
  assert.equal(actor(second).shield,1);assert.equal(actor(next).shield,1);assert.equal(actor(first).shield,0);
});

test('§8 summoned center offers its living owner and the two neighbor heroes only',()=>{
  const {g,actor,grant,summon,die,face,targets}=fixture(5);
  const ally=summon('b'),sibling=summon('b');grant('spellcard-180');actor('a').mana=10;
  const option=()=>g.snapshot().spells!.a!.find(s=>s.id==='spell-spellcard-180')!;
  assert.deepEqual(option().scatterCandidates![ally],['b','a','c']);
  assert.throws(()=>g.castSpell('a',option().id,ally,false,undefined,['b',sibling]));
  assert.equal(actor('a').mana,10);
  g.castSpell('a',option().id,ally,false,undefined,['b','c']);
  for(const id of [ally,'b','c'])assert.equal(actor(id).shield,1);
  die('b');assert.ok(!option().targets.includes(ally)); // Out of range after the owner dies.
  face('art-044');assert.deepEqual(targets(ally),['c']); // Ranged strike excludes the attacker.
});

test('§8–9 Heavy limits the primary only. Secondary targets follow current owners and include boss',()=>{
  const {g,actor,face,targets}=fixture(6);
  actor(m('d')).ownerId='a';face('artifact-v4-311');
  assert.ok(!g.snapshot().availableTargetIds.includes('boss'));
  assert.ok(!g.snapshot().availableTargetIds.includes(m('b')));
  assert.deepEqual(new Set(targets(m('a'))),new Set([m('b'),m('f'),m('d'),'boss']));
  assert.throws(()=>g.target('a',{targetId:m('a'),scatterIds:[m('c'),'boss']},'A'));
  g.target('a',{targetId:m('a'),scatterIds:[m('d'),'boss']},'A');
  for(const id of [m('a'),m('d'),'boss'])assert.equal(actor(id).hp,26);
  assert.equal(actor(m('b')).hp,30);
});

test('§8 boss offers every living monster, including distant summons, never heroes or corpses',()=>{
  const {g,actor,face,summon,die,targets}=fixture(6);const ally=summon('d');die(m('b'));
  face('art-044');
  assert.deepEqual(new Set(targets('boss')),new Set(['a','c','d','e','f'].map(m).concat(ally)));
  g.target('a',{targetId:'boss',scatterIds:[m('d'),ally]},'A');
  assert.equal(actor(ally).hp,29);assert.equal(actor(m('d')).hp,29);assert.equal(actor('d').hp,30);
});

test('§8 summons use the same candidates, protect their own side, and timeout resolves only the active summon',()=>{
  const {g,core,actor,summon,targets,tick}=fixture();
  const first=summon('a',true),second=summon('a',true),other=summon('b');
  core.prepareTurn();assert.equal(g.snapshot().activeSummonId,first);
  assert.deepEqual(targets('boss'),[m('a'),m('b'),m('c'),m('d'),other]);
  assert.deepEqual(targets('b'),['c',other]);
  assert.throws(()=>g.target('a',{targetId:'boss',scatterIds:[second,other]},'A'));
  tick();assert.equal(g.snapshot().activeSummonId,second);
  assert.equal(actor(m('a')).hp,29);assert.equal(actor(m('b')).hp,29);assert.equal(actor(m('d')).hp,29);
  g.target('a',{targetId:m('a'),scatterIds:[m('d'),'boss']},'A');
  assert.equal(actor('boss').hp,29);assert.equal(g.snapshot().phase,'roll');
});

test('§12 Stun accepts distant enemies, boss, other heroes and allies. Invalid requests never spend it',()=>{
  for(const kind of ['distant','boss','hero','ally']){
    const {g,actor,summon,grant,spent,die}=fixture(6);
    const ally=summon('b');die('c');
    const instanceId=grant('artifact-v4-284');
    const id=kind==='distant'?m('d'):kind==='hero'?'b':kind==='ally'?ally:'boss';
    for(const targetIds of [[],['a'],['c'],['missing'],[id,id]]){
      assert.throws(()=>g.useArtifact('a',{instanceId,targetIds}));assert.ok(!spent(instanceId));
    }
    g.useArtifact('a',{instanceId,targetIds:[id]});
    assert.ok(spent(instanceId));assert.equal(statusValue(actor(id),'stun'),1);
    assert.throws(()=>g.useArtifact('a',{instanceId,targetIds:[id]}));
  }
});

test('§12 edited resurrection count validates every ID before reviving or consuming',()=>{
  const balance=defaultBalance();balance.artifacts['artifact-v4-353']!.amount=2;
  const {g,actor,grant,die,spent}=fixture(4,balance);
  die('b');die('d');die(m('c'));
  const instanceId=grant('artifact-v4-353');
  for(const targetIds of [['b'],['b','c'],['b','b'],['d',m('c')]]){
    assert.throws(()=>g.useArtifact('a',{instanceId,targetIds}));
    assert.ok(!spent(instanceId));assert.ok(!actor('b').alive&&!actor('d').alive);
  }
  g.useArtifact('a',{instanceId,targetIds:['d','b']});
  assert.ok(spent(instanceId));for(const id of ['b','d'])assert.equal(actor(id).hp,30);
});

test('§12 targeted consumable keeps spell phase open until successfully spent',()=>{
  const {g,actor,grant}=fixture();actor('a').mana=0;
  const instanceId=grant('artifact-v4-284');g.debugSetRoll({first:5,second:5});g.choose('a',0,'A');
  assert.equal(g.snapshot().phase,'spell');
  assert.throws(()=>g.useArtifact('a',{instanceId,targetIds:['a']}));
  assert.equal(g.snapshot().phase,'spell');
  g.useArtifact('a',{instanceId,targetIds:['boss']});assert.equal(g.snapshot().phase,'enemy');
});

test('§8–9 scatter spell interrupts face, mandatory strike survives reconnect and another player’s defense',()=>{
  const {g,actor,grant,face,targets}=fixture();
  grant('spellpassive-138');grant('spellcard-180');const defense=grant('artifact-v4-285','b');
  actor('a').mana=2;face('art-035');
  const pending={targetId:m('a'),scatterIds:['boss',m('d')]};
  const before=targets(m('a'));
  g.castSpell('a','spell-spellcard-180','b');
  for(const id of ['a','b','c'])assert.equal(actor(id).shield,1);
  g.disconnected('a');g.reconnected('a');
  assert.throws(()=>g.target('a',pending,'A'),/обязательного удара/);
  assert.throws(()=>g.finishTurn('a','A'));
  g.useArtifact('b',defense);
  assert.ok(g.snapshot().spells!.a!.some(s=>s.id==='spell-react-138'&&s.available));
  g.castSpell('a','spell-react-138',m('b'));
  assert.equal(g.snapshot().phase,'target');assert.deepEqual(targets(m('a')),before);
  g.target('a',pending,'A');assert.equal(actor('boss').hp,29);assert.equal(g.snapshot().phase,'enemy');
});

test('§9/12 stale confirmation after timeout cannot spend a relic or trigger a pending scatter face',()=>{
  const {g,actor,grant,tick,spent}=fixture();
  const instanceId=grant('artifact-v4-284');
  const use=()=>g.useArtifact('a',{instanceId,targetIds:[m('a')]});
  assert.ok(g.snapshot().artifactActions!.a!.some(x=>x.instanceId===instanceId&&x.available));
  g.disconnected('a');tick();g.reconnected('a');
  assert.throws(use);assert.ok(!spent(instanceId));assert.equal(statusValue(actor(m('a')),'stun'),0);

  const other=fixture();other.grant('spellpassive-138');other.actor('a').mana=2;
  other.face('art-035');other.g.castSpell('a','hero-adept-shield2','a');
  const first=other.g.snapshot().spells!.a!.find(s=>s.id==='spell-react-138')!.targets[0]!;
  other.tick();assert.equal(other.actor(first).hp,29);
  assert.throws(()=>other.g.target('a',{targetId:m('a'),scatterIds:[m('b'),'boss']},'A'));
  assert.equal(other.actor('boss').hp,30);assert.equal(other.g.snapshot().phase,'enemy');
});

test('§18 full or single-effect cleanse is automatic for consumables, including face effects',()=>{
  const {g,actor,grant}=fixture();const a=actor('a');
  addEffect(a,'poison',23);g.useArtifact('a',grant('artifact-v4-146'));
  assert.equal(statusValue(a,'poison'),3);
  addEffect(a,'weakness',16);g.debugApplyStatus({id:'a',kind:'decay',amount:1,faceIndex:2,mode:'add'});
  g.useArtifact('a',grant('artifact-v4-146'));
  assert.equal(statusValue(a,'poison'),0);assert.equal(statusValue(a,'weakness'),0);
  assert.deepEqual(g.snapshot().cleanseOptions!.a,[]);
});

test('§18 mass cleanse requires only ambiguous allocations. Invalid maps change no HP, effects or mana',()=>{
  const {g,actor,grant}=fixture();grant('spellcard-320');const a=actor('a'),b=actor('b'),c=actor('c');
  a.mana=4;a.hp=b.hp=c.hp=2;
  addEffect(a,'poison',4);addEffect(b,'poison',2);addEffect(b,'weakness',2);
  addEffect(c,'weakness',1);addEffect(c,'poison',1);
  const cast=(map?:unknown)=>g.castSpell('a','spell-spellcard-320',undefined,false,map);
  for(const invalid of [undefined,{b:{poison:-1,weakness:3}},{b:{poison:1}},{b:{poison:2},other:{}},{b:{poison:2},c:{weakness:2}}]){
    assert.throws(()=>cast(invalid));assert.equal(a.hp,2);assert.equal(a.mana,4);assert.equal(statusValue(a,'poison'),4);
  }
  cast({b:{poison:1,weakness:1}});
  assert.equal(a.mana,0);assert.equal(a.hp,4);assert.equal(statusValue(a,'poison'),2);
  assert.equal(statusValue(b,'weakness'),1);assert.equal(statusValue(b,'poison'),1);
  assert.equal(statusValue(c,'weakness'),0);assert.equal(statusValue(c,'poison'),0);
});

test('§8/18 automatic neighbors and mixed cleanse validate before applying the face',()=>{
  const {g,actor,face}=fixture();const b=actor('b'),d=actor('d');
  b.hp=d.hp=5;addEffect(b,'poison',3);addEffect(b,'weakness',1);addEffect(d,'poison',2);
  face('art-231');assert.throws(()=>g.target('a','a','A'));
  assert.equal(b.hp,5);assert.equal(d.hp,5);
  g.target('a',{targetId:'a',cleanseSelections:{b:{poison:2}}},'A');
  assert.equal(b.hp,7);assert.equal(d.hp,7);assert.equal(statusValue(d,'poison'),0);assert.equal(statusValue(b,'poison'),1);
});
