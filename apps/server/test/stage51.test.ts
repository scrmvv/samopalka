import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BattleSession} from '../src/battle.js';
import {defaultBalance,loadBalance} from '../src/balance.js';
import {statusValue} from '../src/effectRules.js';
import {FOES} from '../src/foes.js';
import {facePower} from '../src/faceWords.js';
import {makePolicy} from '../simulator/policies.js';
import {SeededRandom} from '../simulator/random.js';
import type {CombatantSnapshot,HeroId} from '@samopalka/shared';

const shield='hero-adept-shield2',strike='spell-react-138';
function fixture(first=0,heroId:HeroId='adept',balance=defaultBalance(),dice:number[]=[]){
  let now=1000,seat=first;
  const players=['a','b','c','d'].map(id=>({id,heroId}));
  const g=new BattleSession(players,()=>now,()=>dice.shift()??1,n=>n===players.length?seat:0,undefined,balance);
  const core=g as unknown as {
    combatants:Map<string,CombatantSnapshot>;
    addStatus(c:CombatantSnapshot,kind:'poison',amount:number,source:string):void;
    applyEndOfTurn(c:CombatantSnapshot):void;
    attackByEnemy(enemy:CombatantSnapshot,target:CombatantSnapshot):void;
    harm(target:CombatantSnapshot,n:number,label:string):void;
    floorSpellCasts:number;
  };
  const actor=(id:string)=>core.combatants.get(id)!;
  const enemies=()=>[...core.combatants.values()].filter(c=>c.kind==='monster'||c.kind==='boss');
  const kill=(c:CombatantSnapshot)=>{c.hp=0;c.alive=false;};
  const grant=(artifactId:string,faceIndex?:number,playerId='a')=>{
    g.debugGrantArtifact({playerId,artifactId,faceIndex});
    return g.snapshot().inventories![playerId]!.at(-1)!.instanceId;
  };
  const foe=(id:string,name:string)=>g.debugReplaceFoe({id,foeId:g.debugFoes().find(f=>f.name===name)!.id});
  const tick=()=>{now=g.snapshot().deadlineAt!+1;g.tick(()=>true,id=>id);};
  const pass=()=>{
    const id=g.activePlayer()!;g.pass(id,id);
    for(let i=0;i<20&&g.snapshot().phase==='enemy';i++)tick();
    assert.notEqual(g.snapshot().phase,'enemy');
  };
  const empty=()=>{
    g.debugSetFace({playerId:'a',index:4,word:'empty',value:0});
    g.debugSetRoll({first:5,second:5});g.choose('a',0,'a');
  };
  return {g,core,actor,enemies,kill,grant,foe,tick,pass,empty,setSeat:(n:number)=>{seat=n;}};
}

test('§1–2 round crosses host without boss, then boss precedes the random starter, including after a death',()=>{
  const {g,actor,enemies,kill,foe,pass}=fixture(2);
  enemies().filter(c=>c.kind==='monster').forEach(kill);
  foe('boss','Палач');
  for(const id of ['c','d','a','b']){
    assert.equal(g.activePlayer(),id);
    assert.equal(g.snapshot().round,1);
    pass();
  }
  assert.equal(g.activePlayer(),'c');assert.equal(g.snapshot().round,2);
  assert.equal(actor('c').hp,actor('c').maxHp-3);
  pass();kill(actor('c'));
  for(const id of ['d','a','b']){assert.equal(g.activePlayer(),id);pass();}
  assert.equal(g.activePlayer(),'d');assert.equal(g.snapshot().round,3);
  assert.equal(actor('a').hp,actor('a').maxHp-3);
});

test('§1 extra turns finish before the boss and removing the starter keeps the boundary',()=>{
  const {g,grant,enemies,kill,pass}=fixture(1);
  enemies().filter(c=>c.kind==='monster').forEach(kill);
  g.remove('b','b');
  assert.equal(g.activePlayer(),'c');
  pass();pass();
  g.useArtifact('a',grant('artifact-v4-354'));
  pass();assert.equal(g.activePlayer(),'a');assert.equal(g.snapshot().round,1);
  pass();assert.equal(g.activePlayer(),'c');assert.equal(g.snapshot().round,2);
});

