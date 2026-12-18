import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {HEROES,HERO_DICE} from '@samopalka/shared';
import {HeroFaces} from '../../client/src/HeroFaces.js';
import {BalanceStore,defaultBalance,heroFaces,loadBalance,validateBalance} from '../src/balance.js';
import {BattleSession} from '../src/battle.js';

test('4.5: all six slots keep their indices, only numeric actions have inputs',()=>{
  const b=defaultBalance();
  for(const {id} of HEROES){
    const faces=HERO_DICE[id], defaults=b.heroes[id].faces;
    const values=faces.map((f,i)=>f.kind==='empty'?0:100-i);
    b.heroes[id].faces=values;
    const html=renderToStaticMarkup(createElement(HeroFaces,{faces,values,defaults,onChange:()=>{}}));
    const slots=html.split('<strong>').slice(1);
    assert.equal(slots.length,6);
    faces.forEach((face,i)=>{
      assert.ok(slots[i].startsWith((6-i)+'</strong>'));
      assert.ok(slots[i].includes('<span>'+face.label.replace(/ \d+/,'')+'</span>'));
      assert.equal(slots[i].match(/<input/g)?.length??0,face.kind==='empty'?0:1);
      if(face.kind!=='empty')assert.ok(slots[i].includes('value="'+values[i]+'"'));
    });
    assert.deepEqual(heroFaces(validateBalance(b),id),faces.map((f,i)=>({
      ...f,value:values[i],label:f.label.replace(/\d+/,String(values[i]))
    })));
  }
});

test('4.5: invalid edits identify the visible face and cannot change words or empty slots',()=>{
  for(const v of [-1,101,1.5,NaN,Infinity,null,'2',{label:'Удар',value:2}]){
    const b=defaultBalance();
    (b.heroes.knight.faces as unknown[])[0]=v;
    assert.throws(()=>validateBalance(b),/грань 6/);
  }
  const b=defaultBalance();
  b.heroes.knight.faces[5]=1;
  assert.throws(()=>validateBalance(b),/грань 1/);
});

test('4.5: only disk loading fills an entire legacy roster without faces',()=>{
  const b=defaultBalance();
  b.heroes.archer.hp=27;
  const legacy=JSON.parse(JSON.stringify(b));
  delete legacy.heroes.archer.faces;
  assert.throws(()=>loadBalance(legacy));
  for(const {id} of HEROES)delete legacy.heroes[id].faces;
  assert.throws(()=>validateBalance(legacy));
  assert.deepEqual(loadBalance(legacy),b);
  assert.deepEqual(loadBalance({heroes:legacy.heroes,foes:b.foes,revision:0}),b);
});

test('4.5: save, restart and face reset affect only subsequent parties',t=>{
  const dir=mkdtempSync(join(tmpdir(),'hero-balance-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=join(dir,'balance.json');
  const {heroes,foes}=defaultBalance();
  heroes.archer.hp=24;
  heroes.archer.maxMana=7;
  heroes.archer.faces[1]=8;
  writeFileSync(file,JSON.stringify({heroes,foes,revision:2}));
  const store=new BalanceStore(file);
  const start=()=>new BattleSession([{id:'a',heroId:'archer'},{id:'b',heroId:'knight'}],
    ()=>1000,()=>1,()=>0,undefined,new BalanceStore(file).snapshot());
  const before=start(),draft=store.snapshot();
  draft.heroes.archer.faces=[0,9,10,11,0,0];
  store.save(draft);
  const edited=start(),reset=store.snapshot();
  reset.heroes.archer.faces=defaultBalance().heroes.archer.faces;
  store.save(reset);
  assert.equal(before.snapshot().diceFaces!.a[1].label,'Удар 8 + Дальность');
  assert.deepEqual(edited.snapshot().diceFaces!.a.map(f=>f.value),[0,9,10,11,0,0]);
  assert.equal(start().snapshot().diceFaces!.a[1].label,'Удар 2 + Дальность');
  assert.deepEqual(new BalanceStore(file).snapshot().heroes.archer,{hp:24,maxMana:7,faces:[2,2,2,3,0,0]});
});
