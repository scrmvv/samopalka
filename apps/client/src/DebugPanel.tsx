import { useEffect, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { searchDebugArtifacts } from './artifactSearch';
import type { RoomSnapshot } from '@samopalka/shared';

type Props = {
  room: RoomSnapshot;
  playerId: string;
  busy: boolean;
  onAction: (event: string, payload: unknown) => void;
  onClose: () => void;
};
const WORDS = [
  {id:'strike',label:'Удар'}, {id:'shield',label:'Щит'}, {id:'heal',label:'Лечение'},
  {id:'mana',label:'Мана'}, {id:'empty',label:'Пусто'},
  {id:'dodge',label:'СамоУворот'}, {id:'taunt',label:'Самощит + Насмешка'},
  {id:'growth',label:'Удар + Рост (грань)'}, {id:'decay',label:'Удар + Гниение (грань)'}
];
const STAT_FIELDS = [
  {id:'hp',label:'Здоровье (HP)'},{id:'maxHp',label:'Макс. здоровье'},
  {id:'shield',label:'Щит'},{id:'mana',label:'Мана'},{id:'maxMana',label:'Макс. мана'}
] as const;
const EFFECTS = [
  {id:'poison',label:'Яд'}, {id:'weakness',label:'Слабость'}, {id:'stun',label:'Оглушение'},
  {id:'sleep',label:'Сон'}, {id:'paralysis',label:'Паралич'},
  {id:'dodge',label:'Уворот'}, {id:'regeneration',label:'Регенерация'}, {id:'strength',label:'Усиление'}
];

/** Local testing controls; every mutation is validated on the server for the room host. */
export function DebugPanel({room, playerId, busy, onAction, onClose}: Props) {
  const game=room.game!;
  const entities=game.combatants;
  const heroes=entities.filter(x=>x.kind==='hero');
  const allAlive=entities.filter(x=>x.alive);
  const [heroId,setHeroId]=useState(playerId);
  const [faceIndex,setFaceIndex]=useState('0');
  const [word,setWord]=useState('strike');
  const [faceValue,setFaceValue]=useState('2');
  const [statId,setStatId]=useState(playerId);
  const [statField,setStatField]=useState<(typeof STAT_FIELDS)[number]['id']>('hp');
  const [statValue,setStatValue]=useState('8');
  const [statusId,setStatusId]=useState(playerId);
  const [statusKind,setStatusKind]=useState('poison');
  const [statusAmount,setStatusAmount]=useState('1');
  const [foeId,setFoeId]=useState('boss');
  const [foeDefinition,setFoeDefinition]=useState('');
  const [artifactHeroId,setArtifactHeroId]=useState(playerId);
  const [artifactTier,setArtifactTier]=useState('all');
  const [artifactGroup,setArtifactGroup]=useState('all');
  const [artifactId,setArtifactId]=useState('');
  const [artifactSearch,setArtifactSearch]=useState('');
  const [artifactSide,setArtifactSide]=useState('0');
  const [rollFirst,setRollFirst]=useState('1');
  const [rollSecond,setRollSecond]=useState('6');
  const hero=heroes.find(x=>x.id===heroId)??heroes[0];
  const currentFace=hero?(game.diceFaces?.[hero.id]??[])[Number(faceIndex)]:undefined;
  const foe=entities.find(x=>x.id===foeId);
  const foeOptions=useMemo(()=>room.debug?.foes.filter(x=>x.boss===(foe?.kind==='boss'))??[],[room.debug,foe?.kind]);
  const canSubmit=!busy&&game.phase!=='finished'&&game.phase!=='rest'&&game.phase!=='paused';
  const statEntity=entities.find(e=>e.id===statId);
  const artifactHero=heroes.find(h=>h.id===artifactHeroId)??heroes[0];
  const artifactCatalog=room.debug?.artifacts??[];
  const artifactGroups=[...new Set(artifactCatalog.map(a=>a.group))].sort((a,b)=>a.localeCompare(b,'ru'));
  const artifactOptions=useMemo(()=>searchDebugArtifacts(artifactCatalog,artifactSearch,artifactTier,artifactGroup),[artifactCatalog,artifactSearch,artifactTier,artifactGroup]);
  const selectedArtifact=artifactOptions.find(a=>a.id===artifactId);
  const needsArtifactSide=selectedArtifact?.kind==='face'||selectedArtifact?.kind==='doubleface';
  const artifactFaces=artifactHero?(game.diceFaces?.[artifactHero.id]??[]):[];
  const canGrant=!busy&&game.phase!=='finished'&&game.phase!=='paused';

  useEffect(()=>{
    const handler=(event:KeyboardEvent)=>{if(event.key==='Escape')onClose();};
    window.addEventListener('keydown',handler);
    return ()=>window.removeEventListener('keydown',handler);
  },[onClose]);

  function selectHero(id:string){
    setHeroId(id);
    setFaceIndex('0');
  }
  function changeStatField(field:(typeof STAT_FIELDS)[number]['id']){
    setStatField(field);
    setStatValue(String(statEntity?.[field]??0));
  }
  return <div className="battle-debug-overlay" onMouseDown={event=>{if(event.target===event.currentTarget)onClose();}}>
    <section className="panel battle-debug-panel" role="dialog" aria-modal="true" aria-label="Тестовая панель Самопалки">
      <div className="battle-debug-heading">
        <h2>ТЕСТОВАЯ ПАНЕЛЬ</h2>
        <button className="battle-icon-button" type="button" onClick={onClose} title="Закрыть"><X size={17}/></button>
      </div>
      <p className="battle-debug-hint">Доступна только хосту закрытой тестовой сборки (для отключения: DEBUG_TOOLS=0). Все изменения применяются на сервере и сразу видны игрокам. После новой партии настройки сбрасываются.</p>
      <div className="battle-debug-grid">
        <div className="battle-debug-section">
          <h3>ГРАНИ КУБИКА</h3>
          <label htmlFor="db-hero">Герой</label>
          <select id="db-hero" value={hero?.id??''} onChange={e=>selectHero(e.target.value)}>
            {heroes.map(h=><option key={h.id} value={h.id}>{room.players.find(p=>p.id===h.id)?.nickname??h.name} — {h.name}</option>)}
          </select>
          <div className="battle-debug-row" style={{marginTop:9}}>
            <div><label htmlFor="db-side">Сторона</label><select id="db-side" value={faceIndex} onChange={e=>setFaceIndex(e.target.value)}>{[0,1,2,3,4,5].map(n=><option key={n} value={n}>{6-n}</option>)}</select></div>
            <div><label htmlFor="db-word">Слово</label><select id="db-word" value={word} onChange={e=>setWord(e.target.value)}>{WORDS.map(w=><option key={w.id} value={w.id}>{w.label}</option>)}</select></div>
            <div><label htmlFor="db-wordval">Сила</label><input id="db-wordval" type="number" min={word==='empty'?0:1} max="20" value={faceValue} onChange={e=>setFaceValue(e.target.value)}/></div>
          </div>
          <div className="battle-debug-subnote">Сейчас: {currentFace?.label??'Не выбрана'}</div>
          <button className="battle-debug-submit" disabled={!canSubmit||!hero|| (hero.id===game.activePlayerId && game.phase!=='roll')} onClick={()=>onAction('debug:face',{playerId:hero?.id,index:Number(faceIndex),word,value:word==='empty'?0:Number(faceValue)})}>Применить грань</button>
          <div className="battle-debug-subnote">Грань активного героя меняется до его броска. Можно назначать только уже поддерживаемые действия.</div>
        </div>
        <div className="battle-debug-section">
          <h3>ХАРАКТЕРИСТИКИ</h3>
          <label htmlFor="db-stat-entity">Персонаж</label>
          <select id="db-stat-entity" value={statId} onChange={e=>{setStatId(e.target.value); const c=entities.find(x=>x.id===e.target.value);setStatValue(String(c?.[statField]??0));}}>
            {allAlive.map(c=><option key={c.id} value={c.id}>{c.kind==='boss'?'Босс':c.kind==='monster'?'Монстр':c.kind==='ally'?'Союзник':'Герой'} — {c.name} ({c.id.slice(0,8)})</option>)}
          </select>
          <div className="battle-debug-row" style={{marginTop:9}}>
            <div><label htmlFor="db-stat">Характеристика</label><select id="db-stat" value={statField} onChange={e=>changeStatField(e.target.value as typeof statField)}>{STAT_FIELDS.map(x=><option key={x.id} value={x.id}>{x.label}</option>)}</select></div>
            <div><label htmlFor="db-stat-value">Значение</label><input id="db-stat-value" type="number" min={statField==='hp'||statField==='maxHp'?1:0} max="500" value={statValue} onChange={e=>setStatValue(e.target.value)}/></div>
          </div>
          <div className="battle-debug-subnote">Текущее значение: {statEntity?.[statField]??'—'}</div>
          <button className="battle-debug-submit" disabled={!canSubmit||!statEntity?.alive} onClick={()=>onAction('debug:stat',{id:statId,field:statField,value:Number(statValue)})}>Изменить характеристику</button>
          <div className="battle-debug-subnote">Не используется для убийства: задавайте HP от 1. Поражение и победу проверяйте игровыми действиями.</div>
        </div>
        <div className="battle-debug-section">
          <h3>ЭФФЕКТЫ</h3>
          <label htmlFor="db-effect-target">Цель</label>
          <select id="db-effect-target" value={statusId} onChange={e=>setStatusId(e.target.value)}>{allAlive.map(c=><option key={c.id} value={c.id}>{c.name} — {c.id.slice(0,8)}</option>)}</select>
          <div className="battle-debug-row" style={{marginTop:9}}>
            <div><label htmlFor="db-effect">Состояние</label><select id="db-effect" value={statusKind} onChange={e=>setStatusKind(e.target.value)}>{EFFECTS.map(e=><option key={e.id} value={e.id}>{e.label}</option>)}</select></div>
            <div><label htmlFor="db-amount">Сила</label><input id="db-amount" type="number" min="1" max="500" value={statusAmount} onChange={e=>setStatusAmount(e.target.value)}/></div>
          </div>
          <div className="battle-debug-row" style={{marginTop:10}}>
            <button disabled={!canSubmit} onClick={()=>onAction('debug:status',{id:statusId,kind:statusKind,amount:Number(statusAmount),mode:'add'})}>Наложить</button>
            <button disabled={!canSubmit} onClick={()=>onAction('debug:status',{id:statusId,kind:statusKind,mode:'clear'})}>Снять</button>
          </div>
          <div className="battle-debug-subnote">Гниение и Рост — свойства конкретной грани, проверяйте их в разделе «Грани кубика». Паралич временно добавляет Боль ко всем граням.</div>
        </div>
        <div className="battle-debug-section">
          <h3>ПРОТИВНИК</h3>
          <label htmlFor="db-foe-target">Кого заменить</label>
          <select id="db-foe-target" value={foe?.id??''} onChange={e=>{setFoeId(e.target.value);setFoeDefinition('');}}>{entities.filter(c=>c.kind==='monster'||c.kind==='boss').map(c=><option key={c.id} value={c.id}>{c.kind==='boss'?'Босс':'Монстр'} — {c.name}</option>)}</select>
          <label htmlFor="db-foe-name" style={{marginTop:10}}>Выбрать из каталога</label>
          <select id="db-foe-name" value={foeDefinition} onChange={e=>setFoeDefinition(e.target.value)}>
            <option value="">Выберите...</option>
            {foeOptions.map(f=><option key={f.id} value={f.id}>Этаж {f.floor}: {f.name} ({f.hp} HP)</option>)}
          </select>
          <button className="battle-debug-submit" disabled={!canSubmit||!foe||!foeDefinition} onClick={()=>onAction('debug:foe',{id:foeId,foeId:foeDefinition})}>Подменить противника</button>
          <div className="battle-debug-subnote">Можно тестировать монстров и боссов из других этажей. Замена восстанавливает HP выбранного противника.</div>
        </div>
        <div className="battle-debug-section">
          <h3>ВЫДАТЬ АРТЕФАКТ</h3>
          <label htmlFor="db-artifact-hero">Кому выдать</label>
          <select id="db-artifact-hero" value={artifactHero?.id??''} onChange={e=>setArtifactHeroId(e.target.value)}>
            {heroes.map(h=><option key={h.id} value={h.id}>{room.players.find(p=>p.id===h.id)?.nickname??h.name} — {h.name}</option>)}
          </select>
          <label htmlFor="db-artifact-search" style={{marginTop:9}}>Поиск артефактов</label>
          <div className="battle-debug-artifact-search">
            <Search size={16} aria-hidden="true"/>
            <input id="db-artifact-search" type="search" value={artifactSearch} onChange={e=>{setArtifactSearch(e.target.value);setArtifactId('');}} placeholder="Название, слово или ID…" autoComplete="off"/>
            {artifactSearch && <button type="button" className="battle-icon-button" aria-label="Очистить поиск" onClick={()=>{setArtifactSearch('');setArtifactId('');}}><X size={15}/></button>}
          </div>
          <div className="battle-debug-row" style={{marginTop:9}}>
            <div><label htmlFor="db-artifact-tier">Уровень</label>
              <select id="db-artifact-tier" value={artifactTier} onChange={e=>{setArtifactTier(e.target.value);setArtifactId('');}}>
                <option value="all">Все</option>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <div><label htmlFor="db-artifact-group">Класс</label>
              <select id="db-artifact-group" value={artifactGroup} onChange={e=>{setArtifactGroup(e.target.value);setArtifactId('');}}>
                <option value="all">Все</option>{artifactGroups.map(g=><option key={g} value={g}>{g}</option>)}
              </select>
            </div>
          </div>
          <div className="battle-debug-artifact-summary">
            <span id="db-artifact-results-label" aria-live="polite">Найдено: {artifactOptions.length} из {artifactCatalog.length}</span>
            {(artifactSearch||artifactTier!=='all'||artifactGroup!=='all') && <button type="button" onClick={()=>{setArtifactSearch('');setArtifactTier('all');setArtifactGroup('all');setArtifactId('');}}>Сбросить</button>}
          </div>
          <div className="battle-debug-artifact-results" role="group" aria-labelledby="db-artifact-results-label" key={`${artifactSearch}|${artifactTier}|${artifactGroup}`}>
            {artifactOptions.length ? artifactOptions.map(a=><button type="button" key={a.id} aria-pressed={a.id===artifactId} onClick={()=>setArtifactId(a.id)}>
              <span>{a.title}</span><small>{a.group} · тир {a.tier} · {a.id}</small>
            </button>) : <div className="battle-debug-artifact-empty">Ничего не найдено. Измените запрос или сбросьте фильтры.</div>}
          </div>
          {selectedArtifact && <div className="battle-debug-subnote">{selectedArtifact.description}</div>}
          {needsArtifactSide && <>
            <label htmlFor="db-artifact-side" style={{marginTop:9}}>Грань для замены или улучшения</label>
            <select id="db-artifact-side" value={artifactSide} onChange={e=>setArtifactSide(e.target.value)}>
              {artifactFaces.map((face,i)=><option key={i} value={i}>Сторона {6-i}: {face.label}</option>)}
            </select>
          </>}
          <button className="battle-debug-submit" disabled={!canGrant||!artifactHero||!selectedArtifact||needsArtifactSide&&artifactFaces.length!==6}
            onClick={()=>onAction('debug:artifact',{playerId:artifactHero?.id,artifactId,...(needsArtifactSide?{faceIndex:Number(artifactSide)}:{})})}>Выдать артефакт</button>
          <div className="battle-debug-subnote">Предмет сразу выдаётся выбранному герою, в том числе с другого этажа. Грани изменяются через обычную игровую механику. Выдача не тратит награды, не сдвигает очередь и не сбрасывает таймер.</div>
        </div>
        <div className="battle-debug-section">
          <h3>КОНТРОЛЬ БРОСКА</h3>
          <p className="battle-debug-subnote">Текущий ход: {room.players.find(p=>p.id===game.activePlayerId)?.nickname??'нет'} · {game.phase}</p>
          <div className="battle-debug-row">
            <div><label htmlFor="db-roll-a">Кубик 1</label><select id="db-roll-a" value={rollFirst} onChange={e=>setRollFirst(e.target.value)}>{[1,2,3,4,5,6].map(n=><option key={n} value={n}>{7-n}</option>)}</select></div>
            <div><label htmlFor="db-roll-b">Кубик 2</label><select id="db-roll-b" value={rollSecond} onChange={e=>setRollSecond(e.target.value)}>{[1,2,3,4,5,6].map(n=><option key={n} value={n}>{7-n}</option>)}</select></div>
          </div>
          <button className="battle-debug-submit" disabled={!canSubmit||game.phase!=='roll'} onClick={()=>{onAction('debug:roll',{first:Number(rollFirst),second:Number(rollSecond)});onClose();}}>Выдать результаты броска</button>
        </div>
        <div className="battle-debug-section">
          <h3>УПРАВЛЕНИЕ ВРЕМЕНЕМ</h3>
          <p className="battle-debug-subnote">При долгих тестах можно продлевать текущий ход. Изменение действует только на эту партию и текущий ход.</p>
          <button className="battle-debug-submit" disabled={!canSubmit||!['roll','choose','target','spell','summon'].includes(game.phase)} onClick={()=>onAction('debug:time',120)}>Добавить 120 секунд</button>
          <div className="battle-debug-subnote">Этот инструмент предназначен для тестирования, а не для постоянной настройки баланса.</div>
        </div>
      </div>
    </section>
  </div>;
}