// §3 final customer ruling supersedes the original expectation of carrying +1 over.
test('§1,3 a replacement reward clears all accumulated camp upgrades on that face',()=>{
  const {g,enemies,kill,pass,setSeat}=fixture();
  for(let floor=1;floor<=3;floor++){
    enemies().forEach(kill);pass();g.finishCamp();
    while(!g.snapshot().rewardDraft!.completed){
      const {playerId,offers}=g.snapshot().rewardDraft!;
      if(playerId!=='a'){g.claimReward(playerId!,'maxhp');continue;}
      if(floor<3)g.claimReward('a','faceup',0);
      else {
        const replacement=offers.find(c=>c.kind==='face'&&c.face!.value>0)!;
        assert.ok(replacement);
        assert.equal(g.snapshot().diceFaces!.a![0]!.value,3);
        g.claimReward('a',replacement.id,0);
        assert.equal(g.snapshot().diceFaces!.a![0]!.value,replacement.face!.value);
      }
    }
    setSeat(floor);g.continueFloor();
    assert.equal(g.activePlayer(),['a','b','c','d'][floor]);
  }
  const card=g.snapshot().inventories!.a!.at(-1)!;
  assert.equal(g.snapshot().diceFaces!.a![0]!.value,card.face!.value);
  assert.equal(g.snapshot().diceFaces!.a![1]!.value,2);
});

test('§3 TEST replacement resets only the selected face, then fresh upgrades stack from zero',()=>{
  const {g,enemies,kill,pass,grant,actor,foe}=fixture();
  const upgrade=(idx:number)=>{
    enemies().forEach(kill);pass();g.finishCamp();
    for(const id of ['a','b','c','d'])g.claimReward(id,'faceup',idx);
    g.continueFloor();
  };
  const values=()=>g.snapshot().diceFaces!.a!.slice(0,2).map(f=>f.value);
  g.debugSetFace({playerId:'a',index:0,word:'strike',value:2});
  upgrade(0);upgrade(1);upgrade(0);
  assert.deepEqual(values(),[4,3]);
  assert.throws(()=>grant('art-025',6));
  assert.deepEqual(values(),[4,3]);
  grant('art-025',0);
  assert.deepEqual(values(),[3,3]);
  assert.equal(g.snapshot().diceFaces!.b![0]!.value,3);
  assert.equal(g.snapshot().diceFaces!.a![0]!.label,'Удар, 3');
  upgrade(0);upgrade(0);assert.deepEqual(values(),[5,3]);
  grant('art-352');grant('art-357',0);
  assert.deepEqual(values(),[12,4]);
  grant('artifact-v4-135',0);
  actor('a').mana=3;
  assert.deepEqual(values(),[4,4]);
  assert.match(g.snapshot().diceFaces!.a![0]!.label,/Энергия \+3/);
  const target='monster:6:a';foe(target,'Мертвец');
  actor(target).hp=actor(target).maxHp=20;
  g.roll('a','A');g.choose('a',0,'A');g.target('a',target,'A');
  assert.equal(actor(target).hp,13);
});

test('§5 insufficient mana, no valid target and exhausted once-per-turn spells cannot hold a turn',()=>{
  const a=fixture();a.actor('a').mana=1;a.empty();assert.equal(a.g.snapshot().phase,'enemy');
  const b=fixture(0,'warrior');b.grant('spellcard-324');b.grant('artifact-v4-353');
  b.actor('a').mana=9;b.empty();assert.equal(b.g.snapshot().phase,'enemy');
  const c=fixture(0,'warrior');c.grant('spellcard-025');c.actor('a').mana=9;
  c.empty();assert.equal(c.g.snapshot().phase,'spell');
  c.g.castSpell('a','spell-spellcard-025','b');assert.equal(c.g.snapshot().phase,'enemy');
});

test('§5 free spells, legacy elixir and mana restoration keep the window until actions run out',()=>{
  const a=fixture();a.grant('spellpassive-278');a.empty();assert.equal(a.g.snapshot().phase,'spell');
  a.g.castSpell('a',shield,'a',true);assert.equal(a.g.snapshot().phase,'enemy');
  const b=fixture();b.actor('a').hp=1;const elixir=b.grant('art-317');
  b.empty();assert.equal(b.g.snapshot().phase,'spell');
  b.g.useArtifact('a',elixir);assert.equal(b.actor('a').hp,6);assert.equal(b.g.snapshot().phase,'enemy');
  const c=fixture();const mana=c.grant('artifact-v4-077');c.empty();
  c.g.useArtifact('a',mana);assert.equal(c.g.snapshot().phase,'spell');
  c.g.finishTurn('a','a');assert.equal(c.g.snapshot().phase,'enemy');
});

