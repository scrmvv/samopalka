import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BattleSession} from '../src/battle.js';
import {ARTIFACTS_D,ARTIFACTS_F} from '../src/artifacts.js';
import {defaultBalance,loadBalance,validateBalance} from '../src/balance.js';
import type {CombatantSnapshot,DiceFace} from '@samopalka/shared';
const players=[{id:'a',heroId:'adept' as const},{id:'b',heroId:'warrior' as const},{id:'c',heroId:'healer' as const},{id:'d',heroId:'knight' as const}];
const game=(die:()=>number=()=>1,b=defaultBalance())=>new BattleSession(players,()=>1000,die,()=>0,undefined,b);
type Inside={combatants:Map<string,CombatantSnapshot>;floor:number;phase:string;activeIndex:number;prepareTurn:()=>void;applyStartOfTurn:(c:CombatantSnapshot)=>void;applyEndOfTurn:(c:CombatantSnapshot)=>void;harm:(c:CombatantSnapshot,n:number,label:string,opts?:{sourceId?:string;strikeWord?:boolean;poison?:boolean;pain?:boolean})=>number;heal:(c:CombatantSnapshot,n:number,label:string,source?:string,word?:boolean)=>void;addStatus:(c:CombatantSnapshot,k:string,n:number,source?:string)=>void;slainBySpell:(c:CombatantSnapshot,s:string,ignore?:boolean,source?:string)=>void;rewardDeck:{id:string}[];rewardOffers:{id:string}[];relicChoices:(id:string)=>unknown[];applyFaceAftermath:(id:string,action:DiceFace&{faceIndex?:number})=>void};
const i=(g:BattleSession)=>g as unknown as Inside;
const actor=(g:BattleSession,id='a')=>i(g).combatants.get(id)!;
const id=(n:number)=>`artifact-v4-${String(n).padStart(3,'0')}`;
const grant=(g:BattleSession,n:number,player='a',faceIndex=0)=>{g.debugGrantArtifact({playerId:player,artifactId:id(n),faceIndex});return g.snapshot().inventories![player]!.filter(a=>a.id===id(n)).at(-1)!;};
const use=(g:BattleSession,n:number,player='a',data:Record<string,unknown>={})=>{const item=g.snapshot().inventories![player]!.find(a=>a.id===id(n)&&!a.spent)!;g.useArtifact(player,{instanceId:item.instanceId,...data});};
const action=(g:BattleSession,n:number,player='a')=>{const item=g.snapshot().inventories![player]!.find(a=>a.id===id(n)&&!a.spent);return g.snapshot().artifactActions![player]!.find(a=>a.instanceId===item?.instanceId);};
const face=(g:BattleSession,index=0,player='a')=>g.snapshot().diceFaces![player]![index]!;
const setFace=(g:BattleSession,word:string,value:number,index=0)=>g.debugSetFace({playerId:'a',index,word,value});
const end=(g:BattleSession)=>{if(g.snapshot().phase==='spell')g.finishTurn('a','a');};
test('D: all 68 admitted cards have a real reward path, unique IDs and balance entries',()=>{
 assert.equal(ARTIFACTS_D.length,68);assert.equal(new Set(ARTIFACTS_D.map(c=>c.id)).size,68);
 for(let tier=1;tier<=5;tier++){
  const g=game();i(g).floor=tier;for(const c of i(g).combatants.values())if(c.kind!=='hero'){c.alive=false;c.hp=0;}
  g.pass('a','a');if(tier<6)g.finishCamp();const ids=new Set([...i(g).rewardDeck,...i(g).rewardOffers].map(c=>c.id));
  for(const c of ARTIFACTS_D.filter(x=>x.tier===tier)){assert.ok(ids.has(c.id),c.id);assert.ok(defaultBalance().artifacts[c.id]);}
 }
 for(const c of ARTIFACTS_D){const g=game();g.debugGrantArtifact({playerId:'a',artifactId:c.id,faceIndex:0});assert.ok(g.snapshot().inventories!.a!.some(x=>x.id===c.id),c.id);}
});
test('D: exact C disk migration preserves custom fields; partial D remains invalid',()=>{
 const old=defaultBalance();for(const c of [...ARTIFACTS_D,...ARTIFACTS_F])delete old.artifacts[c.id];old.revision=41;old.heroes.adept.hp=35;old.artifacts['artifact-v4-059']!.amount=8;
 const migrated=loadBalance(old);assert.equal(migrated.revision,41);assert.equal(migrated.heroes.adept.hp,35);assert.equal(migrated.artifacts['artifact-v4-059']!.amount,8);for(const c of ARTIFACTS_D)assert.deepEqual(migrated.artifacts[c.id],defaultBalance().artifacts[c.id]);
 assert.throws(()=>validateBalance(old));delete migrated.artifacts[ARTIFACTS_D[0]!.id];assert.throws(()=>loadBalance(migrated));
});
test('D: word modifiers on legacy and structured faces; no permanent mutation of underlying sides',()=>{
 const cases:[number,string,number,string[]][]=[[11,'strike',2,['буйство','боль']],[140,'mana',2,['финт','перезарядка']],[236,'shield',2,['самощит']],[251,'heal',2,['разброс']],[252,'heal',2,['самолечение']],[280,'strike',2,['дальность']],[281,'strike',2,['скорбь']],[282,'strike',2,['перезарядка']],[289,'strike',2,['разброс']],[290,'strike',2,['самощит']],[305,'shield',2,['разброс']]];
 for(const [row,word,n,added] of cases){const g=game();setFace(g,word,n);grant(g,row);for(const w of added)assert.ok(face(g).words?.includes(w),`${row}: ${w}`);if(row===282)assert.equal(face(g).value,3);}
 const g=game();grant(g,288);g.debugGrantArtifact({playerId:'a',artifactId:'art-021',faceIndex:0});assert.ok(face(g).words?.includes('яд'));assert.ok(face(g).words?.includes('слабость'));
});
test('D: old strike with Rage and Pain deals actual damage and self-damage, then repeats',()=>{
 const g=game();setFace(g,'strike',2);grant(g,11);const a=actor(g),b=actor(g,'b'),d=actor(g,'d');a.hp=a.maxHp=15;b.hp=2;d.hp=d.maxHp=15;
 g.debugSetRoll({first:1,second:2});g.choose('a',0,'a');g.target('a','b','a');assert.equal(b.alive,false);assert.equal(a.hp,13);assert.equal(g.snapshot().pendingAction?.automatic,'rage');g.target('a','d','a');assert.equal(d.hp,13);assert.equal(a.hp,11);
});
test('D: added SelfShield to Strike works through actual old-face selection',()=>{
 const g=game();setFace(g,'strike',2);grant(g,290);const a=actor(g),b=actor(g,'b');b.hp=b.maxHp=15;g.debugSetRoll({first:1,second:2});g.choose('a',0,'a');g.target('a','b','a');assert.equal(b.hp,13);assert.equal(a.shield,2);
});
test('D: conditional, flat and indexed numeric modifiers use editable balance values',()=>{
 for(const [row,word] of [[218,'strike'],[237,'shield'],[253,'heal'],[333,'mana']] as const){const g=game();setFace(g,word,2);grant(g,row);assert.equal(face(g).value,3);}
 const g=game();setFace(g,'strike',2);grant(g,141);i(g).addStatus(actor(g),'poison',3);assert.equal(face(g).value,5);grant(g,142);i(g).floor=6;assert.equal(face(g).value,6);grant(g,212);assert.equal(face(g).value,7);grant(g,352);assert.equal(face(g).value,10);assert.equal(face(g,5).value,5);
 const full=game();setFace(full,'strike',2);grant(full,287);grant(full,357);assert.equal(face(full).value,4);actor(full).hp=3;assert.equal(face(full).value,4);actor(full).hp=5;assert.equal(face(full).value,2);
 const b=defaultBalance();b.artifacts[id(218)]!.amount=4;const edited=game(()=>1,b);setFace(edited,'strike',2);grant(edited,218);assert.equal(face(edited).value,6);
});
test('D: Heavy, Recharge, Poison, Pain and Decay immunity act at server paths',()=>{
 const g=game();grant(g,26);g.debugGrantArtifact({playerId:'a',artifactId:id(97),faceIndex:0});assert.ok(!face(g).words?.includes('тяжесть'));
 grant(g,71);g.debugGrantArtifact({playerId:'a',artifactId:id(270),faceIndex:0});assert.ok(!face(g).words?.includes('перезарядка'));
 grant(g,72);i(g).addStatus(actor(g),'poison',4,'b');assert.equal(actor(g).effects?.find(e=>e.kind==='poison')?.amount,4); // §22 immunity blocks damage only.
 grant(g,210);grant(g,11);setFace(g,'strike',2);assert.ok(!face(g).words?.includes('боль'));const hp=actor(g).hp;i(g).harm(actor(g),2,'pain',{pain:true});assert.equal(actor(g).hp,hp);
 grant(g,211);setFace(g,'decay',3);assert.ok(!face(g).words?.includes('гниение'));i(g).applyFaceAftermath('a',{...face(g),faceIndex:0});assert.equal(face(g).value,3);
});
test('D: start-turn mana and shield bonuses, healing all heroes, first-own-turn bonus',()=>{
 const g=game();const a=actor(g);a.maxMana=6;a.mana=0;grant(g,57);assert.equal(a.maxMana,4);grant(g,58);grant(g,199);grant(g,95);grant(g,235);grant(g,355);for(const c of i(g).combatants.values())if(c.kind==='hero'){c.maxHp=20;c.hp=10;}
 i(g).applyStartOfTurn(a);assert.equal(a.mana,3);assert.equal(a.shield,3);for(const c of i(g).combatants.values())if(c.kind==='hero')assert.equal(c.hp,11);
 i(g).applyStartOfTurn(a);assert.equal(a.mana,5);assert.equal(a.shield,6);
 grant(g,217);i(g).floor=2;const before=face(g).value;i(g).prepareTurn();assert.equal(face(g).value,before+1);
});
test('D: empty HP plus extra healing applies only to actual Healing word; secondary fields honored',()=>{
 const b=defaultBalance();b.artifacts[id(69)]!.secondaryAmount=4;b.artifacts[id(69)]!.amount=3;b.artifacts[id(57)]!.secondaryAmount=3;const g=game(()=>1,b);const a=actor(g);const hp=a.hp,max=a.maxHp;grant(g,69);assert.equal(a.maxHp,max+4);assert.equal(a.hp,hp);a.hp=2;i(g).heal(a,1,'heal','b',true);assert.equal(a.hp,6);i(g).heal(a,1,'regen','b',false);assert.equal(a.hp,7);a.maxMana=6;grant(g,57);assert.equal(a.maxMana,3);
});
test('D: mana overflow heals at end of turn before excess is discarded',()=>{
 const g=game();grant(g,56);const a=actor(g);a.maxHp=12;a.hp=3;a.maxMana=3;a.mana=6;g.pass('a','a');assert.equal(a.hp,6);assert.equal(a.mana,3);
});
test('D: death triggers fire once, including direct spell kill, and reward the actual killer',()=>{
 const g=game();for(const n of [40,216,268,339])grant(g,n);const a=actor(g),b=actor(g,'b');a.maxHp=20;a.hp=4;a.mana=0;b.hp=1;
 i(g).harm(b,2,'strike',{sourceId:'a',strikeWord:true});assert.equal(a.hp,8);assert.equal(a.mana,4);i(g).harm(b,2,'again',{sourceId:'a',strikeWord:true});assert.equal(a.mana,4);
 const m=[...i(g).combatants.values()].find(c=>c.kind==='monster')!;i(g).slainBySpell(m,'kill',false,'b');assert.equal(a.mana,5);
});
test('D: counterattacks apply effects once per attack and do not recurse between defenders',()=>{
 const g=game();for(const n of [37,176,177,317,138])grant(g,n);grant(g,37,'b');const a=actor(g),b=actor(g,'b');a.maxHp=20;a.hp=10;b.maxHp=b.hp=20;
 i(g).harm(a,3,'strike',{sourceId:'b',strikeWord:true});assert.equal(a.hp,8);assert.equal(a.maxHp,21);assert.equal(b.hp,15);assert.equal(b.effects?.find(e=>e.kind==='poison')?.amount,1);assert.equal(b.effects?.find(e=>e.kind==='weakness')?.amount,1);
 a.shield=10;const max=a.maxHp;i(g).harm(a,1,'shielded',{sourceId:'b',strikeWord:true});assert.equal(a.maxHp,max);i(g).harm(a,1,'poison',{sourceId:'b',poison:true});assert.equal(a.maxHp,max);
});
test('D: face mana also reaches living adjacent heroes, not distant one',()=>{
 const g=game();setFace(g,'mana',2);grant(g,346);g.debugSetRoll({first:1,second:2});g.choose('a',0,'a');assert.equal(actor(g).mana,2);assert.equal(actor(g,'b').mana,2);assert.equal(actor(g,'d').mana,2);assert.equal(actor(g,'c').mana,0);
});
test('D: full recovery relic restores full health on camp',()=>{
 const g=game();grant(g,75);const a=actor(g);a.hp=1;a.maxHp=20;for(const c of i(g).combatants.values())if(c.kind!=='hero'){c.alive=false;c.hp=0;}g.pass('a','a');g.rollCamp('a');assert.equal(a.hp,20);
});
test('D: direct consumables spend once, grant correct resources and temporary face words',()=>{
 const g=game();const a=actor(g);a.mana=0;for(const n of [77,92,144,147,208,214,286,354])grant(g,n);
 for(const n of [77,92,144,147,208,214,286,354]){assert.ok(action(g,n)?.available,n.toString());use(g,n);assert.ok(g.snapshot().inventories!.a!.find(x=>x.id===id(n))?.spent);assert.throws(()=>use(g,n));}
 assert.equal(a.mana,7);assert.equal(actor(g,'b').mana,2);assert.equal(a.effects?.find(e=>e.kind==='regeneration')?.amount,3);assert.ok(face(g).words?.includes('буйство'));assert.ok(face(g).words?.includes('самолечение'));assert.equal(face(g).value,2);assert.ok(g.snapshot().combatants.find(c=>c.id==='a')?.effects?.some(e=>e.kind==='extraTurn'));
 g.pass('a','a');assert.ok(!face(g).words?.includes('буйство'));assert.ok(!face(g).words?.includes('самолечение'));
});
test('D: §21 roll bonuses change option count without shifting values',()=>{
 const g=game(()=>6);grant(g,350);g.roll('a','a');assert.deepEqual(g.snapshot().rolls,[6,6,6]);
 const h=game(()=>2);grant(h,73);h.roll('a','a');assert.deepEqual(h.snapshot().rolls,[2]);
 const j=game(()=>4);grant(j,350);j.roll('a','a');assert.deepEqual(j.snapshot().rolls,[4,4,4]);
});
test('D: third roll is mandatory, can only be used after normal roll and cannot be cancelled',()=>{
 const dice=[1,2,3],g=game(()=>dice.shift()??1);setFace(g,'strike',2,2);grant(g,139);assert.equal(action(g,139)?.available,false);assert.throws(()=>use(g,139));g.roll('a','a');assert.equal(action(g,139)?.available,true);use(g,139);assert.equal(g.snapshot().pendingAction?.faceIndex,2);assert.equal(g.snapshot().pendingAction?.automatic,'forced');assert.throws(()=>g.cancelChoice('a'));assert.throws(()=>use(g,139));const hp=actor(g,'b').hp;g.target('a','b','a');assert.equal(actor(g,'b').hp,hp-2);
});
test('D: choosing a side instead of rolling validates index, consumes once, does not fire Finte as a roll',()=>{
 const g=game();grant(g,213);g.debugGrantArtifact({playerId:'a',artifactId:id(65),faceIndex:0});const a=actor(g);a.mana=0;assert.throws(()=>use(g,213,'a',{faceIndex:9}));assert.equal(g.snapshot().inventories!.a!.find(x=>x.id===id(213))!.spent,false);use(g,213,'a',{faceIndex:0});assert.equal(a.mana,1);assert.ok(g.snapshot().inventories!.a!.find(x=>x.id===id(213))!.spent);assert.notEqual(g.snapshot().phase,'choose');
});
test('D: cleansing is manually allocated, invalid request leaves item unspent',()=>{
 const g=game();grant(g,146);i(g).addStatus(actor(g),'poison',22);i(g).addStatus(actor(g),'weakness',3);assert.equal(action(g,146)?.amount,20);assert.throws(()=>use(g,146,'a',{cleanseSelections:{poison:21}}));assert.equal(actor(g).effects?.find(e=>e.kind==='poison')?.amount,22);use(g,146,'a',{cleanseSelections:{poison:18,weakness:2}});assert.equal(actor(g).effects?.find(e=>e.kind==='poison')?.amount,4);assert.equal(actor(g).effects?.find(e=>e.kind==='weakness')?.amount,1);
});
test('D: stun ignores HP threshold, immortality can be triggered out of turn, no false spending',()=>{
 const g=game();grant(g,284);const a=actor(g),b=actor(g,'b');a.hp=2;b.hp=b.maxHp=20;assert.throws(()=>use(g,284,'a',{targetId:'a'}));use(g,284,'a',{targetId:'b'});assert.ok(b.effects?.some(e=>e.kind==='stun'));
 grant(g,285,'b');assert.equal(action(g,285,'b')?.available,true);use(g,285,'b');i(g).harm(b,100,'strike',{sourceId:'a',strikeWord:true});assert.equal(b.hp,1);i(g).applyStartOfTurn(b);i(g).harm(b,100,'strike',{sourceId:'a',strikeWord:true});assert.equal(b.alive,false);
});
test('D: revival item accepts exactly the selected number of dead heroes; self-revival is automatic once',()=>{
 const balance=defaultBalance();balance.artifacts[id(353)]!.amount=2;const g=game(()=>1,balance);grant(g,353);for(const x of ['b','c']){const c=actor(g,x);c.hp=0;c.alive=false;}assert.equal(action(g,353)?.count,2);assert.throws(()=>use(g,353,'a',{targetIds:['b','b']}));use(g,353,'a',{targetIds:['b','c']});assert.equal(actor(g,'b').hp,actor(g,'b').maxHp);assert.equal(actor(g,'c').hp,actor(g,'c').maxHp);
 grant(g,348,'d');const d=actor(g,'d');i(g).harm(d,100,'strike',{sourceId:'a',strikeWord:true});assert.equal(d.hp,d.maxHp);assert.equal(d.alive,true);assert.ok(g.snapshot().inventories!.d!.find(x=>x.id===id(348))!.spent);i(g).harm(d,100,'strike',{sourceId:'a',strikeWord:true});assert.equal(d.alive,false);
});
test('D: death-bound replacement restores exact earlier side, does not overwrite later unrelated replacement',()=>{
 const g=game();const original=face(g);grant(g,13);assert.equal(face(g).value,5);i(g).harm(actor(g),100,'strike',{sourceId:'b',strikeWord:true});assert.equal(face(g).label,original.label);assert.ok(g.snapshot().inventories!.a!.find(x=>x.id===id(13))!.spent);
 const h=game();grant(h,13);setFace(h,'shield',4);i(h).harm(actor(h),100,'strike',{sourceId:'b',strikeWord:true});assert.equal(face(h).value,4);assert.equal(face(h).kind,'shield');
});
test('D: exactly 2 HP triggers healing on entering threshold, including healing from 1 HP',()=>{
 const g=game();grant(g,215);const a=actor(g);a.hp=a.maxHp=10;i(g).harm(a,8,'strike',{sourceId:'b',strikeWord:true});assert.equal(a.hp,4);a.hp=1;i(g).heal(a,1,'heal','b',true);assert.equal(a.hp,4);a.maxHp=2;a.hp=1;i(g).heal(a,1,'heal','b',true);assert.equal(a.hp,2);
});
test('D: healing overflow creates optional one-point charges and leaves a post-dice action window',()=>{
 const g=game();setFace(g,'heal',3);grant(g,52);grant(g,122);const a=actor(g),b=actor(g,'b');a.hp=a.maxHp;b.hp=b.maxHp;g.debugSetRoll({first:1,second:2});g.choose('a',0,'a');g.target('a','b','a');assert.equal(g.snapshot().phase,'spell');assert.equal(action(g,52)?.charges,3);assert.equal(action(g,122)?.charges,3);assert.throws(()=>use(g,52,'a',{targetId:'a'}));const hp=b.hp;use(g,52,'a',{targetId:'b'});assert.equal(b.hp,hp-1);assert.equal(action(g,52)?.charges,2);use(g,122);assert.equal(a.mana,1);end(g);assert.equal(action(g,52)?.charges,0);
});
