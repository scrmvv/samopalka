
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, CheckCircle2, Clock3, Dice5, Heart, MessageSquare, ScrollText, Wrench, X, Info } from 'lucide-react';
import { HEROES, needsCleanseChoice, scatterCount, HERO_DICE, type DiceFace, type RoomSnapshot, type CombatantSnapshot, type StatusEffect, type ArtifactAction } from '@samopalka/shared';
import { HeroSprite } from './HeroSprite';
import { DebugPanel } from './DebugPanel';
import { summonBoardLayout } from './boardLayout';
import { notifyTurn } from './turnSound';

type TargetSetup = {artifactId?:string;targetId:string;scatterIds:string[];cleanseSelections:Record<string,Record<string,number>>};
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
  regeneration:{symbol:'✚',label:'Регенерация'}, decay:{symbol:'−',label:'Гниение'}, strength:{symbol:'↑',label:'Усиление'},
  petrified:{symbol:'◇',label:'Окаменение'}, immortal:{symbol:'∞',label:'Бессмертие'}, extraTurn:{symbol:'↻',label:'Дополнительный ход'}, healFaces:{symbol:'✚',label:'Самолечение на всех гранях'}
};
function StatusBadges({entity}:{entity:CombatantSnapshot|undefined}){
  // Petrification must remain visible even if the hero has three or more statuses.
  const effects=(entity?.effects??[]).filter(e=>e.amount>0)
    .sort((a,b)=>Number(['strength','petrified','immortal','extraTurn','healFaces'].includes(b.kind))-Number(['strength','petrified','immortal','extraTurn','healFaces'].includes(a.kind))); 
  if(!effects.length)return null;
  const visibleCount=Math.max(3,effects.filter(e=>['strength','petrified','immortal','extraTurn','healFaces'].includes(e.kind)).length);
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
  const contents = <><span className="battle-die-no">{7-number}</span><EffectMark face={face}/><strong>{face.label}</strong>{face.blocked&&<small>ПЕРЕЗАРЯДКА</small>}</>;
  return action ? <button className={classes} type="button" title={face.note ?? face.label} onClick={action}>{contents}</button> : <div className={classes} title={face.note ?? face.label}>{contents}</div>;
}
function RelicControls({choice,faces,onTarget,effects,disabled,onUse}:{choice:ArtifactAction;faces:readonly DiceFace[];onTarget:()=>void;effects:{key:string;label:string;amount:number}[];disabled:boolean;onUse:(data:unknown)=>void}){
  const [face,setFace]=useState('');
  const [clean,setClean]=useState<Record<string,number>>({});
  const [expanded,setExpanded]=useState(false);
  const selectedFace=face!==''&&choice.faceIndices?.includes(Number(face));
  const picks:Record<string,number>=Object.fromEntries(effects.flatMap(e=>{const n=Math.min(e.amount,Math.max(0,clean[e.key]??0));return n>0?[[e.key,n]]:[];}));
  const spent=Object.values(picks).reduce((a,b)=>a+b,0);
  const need=choice.amount??0;
  const manualCleanse=choice.kind==='cleanse'&&needsCleanseChoice(need,effects);
  const ready=choice.kind==='face'?selectedFace:spent===need;
  const locked=disabled||!choice.available;
  const submit=()=>{
    onUse({instanceId:choice.instanceId,...(choice.kind==='face'?{faceIndex:Number(face)}:manualCleanse?{cleanseSelections:picks}:{})});
    setExpanded(false);setFace('');setClean({});
  };
  useEffect(()=>{if(!choice.available)setExpanded(false);},[choice.available]);
  return <div className="battle-relic-controls">
    {choice.charges!==undefined&&<small>Осталось применений: {choice.charges}</small>}
    {choice.kind==='target'?<button type="button" disabled={locked} onClick={onTarget}>Выбрать цель</button>
      :choice.kind==='use'||(choice.kind==='cleanse'&&!manualCleanse)
        ?<button type="button" disabled={locked} onClick={submit}>Применить</button>
        :<button type="button" disabled={locked} onClick={()=>setExpanded(v=>!v)}>{expanded?'Отмена':'Выбрать действие'}</button>}
    {expanded&&!locked&&choice.kind==='face'&&<label className="battle-relic-options">Выберите грань<select value={selectedFace?face:''} onChange={e=>setFace(e.target.value)}><option value="">— Грань —</option>{choice.faceIndices?.map(i=><option key={i} value={i}>{6-i}. {faces[i]?.label}</option>)}</select></label>}
    {expanded&&!locked&&manualCleanse&&<div className="battle-relic-options"><small>Очищение: {spent}/{need}</small>{effects.map(e=><label key={e.key}>{e.label} ({e.amount})<input type="number" min="0" max={e.amount} step="1" value={picks[e.key]??0} onChange={event=>setClean(old=>({...old,[e.key]:Math.min(e.amount,Math.max(0,Math.floor(Number(event.target.value)||0)))}))}/></label>)}</div>}
    {expanded&&!locked&&(choice.kind==='face'||manualCleanse)&&<button type="button" disabled={!ready} onClick={submit}>Подтвердить</button>}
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
  const [boardSetup,setBoardSetup] = useState<TargetSetup|null>(null);
  const [spellSetup,setSpellSetup] = useState<TargetSetup|null>(null);
  const [chosenSpell,setPendingSpell] = useState<{id:string;free:boolean}|null>(null);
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
      setFlashes(old => [...old,...effects]);
      const timer = window.setTimeout(() => setFlashes(old => old.filter(item => !effects.some(e => e.key===item.key))), 1050);
      flashTimers.current.push(timer);
    }
    if (logRef.current) logRef.current.scrollTop = 0;
  }, [lastLogId, game.events]);
  useEffect(() => () => flashTimers.current.forEach(timer => window.clearTimeout(timer)), []);
  const visualFor = (id:string) => {
    const active=flashes.filter(e=>e.targetId===id);
    const damage=active.filter(e=>e.type==='strike');
    return damage.length?damage:active;
  };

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
  const notified=useRef('');
  useEffect(()=>{
    if(!myTurn||!['summon','roll','choose','target','spell'].includes(game.phase))return;
    const key=[playerId,game.floor,game.turnSerial].join('/');
    if(notified.current!==key){notified.current=key;notifyTurn();}
  },[myTurn,playerId,game.floor,game.phase,game.turnSerial]);
  const displayFaces=(id:string,original:readonly DiceFace[])=>{
    const buff=game.combatants.find(c=>c.id===id)?.effects?.find(e=>e.kind==='healFaces');
    return buff?original.map(face=>face.label.toLocaleLowerCase('ru-RU').includes('самолечение')?face:{...face,label:`${face.label} · Самолечение`,note:`${face.label} · Временное самолечение: ${face.value*buff.amount} HP при применении.`}):original;
  };
  const faces = mine?.heroId ? displayFaces(playerId,game.diceFaces?.[playerId] ?? HERO_DICE[mine.heroId]) : [];
  const myArtifacts = (game.inventories?.[playerId]??[]).filter(item=>!item.spent);
  const mySpells = game.spells?.[playerId] ?? [];
  const freeCastReady = game.spellFree?.[playerId]===true;
  const mandatoryStrike=mySpells.find(option=>option.id==='spell-react-138');
  const pendingSpell=mandatoryStrike?{id:mandatoryStrike.id,free:false}:chosenSpell;
  const reward = game.rewardDraft;
  const rewardActor = room.players.find(p=>p.id===reward?.playerId);
  useEffect(()=>{setSelectedReward(null);setRewardFaceIndex(null);},[reward?.playerId,game.floor]);
  const camp = game.campRest;
  const waitingForCampRoll = Boolean(camp?.pendingPlayerIds.includes(playerId));
  const mayChooseReward = game.phase==='rest' && reward?.playerId===playerId && online && !busy;
  const activeFaces = active?.heroId ? displayFaces(active.id,game.diceFaces?.[active.id] ?? HERO_DICE[active.heroId]) : [];
  const title = game.phase==='summon' ? 'ХОД СОЮЗНОГО МОНСТРА' : game.phase==='enemy' ? 'ХОД МОНСТРОВ' : game.phase==='paused' ? 'ИГРА ПРИОСТАНОВЛЕНА' : game.phase==='rest' ? (reward ? 'ПРИВАЛ · НАГРАДЫ' : camp?.completed ? 'ПРИВАЛ · ИТОГИ' : 'ПРИВАЛ · БРОСОК') : game.phase==='finished' ? 'ПАРТИЯ ОКОНЧЕНА' : myTurn ? 'ВАШ ХОД' : `ХОДИТ: ${active?.nickname ?? 'ИГРОК'}`;
  const awaiting = game.phase==='summon'&&online ? (myTurn?'Выберите цель союзного монстра.':'Владелец выбирает цель союзного монстра.') : !online ? 'Соединение прервано. Возвращаемся в игру…' : game.phase==='paused' ? 'В комнате не осталось участников.' : game.phase==='enemy' ? 'Монстры готовятся ответить…' : game.phase==='rest' ? (reward ? 'Привал: герои выбирают артефакты и улучшения кубиков.' : camp?.completed?'Итоги лечения. Ожидаем перехода к наградам.':'Привал: каждый игрок бросает кубик для восстановления HP.') : game.phase==='finished' ? 'Результат партии отображается на поле.' : myTurn ? mandatoryStrike ? 'Выберите цель обязательного удара.' : game.phase==='roll' ? 'Бросьте кубики.' : game.phase==='choose' ? 'Выберите выпавшую грань.' : game.phase==='spell' ? 'Можно применять заклинания или завершить ход.' : 'Выберите подсвеченную цель на поле.' : 'Ожидайте действия другого игрока.';
  const rolls = useMemo(()=>game.rolls?.map((n,i)=>({n,index:i,face: activeFaces[n-1]})) ?? [],[game.rolls,activeFaces]);
  // Dead monsters remain in the server's history but must not occupy table space.
  // Keep the original sprite index so survivors do not change appearance after kills.
  const allMonsters = game.combatants.filter(c => c.kind === 'monster'||c.kind==='ally');
  const monsters = allMonsters.filter(c=>c.alive).map(c => ({
    id:c.id, ownerId:c.ownerId, ownerNickname:room.players.find(p=>p.id===c.ownerId)?.nickname ?? 'герой',
    variant: MONSTER_VARIANTS[allMonsters.indexOf(c) % MONSTER_VARIANTS.length], name:c.name,
    allied:c.kind==='ally', behindTrait:Boolean(game.foeInfo?.[c.id]?.description.includes('Позади:')), behind:c.kind==='monster'&&(Boolean(game.foeInfo?.[c.id]?.description.includes('Позади:')))
  }));
  const enemies=monsters.filter(m=>!m.allied);
  const bossAlive=game.combatants.some(c=>c.kind==='boss'&&c.alive);
  const seats=room.players.map(p=>p.id);
  const summonLayout=useMemo(()=>summonBoardLayout(enemies,seats,boardSize.width,bossAlive),
    [boardSize.width,JSON.stringify(enemies),seats.join('|'),bossAlive]);
  const monsterPositions=summonLayout.positions;
  const combatants = useMemo(() => new Map(game.combatants.map(c => [c.id, c])), [game.combatants]);
  const selectedSpell=mySpells.find(choice=>choice.id===pendingSpell?.id);
  // A spell can interrupt a face. Keep its unfinished selection until the spell and its strike resolve.
  const targetSetup=mandatoryStrike?null:pendingSpell?spellSetup:boardSetup;
  const setTargetSetup=pendingSpell?setSpellSetup:setBoardSetup;
  const artifactId=targetSetup?.artifactId;
  const artifact=artifactId?game.artifactActions?.[playerId]?.find(a=>a.instanceId===artifactId):undefined;
  const artifactName=myArtifacts.find(item=>item.instanceId===artifactId)?.title;
  const scatterOptions=pendingSpell?selectedSpell:game;
  const scatter=!artifactId&&!!Object.keys(scatterOptions?.scatterCandidates??{}).length;
  const reviveCount=pendingSpell?selectedSpell?.reviveCount??0:game.pendingAction?.reviveCount??0;
  const multiRevive=!artifactId&&reviveCount>1;
  const primaryIds=pendingSpell?selectedSpell?.targets??[]:game.availableTargetIds;
  const primary=targetSetup?.targetId??'';
  const automatic=scatter&&!!scatterOptions?.scatterAutomatic?.includes(primary);
  const candidates=artifactId?artifact?.targets??[]:multiRevive?primaryIds.filter(t=>t!==primary)
    :scatterOptions?.scatterCandidates?.[primary]??[];
  const required=artifactId?artifact?.count??1:multiRevive?reviveCount-1:scatter?scatterCount(candidates):0;
  const selected=targetSetup?.scatterIds??[];
  const cleanseable=(id:string)=>game.cleanseOptions?.[id]??(combatants.get(id)?.effects??[]).filter(e=>CLEANSEABLE.has(e.kind)&&e.amount>0).map(e=>({key:e.kind,label:EFFECT_INFO[e.kind].label,amount:e.amount}));
  const cleansing=!artifactId&&(pendingSpell?selectedSpell?.cleansePoints!==undefined:Boolean(game.pendingAction?.label.toLocaleLowerCase('ru-RU').includes('очищение')));
  const cleansePower=(id:string)=>(pendingSpell?selectedSpell?.cleansePoints:game.targetPowers?.[id]??game.pendingAction?.value)??0;
  const cleanseNeed=(id:string)=>Math.min(cleansePower(id),cleanseable(id).reduce((sum,e)=>sum+e.amount,0));
  const cleanseSpent=(id:string)=>Object.values(targetSetup?.cleanseSelections[id]??{}).reduce((a,b)=>a+b,0);
  const manualCleanse=cleansing&&targetSetup?(selectedSpell?.cleanseAllHeroIds??[primary,...selected])
    .filter(id=>needsCleanseChoice(cleansePower(id),cleanseable(id))):[];
  const cleanseNumber=(id:string)=>manualCleanse.length>1&&manualCleanse.includes(id)?`№${manualCleanse.indexOf(id)+1} `:'';
  const actionable=game.phase==='summon'?myTurn&&!busy&&left>0:canAct;
  const validSetup=(!primary||primaryIds.includes(primary))&&(!artifactId||artifact?.available)
    &&selected.every(id=>candidates.includes(id))&&selected.length<=required
    &&(!automatic||selected.length===required);
  const readyToSubmit=actionable&&validSetup&&(!pendingSpell||selectedSpell?.available)
    &&selected.length===required&&manualCleanse.every(id=>cleanseSpent(id)===cleanseNeed(id));
  const canTarget=(id:string)=>{
    if(!actionable)return false;
    if(targetSetup)return validSetup&&!automatic&&candidates.includes(id)&&(selected.length<required||selected.includes(id));
    if(pendingSpell)return !!selectedSpell?.available&&primaryIds.includes(id);
    return (game.phase==='target'||game.phase==='summon')&&primaryIds.includes(id);
  };
  const targetProps=(id:string)=>{
    const picked=primary===id||selected.includes(id);
    return {'data-entity-id':id,'data-picked':picked?(primary===id?'primary':'extra'):undefined,
      'aria-pressed':picked||canTarget(id)?picked:undefined};
  };
  const closeSpell=()=>{setPendingSpell(null);setSpellSetup(null);};
  useEffect(()=>{
    setBoardSetup(null);closeSpell();
  },[game.floor,game.round,game.phase,game.activePlayerId,game.activeSummonId,game.pendingAction?.faceIndex,game.pendingAction?.automatic]);
  useEffect(()=>{
    if(chosenSpell&&(mandatoryStrike||!selectedSpell?.available))closeSpell();
    if(targetSetup&&!validSetup)setTargetSetup(null);
  },[chosenSpell,mandatoryStrike,selectedSpell?.available,targetSetup,validSetup,setTargetSetup]);
  const startSpell=(spellId:string,free:boolean)=>{
    const choice=mySpells.find(s=>s.id===spellId);
    if(!canAct||!choice?.available||mandatoryStrike||artifactId)return;
    setSpellSetup(null);
    const autoTarget=choice.targets.length===1&&choice.targets[0]===playerId&&!choice.scatterCandidates?.[playerId]?.length?playerId:undefined;
    if(choice.targets.length===0||autoTarget){
      const affected=choice.cleanseAllHeroIds??(autoTarget?[autoTarget]:[]);
      if(affected.some(id=>needsCleanseChoice(choice.cleansePoints??0,cleanseable(id)))){
        setPendingSpell({id:spellId,free});
        setSpellSetup({targetId:autoTarget??'',scatterIds:[],cleanseSelections:{}});return;
      }
      onAction('game:cast-spell',{spellId,free,targetId:autoTarget});
      closeSpell();return;
    }
    setPendingSpell({id:spellId,free});
  };
  const pickTarget=(id:string)=>{
    if(!canTarget(id))return;
    if(targetSetup){
      const remove=selected.includes(id);
      const scatterIds=remove?selected.filter(t=>t!==id):[...selected,id];
      const clean={...targetSetup.cleanseSelections};
      if(remove)delete clean[id];
      setTargetSetup({...targetSetup,scatterIds,cleanseSelections:clean});
      return;
    }
    const extra=scatterOptions?.scatterCandidates?.[id]??[];
    const auto=scatterOptions?.scatterAutomatic?.includes(id);
    const scatterIds=auto?extra:[];
    if(multiRevive||(!auto&&extra.length>0)||
       (cleansing&&[id,...scatterIds].some(t=>needsCleanseChoice(cleansePower(t),cleanseable(t))))){
      setTargetSetup({targetId:id,scatterIds,cleanseSelections:{}});return;
    }
    if(pendingSpell){
      onAction('game:cast-spell',{spellId:pendingSpell.id,targetId:id,free:pendingSpell.free});
      closeSpell();
    }else onAction('game:target',id);
  };
  const allocate=(id:string,kind:string,delta:number)=>setTargetSetup(old=>{
    if(!old)return old;
    const count=old.cleanseSelections[id]?.[kind]??0;
    const maximum=cleanseable(id).find(e=>e.key===kind)?.amount??0;
    if(count+delta<0||count+delta>maximum||(delta>0&&Object.values(old.cleanseSelections[id]??{}).reduce((a,b)=>a+b,0)>=cleanseNeed(id)))return old;
    return {...old,cleanseSelections:{...old.cleanseSelections,[id]:{...old.cleanseSelections[id],[kind]:count+delta}}};
  });
  const submitTargets=()=>{
    if(!targetSetup||!readyToSubmit)return;
    if(artifactId){
      onAction('game:use-artifact',{instanceId:artifactId,targetIds:selected});
      setBoardSetup(null);return;
    }
    const cleanseSelections=Object.fromEntries(manualCleanse.map(id=>[id,targetSetup.cleanseSelections[id]]));
    const extra=scatter&&!automatic?{scatterIds:selected}:{};
    if(pendingSpell){
      onAction('game:cast-spell',{spellId:pendingSpell.id,free:pendingSpell.free,
        ...(primary?{targetId:multiRevive?[primary,...selected]:primary}:{}),cleanseSelections,...extra});
      closeSpell();return;
    }
    onAction('game:target',{targetId:primary,...extra,...(multiRevive?{scatterIds:selected}:{}),...(cleansing?{cleanseSelections}:{})});
    setBoardSetup(null);
  };

  function renderMonster(monster:typeof monsters[number],index:number){
    const crowded=enemies.some(other=>other!==monster&&other.ownerId===monster.ownerId);
            const ownerActive = monster.ownerId === game.activePlayerId;
            return <div key={monster.id} title={`${monster.name} — ${monster.allied?'союзник':'напротив'} ${monster.ownerNickname}`} className={'table-monster lane-'+(index%6)+' '+(ownerActive?'active':'')+(crowded?' crowded':'')+(monster.behindTrait?' behind':'')+(monster.allied?' allied':'')+(game.activeSummonId===monster.id?' summon-active':'')} style={monster.allied?undefined:monsterPositions[index]}>
              <button type="button" {...targetProps(monster.id)} onClick={()=>canTarget(monster.id)?pickTarget(monster.id):setInspectedFoe(monster.id)} title={canTarget(monster.id)?'Выбрать цель':'Открыть описание монстра'} className={'table-monster-card token-interaction '+(canTarget(monster.id)?'can-target ':'')}>
                <EnemySprite variant={monster.variant}/>
                <strong className="combat-token-name" title={monster.name}><span>{cleanseNumber(monster.id)}{monster.name}</span></strong>{monster.allied&&<span className="summon-label">{game.activeSummonId===monster.id?'ХОД · СОЮЗНИК':'СОЮЗНИК'}</span>}
                <CombatStats entity={combatants.get(monster.id)}/>{game.foeInfo?.[monster.id]?.currentAction && <span className="battle-monster-face" title={game.foeInfo[monster.id]!.currentAction}>⚔ {game.foeInfo[monster.id]!.currentAction!.split(',').at(-1)?.trim()}</span>}{visualFor(monster.id).map(e=><span key={e.key} className={'battle-token-flash flash-'+e.type} aria-hidden="true"/>)}
              </button>
              <button type="button" className="battle-foe-info" onClick={()=>setInspectedFoe(monster.id)} title={`Прочитать способности: ${monster.name}`} aria-label={`Способности монстра ${monster.name}`}><Info size={13}/></button>
              <StatusBadges entity={combatants.get(monster.id)}/>
            </div>;
  }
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
        <div className={`table-board players-${room.players.length}${(boardSize.width<=620?" with-allies summon-compact":" with-allies")}`} style={summonLayout?{height:summonLayout.height+2,minHeight:summonLayout.height+2}:undefined} ref={boardRef}>

          {room.players.map((p, index)=>{
            const hero = p.heroId ? HEROES.find(h=>h.id===p.heroId) : null;
            const allies=monsters.filter(m=>m.allied&&m.ownerId===p.id);
            const seat=<div key={p.id} className={'table-seat lane-'+(index%6)+' '+(p.id===playerId?'self ':'')+(p.id===game.activePlayerId&&game.phase!=='summon'?'active ':'')+(!p.connected?'offline':'')} style={allies.length?undefined:summonLayout.seats[index]}>
              <button type="button" {...targetProps(p.id)} disabled={!canTarget(p.id)} onClick={()=>pickTarget(p.id)}
                className={'table-seat-card token-interaction '+(canTarget(p.id)?'can-target ':'')+(!combatants.get(p.id)?.alive?'defeated':'')} title={canTarget(p.id)?'Выбрать цель':''}>
                <div className="table-seat-sprite">{p.heroId ? <HeroSprite id={p.heroId} compact/> : <div className="empty-seat">+</div>}</div>
                <strong className="combat-token-name" title={p.nickname}><span>{cleanseNumber(p.id)}{p.nickname}{p.id===playerId?' · ВЫ':''}</span></strong>
                <small>{hero?.name ?? 'Герой не выбран'}</small>
                <CombatStats entity={combatants.get(p.id)}/>{visualFor(p.id).map(e=><span key={e.key} className={'battle-token-flash flash-'+e.type} aria-hidden="true"/>)}
              </button>
              {p.id===game.activePlayerId && game.phase!=='summon' && <span className="table-turn-badge" aria-hidden="true">ХОД</span>}
              <StatusBadges entity={combatants.get(p.id)}/>
            </div>;
            if(!allies.length)return seat;
            return <div key={p.id} className="battle-owner-row" style={summonLayout.seats[index]}>
              {renderMonster(allies[0]!,index)}{seat}
              {allies.length===1?<span className="ally-space"/>:allies.slice(1).map(m=>renderMonster(m,index))}
            </div>;
          })}

          {enemies.map(renderMonster)}

          {combatants.get('boss')?.alive && <div className="table-boss-core">
            <button type="button" {...targetProps('boss')} onClick={()=>canTarget('boss')?pickTarget('boss'):setInspectedFoe('boss')} title={canTarget('boss')?'Выбрать босса':'Открыть описание босса'} className={'boss-card token-interaction '+(canTarget('boss')?'can-target ':'')}>
              <EnemySprite variant="boss"/>
              <strong className="combat-token-name" title={combatants.get('boss')?.name ?? 'БОСС'}><span>{cleanseNumber('boss')}{(combatants.get('boss')?.name ?? 'БОСС').replace(/^Крысинный король$/iu,'Крысиный король')}</span></strong>
              <CombatStats entity={combatants.get('boss')}/><StatusBadges entity={combatants.get('boss')}/>{visualFor('boss').map(e=><span key={e.key} className={'battle-token-flash flash-'+e.type} aria-hidden="true"/>)}
              <small>Общая цель для всех игроков</small>
            </button>
            <button type="button" className="battle-foe-info boss-info" onClick={()=>setInspectedFoe('boss')} title="Прочитать способности босса" aria-label="Способности босса"><Info size={14}/></button>
          </div>}
        </div>
        {(game.phase==='rest' || game.phase==='finished') && <div className="battle-milestone panel" role="status">
          <h2>{game.phase==='rest' ? `Этаж ${game.floor} пройден!` : game.result?.reason==='six_floors' ? 'Все 6 этажей пройдены!' : game.result?.reason==='last_survivor' ? 'Последний выживший!' : 'Партия окончена'}</h2>
          <p>{game.phase==='rest' ? (reward?'Все броски на привале сделаны. Выберите награду; на каждого игрока даётся 60 секунд.':camp?.completed?'Все броски сделаны. Ведущий может перейти к наградам.':'Каждый игрок сам бросает d6. Восстановление: 2 + результат кубика (не выше максимума HP).') : game.result?.reason==='party_wiped' ? 'Никому не удалось выжить.' : game.result?.winnerIds.includes(playerId) ? 'Вы среди победителей.' : 'Результат зафиксирован на сервере.'}</p>
          {game.phase==='rest' && camp && !reward && <div className="battle-reward-panel battle-camp-panel">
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
              : !camp.completed&&<small>Ваш бросок принят. Ожидаем остальных участников.</small>}
            {mine?.isHost && <button type="button" className="button button-secondary" disabled={!online||busy||restLeft===0} onClick={()=>onAction('game:finish-camp',{})}>К выбору артефактов</button>}
            {camp.completed?<small>По истечении таймера сервер откроет награды.</small>:<small>При переходе сервер бросит d6 за тех, кто ещё не бросил.</small>}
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
                  <span>СТОРОНА {6-index}</span><strong>{face.label}</strong>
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
          {targetSetup && myTurn && <div className="battle-target-setup panel" role="group" aria-label="Настроить действие">
            <h3>{artifactName??selectedSpell?.title??(multiRevive?'Воскрешение':scatter?'Разброс':'Очищение')}</h3>
            {primary&&<p>Основная цель — <strong>{combatants.get(primary)?.name}</strong></p>}
            {required>0&&!automatic&&<p role="status">
              {artifactId?'Выберите цели на поле':multiRevive?'Выберите остальных погибших героев на поле':'Выберите дополнительные цели на поле'}
              {' · '}{selected.length}/{required}
            </p>}
            {manualCleanse.map(id=><div className="battle-target-options" key={id}>
              <strong>Очищение: {cleanseNumber(id)}{combatants.get(id)?.name} — распределить {cleanseNeed(id)} ед. ({cleanseSpent(id)}/{cleanseNeed(id)})</strong>
              {cleanseable(id).length===0?<small>Негативных эффектов нет.</small>:cleanseable(id).map(effect=><div className="battle-cleanse-row" key={effect.key}>
                <span>{effect.label}: {effect.amount}</span>
                <button type="button" disabled={(targetSetup.cleanseSelections[id]?.[effect.key]??0)===0} onClick={()=>allocate(id,effect.key,-1)}>−</button>
                <b>{targetSetup.cleanseSelections[id]?.[effect.key]??0}</b>
                <button type="button" disabled={cleanseSpent(id)>=cleanseNeed(id)||(targetSetup.cleanseSelections[id]?.[effect.key]??0)>=effect.amount} onClick={()=>allocate(id,effect.key,1)}>+</button>
              </div>)}
            </div>)}
            <div className="battle-target-confirm">
              <button type="button" onClick={()=>pendingSpell&&!primary?closeSpell():setTargetSetup(null)}>{artifactId?'Отменить':'Назад'}</button>
              <button type="button" disabled={!readyToSubmit} onClick={submitTargets}>Применить действие</button>
            </div>
          </div>}
          {pendingSpell && !targetSetup && <div className="battle-target-hint" role="status">
            <span>Выберите подсвеченную цель для «{selectedSpell?.title??'заклинания'}»</span>
            {!mandatoryStrike&&<button type="button" className="battle-undo-choice" onClick={closeSpell}>Отменить</button>}
          </div>}
          {game.phase === 'target' && !pendingSpell && !targetSetup && <div className="battle-target-hint" role="status">
              <span>{myTurn ? `${game.pendingAction?.automatic==='finte'?'Финт · ':game.pendingAction?.automatic==='rage'?'Буйство · ':game.pendingAction?.automatic==='forced'?'Обязательная грань · ':''}Выберите цель: ${game.pendingAction?.label ?? 'действие'}` : `${active?.nickname ?? 'Игрок'} выбирает цель`}</span>
              {myTurn && !game.pendingAction?.automatic && <button type="button" className="battle-undo-choice" disabled={!canAct} onClick={()=>{setTargetSetup(null);onAction('game:cancel-choice',{});}}>↶ Другая грань</button>}
            </div>}
          <div className="battle-six compact">{faces.map((face,index)=><DieCell key={index} face={face} number={index+1}/>)}</div>
          {game.phase==='choose' && game.rolls ? <>
            <div className="battle-choice-label">{myTurn ? 'ВЫБЕРИТЕ РЕЗУЛЬТАТ БРОСКА' : `РЕЗУЛЬТАТЫ БРОСКА: ${active?.nickname ?? 'ИГРОК'}`}</div>
            <div className="battle-roll-results compact">{rolls.map(result=><DieCell key={result.index} face={result.face} number={result.n} action={canAct&&!mandatoryStrike&&!targetSetup&&!result.face.blocked?()=>{setPendingSpell(null);onAction('game:choose',result.index);}:undefined} />)}</div>
          </> : <div className="battle-roll-note">{mandatoryStrike?'Сначала примените обязательный удар.':game.phase==='target' ? 'Подсвеченные фигурки доступны для выбора цели.' : game.phase==='spell' ? 'Действие гранью выполнено. Можно колдовать или завершить ход.' : 'Бросьте кубики и выберите один результат.'}</div>}
          <div className="battle-artifact-stack">
            <div className="artifact-placeholder"><span>✦</span><div><strong>Артефакты</strong><small>{myArtifacts.length ? `Получено: ${myArtifacts.length}` : "Пока не получены"}</small></div></div>
            <div className="artifact-placeholder"><span>◆</span><div><strong>Ресурсы</strong><small>Мана {combatants.get(playerId)?.mana ?? 0}/{combatants.get(playerId)?.maxMana ?? 3} · Щит {combatants.get(playerId)?.shield ?? 0}</small><small className="battle-status-summary">{(combatants.get(playerId)?.effects??[]).map(e=>`${EFFECT_INFO[e.kind].label} ${e.amount}`).join(" · ") || "Нет негативных эффектов"}</small></div></div>
          </div>
          {myArtifacts.length>0 && <div className="battle-inventory" aria-label="Полученные артефакты">
            {myArtifacts.map(item=>{const action=game.artifactActions?.[playerId]?.find(a=>a.instanceId===item.instanceId);return <div className={'battle-inventory-item'+(action?' has-relic-action':'')} key={item.instanceId} title={item.description}>
              <span className="battle-artifact-name">✦ {item.title}{item.remainingUses!==undefined&&` · осталось ${item.remainingUses}/${item.uses}`}{item.faceIndex!==undefined?` · грань ${6-item.faceIndex}`:''}</span>
              {action&&!item.spent?<RelicControls choice={action} faces={faces} effects={cleanseable(playerId)}
                onTarget={()=>setBoardSetup({artifactId:item.instanceId,targetId:'',scatterIds:[],cleanseSelections:{}})}
                disabled={!online||busy||(item.id!=='artifact-v4-285'&&(!canAct||!!pendingSpell||!!targetSetup))}
                onUse={payload=>onAction('game:use-artifact',payload)}/>
                :item.kind==='consumable'&&!item.spent&&<button type="button" disabled={!canAct||!!targetSetup||!!pendingSpell} onClick={()=>onAction('game:use-artifact',item.instanceId)}>Применить</button>}
            </div>;})}
          </div>}
          {mySpells.length>0 && <div className="battle-spells" aria-label="Заклинания">
            <div className="battle-section-heading compact"><h2>✧ ЗАКЛИНАНИЯ</h2><span>Мана {combatants.get(playerId)?.mana??0}</span></div>
            {mySpells.filter(option=>option!==mandatoryStrike).map(option=><div className="battle-spell-entry" key={option.id}>
              <div className="battle-spell-description"><strong>{option.title}{option.remainingUses!==undefined&&` · за ход осталось ${option.remainingUses}/${option.usesPerTurn}`}</strong><small>{option.description}</small></div>
              <button type="button" disabled={!canAct||!!artifactId||!option.available||(combatants.get(playerId)?.mana??0)<option.cost} onClick={()=>startSpell(option.id,false)} className={pendingSpell?.id===option.id&&!pendingSpell.free?'selected':''} title={option.description}>
                {option.cost===0?'Бесплатно':`${option.cost} ✦`}
              </button>
              {freeCastReady && option.cost>0 && <button type="button" disabled={!canAct||!!artifactId||!option.available} className={pendingSpell?.id===option.id&&pendingSpell.free?'selected':''} onClick={()=>startSpell(option.id,true)}>Бесплатно</button>}
            </div>)}
          </div>}
          <div className="battle-action-buttons single-row">
            {['choose','target','spell'].includes(game.phase)?<button className="button button-primary" disabled={!canAct||game.phase!=='spell'||!!pendingSpell||!!targetSetup} onClick={()=>onAction('game:pass',{})}>Завершить ход</button>:<button className="button button-primary" disabled={!canAct || game.phase!=='roll'||!!pendingSpell||!!targetSetup} onClick={()=>onAction('game:roll',{})}><Dice5 size={18}/> Бросить кубики</button>}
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