test('§10 first spell after a spellless turn is free even on paid request, before the consumable',()=>{
  const {g,actor,enemies,kill,pass,grant,empty}=fixture();
  enemies().filter(c=>c.kind==='monster').forEach(kill);
  grant('spellpassive-346');
  assert.equal(g.snapshot().spellFree!.a,false);
  for(let i=0;i<4;i++)pass();
  actor('a').mana=4;const token=grant('spellpassive-278');empty();
  const spent=()=>g.snapshot().inventories!.a!.find(c=>c.instanceId===token)!.spent;
  assert.equal(g.snapshot().spells!.a!.find(s=>s.id===shield)!.cost,0);
  assert.throws(()=>g.castSpell('a',shield,'missing',true));
  g.castSpell('a',shield,'a',false);assert.equal(actor('a').mana,4);assert.equal(spent(),false);
  g.castSpell('a',shield,'a');assert.equal(actor('a').mana,2);
  g.castSpell('a',shield,'a',true);assert.equal(spent(),true);
});

test('§11 only the passive forces a separate, non-cancellable choice per spell, without recursive triggers',()=>{
  const {g,actor,core,grant,empty}=fixture();
  actor('a').mana=6;g.castSpell('a',shield,'a');
  assert.ok(!g.snapshot().spells!.a!.some(s=>s.id===strike));
  grant('spellpassive-138');const token=grant('artifact-v4-285');empty();
  for(const target of ['monster:1:a','monster:1:b']){
    g.castSpell('a',shield,'a');
    const hp=actor(target).hp;
    assert.deepEqual(g.snapshot().spells!.a!.filter(s=>s.available).map(s=>s.id),[strike]);
    for(const attempt of [
      ()=>g.castSpell('a',shield,'a'),()=>g.castSpell('a',strike,'a'),()=>g.castSpell('a',strike,'b'),
      ()=>g.castSpell('b',strike,target),()=>g.useArtifact('a',token),()=>g.finishTurn('a','a'),()=>g.pass('a','a')
    ])assert.throws(attempt);
    g.castSpell('a',strike,target);assert.equal(actor(target).hp,hp-1);
    assert.throws(()=>g.castSpell('a',strike,target));
  }
  assert.equal(core.floorSpellCasts,3);assert.equal(actor('a').mana,0);
  g.useArtifact('a',token);assert.equal(g.snapshot().phase,'enemy');
});

test('§11 another player can use Self Immortality while the caster owes a strike',()=>{
  const {g,actor,grant,enemies,kill,empty}=fixture();
  grant('spellpassive-138');
  const defense=grant('artifact-v4-285',undefined,'b');
  const ordinary=grant('artifact-v4-077',undefined,'b');
  enemies().filter(c=>c.kind==='monster').forEach(kill);
  actor('boss').hp=1;actor('b').hp=1;actor('a').mana=2;
  empty();
  g.castSpell('a','hero-adept-strike2','boss');
  const before=g.snapshot();
  const reaction=before.spells!.a!.find(s=>s.id===strike);
  assert.ok(reaction?.available&&reaction.targets.includes('b'));
  const actions=before.artifactActions!.b!;
  assert.equal(actions.find(a=>a.instanceId===defense)?.available,true);
  assert.equal(actions.find(a=>a.instanceId===ordinary)?.available,false);
  assert.throws(()=>g.useArtifact('b',ordinary));
  g.useArtifact('b',{instanceId:defense});
  const after=g.snapshot();
  assert.ok(after.inventories!.b!.find(item=>item.instanceId===defense)?.spent);
  assert.ok(!after.artifactActions!.b!.some(a=>a.instanceId===defense));
  assert.throws(()=>g.useArtifact('b',defense));
  assert.equal(after.activePlayerId,'a');
  assert.equal(after.deadlineAt,before.deadlineAt);
  assert.deepEqual(after.spells!.a!.find(s=>s.id===strike),reaction);
  assert.throws(()=>g.finishTurn('a','a'),/обязательного удара/);
  g.castSpell('a',strike,'b');
  assert.equal(actor('b').hp,1);assert.ok(actor('b').alive);
  assert.equal(g.snapshot().phase,'rest');
});

