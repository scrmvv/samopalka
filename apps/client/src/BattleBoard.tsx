
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, CheckCircle2, Clock3, Dice5, Heart, MessageSquare, ScrollText, Wrench, X, Info } from 'lucide-react';
import { HEROES, HERO_DICE, type DiceFace, type RoomSnapshot, type CombatantSnapshot, type StatusEffect, type ArtifactAction } from '@samopalka/shared';
import { HeroSprite } from './HeroSprite';
import { DebugPanel } from './DebugPanel';
import { radialPosition, PLAYER_RING_RADIUS, visibleMonsters, monsterGridPositions, summonBoardLayout } from './boardLayout';

type TargetSetup = {targetId:string;scatterIds:string[];cleanseSelections:Record<string,Record<string,number>>};
const CLEANSEABLE=new Set<StatusEffect['kind']>(['poison','weakness','sleep','paralysis','stun','decay']);
type Props = {
  room: RoomSnapshot;
  playerId: string;
  online: boolean;
  busy: boolean;
  error: string;
  onAction: (event: string, payload: unknown) => void;
  onExit: () => void;
  onClearError: () => void;
};

const ENEMY_PATTERNS: Record<string, string[]> = {
  skeleton: ['....xxxx....','...xxxxxx...','..xxwwwwxx..','..xw0ww0wx..','..xxwwwwxx..','...xxxxxx...','....xxxx....','..xxxxxxxx..','..xx.xx.xx..','..xx.xx.xx..','..xx....xx..','............'],
  rogue: ['....pppp....','...pppppp...','..pppppppp..','..p0pppp0p..','..pppppppp..','...pppppp...','...pwwwwp...','..pppppppp..','..pppppppp..','...p....p...','..pp......pp','............'],
  archer: ['.....ww.....','....wwww....','...w0ww0w...','....wwww....','....xxxx....','...xxxwxx...','..wxxxxxxw..','...xx..xx...','...xx..xx...','..xxx..xxx..','............','............'],
  brute: ['...rrrrrr...','..rrrrrrrr..','..rr0rr0rr..','...rrrrrr...','..rrrxxrrr..','..rrxxxxrr..','.rrrxxxxrrr.','.rrrxxxxrrr.','...rr..rr...','...rr..rr...','..rr....rr..','............'],
  boss: ['....rrrr....','...rxxxxr...','..rx0xx0xr..','..rxxxxxxr..','...rrrrrr...','..rrxxxxrr..','.rrrxxxxrrr.','.rrrxxxxrrr.','..rxxxxxxr..','..rr.rr.rr..','..rr.rr.rr..','............']
};
const MONSTER_VARIANTS = ['skeleton','rogue','archer','brute'] as const;
function EnemySprite({ variant }: { variant: string }) {
  const palette: Record<string,string> = { x:'#74838a',w:'#ccd4c7','0':'#d66359',p:'#6c657e',r:'#a55c50' };
  return <svg className="battle-pixel" viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true">
    {(ENEMY_PATTERNS[variant] ?? ENEMY_PATTERNS.skeleton).flatMap((line,y)=>[...line].map((ch,x)=>ch==='.' ? null : <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={palette[ch] || '#9fb2ae'}/>))}
  </svg>;
}
function EffectMark({face}:{face:DiceFace}) {
  return <span className={'battle-effect-symbol type-'+face.kind} aria-hidden="true">
    {face.kind==='strike' ? '⚔' : face.kind==='shield' ? '◆' : face.kind==='heal' ? '+' : face.kind==='mana' ? '✧' : face.kind==='special' ? '✦' : '−'}
  </span>;
}
function CombatStats({ entity }:{ entity:CombatantSnapshot | undefined }) {
  if (!entity) return null;
  return <span className="combat-token-stats">
    <span className="combat-hp"><Heart size={10} fill="currentColor"/> {entity.hp}/{entity.maxHp}</span>
    {entity.shield>0 && <span className="combat-shield">◆ {entity.shield}</span>}
    {entity.kind==='hero' && <span className="combat-mana">✧ {entity.mana}/{entity.maxMana}</span>}
  </span>;
}
const BINARY_EFFECTS=new Set<StatusEffect['kind']>(['stun','sleep','paralysis','petrified','immortal','healFaces']);
const EFFECT_INFO: Record<StatusEffect['kind'],{symbol:string;label:string}> = {
  poison:{symbol:'☠',label:'Яд'}, weakness:{symbol:'↓',label:'Слабость'},
  stun:{symbol:'✦',label:'Оглушение'}, sleep:{symbol:'☾',label:'Сон'},
  paralysis:{symbol:'⚡',label:'Паралич'}, dodge:{symbol:'↝',label:'Уворот'},
  regeneration:{symbol:'✚',label:'Регенерация'}, decay:{symbol:'−',label:'Гниение'},
  petrified:{symbol:'◇',label:'Окаменение'}, immortal:{symbol:'∞',label:'Бессмертие'}, extraTurn:{symbol:'↻',label:'Дополнительный ход'}, healFaces:{symbol:'✚',label:'Самолечение на всех гранях'}
};
function StatusBadges({entity}:{entity:CombatantSnapshot|undefined}){
  // Petrification must remain visible even if the hero has three or more statuses.
  const effects=(entity?.effects??[]).filter(e=>e.amount>0)
    .sort((a,b)=>Number(['petrified','immortal','extraTurn','healFaces'].includes(b.kind))-Number(['petrified','immortal','extraTurn','healFaces'].includes(a.kind))); 
  if(!effects.length)return null;
  const visibleCount=Math.max(3,effects.filter(e=>['petrified','immortal','extraTurn','healFaces'].includes(e.kind)).length);
  return <span className="combat-effect-pills" aria-label="Активные эффекты">
    {effects.slice(0,visibleCount).map((effect,i)=>
      <span key={`${effect.kind}-${i}`} className={'combat-effect-pill status-'+effect.kind}
        title={`${EFFECT_INFO[effect.kind].label}${BINARY_EFFECTS.has(effect.kind)?'':`: ${effect.amount}`}`}>
        {EFFECT_INFO[effect.kind].symbol}{BINARY_EFFECTS.has(effect.kind)?'':effect.amount}
      </span>)}
    {effects.length>visibleCount && <span className="combat-effect-pill" title={effects.slice(visibleCount).map(e=>EFFECT_INFO[e.kind].label).join(', ')}>+{effects.length-visibleCount}</span>}
  </span>;
}
function DieCell({face, number, action}:{face:DiceFace;number:number;action?:()=>void}) {
  const classes = 'battle-die type-'+face.kind+(action?' interactive':'')+(face.blocked?' recharging':'');
  const contents = <><span className="battle-die-no">{number}</span><EffectMark face={face}/><strong>{face.label}</strong>{face.blocked&&<small>ПЕРЕЗАРЯДКА</small>}</>;
  return action ? <button className={classes} type="button" title={face.note ?? face.label} onClick={action}>{contents}</button> : <div className={classes} title={face.note ?? face.label}>{contents}</div>;
}
function RelicControls({choice,faces,entities,effects,disabled,onUse}:{choice:ArtifactAction;faces:readonly DiceFace[];entities:Map<string,CombatantSnapshot>;effects:{key:string;label:string;amount:number}[];disabled:boolean;onUse:(data:unknown)=>void}){
  const [targets,setTargets]=useState<string[]>([]);
  const [face,setFace]=useState('');
  const [clean,setClean]=useState<Record<string,number>>({});
  const [expanded,setExpanded]=useState(false);
  const count=choice.count??1;
  const availableTargets=choice.targets??[];
  const selected=targets.filter(t=>availableTargets.includes(t)).slice(0,count);
  const selectedFace=face!==''&&choice.faceIndices?.includes(Number(face));
  const picks:Record<string,number>=Object.fromEntries(effects.flatMap(e=>{const n=Math.min(e.amount,Math.max(0,clean[e.key]??0));return n>0?[[e.key,n]]:[];}));
  const spent=Object.values(picks).reduce((a,b)=>a+b,0);
  const need=choice.amount??0;
  const ready=choice.kind==='use'||(choice.kind==='target'&&selected.length===count)||(choice.kind==='face'&&selectedFace)||(choice.kind==='cleanse'&&spent===need);
  const locked=disabled||!choice.available;
  const submit=()=>{onUse({instanceId:choice.instanceId,...(choice.kind==='target'?{targetIds:selected}:choice.kind==='face'?{faceIndex:Number(face)}:choice.kind==='cleanse'?{cleanseSelections:picks}:{})});setExpanded(false);setTargets([]);setFace('');setClean({});};
  useEffect(()=>{if(!choice.available)setExpanded(false);},[choice.available]);
  return <div className="battle-relic-controls">
    {choice.charges!==undefined&&<small>Осталось применений: {choice.charges}</small>}
    {choice.kind==='use'?<button type="button" disabled={locked} onClick={submit}>Применить</button>:<button type="button" disabled={locked} onClick={()=>setExpanded(v=>!v)}>{expanded?'Отмена':'Выбрать действие'}</button>}
    {expanded&&!locked&&choice.kind==='target'&&<div className="battle-relic-options"><small>Выберите {count} {count===1?'цель':'цели'}</small>{availableTargets.map(id=><label key={id}><input type={count===1?'radio':'checkbox'} name={`relic-${choice.instanceId}`} checked={selected.includes(id)} onChange={()=>setTargets(old=>{const valid=old.filter(x=>availableTargets.includes(x));return count===1?[id]:valid.includes(id)?valid.filter(x=>x!==id):valid.length<count?[...valid,id]:valid;})}/>{entities.get(id)?.name??id}{entities.get(id)?.kind==='hero'&&!entities.get(id)?.alive?' (погиб)':''}</label>)}</div>}
    {expanded&&!locked&&choice.kind==='face'&&<label className="battle-relic-options">Выберите грань<select value={selectedFace?face:''} onChange={e=>setFace(e.target.value)}><option value="">— Грань —</option>{choice.faceIndices?.map(i=><option key={i} value={i}>{i+1}. {faces[i]?.label}</option>)}</select></label>}
    {expanded&&!locked&&choice.kind==='cleanse'&&<div className="battle-relic-options"><small>Очищение: {spent}/{need}</small>{effects.map(e=><label key={e.key}>{e.label} ({e.amount})<input type="number" min="0" max={e.amount} step="1" value={picks[e.key]??0} onChange={event=>setClean(old=>({...old,[e.key]:Math.min(e.amount,Math.max(0,Math.floor(Number(event.target.value)||0)))}))}/></label>)}</div>}
    {expanded&&!locked&&choice.kind!=='use'&&<button type="button" disabled={!ready} onClick={submit}>Подтвердить</button>}
  </div>;
}
export function BattleBoard({room,playerId,online,busy,error,onAction,onExit,onClearError}:Props) {
  const game = room.game!;
  const [tick,setTick] = useState(Date.now());
  const [leaveConfirm,setLeaveConfirm] = useState(false);
  const [chatOpen,setChatOpen] = useState(false);
  const [debugOpen,setDebugOpen] = useState(false);
  const [inspectedFoe,setInspectedFoe] = useState<string|null>(null);
  const [rewardFaceIndex,setRewardFaceIndex] = useState<number|null>(null);
  const [selectedReward,setSelectedReward] = useState<string|null>(null);
  const [targetSetup,setTargetSetup] = useState<TargetSetup|null>(null);
  const [pendingSpell,setPendingSpell] = useState<{id:string;free:boolean}|null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const [boardSize,setBoardSize] = useState({width:1050,height:700});
  useEffect(()=>{
    const board=boardRef.current;
    if(!board)return;
    const observer=new ResizeObserver(entries=>{
      const rect=entries[0]?.contentRect;
      if(rect && rect.width>0 && rect.height>0) {
        setBoardSize(old=>old.width===rect.width&&old.height===rect.height ? old : {width:rect.width,height:rect.height});
      }
    });
    observer.observe(board);
    return ()=>observer.disconnect();
  },[]);
  useEffect(() => {
    if (!leaveConfirm && !debugOpen && !inspectedFoe) return;
    const oldOverflow=document.body.style.overflow;
    document.body.style.overflow='hidden';
    return () => {document.body.style.overflow=oldOverflow;};
  }, [leaveConfirm,debugOpen,inspectedFoe]);
  useEffect(() => {
    if (!leaveConfirm) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLeaveConfirm(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [leaveConfirm]);
  const [flashes,setFlashes] = useState<{key:number;targetId:string;type:string}[]>([]);
  const lastSeenEvent = useRef<number>(game.events.at(-1)?.id ?? 0);
  const flashTimers = useRef<number[]>([]);
  const logRef = useRef<HTMLDivElement>(null);
  const lastLogId = game.events.at(-1)?.id ?? 0;
  useEffect(() => {
    const newEvents = game.events.filter(e => e.id > lastSeenEvent.current);
    lastSeenEvent.current = lastLogId;
    const effects = newEvents.flatMap(e => e.visual?.targetId ? [{key:e.id,targetId:e.visual.targetId,type:e.visual.type}] : []);
    if (effects.length) {
      setFlashes(old => [...old,...effects].slice(-12));
      const timer = window.setTimeout(() => setFlashes(old => old.filter(item => !effects.some(e => e.key===item.key))), 1050);
      flashTimers.current.push(timer);
    }
    if (logRef.current) logRef.current.scrollTop = 0;
  }, [lastLogId, game.events]);
  useEffect(() => () => flashTimers.current.forEach(timer => window.clearTimeout(timer)), []);
  const visualFor = (id:string) => flashes.filter(e=>e.targetId===id);

  useEffect(()=> { const interval = window.setInterval(()=>setTick(Date.now()),200); return ()=>window.clearInterval(interval); },[]);
  const [serverOffset,setServerOffset] = useState(()=>game.serverTime-Date.now());
  useEffect(()=>{setServerOffset(game.serverTime-Date.now());},[game.serverTime]);
  const left = game.deadlineAt === null ? 0 : Math.max(0,Math.ceil((game.deadlineAt-tick-serverOffset)/1000));
  const restLeft = game.restTransitionDeadlineAt==null ? 0 : Math.max(0,Math.ceil((game.restTransitionDeadlineAt-tick-serverOffset)/1000));
  const mine = room.players.find(p=>p.id===playerId);
  const mineHero = HEROES.find(h=>h.id===mine?.heroId);
  const active = room.players.find(p=>p.id===game.activePlayerId);
  const myTurn = Boolean(mine && game.activePlayerId===mine.id && online);
  const canAct = myTurn && !busy && left>0 && ['roll','choose','target','spell'].includes(game.phase);
  const displayFaces=(id:string,original:readonly DiceFace[])=>{
    const buff=game.combatants.find(c=>c.id===id)?.effects?.find(e=>e.kind==='healFaces');
    return buff?original.map(face=>face.label.toLocaleLowerCase('ru-RU').includes('самолечение')?face:{...face,label:`${face.label} · Самолечение`,note:`${face.label} · Временное самолечение: ${face.value*buff.amount} HP при применении.`}):original;
  };
  const faces = mine?.heroId ? displayFaces(playerId,game.diceFaces?.[playerId] ?? HERO_DICE[mine.heroId]) : [];
  const myArtifacts = game.inventories?.[playerId] ?? [];
  const mySpells = game.spells?.[playerId] ?? [];
  const freeCastReady = game.spellFree?.[playerId]===true;
  const reward = game.rewardDraft;
  const rewardActor = room.players.find(p=>p.id===reward?.playerId);
  useEffect(()=>{setSelectedReward(null);setRewardFaceIndex(null);},[reward?.playerId,game.floor]);
  const camp = game.campRest;
  const waitingForCampRoll = Boolean(camp?.pendingPlayerIds.includes(playerId));
  const mayChooseReward = game.phase==='rest' && reward?.playerId===playerId && online && !busy;
  const activeFaces = active?.heroId ? displayFaces(active.id,game.diceFaces?.[active.id] ?? HERO_DICE[active.heroId]) : [];
  const title = game.phase==='summon' ? 'ХОД СОЮЗНОГО МОНСТРА' : game.phase==='enemy' ? 'ХОД МОНСТРОВ' : game.phase==='paused' ? 'ИГРА ПРИОСТАНОВЛЕНА' : game.phase==='rest' ? (camp?.completed ? 'ПРИВАЛ · НАГРАДЫ' : 'ПРИВАЛ · БРОСОК') : game.phase==='finished' ? 'ПАРТИЯ ОКОНЧЕНА' : myTurn ? 'ВАШ ХОД' : `ХОДИТ: ${active?.nickname ?? 'ИГРОК'}`;
  const awaiting = game.phase==='summon'&&online ? (myTurn?'Выберите цель союзного монстра.':'Владелец выбирает цель союзного монстра.') : !online ? 'Соединение прервано. Возвращаемся в игру…' : game.phase==='paused' ? 'В комнате не осталось участников.' : game.phase==='enemy' ? (game.bossRollPlayerId?game.bossRollPlayerId===playerId?'Бросьте один кубик для выбора цели босса.':`${room.players.find(p=>p.id===game.bossRollPlayerId)?.nickname??'Игрок'} бросает кубик цели босса.`:'Монстры готовятся ответить…') : game.phase==='rest' ? (camp?.completed ? 'Привал: герои выбирают артефакты и улучшения кубиков.' : 'Привал: каждый игрок бросает кубик для восстановления HP.') : game.phase==='finished' ? 'Результат партии отображается на поле.' : myTurn ? game.phase==='roll' ? 'Бросьте два кубика.' : game.phase==='choose' ? 'Выберите одну из двух граней.' : game.phase==='spell' ? 'Можно применять заклинания или завершить ход.' : 'Выберите подсвеченную цель на поле.' : 'Ожидайте действия другого игрока.';
  const rolls = useMemo(()=>game.rolls?.map((n,i)=>({n,index:i,face: activeFaces[n-1]})) ?? [],[game.rolls,activeFaces]);
  // Dead monsters remain in the server's history but must not occupy table space.
  // Keep the original sprite index so survivors do not change appearance after kills.
  const allMonsters = game.combatants.filter(c => c.kind === 'monster'||c.kind==='ally');
  const monsters = [...allMonsters.filter(c=>c.kind==='ally'&&c.alive),...visibleMonsters(allMonsters)].map(c => ({
    id:c.id, ownerId:c.ownerId, ownerNickname:room.players.find(p=>p.id===c.ownerId)?.nickname ?? 'герой',
    variant: MONSTER_VARIANTS[allMonsters.indexOf(c) % MONSTER_VARIANTS.length], name:c.name,
    allied:c.kind==='ally', behindTrait:Boolean(game.foeInfo?.[c.id]?.description.includes('Позади:')), behind:c.kind==='monster'&&(allMonsters.some(a=>a.kind==='ally'&&a.alive&&a.ownerId===c.ownerId)||Boolean(game.foeInfo?.[c.id]?.description.includes('Позади:')))
  }));
  const hasAllies=monsters.some(m=>m.allied);
  const summonLayout=useMemo(()=>hasAllies?summonBoardLayout(monsters,room.players.map(p=>p.id),boardSize.width,game.combatants.some(c=>c.id==='boss'&&c.alive)):null,
    [hasAllies,boardSize.width,JSON.stringify(monsters),room.players.map(p=>p.id).join('|'),game.combatants.some(c=>c.id==='boss'&&c.alive)]);
  const monsterPositions = summonLayout?.positions ?? monsterGridPositions(monsters, room.players.map(p => p.id), boardSize);
  const combatants = useMemo(() => new Map(game.combatants.map(c => [c.id, c])), [game.combatants]);
  const selectedSpell=mySpells.find(choice=>choice.id===pendingSpell?.id);
  const canTarget = (id: string) => game.phase==='summon' ? myTurn&&!busy&&left>0&&!targetSetup&&game.availableTargetIds.includes(id) : canAct && !targetSetup && (pendingSpell ? !!selectedSpell?.available && selectedSpell.targets.includes(id) : game.phase==='target' && game.availableTargetIds.includes(id));
  const scatter=game.phase==='summon'?Object.keys(game.scatterCandidates??{}).length>0:pendingSpell?Boolean(selectedSpell?.scatterCandidates):Boolean(game.pendingAction?.label.toLocaleLowerCase('ru-RU').includes('разброс'));
  const cleansing=pendingSpell?selectedSpell?.cleansePoints!==undefined:Boolean(game.pendingAction?.label.toLocaleLowerCase('ru-RU').includes('очищение'));
  const reviveCount=pendingSpell?selectedSpell?.reviveCount??0:game.pendingAction?.reviveCount??0;
  const multiRevive=reviveCount>1;
  const optionalHeroes=pendingSpell?selectedSpell?.optionalHeroIds:game.pendingAction?.optionalHeroIds;
  const candidateIds=(id:string)=>optionalHeroes??(multiRevive?(pendingSpell?selectedSpell?.targets??[]:game.availableTargetIds).filter(t=>t!==id):(pendingSpell?selectedSpell?.scatterCandidates?.[id]:game.scatterCandidates?.[id])??[]);
  const affectedIds=targetSetup?(pendingSpell&&selectedSpell?.cleanseAllHeroIds?selectedSpell.cleanseAllHeroIds:[targetSetup.targetId,...targetSetup.scatterIds]):[];
  const cleanseable=(id:string)=>game.cleanseOptions?.[id]??(combatants.get(id)?.effects??[]).filter(e=>CLEANSEABLE.has(e.kind)&&e.amount>0).map(e=>({key:e.kind,label:EFFECT_INFO[e.kind].label,amount:e.amount}));
  const cleanseNeed=(id:string)=>Math.min((pendingSpell?selectedSpell?.cleansePoints:game.targetPowers?.[id]??game.pendingAction?.value)??0,cleanseable(id).reduce((sum,e)=>sum+e.amount,0));
  const cleanseSpent=(id:string)=>Object.values(targetSetup?.cleanseSelections[id]??{}).reduce((a,b)=>a+b,0);
  const scatterRequired=targetSetup?(multiRevive?Math.max(0,reviveCount-1):scatter?Math.min(2,candidateIds(targetSetup.targetId).length):0):0;
  const readyToSubmit=Boolean(targetSetup&&(!pendingSpell||selectedSpell?.available)&&(optionalHeroes||targetSetup.scatterIds.length===scatterRequired)&&affectedIds.every(id=>!cleansing||cleanseSpent(id)===cleanseNeed(id)));
  useEffect(()=>setTargetSetup(null),[game.phase,game.activePlayerId,game.pendingAction?.faceIndex,game.pendingAction?.automatic]);
  useEffect(()=>setPendingSpell(null),[game.activePlayerId,game.phase]);
  useEffect(()=>{if(pendingSpell&&!selectedSpell?.available){setPendingSpell(null);setTargetSetup(null);}},[pendingSpell,selectedSpell?.available]);
  const startSpell=(spellId:string,free:boolean)=>{
    if(!canAct)return;
    const choice=mySpells.find(s=>s.id===spellId);
    if(!choice?.available)return;
    setTargetSetup(null);
    // Mass cleansing needs one allocation per affected hero, even without target click.
    const autoTarget=choice.targets.length===1&&choice.targets[0]===playerId?playerId:undefined;
    if(choice.optionalHeroIds){setPendingSpell({id:spellId,free});setTargetSetup({targetId:'',scatterIds:[],cleanseSelections:{}});return;}
    if(choice.targets.length===0 || autoTarget){
      const affected=choice.cleanseAllHeroIds??(autoTarget?[autoTarget]:[]);
      if((autoTarget&&(choice.scatterCandidates?.[autoTarget]?.length??0)>0)||((choice.cleansePoints??0)>0&&affected.some(id=>cleanseable(id).length>0))){
        setPendingSpell({id:spellId,free});
        setTargetSetup({targetId:autoTarget??'',scatterIds:[],cleanseSelections:{}});return;
      }
      onAction('game:cast-spell',{spellId,free,...(choice.targets.length===1?{targetId:playerId}:{})});
      setPendingSpell(null);
      return;
    }
    setPendingSpell({id:spellId,free});
  };
  const pickTarget = (id: string) => {
    if(!canTarget(id))return;
    if(game.phase==='summon'){if(scatter&&candidateIds(id).length){setTargetSetup({targetId:id,scatterIds:[],cleanseSelections:{}});return;}onAction('game:target',id);return;}
    if(pendingSpell){
      if(multiRevive||(scatter&&candidateIds(id).length>0)){setTargetSetup({targetId:id,scatterIds:[],cleanseSelections:{}});return;}
      if((selectedSpell?.cleansePoints??0)>0&&cleanseable(id).length>0){setTargetSetup({targetId:id,scatterIds:[],cleanseSelections:{}});return;}
      onAction('game:cast-spell',{spellId:pendingSpell.id,targetId:id,free:pendingSpell.free});
      setPendingSpell(null);
      return;
    }
    if(multiRevive||optionalHeroes){setTargetSetup({targetId:id,scatterIds:[],cleanseSelections:{}});return;}
    if(!scatter&&!cleansing){onAction('game:target', id);return;}
    const needCleanse=cleanseable(id).length>0;
    if(!candidateIds(id).length&&!needCleanse){
      onAction('game:target',{targetId:id,...(scatter?{scatterIds:[]}:{})});return;
    }
    setTargetSetup({targetId:id,scatterIds:[],cleanseSelections:{}});
  };
  const toggleScatter=(id:string)=>setTargetSetup(old=>{
    if(!old)return old;
    const already=old.scatterIds.includes(id);
    const scatterIds=already?old.scatterIds.filter(x=>x!==id):(optionalHeroes||old.scatterIds.length<scatterRequired)?[...old.scatterIds,id]:old.scatterIds;
    const clean={...old.cleanseSelections};if(already)delete clean[id];
    return {...old,scatterIds,cleanseSelections:clean};
  });
  const allocate=(id:string,kind:string,delta:number)=>setTargetSetup(old=>{
    if(!old)return old;
    const count=old.cleanseSelections[id]?.[kind]??0;
    const maximum=cleanseable(id).find(e=>e.key===kind)?.amount??0;
    if(count+delta<0||count+delta>maximum||(delta>0&&Object.values(old.cleanseSelections[id]??{}).reduce((a,b)=>a+b,0)>=cleanseNeed(id)))return old;
    return {...old,cleanseSelections:{...old.cleanseSelections,[id]:{...old.cleanseSelections[id],[kind]:count+delta}}};
  });
  const submitTargets=()=>{
    if(!targetSetup||!readyToSubmit)return;
    if(pendingSpell){
      onAction('game:cast-spell',{spellId:pendingSpell.id,free:pendingSpell.free,...(targetSetup.targetId?{targetId:multiRevive?[targetSetup.targetId,...targetSetup.scatterIds]:targetSetup.targetId}:{}),cleanseSelections:targetSetup.cleanseSelections,...((scatter||optionalHeroes)?{scatterIds:targetSetup.scatterIds}:{})});
      setPendingSpell(null);setTargetSetup(null);return;
    }
    onAction('game:target',{targetId:targetSetup.targetId,...((scatter||multiRevive||optionalHeroes)?{scatterIds:targetSetup.scatterIds}:{}),...(cleansing?{cleanseSelections:targetSetup.cleanseSelections}:{})});
    setTargetSetup(null);
  };

  return <main className="battle-shell battle-circular-shell">
    <div className="battle-topline">
      <div>
        <div className="overline">ПОДЗЕМЕЛЬЕ · {room.name}</div>
        <h1>ПУТЬ ПРОКЛЯТЫХ</h1>
        <p>ЭТАЖ {game.floor} <span>·</span> {title}</p>
      </div>
      <div className="battle-toolbar">
        {room.debug && mine?.isHost && <button type="button" className="battle-debug-trigger" onClick={()=>setDebugOpen(true)} title="Тестовая панель"><Wrench size={15}/> ТЕСТ</button>}
        <button type="button" className="battle-icon-button" onClick={()=>setChatOpen(v=>!v)} aria-pressed={chatOpen} title="Чат"><MessageSquare size={16}/></button>
        <div className={'battle-timer panel '+(left<=5&&game.deadlineAt!==null?'urgent':'')}><Clock3 size={18}/><div className="battle-timer-value"><strong>{game.deadlineAt===null?'—':left}</strong><span>{game.phase==='rest'?'НАГРАДА · СЕК':'СЕК'}</span></div></div>
      </div>
    </div>

    <div className="battle-layout-circular">
      <section className="battle-stage-circle panel" aria-label="Поле боя">
        <span className="battle-hidden-status" aria-live="polite">{awaiting}</span>
        <div className={`table-board players-${room.players.length}${hasAllies?(boardSize.width<=620?" with-allies summon-compact":" with-allies"):""}`} style={summonLayout?{height:summonLayout.height+2,minHeight:summonLayout.height+2}:undefined} ref={boardRef}>

          {room.players.map((p, index)=>{
            const hero = p.heroId ? HEROES.find(h=>h.id===p.heroId) : null;
            return <div key={p.id} className={'table-seat lane-'+(index%6)+' '+(p.id===playerId?'self ':'')+(p.id===game.activePlayerId&&game.phase!=='summon'?'active ':'')+(!p.connected?'offline':'')} style={summonLayout?.seats[index]??radialPosition(index, room.players.length, PLAYER_RING_RADIUS)}>
              <button type="button" disabled={!canTarget(p.id)} onClick={()=>pickTarget(p.id)}
                className={'table-seat-card token-interaction '+(canTarget(p.id)?'can-target ':'')+(!combatants.get(p.id)?.alive?'defeated':'')} title={canTarget(p.id)?'Выбрать цель':''}>
                <div className="table-seat-sprite">{p.heroId ? <HeroSprite id={p.heroId} compact/> : <div className="empty-seat">+</div>}</div>
                <strong className="combat-token-name" title={p.nickname}><span>{p.nickname}{p.id===playerId?' · ВЫ':''}</span></strong>
                <small>{hero?.name ?? 'Герой не выбран'}</small>
                <CombatStats entity={combatants.get(p.id)}/>{visualFor(p.id).map(e=><span key={e.key} className={'battle-token-flash flash-'+e.type} aria-hidden="true"/>)}
              </button>
              {p.id===game.activePlayerId && game.phase!=='summon' && <span className="table-turn-badge" aria-hidden="true">ХОД</span>}
              <StatusBadges entity={combatants.get(p.id)}/>
            </div>;
          })}

          {monsters.map((monster, index)=>{
            // Taunted or summoned monsters may share an owner; each gets its own
            // click-safe position rather than overlapping their sprites.
            const crowded = monsters.length > room.players.length || monsters.some((other,i)=>i!==index && other.ownerId===monster.ownerId);
            const ownerActive = monster.ownerId === game.activePlayerId;
            return <div key={monster.id} title={`${monster.name} — напротив ${monster.ownerNickname}`} className={'table-monster lane-'+(index%6)+' '+(ownerActive?'active':'')+(crowded?' crowded':'')+(monster.behindTrait?' behind':'')+(monster.allied?' allied':'')+(game.activeSummonId===monster.id?' summon-active':'')} style={monsterPositions[index]}>
              <button type="button" onClick={()=>canTarget(monster.id)?pickTarget(monster.id):setInspectedFoe(monster.id)} title={canTarget(monster.id)?'Выбрать цель':'Открыть описание монстра'} className={'table-monster-card token-interaction '+(canTarget(monster.id)?'can-target ':'')}>
                <EnemySprite variant={monster.variant}/>
                <strong className="combat-token-name" title={monster.name}><span>{monster.name}</span></strong>{monster.allied&&<span className="summon-label">{game.activeSummonId===monster.id?'ХОД · СОЮЗНИК':'СОЮЗНИК'}</span>}
                <CombatStats entity={combatants.get(monster.id)}/>{game.foeInfo?.[monster.id]?.currentAction && <span className="battle-monster-face" title={game.foeInfo[monster.id]!.currentAction}>⚔ {game.foeInfo[monster.id]!.currentAction!.split(',').at(-1)?.trim()}</span>}{!hasAllies&&<StatusBadges entity={combatants.get(monster.id)}/>}{visualFor(monster.id).map(e=><span key={e.key} className={'battle-token-flash flash-'+e.type} aria-hidden="true"/>)}
              </button>
              <button type="button" className="battle-foe-info" onClick={()=>setInspectedFoe(monster.id)} title={`Прочитать способности: ${monster.name}`} aria-label={`Способности монстра ${monster.name}`}><Info size={13}/></button>
              {hasAllies&&<StatusBadges entity={combatants.get(monster.id)}/>}
            </div>;
          })}

          {combatants.get('boss')?.alive && <div className="table-boss-core">
            <button type="button" onClick={()=>canTarget('boss')?pickTarget('boss'):setInspectedFoe('boss')} title={canTarget('boss')?'Выбрать босса':'Открыть описание босса'} className={'boss-card token-interaction '+(canTarget('boss')?'can-target ':'')}>
              <EnemySprite variant="boss"/>
              <strong className="combat-token-name" title={combatants.get('boss')?.name ?? 'БОСС'}><span>{(combatants.get('boss')?.name ?? 'БОСС').replace(/^Крысинный король$/iu,'Крысиный король')}</span></strong>
              <CombatStats entity={combatants.get('boss')}/><StatusBadges entity={combatants.get('boss')}/>{visualFor('boss').map(e=><span key={e.key} className={'battle-token-flash flash-'+e.type} aria-hidden="true"/>)}
              <small>Общая цель для всех игроков</small>
            </button>
            <button type="button" className="battle-foe-info boss-info" onClick={()=>setInspectedFoe('boss')} title="Прочитать способности босса" aria-label="Способности босса"><Info size={14}/></button>
          </div>}
        </div>
        {(game.phase==='rest' || game.phase==='finished') && <div className="battle-milestone panel" role="status">
          <h2>{game.phase==='rest' ? `Этаж ${game.floor} пройден!` : game.result?.reason==='six_floors' ? 'Все 6 этажей пройдены!' : game.result?.reason==='last_survivor' ? 'Последний выживший!' : 'Партия окончена'}</h2>
          <p>{game.phase==='rest' ? (camp?.completed?'Все броски на привале сделаны. Выберите награду; на каждого игрока даётся 60 секунд.':'Каждый игрок сам бросает d6. Восстановление: 2 + результат кубика (не выше максимума HP).') : game.result?.reason==='party_wiped' ? 'Никому не удалось выжить.' : game.result?.winnerIds.includes(playerId) ? 'Вы среди победителей.' : 'Результат зафиксирован на сервере.'}</p>
          {game.phase==='rest' && camp && !camp.completed && <div className="battle-reward-panel battle-camp-panel">
            <div className="battle-reward-current">Бросили кубик: {camp.results.length} из {room.players.length} · {restLeft} сек.</div>
            <div className="battle-camp-results">
              {room.players.map(p=>{
                const result=camp.results.find(r=>r.playerId===p.id);
                return <div key={p.id} className="battle-camp-result">
                  <strong>{p.nickname}</strong>
                  <span>{result?`🎲 ${result.die} · +${result.healed} HP · ${result.hp}/${result.maxHp}`:'Ожидает броска'}</span>
                </div>;
              })}
            </div>
            {waitingForCampRoll
              ? <button type="button" className="button button-primary" disabled={!online||busy} onClick={()=>onAction('game:roll-camp',{})}>🎲 Бросить d6 и восстановить здоровье</button>
              : <small>Ваш бросок принят. Ожидаем остальных участников.</small>}
            {mine?.isHost && <button type="button" className="button button-secondary" disabled={!online||busy||restLeft===0} onClick={()=>onAction('game:finish-camp',{})}>К выбору артефактов</button>}
            <small>При переходе сервер бросит d6 за тех, кто ещё не бросил.</small>
          </div>}
          {game.phase==='rest' && reward && <div className="battle-reward-panel">
            <div className="battle-reward-current" role="status">{reward.completed?`Все награды выбраны. Следующий этаж через ${restLeft} сек.`:`Сейчас выбирает: ${rewardActor?.nickname ?? 'участник'} · ${left} сек.`}</div>
            {!reward.completed && !selectedReward && <>
              <p className="battle-reward-explainer">Сначала выберите награду. Если она изменяет кубик, следующим шагом выберете конкретную грань.</p>
              <div className="battle-reward-options">
                {reward.offers.map(card=><div className="battle-reward-card" key={card.id}>
                  <span className="battle-reward-tier">Тир {card.tier} · {card.group}</span>
                  <strong>{card.title}</strong>
                  <p>{card.description}</p>
                  <button type="button" className="button button-primary" disabled={!mayChooseReward||left===0} onClick={()=>{
                    if(card.kind==='face'||card.kind==='doubleface'){setSelectedReward(card.id);setRewardFaceIndex(null);}
                    else onAction('game:claim-reward',{choice:card.id});
                  }}>{card.kind==='face'||card.kind==='doubleface'?'Выбрать → грань':'Получить артефакт'}</button>
                </div>)}
              </div>
              <div className="battle-reward-alternatives">
                <button type="button" className="button button-secondary" disabled={!mayChooseReward||left===0} onClick={()=>onAction('game:claim-reward',{choice:'maxhp'})}>Вместо артефакта: +2 макс. HP</button>
                <button type="button" className="button button-secondary" disabled={!mayChooseReward||left===0} onClick={()=>{setSelectedReward('faceup');setRewardFaceIndex(null);}}>Вместо артефакта: +1 к грани →</button>
              </div>
            </>}
            {!reward.completed && selectedReward && <div className="battle-reward-second-step">
              <h3>Шаг 2 · Выберите грань кубика</h3>
              <p>{selectedReward==='faceup'?'Усиление выбранной грани на +1':reward.offers.find(card=>card.id===selectedReward)?.title??'Артефакт'}</p>
              <div className="battle-reward-face-grid">
                {faces.map((face,index)=><button key={index} type="button" className={'battle-reward-face-tile '+(rewardFaceIndex===index?'selected':'')} disabled={!mayChooseReward||left===0} onClick={()=>setRewardFaceIndex(index)}>
                  <span>СТОРОНА {index+1}</span><strong>{face.label}</strong>
                </button>)}
              </div>
              <div className="battle-reward-second-actions">
                <button type="button" className="button button-secondary" disabled={!mayChooseReward} onClick={()=>{setSelectedReward(null);setRewardFaceIndex(null);}}>← Назад к наградам</button>
                <button type="button" className="button button-primary" disabled={!mayChooseReward||rewardFaceIndex===null||left===0} onClick={()=>onAction('game:claim-reward',{choice:selectedReward,faceIndex:rewardFaceIndex})}>Подтвердить замену грани</button>
              </div>
            </div>}
            {reward.completed && mine?.isHost && <button className="button button-primary" disabled={busy || !online} onClick={()=>onAction('game:next-floor',{})}>Перейти на этаж {game.floor+1}</button>}
            {reward.completed && !mine?.isHost && <small>Ожидаем перехода от хоста.</small>}
            <small>Выбрали награду: {reward.chosenIds.length} из {room.players.length}</small>
          </div>}
          {game.phase==='finished' && mine?.isHost && <button className="button button-primary battle-replay" disabled={busy || !online} onClick={()=>onAction('room:replay', {})}>Вернуть отряд в лобби</button>}
          {game.phase==='finished' && !mine?.isHost && <small>Ожидаем хоста — он может вернуть всех в лобби без нового кода комнаты.</small>}
        </div>}
      </section>

      <aside className="battle-side-column">
        <section className="battle-panel-combined panel">
          <div className="battle-section-heading compact">
            <h2><Dice5 size={16}/> КУБИК И АРТЕФАКТЫ</h2>
            <span>{mineHero?.name ?? 'Герой'}</span>
          </div>
          {game.phase==='summon'&&<div className="battle-summon-prompt"><strong>{combatants.get(game.activeSummonId??'')?.name} · союзник</strong><small>{myTurn?'Выбери подсвеченную цель на поле. Кубики героя будут доступны после хода союзника.':'Владелец выбирает цель.'}</small></div>}
          {targetSetup && myTurn && (game.phase==='target'||game.phase==='summon'||pendingSpell) && <div className="battle-target-setup panel" role="dialog" aria-label="Настроить действие">
            <h3>Подтверждение действия</h3>
            <p>{pendingSpell?selectedSpell?.title:optionalHeroes?'Массовое действие:':'Основная цель:'} <strong>{optionalHeroes?'Все монстры и босс':targetSetup.targetId?combatants.get(targetSetup.targetId)?.name:'Все герои'}</strong></p>
            {(scatter||multiRevive||optionalHeroes) && <div className="battle-target-options"><strong>{optionalHeroes?'Все монстры и босс уже выбраны. Дополнительно можно выбрать героев:':multiRevive?`Воскрешение: выберите ещё ${scatterRequired} погибших героев`:`Разброс: выберите ${scatterRequired} соседних существ`}</strong>
              {candidateIds(targetSetup.targetId).length===0?<small>Соседей нет — действует только на основную цель.</small>:candidateIds(targetSetup.targetId).map(id=><button type="button" key={id} className={targetSetup.scatterIds.includes(id)?'chosen':''} onClick={()=>toggleScatter(id)}>{combatants.get(id)?.name??id} {targetSetup.scatterIds.includes(id)?'✓':''}</button>)}
            </div>}
            {cleansing && affectedIds.map(id=><div className="battle-target-options" key={id}>
              <strong>Очищение: {combatants.get(id)?.name} — распределить {cleanseNeed(id)} ед. ({cleanseSpent(id)}/{cleanseNeed(id)})</strong>
              {cleanseable(id).length===0?<small>Негативных эффектов нет.</small>:cleanseable(id).map(effect=><div className="battle-cleanse-row" key={effect.key}>
                <span>{effect.label}: {effect.amount}</span>
                <button type="button" disabled={(targetSetup.cleanseSelections[id]?.[effect.key]??0)===0} onClick={()=>allocate(id,effect.key,-1)}>−</button>
                <b>{targetSetup.cleanseSelections[id]?.[effect.key]??0}</b>
                <button type="button" disabled={cleanseSpent(id)>=cleanseNeed(id)||(targetSetup.cleanseSelections[id]?.[effect.key]??0)>=effect.amount} onClick={()=>allocate(id,effect.key,1)}>+</button>
              </div>)}
            </div>)}
            <div className="battle-target-confirm"><button type="button" onClick={()=>{setTargetSetup(null);if(pendingSpell)setPendingSpell(null);}}>Назад</button><button type="button" disabled={!readyToSubmit||!(game.phase==='summon'?myTurn&&!busy&&left>0:canAct)} onClick={submitTargets}>Применить действие</button></div>
          </div>}
          {pendingSpell && !targetSetup && <div className="battle-target-hint" role="status">
            <span>Выберите подсвеченную цель для «{selectedSpell?.title??'заклинания'}»</span>
            <button type="button" className="battle-undo-choice" onClick={()=>{setPendingSpell(null);setTargetSetup(null);}}>Отменить</button>
          </div>}
          {game.phase === 'target' && !pendingSpell && <div className="battle-target-hint" role="status">
              <span>{myTurn ? `${game.pendingAction?.automatic==='finte'?'Финт · ':game.pendingAction?.automatic==='rage'?'Буйство · ':game.pendingAction?.automatic==='forced'?'Обязательная грань · ':''}Выберите цель: ${game.pendingAction?.label ?? 'действие'}` : `${active?.nickname ?? 'Игрок'} выбирает цель`}</span>
              {myTurn && !game.pendingAction?.automatic && <button type="button" className="battle-undo-choice" disabled={!canAct} onClick={()=>{setTargetSetup(null);onAction('game:cancel-choice',{});}}>↶ Другая грань</button>}
            </div>}
          <div className="battle-six compact">{faces.map((face,index)=><DieCell key={index} face={face} number={index+1}/>)}</div>
          {game.phase==='choose' && game.rolls ? <>
            <div className="battle-choice-label">{myTurn ? 'ВЫПАЛИ ДВА РЕЗУЛЬТАТА — ВЫБЕРИТЕ ОДИН' : `РЕЗУЛЬТАТЫ БРОСКА: ${active?.nickname ?? 'ИГРОК'}`}</div>
            <div className="battle-roll-results compact">{rolls.map(result=><DieCell key={result.index} face={result.face} number={result.n} action={canAct&&!targetSetup&&!result.face.blocked?()=>{setPendingSpell(null);onAction('game:choose',result.index);}:undefined} />)}</div>
          </> : <div className="battle-roll-note">{game.phase==='target' ? 'Подсвеченные фигурки доступны для выбора цели.' : game.phase==='spell' ? 'Действие гранью выполнено. Можно колдовать или завершить ход.' : 'Бросьте два кубика и выберите один результат.'}</div>}
          <div className="battle-artifact-stack">
            <div className="artifact-placeholder"><span>✦</span><div><strong>Артефакты</strong><small>{myArtifacts.length ? `Получено: ${myArtifacts.length}` : "Пока не получены"}</small></div></div>
            <div className="artifact-placeholder"><span>◆</span><div><strong>Ресурсы</strong><small>Мана {combatants.get(playerId)?.mana ?? 0}/{combatants.get(playerId)?.maxMana ?? 3} · Щит {combatants.get(playerId)?.shield ?? 0}</small><small className="battle-status-summary">{(combatants.get(playerId)?.effects??[]).map(e=>`${EFFECT_INFO[e.kind].label} ${e.amount}`).join(" · ") || "Нет негативных эффектов"}</small></div></div>
          </div>
          {myArtifacts.length>0 && <div className="battle-inventory" aria-label="Полученные артефакты">
            {myArtifacts.map(item=>{const action=game.artifactActions?.[playerId]?.find(a=>a.instanceId===item.instanceId);return <div className={'battle-inventory-item'+(action?' has-relic-action':'')} key={item.instanceId} title={item.description}>
              <span className="battle-artifact-name">✦ {item.title}{item.faceIndex!==undefined?` · грань ${item.faceIndex+1}`:''}{item.spent?' · использован':''}</span>
              {action&&!item.spent?<RelicControls choice={action} faces={faces} entities={combatants} effects={cleanseable(playerId)} disabled={!online||busy||(item.id!=='artifact-v4-285'&&(!canAct||!!pendingSpell||!!targetSetup))} onUse={payload=>onAction('game:use-artifact',payload)}/>:item.kind==='consumable'&&!item.spent&&<button type="button" disabled={!canAct} onClick={()=>onAction('game:use-artifact',item.instanceId)}>Применить</button>}
            </div>;})}
          </div>}
          {mySpells.length>0 && <div className="battle-spells" aria-label="Заклинания">
            <div className="battle-section-heading compact"><h2>✧ ЗАКЛИНАНИЯ</h2><span>Мана {combatants.get(playerId)?.mana??0}</span></div>
            {mySpells.map(option=><div className="battle-spell-entry" key={option.id}>
              <div className="battle-spell-description"><strong>{option.title}</strong><small>{option.description}</small></div>
              <button type="button" disabled={!canAct||!option.available||(combatants.get(playerId)?.mana??0)<option.cost} onClick={()=>startSpell(option.id,false)} className={pendingSpell?.id===option.id&&!pendingSpell.free?'selected':''} title={option.description}>
                {option.cost===0?'Применить':`${option.cost} ✦`}
              </button>
              {freeCastReady && option.cost>0 && <button type="button" disabled={!canAct||!option.available} className={pendingSpell?.id===option.id&&pendingSpell.free?'selected':''} onClick={()=>startSpell(option.id,true)}>Бесплатно</button>}
            </div>)}
          </div>}
          <div className="battle-action-buttons single-row">
            {game.bossRollPlayerId?<button className="button button-primary" disabled={!online||busy||left<=0||game.bossRollPlayerId!==playerId} onClick={()=>onAction('game:roll',{})}><Dice5 size={18}/> Бросить кубик цели босса</button>:['choose','target','spell'].includes(game.phase)?<button className="button button-primary" disabled={!canAct||game.phase!=='spell'||!!pendingSpell||!!targetSetup} onClick={()=>onAction('game:pass',{})}>Завершить ход</button>:<button className="button button-primary" disabled={!canAct || game.phase!=='roll'||!!pendingSpell||!!targetSetup} onClick={()=>onAction('game:roll',{})}><Dice5 size={18}/> Бросить кубики</button>}
            {game.canEscape&&myTurn&&<button type="button" className="button battle-escape-button" disabled={!canAct||!!pendingSpell||!!targetSetup} onClick={()=>onAction('game:escape',{})}>Сбежать и завершить партию</button>}
          </div>
        </section>

        <section className="battle-log panel compact-log">
          <div className="battle-section-heading compact"><h2><ScrollText size={16}/> ЖУРНАЛ</h2><span>Ход партии</span></div>
          <div className="battle-events compact" ref={logRef} aria-label="Журнал боя: новые события сверху">{[...game.events].reverse().map(e=><p key={e.id} className={'battle-event event-'+e.kind}>{e.text}</p>)}</div>
        </section>

        <section className="battle-controls panel mini-controls"><button className="battle-leave" onClick={()=>setLeaveConfirm(true)}><ArrowLeft size={15}/> Покинуть игру</button></section>
      </aside>
    </div>

    {inspectedFoe && combatants.get(inspectedFoe) && createPortal(
      <div className="battle-foe-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setInspectedFoe(null);}}>
        <section className="panel battle-foe-card" role="dialog" aria-modal="true" aria-label={`Способности: ${combatants.get(inspectedFoe)?.name}`}>
          <div className="battle-foe-card-head"><span>БЕСТИАРИЙ · ЭТАЖ {game.foeInfo?.[inspectedFoe]?.floor ?? game.floor}</span><button type="button" onClick={()=>setInspectedFoe(null)} title="Закрыть"><X size={17}/></button></div>
          <h2>{combatants.get(inspectedFoe)?.name}</h2>
          <p className="battle-foe-parameters">Здоровье: {combatants.get(inspectedFoe)?.hp}/{combatants.get(inspectedFoe)?.maxHp} · Щит: {combatants.get(inspectedFoe)?.shield}</p>
          {game.foeInfo?.[inspectedFoe]?.currentAction && <p className="battle-foe-parameters">Текущая грань: {game.foeInfo[inspectedFoe]!.currentAction}</p>}
          <h3>СЛОВА И ОСОБЕННОСТИ</h3>
          <p className="battle-foe-description">{game.foeInfo?.[inspectedFoe]?.description ?? 'Описание отсутствует в каталоге.'}</p>
          <button type="button" className="button button-primary" onClick={()=>setInspectedFoe(null)}>Вернуться к бою</button>
        </section>
      </div>,document.body
    )}

    {debugOpen && room.debug && mine?.isHost && createPortal(<DebugPanel room={room} playerId={playerId} busy={busy||!online} onAction={onAction} onClose={()=>setDebugOpen(false)}/>, document.body)}

    {chatOpen && <div className="battle-chat-drawer panel" role="dialog" aria-label="Чат"><div className="battle-section-heading compact"><h2><MessageSquare size={16}/> ЧАТ</h2><button className="battle-icon-button" type="button" onClick={()=>setChatOpen(false)} title="Закрыть"><X size={14}/></button></div><div className="chat-placeholder"><strong>Общение игроков</strong><p>Чат станет доступен в одном из следующих обновлений.</p></div></div>}

    {error && <div className="battle-error" role="alert">{error}<button title="Закрыть" onClick={onClearError}><X size={16}/></button></div>}
    {leaveConfirm && createPortal(
      <div className="battle-exit-overlay" onMouseDown={event => { if (event.target === event.currentTarget) setLeaveConfirm(false); }}>
        <div className="panel battle-confirm" role="dialog" aria-modal="true" aria-labelledby="battle-exit-title" aria-describedby="battle-exit-description">
          <h2 id="battle-exit-title">Покинуть отряд?</h2>
          <p id="battle-exit-description">Текущая партия для остальных продолжится без вас.</p>
          <div className="confirm-actions">
            <button className="button button-secondary" autoFocus onClick={()=>setLeaveConfirm(false)}>Остаться</button>
            <button className="button button-primary" onClick={()=>{setLeaveConfirm(false);onExit();}}><CheckCircle2 size={17}/> Выйти</button>
          </div>
        </div>
      </div>,
      document.body
    )}
  </main>;
}
