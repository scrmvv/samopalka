import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {io} from 'socket.io-client';
import type {RoomSnapshot} from '@samopalka/shared';
import {defaultBalance} from '../src/balance.js';

async function until(condition:()=>boolean){
  for(let i=0;i<600;i++){if(condition())return;await delay(25);}
  assert.fail('Timed out waiting for room:state');
}

test('4.6A live Socket.IO: private tokens, delivery order, replay, interrupts, reconnect, turn, floor and restart',{timeout:60000},async t=>{
  const dir=mkdtempSync(join(tmpdir(),'samopalka-io-')),file=join(dir,'balance.json');
  const b=defaultBalance(),potion='artifact-v4-077',defense='artifact-v4-285';
  b.artifacts[potion]!.uses=6;b.artifacts[defense]!.uses=3;
  b.spells['spell-spellcard-128']!.part0=100;b.spells['spell-spellcard-056']!.part0=100;
  b.spells['spell-spellcard-009']!.usesPerTurn=2;
  writeFileSync(file,JSON.stringify(b));
  const child=spawn(process.execPath,['--import','tsx','src/index.ts'],{
    cwd:fileURLToPath(new URL('..',import.meta.url)),windowsHide:true,
    env:{...process.env,HOST:'127.0.0.1',PORT:'0',DEBUG_TOOLS:'1',BALANCE_FILE:file,ADMIN_PASSWORD:''}
  });
  const clients:ReturnType<typeof connect>[]=[];
  t.after(async()=>{
    for(const c of clients)c.socket.disconnect();
    if(child.exitCode===null&&child.signalCode===null){
      const exited=once(child,'exit');child.kill();await exited;
    }
    rmSync(dir,{recursive:true,force:true});
  });
  let output='';
  child.stdout.on('data',chunk=>{output+=chunk;});child.stderr.on('data',chunk=>{output+=chunk;});
  await until(()=>!!output.match(/localhost:\d+/)||child.exitCode!==null);
  const port=/localhost:(\d+)/.exec(output)?.[1];assert.ok(port,output);
  function connect(nickname:string){
    const socket=io('http://127.0.0.1:'+port,{forceNew:true,reconnection:false,transports:['websocket']});
    const identity={nickname,token:nickname+'-abcdefghijklmnop'};
    let room:RoomSnapshot,id='';
    const seen:RoomSnapshot[]=[];
    socket.on('room:state',(r:RoomSnapshot)=>{room=r;seen.push(r);});
    const send=(event:string,data:unknown={})=>socket.timeout(5000).emitWithAck(event,data);
    async function ok(event:string,data:unknown={}){
      const reply=await send(event,data);assert.equal(reply.ok,true,event+' '+reply.error);return reply.data;
    }
    async function enter(code?:string){
      const response=code?await ok('room:join',{code,...identity}):await ok('room:create',{...identity,name:'Usage',maxPlayers:2});
      id=response.playerId;seen.push(response.room);return response.room.code as string;
    }
    const game=()=>room.game!;
    const token=()=>game().useTokens![id]!;
    const item=(key:string)=>game().inventories![id]!.find(a=>a.id===key)!;
    const use=(key:string)=>ok('game:use-artifact',{instanceId:item(key).instanceId,useToken:token()});
    const cast=(key:string,targetId?:string)=>ok('game:cast-spell',{spellId:key,targetId,useToken:token()});
    return {socket,send,ok,enter,seen,game,token,item,use,cast,get id(){return id;}};
  }
  const h=connect('Host'),g=connect('Guest');clients.push(h,g);
  const code=await h.enter();await g.enter(code);
  await h.ok('room:hero','adept');await g.ok('room:hero','warrior');
  async function start(){
    await h.ok('room:ready',true);await g.ok('room:ready',true);await h.ok('room:start');
    await until(()=>clients.every(c=>!!c.game()?.useTokens?.[c.id]));
  }
  await start();
  const active=()=>clients.find(c=>c.id===h.game().activePlayerId)!;
  const a=active(),other=a===h?g:h;
  const grant=(playerId:string,artifactId:string)=>h.ok('debug:artifact',{playerId,artifactId});
  for(const c of clients)for(const key of [potion,defense,'spellcard-056'])await grant(c.id,key);
  await grant(other.id,'spellcard-128');await grant(a.id,'spellcard-009');await grant(a.id,'spellpassive-138');
  await until(()=>!!a.item('spellpassive-138')&&!!other.item('spellcard-128'));
  const replay={instanceId:a.item(potion).instanceId,useToken:a.token()};
  const wrongOwner=await a.send('game:use-artifact',{...replay,useToken:other.token()});
  assert.equal(wrongOwner.ok,false);assert.equal(a.item(potion).remainingUses,6);
  await a.ok('game:use-artifact',replay);
  assert.notEqual(a.token(),replay.useToken); // state delivered before acknowledgement
  await a.use(potion);assert.equal(a.item(potion).remainingUses,4);
  const stale=async(reply:Promise<any>)=>{const r=await reply;assert.equal(r.ok,false);assert.match(r.error,/устарела/);};
  await stale(a.send('game:use-artifact',replay));
  const prior=a.token();a.socket.disconnect();a.socket.connect();await a.enter(code);
  assert.notEqual(a.token(),prior);assert.equal(a.item(potion).remainingUses,4);
  await stale(a.send('game:use-artifact',{...replay,useToken:prior}));
  const cast={spellId:'spell-spellcard-009',useToken:a.token()};
  const malformed=await a.send('game:cast-spell',{...cast,free:'true'});
  assert.equal(malformed.ok,false);
  assert.equal(a.game().spells![a.id]!.find(s=>s.id===cast.spellId)!.remainingUses,2);
  await a.ok('game:cast-spell',cast);await stale(a.send('game:cast-spell',cast));
  const strike=a.game().spells![a.id]!.find(x=>x.id==='spell-react-138')!;
  assert.ok(strike.available);
  const strikeToken=a.token();
  assert.equal((await a.send('game:use-artifact',{...replay,useToken:strikeToken})).ok,false);
  await other.use(defense);
  assert.equal(other.item(defense).remainingUses,2);
  assert.equal(a.item(potion).remainingUses,4);
  await a.ok('game:cast-spell',{spellId:strike.id,targetId:strike.targets[0],useToken:strikeToken});
  const beforeRoll=a.token();await a.ok('game:roll');
  await stale(a.send('game:use-artifact',{...replay,useToken:beforeRoll}));
  await until(()=>other.game().phase==='choose');
  await a.ok('game:choose',0);
  if(a.game().phase==='target')await a.ok('game:target',a.game().availableTargetIds[0]);
  await until(()=>other.game().phase==='spell');
  const delayed={instanceId:other.item(defense).instanceId,useToken:other.token()};
  await a.ok('game:pass');
  await until(()=>other.game().phase==='roll'&&other.game().activePlayerId===other.id);
  await stale(other.send('game:use-artifact',delayed));
  await other.use(potion);
  const oldFloor={instanceId:a.item(defense).instanceId,useToken:a.token()};
  await other.cast('spell-spellcard-128');
  await until(()=>h.game().phase==='rest');await h.ok('game:finish-camp');
  for(let i=0;i<2;i++){
    const recipient=clients.find(c=>c.id===h.game().rewardDraft?.playerId)!;
    await recipient.ok('game:claim-reward',{choice:'maxhp'});
    await until(()=>h.game().rewardDraft?.playerId!==recipient.id);
  }
  await h.ok('game:next-floor');await until(()=>clients.every(c=>c.game().floor===2));
  await stale(a.send('game:use-artifact',oldFloor));
  assert.equal(a.item(potion).remainingUses,4);assert.equal(other.item(potion).remainingUses,5);
  const last=active();await last.use(potion);
  const oldGame=last.token();await last.cast('spell-spellcard-056');
  await until(()=>h.game().phase==='finished');await h.ok('room:replay');
  await until(()=>clients.every(c=>!c.game()));await start();
  await stale(last.send('game:cast-spell',{spellId:'spell-spellcard-056',useToken:oldGame}));
  for(const c of clients)for(const state of c.seen)if(state.game){
    assert.deepEqual(Object.keys(state.game.useTokens!),[c.id]);
  }
});