test('§11 killing the final enemy delays rest until another living hero is hit, or no target exists',()=>{
  for(const solo of [false,true]){
    const {g,actor,grant,enemies,kill}=fixture();grant('spellpassive-138');
    enemies().filter(c=>c.kind==='monster').forEach(kill);
    if(solo)for(const id of ['b','c','d'])kill(actor(id));
    actor('boss').hp=1;actor('a').mana=2;
    g.castSpell('a','hero-adept-strike2','boss');
    if(!solo){
      assert.deepEqual(g.snapshot().spells!.a!.find(s=>s.id===strike)!.targets,['b','c','d']);
      const before=actor('c').hp;assert.throws(()=>g.roll('a','a'));
      g.castSpell('a',strike,'c');assert.equal(actor('c').hp,before-1);
    }
    assert.equal(g.snapshot().phase,'rest');
  }
});

test('§11 a pre-roll strike survives reconnect, times out once and cannot be banked',()=>{
  const {g,grant,actor,tick}=fixture();actor('a').mana=2;grant('spellpassive-138');
  g.castSpell('a',shield,'a');g.disconnected('a');g.reconnected('a');
  assert.throws(()=>g.roll('a','a'));assert.throws(()=>g.debugSetRoll({first:1,second:2}));
  const enemy=actor('monster:1:a'),hp=enemy.hp;tick();
  assert.equal(enemy.hp,hp-1);assert.equal(g.snapshot().phase,'enemy');
  assert.ok(!g.snapshot().spells!.a!.some(s=>s.id===strike));
});

test('§14 exact half applies to both words, relic 357 and the enemy, odd HP is not rounded up',()=>{
  const {g,actor,grant,core,foe}=fixture();
  const a=actor('a'),b=actor('b');a.maxHp=b.maxHp=10;a.hp=b.hp=5;
  const power=()=>facePower({kind:'strike',label:'',value:1,words:['издыхание','милость']},a,b,[a,b]);
  assert.equal(power(),4);grant('artifact-v4-357');assert.equal(g.snapshot().diceFaces!.a![0]!.value,2);
  a.maxHp=b.maxHp=9;assert.equal(power(),1);assert.equal(g.snapshot().diceFaces!.a![0]!.value,1);
  foe('monster:1:a','Гуль');const ghoul=actor('monster:1:a');ghoul.maxHp=6;ghoul.hp=3;
  b.hp=9;core.attackByEnemy(ghoul,b);assert.equal(b.hp,3);
});

test('§15 real Sphinx description and damage gain one per successful spell at the table, excluding strikes',()=>{
  const {g,actor,grant,foe,core,pass,enemies,kill}=fixture();foe('boss','Сфинкс');
  enemies().filter(c=>c.kind==='monster').forEach(kill);
  grant('spellpassive-138');actor('a').mana=2;actor('b').mana=2;
  assert.throws(()=>g.castSpell('a',shield,'x'));
  g.castSpell('a',shield,'a');g.castSpell('a',strike,'boss');pass();g.castSpell('b',shield,'b');
  assert.match(g.snapshot().foeInfo!.boss!.description,/Удар, Все герои, 4/);
  const hp=actor('d').hp;core.attackByEnemy(actor('boss'),actor('a'));assert.equal(actor('d').hp,hp-4);
});

test('§17 heavy reaches boss after clearing own front and reaches distant targets once boss dies',()=>{
  for(const mode of [0,1,2]){
    const {g,actor,kill,grant}=fixture();grant('artifact-v4-097',0);
    if(mode>0)kill(actor('monster:1:a'));if(mode===2)kill(actor('boss'));
    g.roll('a','a');g.choose('a',0,'a');
    const ids=g.snapshot().availableTargetIds;
    assert.equal(ids.includes('boss'),mode===1);assert.equal(ids.includes('monster:1:c'),mode===2);
    assert.equal(ids.includes('c'),mode===2);assert.ok(ids.includes('b'));assert.ok(!ids.includes('a'));
    if(mode===2)g.target('a','monster:1:c','a');
  }
});

test('§21 edited option counts, minimum one, real third choice, no change to die values',()=>{
  const balance=defaultBalance();balance.artifacts['artifact-v4-350']!.amount=2;
  balance.artifacts['artifact-v4-073']!.secondaryAmount=5;
  const a=fixture(0,'adept',loadBalance(balance),[5,6,4,3]);a.grant('artifact-v4-350');
  a.g.roll('a','a');assert.deepEqual(a.g.snapshot().rolls,[5,6,4,3]);
  for(const choice of [-1,4,1.5,'2'])assert.throws(()=>a.g.choose('a',choice,'a'));
  a.g.choose('a',2,'a');assert.equal(a.actor('a').mana,3);
  const b=fixture(0,'adept',loadBalance(balance));b.grant('artifact-v4-073');
  b.g.debugSetRoll({first:2,second:4});assert.deepEqual(b.g.snapshot().rolls,[2]);
  assert.throws(()=>b.g.choose('a',1,'a'));b.g.choose('a',0,'a');assert.equal(b.actor('a').mana,3);
  const c=fixture();c.grant('artifact-v4-073');c.grant('artifact-v4-350');
  c.g.debugSetRoll({first:2,second:4});assert.deepEqual(c.g.snapshot().rolls,[2,4]);
});

test('§22 immunity preserves existing and new poison for relic 141, cleansing and death',()=>{
  const {g,actor,grant,core}=fixture();const a=actor('a');
  core.addStatus(a,'poison',2,'b');grant('artifact-v4-072');grant('artifact-v4-141');
  core.addStatus(a,'poison',1,'b');const before=a.hp;core.applyEndOfTurn(a);
  assert.equal(statusValue(a,'poison'),3);assert.equal(a.hp,before);
  assert.equal(g.snapshot().diceFaces!.a![0]!.value,4);
  g.useArtifact('a',{instanceId:grant('artifact-v4-146'),cleanseSelections:{poison:3}});
  assert.equal(statusValue(a,'poison'),0);assert.equal(g.snapshot().diceFaces!.a![0]!.value,1);
  core.addStatus(a,'poison',3,'b');core.harm(a,50,'Удар');
  assert.equal(a.alive,false);assert.equal(statusValue(a,'poison'),0);
});

for(const [word,status] of [['Яд','poison'],['Слабость','weakness'],['Сон','sleep'],['Паралич','paralysis']] as const)
test('§26 first summoned interceptor receives '+word+' instead of owner or second summon',()=>{
  const {g,actor,grant,core}=fixture();
  for(let i=0;i<2;i++)g.useArtifact('a',grant('artifact-v4-145'));
  const [front,back]=[...core.combatants.values()].filter(c=>c.kind==='ally');
  front!.hp=front!.maxHp=20;
  const attacker=actor('monster:1:a');
  const card=FOES.find(f=>f.description.startsWith('"Удар, '+word+','))!;
  const id=card.boss?'boss':attacker.id;
  g.debugReplaceFoe({id,foeId:card.id});
  core.attackByEnemy(actor(id),actor('a'));
  assert.ok(statusValue(front!,status)>0);
  assert.equal(statusValue(back!,status),0);assert.equal(statusValue(actor('a'),status),0);
  assert.equal(front!.effects!.find(e=>e.kind===status)!.sourceId,id);
});

test('§1 removing the last scheduled hero during the pause cannot skip the boss',()=>{
  const {g,pass,tick,enemies,kill}=fixture(1);
  enemies().filter(c=>c.kind==='monster').forEach(kill);
  pass();pass();g.pass('d','d');tick();
  g.remove('a','a');tick();tick();
  assert.equal(g.snapshot().round,2);assert.equal(g.activePlayer(),'b');
  assert.equal(g.snapshot().events.filter(e=>e.text.startsWith('Ход босса')).length,1);
});

test('§5 all rolled faces blocked still permits the forced reroll artifact once',()=>{
  const {g,actor,grant,pass,tick}=fixture(0,'warrior',defaultBalance(),[2]);
  grant('artifact-v4-270',0);const reroll=grant('artifact-v4-139');
  g.debugSetRoll({first:1,second:1});g.choose('a',0,'a');
  assert.equal(g.snapshot().phase,'enemy');
  actor('a').hp=actor('a').maxHp=100;
  for(let i=0;i<20&&g.snapshot().phase==='enemy';i++)tick();
  pass();pass();pass();
  g.debugSetRoll({first:1,second:1});
  assert.equal(g.snapshot().phase,'spell');
  g.useArtifact('a',reroll);
  assert.equal(g.snapshot().pendingAction?.automatic,'forced');
  assert.throws(()=>g.cancelChoice('a'));
  g.target('a','a','a');assert.equal(g.snapshot().phase,'enemy');
});

test('§11 interrupted face targeting resumes after the strike and respects normal attack range',()=>{
  const {g,actor,grant}=fixture(0,'warrior');
  actor('a').mana=10;grant('spellpassive-138');grant('spellcard-025');
  g.debugSetRoll({first:3,second:2});g.choose('a',0,'a');
  const face=g.snapshot().pendingAction;
  g.castSpell('a','spell-spellcard-025','b');
  assert.throws(()=>g.cancelChoice('a'));assert.throws(()=>g.castSpell('a',strike,'boss'));
  assert.throws(()=>g.castSpell('a',strike,'monster:1:c'));
  g.castSpell('a',strike,'monster:1:a');
  assert.deepEqual(g.snapshot().pendingAction,face);
  g.target('a','monster:1:a','a');assert.equal(actor('monster:1:a').hp,1);
});

test('§21 Finte triggers for an added roll, and the simulator can pick any available index',()=>{
  const {g,actor,grant}=fixture(0,'adept',defaultBalance(),[5,6,1]);
  grant('artifact-v4-350');grant('artifact-v4-065',0);
  g.roll('a','a');assert.equal(actor('a').mana,1);
  const policy=makePolicy('aggressive'),random=new SeededRandom(113);
  const snapshot=g.snapshot();
  assert.deepEqual(policy.decide({snapshot,playerId:'a',random}),{kind:'choose',index:2});
  assert.deepEqual(policy.decide({snapshot:{...snapshot,rolls:[1]},playerId:'a',random}),{kind:'choose',index:0});
  g.choose('a',2,'a');assert.equal(actor('a').mana,2);
});

test('§24 All Monsters plus Rage repeats after a kill without harming heroes or allied summons',()=>{
  const {g,actor,grant,core}=fixture();
  g.useArtifact('a',grant('artifact-v4-145'));
  const ally=[...core.combatants.values()].find(c=>c.kind==='ally')!;
  const hp=ally.hp;actor('monster:1:a').hp=1;
  grant('artifact-v4-222',0);g.roll('a','a');g.choose('a',0,'a');
  assert.equal(actor('monster:1:b').hp,2);
  assert.equal(actor('boss').hp,actor('boss').maxHp-2);
  assert.equal(ally.hp,hp);assert.equal(actor('b').hp,actor('b').maxHp);
});

test('§26 death strike poison stays with interceptor, including on lethal overflow',()=>{
  for(const lethal of [false,true]){
    const {g,actor,grant,core,foe}=fixture();g.useArtifact('a',grant('artifact-v4-145'));
    const ally=[...core.combatants.values()].find(c=>c.kind==='ally')!;
    if(lethal)ally.hp=1;
    foe('monster:1:a','Гнилец');core.harm(actor('monster:1:a'),10,'Удар');
    assert.equal(statusValue(actor('a'),'poison'),0);assert.equal(statusValue(actor('b'),'poison'),1);
    assert.equal(statusValue(ally,'poison'),lethal?0:1);
  }
});

test('Word regression: Behind excludes a rear enemy until the front clears, Movement follows living seats',()=>{
  const {g,actor,foe,kill,pass}=fixture(0,'warrior');foe('monster:1:a','Труповозка');
  const front=actor('monster:1:d');front.ownerId='a';kill(actor('b'));
  g.debugSetRoll({first:3,second:4});g.choose('a',0,'a');
  assert.ok(!g.snapshot().availableTargetIds.includes('monster:1:a'));
  kill(front);assert.ok(g.snapshot().availableTargetIds.includes('monster:1:a'));
  g.cancelChoice('a');pass();
  assert.equal(actor('monster:1:a').ownerId,'c');
  assert.equal(statusValue(actor('a'),'poison'),1);assert.equal(statusValue(actor('a'),'weakness'),1);
});
