import { randomInt } from 'node:crypto';
import type { CombatTelemetryListener } from './combatTelemetry.js';
import { HEROES, scatterCount, needsCleanseChoice, type BattleSnapshot, type BattleEvent, type HeroId, type CombatantSnapshot, type PendingAction, type BattleVisual, type DiceFace, type ArtifactCard, type ArtifactItem, type ArtifactAction, type RewardDraft } from '@samopalka/shared';
import { type FoeDefinition } from './foes.js';
import { defaultBalance, effectiveFoes, heroFaces, type Balance } from './balance.js';
import { effectiveArtifacts, effectiveSpells, type BalancedSpell } from './balanceContent.js';
import type { SpellDefinition, SpellPart } from './spells.js';
import { dynamicBonuses, facePower, hasSelectedWord, massRecipients } from './faceWords.js';
import { printedFoeAction, statusValue, addEffect, clearEffect, consumeEffect, armorFor, hasFoeTrait } from './effectRules.js';

export class BattleError extends Error {}
type DamageOptions = {
  poison?:boolean; sourceId?:string; faceIndex?:number; strikeWord?:boolean;
  reaction?:boolean; pain?:boolean; interceptedBy?:(ally:CombatantSnapshot)=>void;
};

export function turnDurations(env: Record<string, string | undefined> = process.env) {
  const seconds = (key: string, fallback: number) => {
    const raw = env[key];
    if (raw === undefined || raw.trim() === '') return fallback;
    const parsed = Number(raw);
    return Number.isInteger(parsed) && parsed >= 1 && parsed <= 600 ? parsed : fallback;
  };
  return { normalMs: seconds('TURN_SECONDS', 60) * 1000, shortMs: seconds('SHORT_TURN_SECONDS', 60) * 1000 };
}

/**
 * Stage 3.3: server-authoritative word effects. Printed enemy actions use their
 * actual dice value and named words, not a generic demo strike.  Stage 3.4 adds server-authoritative artifact drafts and permanent cube changes.
 */
export class BattleSession {
  private playerIds: string[];
  private readonly balance:Balance;
  private readonly foes:FoeDefinition[];
  private readonly artifacts:ArtifactCard[];
  private readonly spells:BalancedSpell[];
  debugArtifacts(){return structuredClone(this.artifacts);}
  private effect(id:string,key:string){return this.balance.effects[id]![key]!;}
  private passiveAmount(id:string){return this.balance.artifacts[id]!.amount!;}
  heroBalance(){return Object.fromEntries(Object.entries(this.balance.heroes).map(([id,h])=>[id,h.hp]));}
  debugFoes(){return this.foes.map(f=>({id:f.id,name:f.name,floor:f.floor,hp:f.hp,boss:f.boss}));}
  private readonly originalPlayerCount: number;
  private heroes: Map<string, HeroId>;
  private nicknames = new Map<string,string>();
  private combatants = new Map<string, CombatantSnapshot>();
  private foeDefinitions = new Map<string, FoeDefinition>();
  private activeIndex = 0;
  private phase: BattleSnapshot['phase'] = 'roll';
  private deadlineAt: number | null = null;
  private dice: number[] | null = null;
  private pendingAction: PendingAction | null = null;
  private events: BattleEvent[] = [];
  private consecutiveMisses = new Map<string, number>();
  private floor = 1;
  private round = 1;
  private absent = new Set<string>();
  private eventId = 0;
  private result: BattleSnapshot['result'] = null;
  private pendingMonsterTurn: string | null = null;
  /** Every enemy and boss acts separately after a server-authoritative delay. */
  private readonly enemyPauseMs = 2000;
  private pendingMonsterQueue: string[] | null = null;
  private pendingBossAction = false;
  private bossPreviousTarget:string|null=null;
  private firstSeat = 0;
  private pendingNextTurn = false;
  private readonly durations = turnDurations();
  private summonSerial = 0;
  private alliedQueue:string[]=[];
  private activeSummonId:string|null=null;
  // One prompt per playable turn, even for consecutive turns of the same ally.
  private turnSerial=0;
  useContext(){
    return JSON.stringify([this.floor,this.turnSerial,this.activePlayer(),this.phase]);
  }
  private allies(owner?:string){return [...this.combatants.values()].filter(c=>c.kind==='ally'&&c.alive&&(owner===undefined||c.ownerId===owner));}
  private participating(id:string){return !!this.actor(id)?.alive||this.allies(id).length>0;}
  private summonAlly(owner:string,floor:number){
    const pool=this.foes.filter(f=>f.floor===floor&&!f.boss);
    if(!pool.length)throw new BattleError('Нет доступных монстров для призыва.');
    const def=pool[this.pickIndex(pool.length)]!;
    const id=`ally:${owner}:${++this.summonSerial}`;
    this.foeDefinitions.set(id,def);
    this.combatants.set(id,{id,kind:'ally',ownerId:owner,name:def.name,hp:def.hp,maxHp:def.hp,shield:0,mana:0,maxMana:0,alive:true,effects:[]});
    this.log(`${this.shown(this.actor(owner)!)} призывает союзника «${def.name}».`,'action',{type:'turn',targetId:id});
  }
  private summonTargets(){
    const ally=this.activeSummonId?this.actor(this.activeSummonId):undefined;
    if(!ally?.alive)return [];
    // As with a hero strike, other players are eligible targets; never its own owner or sibling summons.
    return [...this.combatants.values()].filter(c=>c.alive&&c.id!==ally.id&&c.id!==ally.ownerId&&!(c.kind==='ally'&&c.ownerId===ally.ownerId)).map(c=>c.id);
  }
  private nextAllyTurn(){
    this.activeSummonId=null;
    const owner=this.activePlayer();if(!owner)return;
    while(this.alliedQueue.length){
      const id=this.alliedQueue.shift()!,ally=this.actor(id);
      if(!ally?.alive||ally.ownerId!==owner)continue;
      this.applyStartOfTurn(ally);
      if(!ally.alive){if(this.checkTerminal())return;continue;}
      if(consumeEffect(ally,'stun')||statusValue(ally,'sleep')>0){
        this.log(`${ally.name}: пропуск хода союзного монстра.`,'turn');this.applyEndOfTurn(ally);
        if(this.checkTerminal())return;continue;
      }
      this.turnSerial++;
      this.activeSummonId=id;this.phase='summon';this.deadlineAt=this.now()+this.durations.normalMs;
      this.log(`Ход союзного монстра «${ally.name}»: выберите цель.`,'turn',{type:'turn',targetId:id});return;
    }
    if(this.actor(owner)?.alive)this.prepareTurn(false,true);
    else{
      if(this.checkTerminal())return;
      this.phase='enemy';this.pendingMonsterTurn=owner;this.pendingMonsterQueue=this.ownMonsters(owner).map(c=>c.id);
      this.pendingBossAction=false;this.pendingNextTurn=false;this.deadlineAt=this.now()+this.enemyPauseMs;
    }
  }
  private resolveAllyTurn(owner:string,targetId:string,timedOut=false,rawScatter?:unknown){
    if(this.phase!=='summon'||this.activePlayer()!==owner||!this.activeSummonId||(!timedOut&&this.now()>=(this.deadlineAt??0)))throw new BattleError('Сейчас нельзя управлять призванным монстром.');
    if(!this.summonTargets().includes(targetId))throw new BattleError('Недопустимая цель призванного монстра.');
    const ally=this.actor(this.activeSummonId)!;
    let extra:string[]|undefined;
    if(printedFoeAction(this.foeDefinitions.get(ally.id)!).scatter){
      extra=this.selectScatter(targetId,rawScatter,ally.id,timedOut);
    }else if(rawScatter!==undefined&&(!Array.isArray(rawScatter)||rawScatter.length))throw new BattleError('У союзника нет Разброса.');
    this.attackByEnemy(ally,this.actor(targetId)!,extra);
    if(ally.alive)this.applyEndOfTurn(ally);
    if(ally.alive&&(this.remainingExtraTurns.get(ally.id)??0)>0){const n=this.remainingExtraTurns.get(ally.id)!;if(n===1)this.remainingExtraTurns.delete(ally.id);else this.remainingExtraTurns.set(ally.id,n-1);this.alliedQueue.unshift(ally.id);}
    if(!this.checkTerminal())this.nextAllyTurn();
  }
  private hitUntilTurn = new Set<string>(); // «Бесплотность» / first successful strike
  private lichSummoned = false;
  private petrifiedFaces = new Map<string,Set<number>>();
  /** Face-local changes; independent of the character's temporary effects. */
  private decayedFaces = new Map<string,Map<number,number>>();
  private grownFaces = new Map<string,Map<number,number>>();
  private foeFaceChanges = new Map<string,number>();
  private artifactFaces = new Map<string,DiceFace[]>();
  private faceBonuses = new Map<string,Map<number,number>>();
  private faceDoubles = new Map<string,Map<number,number>>();
  private allFaceBonuses = new Map<string,number>();
  private inventories = new Map<string,ArtifactItem[]>();
  private artifactSerial = 0;
  private deathBoundOriginal=new Map<string,Map<number,DiceFace>>();
  private excessHealing=new Map<string,{strike:number;mana:number}>();
  private thirdRollUsed=new Set<string>();
  private forcedCubeAction=false;
  private relicFirstFloor=new Map<string,number>();
  private temporaryRelicWords=new Map<string,Set<string>>();
  private relicItems(id:string,row:number){return (this.inventories.get(id)??[]).filter(a=>!a.spent&&a.id===`artifact-v4-${String(row).padStart(3,'0')}`);}
  private relic(id:string,row:number){return this.relicItems(id,row).length>0;}
  private relicValue(id:string,row:number){return this.relicItems(id,row).reduce((n,a)=>n+(a.amount??0),0);}
  private relicDice(id:string,face:DiceFace,index:number):DiceFace {
    const hero=this.actor(id)!;
    if(face.label.startsWith('Окаменение'))return face;
    const words=new Set(face.words??face.label.toLocaleLowerCase('ru-RU').replace(/\d+/g,'').split(/[,;+]/).map(w=>w.trim()).filter(Boolean));
    const original=new Set(words);const add=(...ws:string[])=>ws.forEach(w=>words.add(w));
    const own=(row:number)=>this.relic(id,row);
    if(own(11))add('буйство','боль');if(own(140))add('финт','перезарядка');
    if(own(236)&&original.has('щит'))add('самощит');
    if(own(251)&&original.has('лечение'))add('разброс');if(own(252)&&original.has('лечение'))add('самолечение');
    if(own(280))add('дальность');if(own(281))add('скорбь');if(own(282))add('перезарядка');
    if(own(288)){if(original.has('яд'))add('слабость');if(original.has('слабость'))add('яд');}
    if(own(289)&&original.has('удар'))add('разброс');if(own(290)&&original.has('удар'))add('самощит');if(own(305)&&original.has('щит'))add('разброс');
    for(const word of this.temporaryRelicWords.get(id)??[])add(word);
    if(own(26))words.delete('тяжесть');if(own(71))words.delete('перезарядка');if(own(210))words.delete('боль');if(own(211))words.delete('гниение');
    let value=face.value;
    if(own(212))value=this.relicItems(id,212).at(-1)!.amount??3;
    if(own(352))value=6-index; // indexed pattern has priority over flat setting
    value+=this.relicValue(id,73)+this.relicValue(id,282)+this.relicValue(id,141)*statusValue(hero,'poison')+(this.floor===6?this.relicValue(id,142):0);
    if(original.has('удар'))value+=this.relicValue(id,218);if(original.has('щит')||original.has('самощит'))value+=this.relicValue(id,237);if(original.has('лечение')||original.has('самолечение'))value+=this.relicValue(id,253);if(original.has('мана'))value+=this.relicValue(id,333);
    if(hero.hp===hero.maxHp&&own(287))value*=this.relicItems(id,287).at(-1)!.amount??2;
    if(hero.hp*2<=hero.maxHp&&own(357))value*=this.relicItems(id,357).at(-1)!.amount??2;
    const changed=words.size!==original.size||[...words].some(w=>!original.has(w));
    if(changed){const label=[...words].map(w=>w[0]!.toUpperCase()+w.slice(1)).join(', ')+`, ${value}`;return {...face,value,label,words:[...words]};}
    if(value!==face.value){const label=/\d/.test(face.label)?face.label.replace(/\d+(?!.*\d)/,String(value)):face.label+` ${value}`;return {...face,value,label};}
    return face;
  }
  private gainFaceMana(id:string,amount:number){const hero=this.actor(id)!;hero.mana+=amount;
    if(this.relic(id,346))for(const n of this.neighbors(id)){const other=this.actor(n);if(other?.alive)other.mana+=amount;}
  }
  private relicAtTwo(target:CombatantSnapshot){
    if(target.alive&&target.hp===2&&this.relic(target.id,215)){
      const n=this.relicValue(target.id,215);if(n)this.heal(target,n,'Реликвия при 2 HP',target.id,true);
    }
  }
  private consumeItem(item:ArtifactItem){
    const remaining=item.remainingUses??1;
    if(item.spent||remaining<1)throw new BattleError('Артефакт израсходован.');
    item.remainingUses=remaining-1;
    item.spent=item.remainingUses===0;
  }
  private usageMessage(item:ArtifactItem){
    return item.spent?'артефакт израсходован.':`осталось применений: ${item.remainingUses}.`;
  }
  private reviveOnDeath(target:CombatantSnapshot){
    const item=this.relicItems(target.id,348)[0];if(!item)return false;
    this.consumeItem(item);target.hp=target.maxHp;target.alive=true;target.shield=0;target.effects=[];
    this.log(`${target.name}: Самовоскрешение, ${this.usageMessage(item)}`,'action',{type:'heal',targetId:target.id});return true;
  }
  private relicDeath(target:CombatantSnapshot,sourceId?:string){
    for(const id of this.livingHeroes()){
      const hero=this.actor(id)!;
      if(target.kind==='hero'){hero.mana+=this.relicValue(id,40);const h=this.relicValue(id,216);if(h)this.heal(hero,h,'Реликвия за гибель героя',id,true);}
      hero.mana+=this.relicValue(id,339);
      if(id===sourceId&&id!==target.id)hero.mana+=this.relicValue(id,268);
    }
  }
  private rollCount(id:string){
    const penalty=this.relicItems(id,73).reduce((sum,item)=>sum+(item.secondaryAmount??1),0);
    return Math.max(1,2+this.relicValue(id,350)-penalty);
  }
  private rollOptions(id:string,forced:number[]=[]){
    const rolls=Array.from({length:this.rollCount(id)},(_,i)=>forced[i]??this.die());
    if(!rolls.every(v=>Number.isInteger(v)&&v>=1&&v<=6))throw new BattleError('Ошибка броска кубиков.');
    return rolls;
  }

  /** Counts are isolated to a hero's present turn. */
  private spellUses = new Map<string,Map<string,number>>();
  private spellCasts = new Map<string,number>();
  private spelllessLastTurn = new Map<string,boolean>();
  private reactiveStrikes = new Set<string>();
  private spellStrength = new Map<string,number>();
  private fatBonus = new Map<string,number>();
  private faceImmortal = new Set<string>();
  private floorSpellCasts=0;
  private heroTurnSerial = new Map<string,number>();
  private rechargeFaces = new Map<string,Map<number,number>>();
  private finteQueue:number[]=[];
  private finteInProgress=false;
  private allRollsBlocked=false;
  private faceBlocked(id:string,index:number){if(this.relic(id,71))return false;return this.rechargeFaces.get(id)?.get(index)===(this.heroTurnSerial.get(id)??0);}
  private expireRecharge(id:string){const map=this.rechargeFaces.get(id);if(map)for(const [idx,turn] of map)if(turn<=(this.heroTurnSerial.get(id)??0))map.delete(idx);}

  private nextManaBonus = new Map<string,number>();
  private healingFaces = new Map<string,number>();
  private deferredHealingFaces = new Set<string>();
  private immortalCharges = new Map<string,Map<string,number>>();
  private spellDodges = new Map<string,Map<string,number>>();
  private addTimedSpellEffect(map:Map<string,Map<string,number>>,target:string,source:string,amount:number){
    if(amount<=0)return;
    const sources=map.get(target)??new Map<string,number>();
    sources.set(source,(sources.get(source)??0)+amount);map.set(target,sources);
  }
  private timedAmount(map:Map<string,Map<string,number>>,target:string){
    return [...(map.get(target)?.values()??[])].reduce((sum,n)=>sum+n,0);
  }
  private expireCasterEffects(id:string){
    for(const map of [this.spellDodges,this.immortalCharges])for(const [target,sources] of map){
      sources.delete(id);if(!sources.size)map.delete(target);
    }
  }
  private consumeSpellDodge(id:string){
    const sources=this.spellDodges.get(id);
    if(!sources?.size)return false;
    const [source,amount]=sources.entries().next().value!;
    if(amount<=1)sources.delete(source);else sources.set(source,amount-1);
    if(!sources.size)this.spellDodges.delete(id);
    return true;
  }
  private pendingExtraTurn = false;
  private extraTurnFor: string | null = null;
  private remainingExtraTurns = new Map<string,number>();
  private rewardQueue: string[] = [];
  private rewardOffers: ArtifactCard[] = [];
  private rewardDeck: ArtifactCard[] = [];
  private rewardChosen: string[] = [];
  /** Every participant explicitly rolls once on camp; rewards unlock afterwards. */
  private campRolls = new Map<string,{die:number;healed:number;hp:number;maxHp:number}>();
  private campPending = new Set<string>();
  private campStartedRewards = false;
  private restTransitionDeadlineAt:number|null=null;
  /** QA reward timer, separate from normal and short turn timers. */
  private readonly rewardDurationMs = 60_000;

  constructor(
    players: { id: string; heroId: HeroId; nickname?: string }[],
    private readonly now: () => number = Date.now,
    private readonly die: () => number = () => randomInt(1, 7),
    private readonly pickIndex: (length: number) => number = length => randomInt(0, length),
    private readonly telemetry?: CombatTelemetryListener,
    balance:Balance=defaultBalance()
  ) {
    this.balance=structuredClone(balance);
    this.foes=effectiveFoes(this.balance);
    this.spells=effectiveSpells(this.balance);
    this.artifacts=effectiveArtifacts(this.balance,this.spells);
    this.playerIds = players.map(p => p.id);
    this.originalPlayerCount = players.length;
    this.heroes = new Map(players.map(p => [p.id,p.heroId]));
    this.nicknames = new Map(players.map(p=>[p.id,p.nickname??'']));
    for (const player of players) {
      const hero = HEROES.find(h => h.id === player.heroId);
      if (!hero) throw new BattleError('Неизвестный герой.');
      this.combatants.set(player.id, {
        id:player.id, kind:'hero', ownerId:player.id, name:hero.name,
        hp:this.balance.heroes[hero.id]!.hp,maxHp:this.balance.heroes[hero.id]!.hp,shield:0,mana:0,maxMana:this.balance.heroes[hero.id]!.maxMana,alive:true,effects:[]
      });
    }
    for(const id of this.playerIds)this.inventories.set(id,[]);
    this.setupEnemies();
    this.prepareTurn(true);
    this.log('Начало первого этажа. Слова, ответные атаки и состояния рассчитываются сервером.', 'system');
  }

  private log(text: string, kind: BattleEvent['kind']='system', visual?:BattleVisual) {
    this.events.push({id:++this.eventId,text,kind,...(visual?{visual}:{})});
    if (this.events.length>120) this.events.shift();
  }
  private drawFoe(pool:FoeDefinition[]):FoeDefinition {
    if(!pool.length) throw new BattleError(`Недостаточно карт противников для этажа ${this.floor}.`);
    const index=this.pickIndex(pool.length);
    if(!Number.isInteger(index)||index<0||index>=pool.length) throw new BattleError('Ошибка выбора противника.');
    return pool.splice(index,1)[0]!;
  }
  private actor(id:string){return this.combatants.get(id);}
  private shown(entity: CombatantSnapshot) {
    const nickname=entity.kind==='hero'?this.nicknames.get(entity.id):'';
    return nickname?`${entity.name} «${nickname}»`:entity.name;
  }
  private livingHeroes(){return this.playerIds.filter(id=>this.actor(id)?.alive);}
  private livingEnemies(){return [...this.combatants.values()].filter(c=>(c.kind==='monster'||c.kind==='boss')&&c.alive);}
  activePlayer(){return this.playerIds[this.activeIndex]??null;}

  private spawnFoe(ownerId:string,def:FoeDefinition, id:string) {
    this.foeDefinitions.set(id,def);
    const foe:CombatantSnapshot={id,kind:'monster',ownerId,name:def.name,hp:def.hp,maxHp:def.hp,shield:0,mana:0,maxMana:0,alive:true,effects:[]};
    this.combatants.set(id,foe);
    if(def.name==='Тень' || hasFoeTrait(def,'Перед выходом: СамоУворот')) {
      addEffect(foe,'dodge',def.abilities?.dodge??1);
      this.log(`${def.name}: уворот ${def.abilities?.dodge??1} при появлении.`, 'system',{type:'shield',targetId:id});
    }
  }
  private summon(ownerId:string, tier:number, label:string, depth=0){
    if(depth>1 || this.combatants.size>42) return;
    const pool=this.foes.filter(f=>f.floor===tier&&!f.boss).flatMap(f=>Array.from({length:f.count},()=>f));
    if(!pool.length) return;
    const def=this.drawFoe(pool);
    const id=`monster:${this.floor}:${ownerId}:summon:${++this.summonSerial}`;
    this.spawnFoe(ownerId,def,id);
    this.log(`${label}: призван «${def.name}» перед героем.`, 'system',{type:'turn',targetId:id});
    if(/Перед выходом:\s*Призыв/iu.test(def.description)) this.summon(ownerId,1,def.name,depth+1);
  }
  private setupEnemies(){
    for(const [id,c] of [...this.combatants]) if(c.kind!=='hero'&&(c.kind!=='ally'||!c.alive)){this.combatants.delete(id);this.foeDefinitions.delete(id);this.fatBonus.delete(id);this.faceImmortal.delete(id);this.immortalCharges.delete(id);this.spellStrength.delete(id);}
    this.activeSummonId=null;this.alliedQueue=[];
    this.hitUntilTurn.clear();
    this.bossPreviousTarget=null;
    this.lichSummoned=false;
    for(const id of this.foeFaceChanges.keys())if(this.actor(id)?.kind!=='ally')this.foeFaceChanges.delete(id);
    this.floorSpellCasts=0;
    this.pendingMonsterQueue=null;this.pendingBossAction=false;this.pendingNextTurn=false;
    const deck=this.foes.filter(f=>f.floor===this.floor&&!f.boss).flatMap(f=>Array.from({length:f.count},()=>f));
    const bosses=this.foes.filter(f=>f.floor===this.floor&&f.boss);
    const onEntry:{owner:string;def:FoeDefinition}[]=[];
    for(const ownerId of this.playerIds){
      const def=this.drawFoe(deck);
      const id=`monster:${this.floor}:${ownerId}`;
      this.spawnFoe(ownerId,def,id);
      if(/Перед выходом:\s*Призыв/iu.test(def.description)) onEntry.push({owner:ownerId,def});
    }
    const boss=this.drawFoe([...bosses]);
    this.foeDefinitions.set('boss',boss);
    this.combatants.set('boss',{id:'boss',kind:'boss',ownerId:null,name:boss.name,hp:boss.hp,maxHp:boss.hp,shield:0,mana:0,maxMana:0,alive:true,effects:[]});
    this.log(`Этаж ${this.floor}: босс «${boss.name}» и монстры перед героями.`, 'system');
    for(const {owner,def} of onEntry){
      const match=/монстра с\s*(\d+)[- ]?го этажа/iu.exec(def.description);
      this.summon(owner,Number(match?.[1]??1),def.name);
    }
    this.firstSeat=this.pickIndex(this.playerIds.length);
    this.activeIndex=this.firstSeat;
  }
  private assertActive(playerId:string,reaction=false){
    if(this.reactiveStrikes.has(playerId)&&!reaction)throw new BattleError('Сначала выберите цель обязательного удара.');
    if(!['roll','choose','target','spell'].includes(this.phase)) throw new BattleError('Сейчас нельзя выполнять ход.');
    if(this.activePlayer()!==playerId) throw new BattleError('Сейчас ход другого игрока.');
    if(!this.actor(playerId)?.alive) throw new BattleError('Выбывший герой не может ходить.');
    if(this.deadlineAt===null||this.now()>=this.deadlineAt) throw new BattleError('Время хода истекло.');
  }
  private neighbors(id:string,includeSeat=false){
    const alive=includeSeat?this.playerIds.filter(t=>t===id||this.actor(t)?.alive):this.livingHeroes();
    const index=alive.indexOf(id);
    if(index<0||alive.length<2)return [];
    return [...new Set([alive[(index-1+alive.length)%alive.length]!,alive[(index+1)%alive.length]!])];
  }
  private ownMonsters(id:string){return [...this.combatants.values()].filter(c=>c.kind==='monster'&&c.alive&&c.ownerId===id);}
  private isBehind(c:CombatantSnapshot){return c.kind!=='hero'&&(c.kind==='boss'||hasFoeTrait(this.foeDefinitions.get(c.id),'Позади:'));}
  private availableMonsters(playerId:string,anyRange=false){
    const near=new Set([playerId,...this.neighbors(playerId)]);
    return [...this.combatants.values()].filter(c=>{
      if(c.kind!=='monster'||!c.alive||(!anyRange && (!c.ownerId||!near.has(c.ownerId))))return false;
      // «Позади»: a front-rank enemy must be cleared first; distance ignores this.
      if(!anyRange&&this.isBehind(c)&&[...this.combatants.values()].some(other=>other.kind==='monster'&&other.alive&&other.ownerId===c.ownerId&&!this.isBehind(other)))return false;
      return true;
    }).map(c=>c.id);
  }
  /** Read circular seating, never screen positions. A dead owner may still have allies. */
  private scatterCandidates(mainId:string,striker?:string){
    const center=this.actor(mainId);
    if(!center?.alive)return [];
    const owner=center.ownerId??center.id;
    const neighbors=this.neighbors(owner,true);
    const near=new Set([owner,...neighbors]);
    let ids:string[];
    switch(center.kind){
      case 'hero':
        ids=[...neighbors,...this.allies().filter(c=>near.has(c.ownerId!)).map(c=>c.id)];
        break;
      case 'ally':
        ids=[owner,...neighbors];
        break;
      case 'monster':
        ids=this.livingEnemies().filter(c=>c.kind==='boss'||near.has(c.ownerId!)).map(c=>c.id);
        break;
      case 'boss':
        ids=[...this.combatants.values()].filter(c=>c.kind==='monster'||c.kind==='ally').map(c=>c.id);
        break;
    }
    const source=striker?this.actor(striker):undefined;
    return ids.filter(id=>{
      const target=this.actor(id);
      if(!target?.alive||id===mainId||id===striker)return false;
      return source?.kind!=='ally'||(id!==source.ownerId&&!(target.kind==='ally'&&target.ownerId===source.ownerId));
    });
  }
  private automaticScatter(mainId:string,candidates:string[]){
    return this.actor(mainId)?.kind==='hero'&&candidates.every(id=>this.actor(id)?.kind==='hero');
  }
  private scatterOptions(targets:string[],striker?:string){
    const scatterCandidates=Object.fromEntries(targets.map(id=>[id,this.scatterCandidates(id,striker)]));
    const scatterAutomatic=targets.filter(id=>this.automaticScatter(id,scatterCandidates[id]!));
    return {scatterCandidates,scatterAutomatic};
  }
  private selectScatter(mainId:string,raw:unknown,striker?:string,timedOut=false):string[]{
    const allowed=this.scatterCandidates(mainId,striker);
    const count=scatterCount(allowed);
    if(timedOut)return allowed.slice(0,count);
    const automatic=this.automaticScatter(mainId,allowed);
    const extra=raw===undefined?[]:raw;
    if(automatic&&Array.isArray(extra)&&extra.length===0)return allowed;
    if(!Array.isArray(extra)||extra.length!==count||new Set(extra).size!==count||
      extra.some(id=>typeof id!=='string'||!allowed.includes(id)))
      throw new BattleError(`Выберите ${count} соседних целей для Разброса.`);
    return automatic?allowed:extra;
  }
  private faceWords(action:PendingAction){
    return action.words??action.label.split(',').map(word=>word.trim().toLocaleLowerCase('ru-RU'));
  }
  private faceStriker(id:string,action:PendingAction){
    return action.kind==='strike'||this.faceWords(action).includes('удар')?id:undefined;
  }
  private taunt(target:CombatantSnapshot,owner:string){
    if(!target.alive||target.kind!=='monster'||!this.actor(owner)?.alive)return;
    target.ownerId=owner;this.log(`Насмешка: «${target.name}» перемещается к «${this.shown(this.actor(owner)!)}».`,'action',{type:'turn',targetId:target.id});
  }
  /** Cleansing spends points on individual negative-effect strength; petrification is permanent until death. */
  private cleanseable(entity:CombatantSnapshot){
    const labels:Record<string,string>={poison:'Яд',weakness:'Слабость',stun:'Оглушение',sleep:'Сон',paralysis:'Паралич',decay:'Гниение'};
    const ordinary=(entity.effects??[]).filter(e=>Object.hasOwn(labels,e.kind)&&e.amount>0).map(e=>({kind:String(e.kind),label:labels[e.kind]!,amount:e.amount}));
    const decay=[...(this.decayedFaces.get(entity.id)??[])].filter(([,n])=>n>0).map(([idx])=>({kind:`decay:${idx}`,label:`Гниение · грань ${6-idx}`,amount:1}));
    const foe=this.foeDefinitions.get(entity.id);
    if(entity.kind!=='hero'&&foe&&printedFoeAction(foe).decay&&(this.foeFaceChanges.get(entity.id)??0)<0)decay.push({kind:'decay:foe',label:'Гниение · сторона монстра',amount:1});
    const recharge=[...(this.rechargeFaces.get(entity.id)??[])].map(([idx])=>({kind:`recharge:${idx}`,label:`Перезарядка · грань ${6-idx}`,amount:1}));
    return [...ordinary,...decay,...recharge];
  }
  private cleanseMap(raw:unknown,recipients:readonly CombatantSnapshot[]):Record<string,unknown>{
    if(raw===undefined)return {};
    if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).some(id=>!recipients.some(c=>c.id===id)))
      throw new BattleError('Неверное распределение очищения.');
    return raw as Record<string,unknown>;
  }
  private cleanseSelected(entity:CombatantSnapshot,points:number,raw:unknown,label:string,validateOnly=false){
    const effects=this.cleanseable(entity);
    const total=effects.reduce((n,e)=>n+e.amount,0);
    const target=Math.min(points,total);
    if(raw===undefined&&!needsCleanseChoice(points,effects)){
      raw=Object.fromEntries(effects.map(e=>[e.kind,Math.min(target,e.amount)]));
    }
    if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new BattleError('Выберите, какие отрицательные эффекты очищать.');
    const selections=raw as Record<string,unknown>;
    let sum=0;
    for(const [kind,amount] of Object.entries(selections)){
      const existing=effects.find(e=>e.kind===kind);
      if(!existing||!Number.isInteger(amount)||Number(amount)<0||Number(amount)>existing.amount)
        throw new BattleError('Неверное распределение очищения.');
      sum+=Number(amount);
    }
    if(sum!==target)throw new BattleError(`Распределите ровно ${target} единиц очищения.`);
    if(validateOnly)return;
    for(const [kind,amount] of Object.entries(selections)){
      if(Number(amount)>0){
        if(kind==='decay:foe')this.foeFaceChanges.delete(entity.id);
        else if(kind.startsWith('decay:'))this.decayedFaces.get(entity.id)?.delete(Number(kind.slice(6)));
        else if(kind.startsWith('recharge:'))this.rechargeFaces.get(entity.id)?.delete(Number(kind.slice(9)));
        else consumeEffect(entity,kind as Parameters<typeof consumeEffect>[1],Number(amount));
      }
      if(Number(amount))this.log(`${label}: очищение «${this.shown(entity)}», ${kind} −${amount}.`,'action');
    }
  }
  private possibleTargets(id:string,action:PendingAction):string[]{
    if(!this.actor(id)?.alive)return [];
    if(action.words){
      const words=action.words;
      if(words.includes('воскрешение'))return action.value>0?this.playerIds.filter(t=>this.actor(t)&&!this.actor(t)!.alive):[];
      if(!hasSelectedWord(words)||massRecipients(words,[...this.combatants.values()])!==null)return [];
      if(words.includes('насмешка'))return this.availableMonsters(id,true).filter(t=>!words.includes('казнь')||words.includes('удар')||this.actor(t)!.hp<=facePower(action,this.actor(id)!,this.actor(t)!,[...this.combatants.values()],this.balance.effects));
      const attack=words.includes('удар')||words.includes('оглушение')||words.includes('казнь');
      const heavy=words.includes('тяжесть'), ranged=words.includes('дальность');
      const front=this.ownMonsters(id);
      const unrestricted=heavy&&!ranged&&!front.length&&!this.actor('boss')?.alive;
      const ordinary=unrestricted
        ?[...this.combatants.values()].filter(c=>c.alive&&(!attack||c.id!==id)).map(c=>c.id)
        :this.possibleTargets(id,{kind:attack?'strike':'heal',value:action.value,label:ranged&&!heavy?'Дальность':'Действие'});
      const allowed=heavy&&!ranged&&!unrestricted
        ?ordinary.filter(t=>front.some(c=>c.id===t)||this.neighbors(id).includes(t)||(!front.length&&t==='boss'))
        :ordinary;
      if(words.includes('казнь')&&!words.includes('удар'))return allowed.filter(t=>{const target=this.actor(t)!;return target.hp<=facePower(action,this.actor(id)!,target,[...this.combatants.values()],this.balance.effects);});
      return allowed;
    }
    const anyRange=action.label.toLocaleLowerCase('ru-RU').includes('дальность');
    const neighbors=this.neighbors(id);
    if(action.kind==='special'&&action.label.includes('Насмешка')) return this.availableMonsters(id,true);
    if(action.kind==='mana'||action.kind==='empty'||action.kind==='special')return [];
    if(action.kind==='heal'||action.kind==='shield'){
      const heroTargets=(anyRange?this.livingHeroes():[id,...neighbors]).filter(x=>this.actor(x)?.alive);
      const foeTargets=this.availableMonsters(id,anyRange);
      const bossTarget=this.actor('boss')?.alive&&(anyRange||this.ownMonsters(id).length===0)?['boss']:[];
      return [...new Set([...heroTargets,...this.allies().filter(c=>anyRange||c.ownerId===id||neighbors.includes(c.ownerId??'')).map(c=>c.id),...foeTargets,...bossTarget])];
    }
    if(action.kind==='strike'){
      const monsterFree=this.ownMonsters(id).length===0;
      const longRange=anyRange||(!this.actor('boss')?.alive&&monsterFree);
      const foes=this.availableMonsters(id,longRange);
      const heroes=longRange?this.livingHeroes().filter(x=>x!==id):neighbors;
      const boss= (monsterFree||anyRange)&&this.actor('boss')?.alive?['boss']:[];
      return [...new Set([...foes,...boss,...heroes.filter(x=>x!==id&&this.actor(x)?.alive),...this.allies().filter(c=>c.ownerId!==id&&(longRange||neighbors.includes(c.ownerId??''))).map(c=>c.id)])];
    }
    return [];
  }
  private faceFor(id:string,faceIndex:number):DiceFace{
    const heroId=this.heroes.get(id);
    if(!heroId)throw new BattleError('Неизвестный герой.');
    const base=(this.artifactFaces.get(id) ?? heroFaces(this.balance,heroId))[faceIndex];
    if(!base)throw new BattleError('У героя нет такой грани.');
    if(this.petrifiedFaces.get(id)?.has(faceIndex))return {kind:'empty',value:0,label:'Окаменение · Пусто'};
    return {...base};
  }
  private computedFaces(id:string):DiceFace[]{
    return Array.from({length:6},(_,index)=>{
      const base=this.relicDice(id,this.faceFor(id,index),index);
      const blocked=this.faceBlocked(id,index);
      const face=blocked?{...base,blocked:true,note:'Перезарядка: эту грань нельзя использовать в текущем ходу.'}:base;
      const weak=statusValue(this.actor(id)!, 'weakness')*this.effect('weakness','factor');
      const decay=this.decayedFaces.get(id)?.get(index) ?? 0;
      const growth=this.grownFaces.get(id)?.get(index) ?? 0;
      const bonus=(this.faceBonuses.get(id)?.get(index)??0)+(this.allFaceBonuses.get(id)??0)+(this.spellStrength.get(id)??0);
      const doubled=this.faceDoubles.get(id)?.get(index) ?? 1;
      const value=Math.max(0,(face.value+bonus)*doubled+growth-decay-weak);
      const delta=value-face.value;
      if(delta && face.kind!=='empty') {
        // Show the CURRENT face strength, not the original printed value.
        const label=/\d/.test(face.label)?face.label.replace(/\d+(?!.*\d)/,String(value)):face.label+` ${value}`;
        return {...face,value,label:label+` (${delta>0?'+':''}${delta})`};
      }
      return face;
    });
  }
  snapshot():BattleSnapshot{
    const action=this.phase==='target'?this.pendingAction:null;
    const active=this.activePlayer();
    const availableTargetIds=this.phase==='summon'?this.summonTargets():action&&active?this.possibleTargets(active,action):[];
    const scatter=this.phase==='summon'&&this.activeSummonId&&printedFoeAction(this.foeDefinitions.get(this.activeSummonId)!).scatter
      ?this.scatterOptions(availableTargetIds,this.activeSummonId)
      :action&&active&&this.faceWords(action).includes('разброс')
        ?this.scatterOptions(availableTargetIds,this.faceStriker(active,action))
        :{scatterCandidates:{}};
    return {
      floor:this.floor,round:this.round,activePlayerId:this.activePlayer(),phase:this.phase,
      turnSerial:this.turnSerial,
      bossRollPlayerId:null,canEscape:this.canEscape(),activeSummonId:this.phase==='summon'?this.activeSummonId:null,
      deadlineAt:this.deadlineAt,serverTime:this.now(),rolls:this.dice?[...this.dice]:null,
      events:[...this.events],missedTurns:Object.fromEntries(this.consecutiveMisses),
      combatants:[...this.combatants.values()].map(c=>({
        ...c,effects:[...(c.effects?.filter(e=>e.kind!=='dodge').map(e=>({...e}))??[]),
          ...((this.spellStrength.get(c.id)??0)>0?[{kind:'strength' as const,amount:this.spellStrength.get(c.id)!}]:[]),
          ...(statusValue(c,'dodge')+this.timedAmount(this.spellDodges,c.id)>0?[{kind:'dodge' as const,amount:statusValue(c,'dodge')+this.timedAmount(this.spellDodges,c.id)}]:[]),
          ...(this.timedAmount(this.immortalCharges,c.id)>0||this.faceImmortal.has(c.id)?[{kind:'immortal' as const,amount:1}]:[]),
          ...((this.remainingExtraTurns.get(c.id)??0)>0?[{kind:'extraTurn' as const,amount:this.remainingExtraTurns.get(c.id)!}]:[]),
          ...((this.healingFaces.get(c.id)??0)>0?[{kind:'healFaces' as const,amount:this.healingFaces.get(c.id)!}]:[]),
          ...(c.kind==='hero'&&(this.petrifiedFaces.get(c.id)?.size??0)>0?[{kind:'petrified' as const,amount:1}]:[])]
      })),
      diceFaces:Object.fromEntries(this.playerIds.filter(id=>this.heroes.has(id)).map(id=>{
        const table=[...this.combatants.values()];
        return [id,this.computedFaces(id).map(face=>{
          const bonuses=dynamicBonuses(face.words??[],this.actor(id)!,table,this.balance.effects);
          if(!bonuses.length)return face;
          const detail=bonuses.map(b=>b.name+' +'+b.amount).join(', ');
          return {...face,label:face.label+' · '+detail,note:(face.note??face.label)+' · '+detail};
        })];
      })),
      foeInfo:Object.fromEntries([...this.foeDefinitions].map(([id,def])=>{
        const action=printedFoeAction(def);
        const absorption=this.absorptionBonus(def);
        const change=(this.foeFaceChanges.get(id)??0)+absorption;
        // The catalogue is immutable, but the printed face on an individual
        // monster changes after every use of Growth/Decay. Publish its CURRENT
        // value so the bestiary never continues to show the original "5".
        const currentValue=Math.max(0,action.amount+change);
        const currentAction=(action.decay||action.growth)
          ? `Удар, ${action.decay?'Гниение':'Рост'}, ${currentValue}`
          : absorption ? def.description.match(/^"([^"]+)"/)?.[1]?.replace(/\d+$/,String(currentValue)) : undefined;
        const description=currentAction
          ? def.description.replace(/^\s*"[^"]+"/,`"${currentAction}"`)
          : def.description;
        return [id,{description,floor:def.floor,boss:def.boss,...(currentAction?{currentAction}:{})}];
      })),
      rewardDraft:this.phase==='rest'&&this.campStartedRewards?this.rewardDraft():null,
      restTransitionDeadlineAt:this.phase==='rest'?this.restTransitionDeadlineAt:null,
      campRest:this.phase==='rest'?{
        pendingPlayerIds:this.playerIds.filter(id=>this.campPending.has(id)),
        results:this.playerIds.filter(id=>this.campRolls.has(id)).map(id=>({playerId:id,...this.campRolls.get(id)!})),
        completed:this.campPending.size===0
      }:null,
      artifactActions:Object.fromEntries(this.playerIds.map(id=>[id,this.relicChoices(id)])),
      inventories:Object.fromEntries(this.playerIds.map(id=>[id,(this.inventories.get(id)??[]).map(x=>({...x,face:x.face?{...x.face}:undefined}))])),
      spells:Object.fromEntries(this.playerIds.map(id=>[id,this.spellChoices(id)])),
      spellFree:Object.fromEntries(this.playerIds.map(id=>[id,this.canCastFree(id)])),
      pendingAction:this.pendingAction?{...this.pendingAction,...(this.pendingAction.words?.includes('воскрешение')?{reviveCount:Math.min(this.pendingAction.value,this.playerIds.filter(t=>this.actor(t)&&!this.actor(t)!.alive).length)}:{})}:null,
      availableTargetIds,
      cleanseOptions:Object.fromEntries([...this.combatants.values()].map(c=>[c.id,this.cleanseable(c).map(e=>({key:e.kind,label:e.label,amount:e.amount}))])),
      targetPowers:this.phase==='target'&&this.pendingAction?.words&&this.activePlayer()?Object.fromEntries([...this.combatants.values()].map(c=>[c.id,facePower(this.pendingAction!,this.actor(this.activePlayer()!)!,c,[...this.combatants.values()],this.balance.effects)])):{},
      ...scatter,
      result:this.result
    };
  }

  private rewardDraft():RewardDraft {
    return {playerId:this.rewardQueue[0]??null,offers:[...this.rewardOffers],completed:this.rewardQueue.length===0,chosenIds:[...this.rewardChosen]};
  }
  private refillOffers(){
    // The same four cards are passed to the next player, topped back up to four.
    while(this.rewardOffers.length<4&&this.rewardDeck.length){
      const idx=this.pickIndex(this.rewardDeck.length);
      if(!Number.isInteger(idx)||idx<0||idx>=this.rewardDeck.length)throw new BattleError('Неверная карта награды.');
      this.rewardOffers.push(this.rewardDeck.splice(idx,1)[0]!);
    }
  }
  private beginRest(){
    this.campPending=new Set(this.playerIds);
    this.campRolls.clear();
    this.campStartedRewards=false;
    this.restTransitionDeadlineAt=this.now()+this.rewardDurationMs;
    this.rewardQueue=[];
    this.rewardChosen=[];
    this.rewardOffers=[];
    this.rewardDeck=[];
    this.deadlineAt=null;
    this.log(`Этаж ${this.floor} пройден. Привал: каждый игрок лично бросает d6 на лечение.`, 'system');
  }
  /** Only the corresponding room member can roll. Server chooses the die result. */
  rollCamp(playerId:string){
    if(this.phase!=='rest'||!this.campPending.has(playerId))throw new BattleError('Бросок на привале уже сделан или недоступен.');
    const hero=this.actor(playerId);
    if(!hero)throw new BattleError('Герой не найден.');
    const roll=this.die();
    if(!Number.isInteger(roll)||roll<1||roll>6)throw new BattleError('Ошибка броска на привале.');
    const wasDead=!hero.alive;
    hero.alive=true;
    if(wasDead){hero.effects=[];this.petrifiedFaces.delete(playerId);this.decayedFaces.delete(playerId);this.grownFaces.delete(playerId);}
    const before=hero.hp;
    hero.hp=this.relic(playerId,75)?hero.maxHp:Math.min(hero.maxHp,hero.hp+2+roll);
    if(before!==hero.hp)this.relicAtTwo(hero);
    const healed=hero.hp-before;
    this.campPending.delete(playerId);
    this.campRolls.set(playerId,{die:roll,healed,hp:hero.hp,maxHp:hero.maxHp});
    this.log(`${hero.name}: бросок на привале ${roll}; лечение 2 + ${roll}, восстановлено ${healed} HP → ${hero.hp}/${hero.maxHp}.`,'action',{type:'heal',targetId:playerId});
    if(this.campPending.size===0)this.restTransitionDeadlineAt=this.now()+this.rewardDurationMs;
  }
  /** The host may finish the healing screen; missing players receive a normal server d6. */
  finishCamp(){
    if(this.phase!=='rest'||this.campStartedRewards)throw new BattleError('Броски на привале уже завершены или недоступны.');
    for(const id of [...this.campPending])this.rollCamp(id);
    this.beginRewardDraft();
  }
  private beginRewardDraft(){
    if(this.campStartedRewards)return;
    this.campStartedRewards=true;
    this.restTransitionDeadlineAt=null;
    this.rewardQueue=[...this.playerIds.slice(this.activeIndex),...this.playerIds.slice(0,this.activeIndex)];
    this.rewardChosen=[];
    this.rewardDeck=this.artifacts.filter(a=>a.tier===this.floor).map(a=>({...a,face:a.face?{...a.face}:undefined}));
    this.rewardOffers=[];
    this.refillOffers();
    this.deadlineAt=this.rewardQueue.length?this.now()+this.rewardDurationMs:null;
    this.log(`Все броски на привале выполнены. Выбор артефактов по очереди: ${this.rewardDurationMs/1000} сек. на игрока.`, 'system');
  }
  /** Called by the room player, never by a client-supplied playerId. */
  claimReward(playerId:string, choice:unknown, faceIndex?:unknown, timedOut=false){
    if(this.phase!=='rest'||this.campPending.size>0||!this.rewardQueue.length)throw new BattleError('Сейчас нельзя выбирать награду. Сначала завершите броски на привале.');
    if(this.rewardQueue[0]!==playerId)throw new BattleError('Сейчас награду выбирает другой игрок.');
    if(!timedOut&&this.deadlineAt!==null&&this.now()>=this.deadlineAt)throw new BattleError('Время выбора награды истекло.');
    const hero=this.actor(playerId);if(!hero)throw new BattleError('Герой не найден.');
    const validIndex=Number.isInteger(faceIndex)&&Number(faceIndex)>=0&&Number(faceIndex)<=5;
    if(choice==='maxhp'){
      hero.maxHp=Math.min(500,hero.maxHp+2);
      this.log(`${hero.name} отказывается от артефакта и получает +2 к максимальному здоровью.`, 'action');
    }else if(choice==='faceup'){
      if(!validIndex)throw new BattleError('Выберите грань для улучшения (+1).');
      const idx=Number(faceIndex);
      const bonuses=this.faceBonuses.get(playerId)??new Map<number,number>();
      bonuses.set(idx,(bonuses.get(idx)??0)+1);this.faceBonuses.set(playerId,bonuses);
      this.log(`${hero.name} отказывается от артефакта и улучшает грань ${6-idx} на +1.`, 'action');
    }else{
      if(typeof choice!=='string')throw new BattleError('Выберите награду.');
      const index=this.rewardOffers.findIndex(a=>a.id===choice);
      if(index<0)throw new BattleError('Этого артефакта нет среди доступных наград.');
      const card=this.rewardOffers[index]!;
      const requiresFace=card.kind==='face'||card.kind==='doubleface';
      if(requiresFace&&!validIndex)throw new BattleError('Выберите грань кубика для артефакта.');
      this.applyArtifact(playerId,card,faceIndex);
      this.rewardOffers.splice(index,1);
      this.log(`${hero.name} получает артефакт «${card.title}»${requiresFace?` для грани ${6-Number(faceIndex)}`:''}.`, 'action');
    }
    this.rewardChosen.push(playerId);
    this.rewardQueue.shift();
    if(this.rewardQueue.length){this.refillOffers();this.deadlineAt=this.now()+this.rewardDurationMs;}
    else {this.deadlineAt=null;this.restTransitionDeadlineAt=this.now()+this.rewardDurationMs;this.log('Все участники получили награды. Хост может продолжить поход.','system');}
  }
  /** Shared effect path for a normal reward and a host-issued test artifact. */
  private applyArtifact(playerId:string,card:ArtifactCard,faceIndex?:unknown){
    const hero=this.actor(playerId);
    if(!hero||hero.kind!=='hero')throw new BattleError('Герой не найден.');
    const requiresFace=card.kind==='face'||card.kind==='doubleface';
    const validIndex=Number.isInteger(faceIndex)&&Number(faceIndex)>=0&&Number(faceIndex)<6;
    if(requiresFace&&!validIndex)throw new BattleError('Выберите грань кубика для артефакта (1–6).');
    if(card.kind==='face'&&!card.face)throw new BattleError('Для этого артефакта не задана грань.');
    const idx=Number(faceIndex),hpBefore=hero.hp;
    const item:ArtifactItem={...card,instanceId:`${this.floor}:${playerId}:${card.id}:${++this.artifactSerial}`,spent:false,...(card.uses!==undefined?{remainingUses:card.uses}:{}),...(requiresFace?{faceIndex:idx}:{})};
    const owned=this.inventories.get(playerId)??[];
    owned.push(item);this.inventories.set(playerId,owned);
    if(card.kind==='face'){
      const faces=[...(this.artifactFaces.get(playerId)??heroFaces(this.balance,this.heroes.get(playerId)!))];
      const deathFaces=this.deathBoundOriginal.get(playerId)??new Map<number,DiceFace>();
      if(card.id==='artifact-v4-013'){if(!deathFaces.has(idx))deathFaces.set(idx,{...faces[idx]!});this.deathBoundOriginal.set(playerId,deathFaces);}
      else deathFaces.delete(idx);
      faces[idx]={...card.face!};this.artifactFaces.set(playerId,faces);
      this.faceBonuses.get(playerId)?.delete(idx);
      this.decayedFaces.get(playerId)?.delete(idx);this.grownFaces.get(playerId)?.delete(idx);this.rechargeFaces.get(playerId)?.delete(idx);
    }else if(card.kind==='hp'||card.kind==='hpmaxmana'){
      // 'Полные единицы здоровья': raise BOTH current and maximum HP.
      const amount=card.amount??0;
      const next=Math.min(500,hero.maxHp+amount);
      hero.hp=Math.min(next,hero.hp+(next-hero.maxHp));
      hero.maxHp=next;
      if(card.kind==='hpmaxmana')hero.maxMana+=card.manaAmount??0;
    }else if(card.kind==='maxmana'){
      // Empty mana increases capacity, never the current mana.
      hero.maxMana+=card.amount??0;
    }else if(card.kind==='maxhp'){
      hero.maxHp=Math.min(500,hero.maxHp+(card.amount??0));
    }else if(card.kind==='buffall'){
      this.allFaceBonuses.set(playerId,(this.allFaceBonuses.get(playerId)??0)+(card.amount??1));
    }else if(card.kind==='doubleface'){
      const doubled=this.faceDoubles.get(playerId)??new Map<number,number>();
      doubled.set(idx,card.amount??2);this.faceDoubles.set(playerId,doubled);
    }
    if(this.relic(playerId,57)&&card.id==='artifact-v4-057'){hero.maxMana=Math.max(0,hero.maxMana-(card.secondaryAmount??2));hero.mana=Math.min(hero.mana,hero.maxMana);}
    if(card.id==='artifact-v4-069')hero.maxHp=Math.min(500,hero.maxHp+(card.secondaryAmount??2));
    if(card.id==='artifact-v4-071')this.rechargeFaces.delete(playerId);
    if(card.id==='artifact-v4-211')this.decayedFaces.delete(playerId);
    if(card.id==='artifact-v4-215'||hpBefore!==hero.hp)this.relicAtTwo(hero);
    return item;
  }

  /** Host-only test helper. Does not alter the live reward pool, queue or timer. */
  debugGrantArtifact(input:unknown){
    if(this.phase==='finished'||this.phase==='paused')throw new BattleError('Артефакты нельзя выдавать после завершения игры.');
    if(!input||typeof input!=='object')throw new BattleError('Неверные параметры артефакта.');
    const data=input as Record<string,unknown>;
    if(typeof data.playerId!=='string'||!this.heroes.has(data.playerId))throw new BattleError('Выберите героя.');
    if(typeof data.artifactId!=='string')throw new BattleError('Выберите артефакт.');
    const card=this.artifacts.find(a=>a.id===data.artifactId);
    if(!card)throw new BattleError('Артефакт не найден в поддерживаемом каталоге.');
    const item=this.applyArtifact(data.playerId,card,data.faceIndex);
    const hero=this.actor(data.playerId)!;
    this.log(`[ТЕСТ] ${hero.name} получает «${item.title}»${item.faceIndex===undefined?'':` для грани ${6-item.faceIndex}`}.`,'system');
  }

  private passive(id:string,artifactId:string):boolean {
    return (this.inventories.get(id)??[]).some(item=>item.id===artifactId&&!item.spent);
  }
  private freeAfterPause(id:string){
    return this.passive(id,'spellpassive-346') && !!this.spelllessLastTurn.get(id) && !this.spellCasts.get(id);
  }
  private freeCastItem(id:string){
    return this.inventories.get(id)?.find(item=>item.id==='spellpassive-278'&&!item.spent&&(item.remainingUses??1)>0);
  }
  private canCastFree(id:string):boolean {
    return this.freeAfterPause(id)||!!this.freeCastItem(id);
  }
  private definitions(id:string):BalancedSpell[] {
    const own=this.inventories.get(id)??[];
    const native=this.heroes.get(id)==='adept'?this.spells.filter(s=>s.id.startsWith('hero-adept-')):
      this.heroes.get(id)==='healer'?this.spells.filter(s=>s.id.startsWith('hero-healer-')):[];
    const owned=new Set(own.filter(a=>a.kind==='spell'&&!a.spent).map(a=>a.id));
    return [...native,...this.spells.filter(s=>s.artifactId!==null&&owned.has(s.artifactId))];
  }
  private spellTargetIds(actorId:string,def:SpellDefinition):string[]{
    if(def.target==='none')return [];
    if(def.target==='self')return [actorId];
    if(def.target==='deadHero')return this.playerIds.filter(id=>!!this.actor(id)&&!this.actor(id)!.alive);
    if(def.target==='hero')return [...this.livingHeroes(),...(def.parts.some(p=>p.word==='extraTurn')?this.allies().map(c=>c.id):[])];
    if(def.target==='enemy'){
      const limit=def.parts.find(p=>p.word==='execute');
      const enemies=this.availableMonsters(actorId,!!def.ranged);
      // Execution targets any eligible opponent, including a boss. Taunt still excludes bosses.
      if(limit&&this.actor('boss')?.alive&&(def.ranged||!this.ownMonsters(actorId).length))enemies.push('boss');
      return enemies.filter(id=>!limit||((this.actor(id)?.hp??Infinity)<=limit.amount));
    }
    // Single-figure actions use normal line-of-sight/range rules, but spell effects
    // may target either an enemy or a hero unless the card says otherwise.
    const kind=def.parts.some(part=>part.word==='strike'||part.word==='execute'||part.word==='kill'||part.word==='poison')?'strike':'heal';
    return [...new Set([
      ...this.possibleTargets(actorId,{kind,value:1,label:def.ranged?'Дальность':'Заклинание'}),
      ...(kind==='heal'?[actorId]:[])
    ])];
  }
  private spellCost(id:string,def:BalancedSpell):number {
    const times=this.spellUses.get(id)?.get(def.id)??0;
    const reductions=(def.repeatCost?times*(def.repeatDiscount??1):0)+(this.passive(id,'spellpassive-348')?(this.spellCasts.get(id)??0)*this.passiveAmount('spellpassive-348'):0);
    return Math.max(1,def.cost-reductions);
  }
  private remainingCasts(id:string,def:BalancedSpell){
    if(def.usesPerTurn===undefined)return undefined;
    return Math.max(0,def.usesPerTurn-(this.spellUses.get(id)?.get(def.id)??0));
  }
  private strikeTargets(id:string){
    if(!this.livingEnemies().length)return this.livingHeroes().filter(t=>t!==id);
    return this.possibleTargets(id,{kind:'strike',value:1,label:'Удар'}).filter(t=>{
      const kind=this.actor(t)?.kind;
      return kind==='monster'||kind==='boss';
    });
  }
  private resolveStrike(id:string,target:string,timeout=false){
    this.reactiveStrikes.delete(id);
    const power=this.passiveAmount('spellpassive-138');
    this.harm(this.actor(target)!,power,timeout?'Обязательный удар (тайм-аут)':'Удар после заклинания',{sourceId:id,strikeWord:true});
  }
  private spellChoices(id:string){
    const current=this.activePlayer()===id&&['roll','choose','target','spell'].includes(this.phase)&&this.now()<(this.deadlineAt??-1)&&!!this.actor(id)?.alive;
    const choices:NonNullable<BattleSnapshot['spells']>[string]=this.definitions(id).map(def=>{
      const cost=this.freeAfterPause(id)?0:this.spellCost(id,def);
      const targets=this.spellTargetIds(id,def);
      const remainingUses=this.remainingCasts(id,def);
      const canPay=(this.actor(id)?.mana??0)>=cost;
      const available=current&&!this.reactiveStrikes.has(id)&&remainingUses!==0&&(canPay||this.canCastFree(id))&&(def.target==='none'||targets.length>0);
      const cleanse=def.parts.find(p=>p.word==='cleanse');
      const revive=def.target==='deadHero'?def.parts.find(p=>p.word==='revive'):undefined;
      const scatter=def.scatter?this.scatterOptions(targets,def.parts.some(p=>p.word==='strike')?id:undefined):undefined;
      return {...scatter,...(remainingUses!==undefined?{remainingUses,usesPerTurn:def.usesPerTurn}:{}),...(revive?{reviveCount:Math.min(revive.amount,targets.length)}:{}),id:def.id,artifactId:def.artifactId,title:def.title,description:def.description,cost,targets,available,...(cleanse?{cleansePoints:cleanse.amount,...(cleanse.group==='allHeroes'?{cleanseAllHeroIds:this.livingHeroes()}: {})}:{})};
    });
    if(this.reactiveStrikes.has(id)){
      const strength=this.passiveAmount('spellpassive-138');
      const targets=this.strikeTargets(id);
      choices.push({id:'spell-react-138',artifactId:'spellpassive-138',title:`Обязательный удар ${strength}`,description:'Обязательный удар после заклинания',cost:0,targets,available:current&&targets.length>0});
    }
    return choices.sort((a,b)=>a.cost-b.cost||a.title.localeCompare(b.title,'ru'));
  }
  private hasSpellOpportunity(id:string){
    return this.spellChoices(id).some(s=>s.available)||this.relicChoices(id,true).some(a=>a.available);
  }
  private groupTargets(actorId:string,selectedId:string|undefined,group:SpellPart['group'],scatterIds:readonly string[]=[]):CombatantSnapshot[] {
    let ids:string[]=[];
    if(group==='selected')ids=selectedId?[selectedId]:[];
    if(group==='self')ids=[actorId];
    if(group==='allHeroes')ids=this.livingHeroes();
    if(group==='allMonsters')return this.livingEnemies();
    if(group==='allEntities')ids=[...this.combatants.values()].filter(c=>c.alive).map(c=>c.id);
    if(group==='allWounded')ids=[...this.combatants.values()].filter(c=>c.alive&&c.hp<c.maxHp).map(c=>c.id);
    if(group==='selected'&&selectedId)ids=[...ids,...scatterIds];
    return [...new Set(ids)].map(id=>this.actor(id)).filter((c):c is CombatantSnapshot=>!!c);
  }
  private slainBySpell(target:CombatantSnapshot,label:string,ignoreProtection=false,sourceId?:string){
    if(!target.alive)return;
    if(!ignoreProtection&&(this.timedAmount(this.immortalCharges,target.id)>0||this.faceImmortal.has(target.id))){this.log(`${target.name}: Бессмертие предотвращает гибель.`,'system');return;}
    target.hp=0;target.alive=false;target.effects=[];target.shield=0;this.clearFaceDeath(target);
    this.spellDodges.delete(target.id);this.immortalCharges.delete(target.id);this.healingFaces.delete(target.id);this.deferredHealingFaces.delete(target.id);this.remainingExtraTurns.delete(target.id);
    this.petrifiedFaces.delete(target.id);this.decayedFaces.delete(target.id);
    this.grownFaces.delete(target.id);this.foeFaceChanges.delete(target.id);this.spellStrength.delete(target.id);
    this.log(`${label}: «${this.shown(target)}» погибает.`,'action',{type:'strike',targetId:target.id});
    this.relicDeath(target,sourceId);
    if(this.reviveOnDeath(target))return;
    if(target.kind==='hero')this.transferMonsters(target.id);
    if(target.kind==='ally'&&target.ownerId&&!this.actor(target.ownerId)?.alive)this.transferMonsters(target.ownerId);
    this.deathStrike(target);
  }
  private addFat(target:CombatantSnapshot,value:number){
    const gain=Math.max(0,Math.min(value,500-target.maxHp));
    target.maxHp+=gain;this.fatBonus.set(target.id,(this.fatBonus.get(target.id)??0)+gain);
  }
  private clearFaceDeath(target:CombatantSnapshot){
    const original=this.deathBoundOriginal.get(target.id),faces=this.artifactFaces.get(target.id);
    if(original&&faces){for(const [idx,face] of original)faces[idx]={...face};this.deathBoundOriginal.delete(target.id);}
    for(const item of this.relicItems(target.id,13))item.spent=true;
    this.temporaryRelicWords.delete(target.id);this.excessHealing.delete(target.id);

    target.maxHp=Math.max(1,target.maxHp-(this.fatBonus.get(target.id)??0));this.fatBonus.delete(target.id);this.faceImmortal.delete(target.id);this.rechargeFaces.delete(target.id);
  }
  /** All spell rules resolve on the server; user input never specifies spell cost or effect. */
  castSpell(id:string,spellId:unknown,targetId?:unknown,free=false,cleanseSelections?:unknown,rawScatter?:unknown){
    this.assertActive(id,spellId==='spell-react-138');
    if(typeof spellId!=='string')throw new BattleError('Заклинание не найдено.');
    if(spellId==='spell-react-138'){
      if(!this.reactiveStrikes.has(id))throw new BattleError('Удар недоступен.');
      if(free!==false||typeof targetId!=='string'||!this.strikeTargets(id).includes(targetId)||
        (rawScatter!==undefined&&(!Array.isArray(rawScatter)||rawScatter.length)))
        throw new BattleError('Недопустимая цель обязательного удара.');
      this.resolveStrike(id,targetId);
      this.afterOptionalAction(id);
      return;
    }
    const def=this.definitions(id).find(s=>s.id===spellId);
    if(!def)throw new BattleError('Заклинание недоступно.');
    const count=this.spellUses.get(id)?.get(def.id)??0;
    if(this.remainingCasts(id,def)===0)throw new BattleError(`Заклинание уже использовано: лимит за ход — ${def.usesPerTurn}.`);
    const targets=this.spellTargetIds(id,def);
    const selected=def.target==='self'?id:typeof targetId==='string'?targetId:undefined;
    const revival=def.target==='deadHero'?def.parts.find(p=>p.word==='revive'):undefined;
    const reviveIds:unknown[]=revival?(Array.isArray(targetId)?targetId:[targetId]):[];
    if(revival){
      const required=Math.min(revival.amount,targets.length);
      if(!required||reviveIds.length!==required||new Set(reviveIds).size!==required||reviveIds.some(t=>typeof t!=='string'||!targets.includes(t)))throw new BattleError(`Выберите ${required} погибших героев для Воскрешения.`);
    }else if(def.target!=='none'&&(!selected||!targets.includes(selected)))throw new BattleError('Недопустимая цель заклинания.');
    const scatterIds: string[]=[];
    if(def.parts.some(p=>p.group==='allMonsters')){
      if(targetId!==undefined&&targetId!==null||rawScatter!==undefined&&(!Array.isArray(rawScatter)||rawScatter.length))
        throw new BattleError('Все монстры: дополнительные цели недоступны.');
    }else if(def.scatter&&selected){
      scatterIds.push(...this.selectScatter(selected,rawScatter,def.parts.some(p=>p.word==='strike')?id:undefined));
    }else if(rawScatter!==undefined&&(!Array.isArray(rawScatter)||rawScatter.length))throw new BattleError('У этого заклинания нет Разброса.');
    if(typeof free!=='boolean')throw new BattleError('Неверный способ оплаты заклинания.');
    const afterPause=this.freeAfterPause(id);
    const paymentItem=free&&!afterPause?this.freeCastItem(id):undefined;
    if(free&&!afterPause&&!paymentItem)throw new BattleError('Бесплатное заклинание недоступно.');
    free=free||afterPause;
    const cost=free?0:this.spellCost(id,def);
    const actor=this.actor(id)!;
    if(!free&&actor.mana<cost)throw new BattleError('Недостаточно маны.');
    // Validate every recipient before paying or applying any part of the spell.
    const cleanParts=def.parts.filter(p=>p.word==='cleanse');
    const cleanMap=this.cleanseMap(cleanseSelections,cleanParts.flatMap(p=>this.groupTargets(id,selected,p.group,scatterIds)));
    for(const part of cleanParts)for(const target of this.groupTargets(id,selected,part.group,scatterIds)){
      if(target.alive)this.cleanseSelected(target,part.amount,cleanMap[target.id],def.title,true);
    }
    if(!free)actor.mana-=cost;
    else if(paymentItem)this.consumeItem(paymentItem);
    this.log(`${this.shown(actor)} применяет «${def.title}»${free?' бесплатно':` за ${cost} маны`}.`,'action',{type:'mana',actorId:id});
    const used=this.spellUses.get(id)??new Map<string,number>();
    used.set(def.id,count+1);this.spellUses.set(id,used);
    this.spellCasts.set(id,(this.spellCasts.get(id)??0)+1);this.floorSpellCasts++;
    const deadBefore=new Set([...this.combatants.values()].filter(c=>!c.alive).map(c=>c.id));
    const visualTargets=new Set<string>();
    for(const part of [...def.parts.filter(p=>p.word==='maxhp'),...def.parts.filter(p=>p.word!=='maxhp')]){
      const recipients=revival&&part.word==='revive'?reviveIds.map(t=>this.actor(t as string)!):this.groupTargets(id,selected,part.group,scatterIds);
      for(const target of recipients){
        if(!target.alive&&part.word!=='revive')continue;
        if(!visualTargets.has(target.id)){
          visualTargets.add(target.id);
          this.log(`✧ ${def.title} → ${this.shown(target)}.`,'action',{type:'spell',actorId:id,targetId:target.id});
        }
        switch(part.word){
          case 'strike':{
            const words=[...(def.steel?['сталь']:[]),...(def.preempt?['упреждение']:[])];
            const power=facePower({kind:'strike',value:part.amount,label:def.title,words},actor,target,[],this.balance.effects);
            this.harm(target,power,def.title,{sourceId:id,strikeWord:true});break;
          }
          case 'heal':this.heal(target,part.amount,def.title,id,true);break;
          case 'shield':target.shield+=part.amount;this.log(`${target.name}: щит +${part.amount}.`,'action',{type:'shield',targetId:target.id});break;
          case 'strengthen':this.addFaceStrength(target,part.amount);break;
          case 'poison':this.addStatus(target,'poison',part.amount,id);break;
          case 'weakness':this.addStatus(target,'weakness',part.amount,id);break;
          case 'pain':this.harm(target,part.amount,`${def.title}: Боль`,{sourceId:id,pain:true});break;
          case 'taunt':this.taunt(target,id);break;
          case 'execute':if(target.hp<=part.amount){this.slainBySpell(target,def.title,true,id);}break;
          case 'cleanse':this.cleanseSelected(target,part.amount,cleanMap[target.id],def.title);break;
          case 'maxhp':this.addFat(target,part.amount);break;
          case 'painFaces':this.addStatus(target,'paralysis',part.amount,id);break;
          case 'healFaces':if(target.kind==='hero'&&part.amount>0){
            this.healingFaces.set(target.id,(this.healingFaces.get(target.id)??0)+part.amount);
            if(target.id===id&&this.phase==='spell')this.deferredHealingFaces.add(id);
          }break;
          case 'nextMana':this.nextManaBonus.set(target.id,(this.nextManaBonus.get(target.id)??0)+part.amount);break;
          case 'regeneration':this.addStatus(target,'regeneration',part.amount,id);break;
          case 'dodge':this.addTimedSpellEffect(this.spellDodges,target.id,id,part.amount);break;
          case 'immortal':if(!part.amount)break;this.addTimedSpellEffect(this.immortalCharges,target.id,id,part.amount);this.log(`${target.name} получает бессмертие до следующего хода.`,'action');break;
          case 'sethp':{const before=target.hp;target.hp=Math.min(target.maxHp,part.amount);if(before!==target.hp)this.relicAtTwo(target);break;}
          case 'revive':if(deadBefore.has(target.id)){target.alive=true;target.hp=target.maxHp;target.effects=[];this.log(`${target.name} возвращается к жизни с полным здоровьем (${target.hp} HP).`,'action',{type:'heal',targetId:target.id});}break;
          case 'extraTurn':this.remainingExtraTurns.set(target.id,(this.remainingExtraTurns.get(target.id)??0)+part.amount);break;
          case 'kill':this.slainBySpell(target,def.title,false,id);break;
        }
      }
    }
    if(def.killMana && selected && !this.actor(selected)?.alive)actor.mana+=def.killMana;
    for(const owner of this.playerIds){
      const other=this.actor(owner);
      if(!other?.alive)continue;
      if(this.passive(owner,'spellpassive-026'))this.heal(other,this.passiveAmount('spellpassive-026'),'Лечение за заклинания',owner);
      if(this.passive(owner,'spellpassive-341'))other.shield+=this.passiveAmount('spellpassive-341');
    }
    if(actor.alive&&this.passive(id,'spellpassive-138')&&this.strikeTargets(id).length){
      this.reactiveStrikes.add(id);
      this.log('Выберите цель обязательного удара после заклинания.','action');
      return;
    }
    this.afterOptionalAction(id);
  }

  private afterOptionalAction(id:string){
    if(this.checkTerminal())return;
    if(!this.actor(id)?.alive){
      this.pendingAction=null;
      this.completeAction(id);
    }else if(this.phase==='spell'&&!this.hasSpellOpportunity(id))this.completeAction(id);
    else if(this.phase==='target'&&this.pendingAction&&!this.possibleTargets(id,this.pendingAction).length){
      if(this.pendingAction.words)this.applyWordFace(id,this.pendingAction,[],this.shown(this.actor(id)!));
      else this.completeAction(id);
    }
  }

  private relicChoices(id:string,postDice=false):ArtifactAction[]{
    const hero=this.actor(id);if(!hero?.alive)return [];
    const phase=postDice?'spell':this.phase;
    const owesStrike=this.reactiveStrikes.has(id);
    const current=!owesStrike&&this.activePlayer()===id&&['roll','choose','spell'].includes(phase)&&this.deadlineAt!==null&&this.now()<this.deadlineAt;
    const results:ArtifactAction[]=[];
    for(const item of this.inventories.get(id)??[]){
      if(item.spent)continue;
      if(item.id==='art-317'){results.push({instanceId:item.instanceId,kind:'use',available:current});continue;}
      if(!item.id.startsWith('artifact-v4-'))continue;
      const row=Number(item.id.slice(-3));
      const option:ArtifactAction={instanceId:item.instanceId,kind:'use',available:current};
      if(row===52||row===122){
        option.charges=this.excessHealing.get(id)?.[row===52?'strike':'mana']??0;
        if(row===52){option.kind='target';option.targets=this.possibleTargets(id,{kind:'strike',value:1,label:'Удар'});}
        option.available=current&&option.charges>0&&(row!==52||!!option.targets?.length);
      }else if(row===139){option.available=current&&(phase==='choose'||(phase==='spell'&&this.allRollsBlocked))&&!this.thirdRollUsed.has(id)&&!this.forcedCubeAction;}
      else if(row===213){option.kind='face';option.faceIndices=this.computedFaces(id).flatMap((f,i)=>f.blocked?[]:[i]);option.available=current&&phase==='roll'&&option.faceIndices.length>0;}
      else if(row===146){option.kind='cleanse';option.amount=Math.min(item.amount??20,this.cleanseable(hero).reduce((n,e)=>n+e.amount,0));option.available=current&&option.amount>0;}
      else if(row===284){
        option.kind='target';
        option.targets=[...this.combatants.values()].filter(c=>c.alive&&c.id!==id).map(c=>c.id);
        option.available=current&&option.targets.length>0;
      }
      else if(row===285){option.available=postDice?current:!owesStrike&&['roll','choose','target','spell','enemy'].includes(this.phase);}
      else if(row===353){option.kind='target';option.targets=this.playerIds.filter(t=>this.actor(t)&&!this.actor(t)!.alive);option.count=Math.min(item.amount??1,option.targets.length);option.available=current&&option.count>0;}
      else if([92,144,214].includes(row)){option.available=current&&['roll','choose'].includes(phase);}
      else if(![77,145,147,208,278,286,354].includes(row))continue;
      results.push(option);
    }
    return results;
  }
  private forceFace(id:string,index:number,rolled:boolean){
    this.allRollsBlocked=false;
    this.forcedCubeAction=true;this.dice=[index+1,index+1];this.phase='choose';
    const face=this.computedFaces(id)[index]!;
    if(face.blocked){this.pendingAction={kind:'empty',value:0,label:'Перезарядка · недоступная грань'};this.completeAction(id);return;}
    this.finteQueue=rolled&&face.words?.includes('финт')?[index]:[];this.finteInProgress=false;
    this.nextFinte(id,this.shown(this.actor(id)!));
  }
  useArtifact(playerId:string,raw:unknown){
    if(this.reactiveStrikes.has(playerId))throw new BattleError('Сначала выберите цель обязательного удара.');
    this.applyArtifactAction(playerId,raw);
    if(this.phase==='spell'&&this.activePlayer()===playerId)this.afterOptionalAction(playerId);
  }
  private applyArtifactAction(playerId:string,raw:unknown){
    const data=typeof raw==='string'?{instanceId:raw}:raw&&typeof raw==='object'&&!Array.isArray(raw)?raw as Record<string,unknown>:{};
    const instanceId=data.instanceId;
    if(typeof instanceId!=='string')throw new BattleError('Неверный артефакт.');
    const item=this.inventories.get(playerId)?.find(x=>x.instanceId===instanceId);
    if(!item||item.spent)throw new BattleError('Артефакт недоступен.');
    const choice=this.relicChoices(playerId).find(x=>x.instanceId===instanceId);
    if(!choice||item.id!=='artifact-v4-285')this.assertActive(playerId);
    if(choice){
      if(!choice.available)throw new BattleError('Артефакт недоступен в текущей фазе.');
      const hero=this.actor(playerId)!;
      const targetIds=Array.isArray(data.targetIds)?data.targetIds:[data.targetId];
      if(choice.kind==='target'&&(targetIds.length!==(choice.count??1)||new Set(targetIds).size!==targetIds.length||targetIds.some(t=>typeof t!=='string'||!choice.targets?.includes(t))))throw new BattleError('Недопустимая цель артефакта.');
      if(choice.kind==='face'&&(!Number.isInteger(data.faceIndex)||!choice.faceIndices?.includes(Number(data.faceIndex))))throw new BattleError('Выберите доступную грань.');
      if(choice.kind==='cleanse')this.cleanseSelected(hero,choice.amount??0,data.cleanseSelections,item.title,true);
      const row=Number(item.id.slice(-3));
      if(row===52||row===122){
        const excess=this.excessHealing.get(playerId)!;
        if(row===52){excess.strike--;this.harm(this.actor(targetIds[0] as string)!,item.amount??1,item.title,{sourceId:playerId,strikeWord:true});}
        else{excess.mana--;hero.mana+=item.amount??1;}
        this.checkTerminal();return;
      }
      if(row===139){
        const roll=this.die();if(!Number.isInteger(roll)||roll<1||roll>6)throw new BattleError('Ошибка броска кубика.');
        this.thirdRollUsed.add(playerId);const n=roll;this.log(`${hero.name}: третий бросок ${7-n}, обязательное применение.`,'dice');this.forceFace(playerId,n-1,true);return;
      }
      if(row===213){this.consumeItem(item);this.log(`${hero.name}: артефакт заменяет бросок выбором грани.`,'action');this.forceFace(playerId,Number(data.faceIndex),false);return;}
      if(row===145||row===278){this.summonAlly(playerId,row===145?1:3);this.consumeItem(item);return;}
      if(row===146){this.consumeItem(item);this.cleanseSelected(hero,choice.amount??0,data.cleanseSelections,item.title);return;}
      if(row===284){this.consumeItem(item);this.addStatus(this.actor(targetIds[0] as string)!,'stun',1,playerId);return;}
      if(row===285){this.consumeItem(item);this.faceImmortal.add(playerId);this.log(`${hero.name}: СамоБессмертие до следующего хода.`,'action');return;}
      if(row===353){this.consumeItem(item);for(const id of targetIds as string[]){const c=this.actor(id)!;c.alive=true;c.hp=c.maxHp;c.shield=0;c.effects=[];this.log(`${c.name}: воскрешён артефактом.`,'action',{type:'heal',targetId:id});}return;}
    }

    if(item.kind!=='consumable')throw new BattleError('Расходуемый артефакт недоступен.');
    this.consumeItem(item);
    const hero=this.actor(playerId)!,amount=item.amount??0;
    switch(item.id){
      case 'artifact-v4-077':hero.mana+=amount;break;
      case 'artifact-v4-092':case 'artifact-v4-144':{
        const words=this.temporaryRelicWords.get(playerId)??new Set<string>();words.add(item.id.endsWith('092')?'буйство':'самолечение');this.temporaryRelicWords.set(playerId,words);break;}
      case 'artifact-v4-147':case 'artifact-v4-286':this.addStatus(hero,'regeneration',amount,playerId);break;
      case 'artifact-v4-208':for(const id of this.livingHeroes())this.actor(id)!.mana+=amount;break;
      case 'artifact-v4-214':this.addFaceStrength(hero,amount);break;
      case 'artifact-v4-354':this.remainingExtraTurns.set(playerId,(this.remainingExtraTurns.get(playerId)??0)+amount);break;
      default:this.heal(hero,amount,`Артефакт «${item.title}»`,playerId);break;
    }
    this.log(`${this.actor(playerId)?.name}: ${this.usageMessage(item)}`, 'action');
  }

  // Development-only commands. RoomManager checks both the DEBUG_TOOLS flag and
  // the room host's live socket before forwarding any of these mutations.
  private debugCombatant(id:unknown):CombatantSnapshot {
    if(typeof id!=='string') throw new BattleError('Укажите персонажа на поле.');
    const entity=this.actor(id);
    if(!entity) throw new BattleError('Персонаж не найден в текущем бою.');
    return entity;
  }
  private debugActiveBattle(){
    if(this.phase==='finished'||this.phase==='rest'||this.phase==='paused')
      throw new BattleError('Отладочные изменения доступны только во время боя.');
  }
  debugSetStat(input:unknown){
    this.debugActiveBattle();
    if(!input||typeof input!=='object')throw new BattleError('Неверные параметры.');
    const data=input as Record<string,unknown>;
    const entity=this.debugCombatant(data.id);
    const allowed=['hp','maxHp','shield','mana','maxMana'];
    if(!allowed.includes(String(data.field)))throw new BattleError('Неизвестная характеристика.');
    if(!Number.isInteger(data.value)||Number(data.value)<(data.field==='hp'||data.field==='maxHp'?1:0)||Number(data.value)>500)
      throw new BattleError('Значение должно быть целым числом в допустимых пределах.');
    if(!entity.alive)throw new BattleError('Нельзя изменять параметры погибшего персонажа.');
    const field=data.field as 'hp'|'maxHp'|'shield'|'mana'|'maxMana';
    const value=Number(data.value);
    if(field==='hp' && value>entity.maxHp)throw new BattleError('Здоровье не может превышать максимум.');
    const before=entity.hp;entity[field]=value;
    if(field==='maxHp')entity.hp=Math.min(entity.hp,entity.maxHp);
    if(before!==entity.hp)this.relicAtTwo(entity);
    this.log(`[ТЕСТ] ${entity.name}: ${field} = ${value}.`,'system');
  }
  debugSetFace(input:unknown){
    this.debugActiveBattle();
    if(!input||typeof input!=='object')throw new BattleError('Неверные параметры.');
    const data=input as Record<string,unknown>;
    if(typeof data.playerId!=='string'||!this.heroes.has(data.playerId))throw new BattleError('Выберите героя.');
    if(!Number.isInteger(data.index)||Number(data.index)<0||Number(data.index)>5)throw new BattleError('Грань должна быть от 1 до 6.');
    const supported=['strike','heal','shield','mana','empty','dodge','taunt','growth','decay'];
    if(typeof data.word!=='string'||!supported.includes(data.word))throw new BattleError('Это слово пока нельзя установить на грань.');
    if(!Number.isInteger(data.value)||Number(data.value)<0||Number(data.value)>20)throw new BattleError('Значение грани — от 0 до 20.');
    const value=Number(data.value);
    if(data.word!=='empty'&&value===0)throw new BattleError('Значение слова должно быть больше нуля.');
    // No changing the active hero's dice after they have been rolled/selected.
    if(data.playerId===this.activePlayer()&&this.phase!=='roll')
      throw new BattleError('Менять грани активного героя можно до броска кубиков.');
    const faces=[...(this.artifactFaces.get(data.playerId)??heroFaces(this.balance,this.heroes.get(data.playerId)!))];
    const defs:Record<string,{kind:DiceFace['kind'];label:string}>={
      strike:{kind:'strike',label:`Удар ${value}`},
      heal:{kind:'heal',label:`Лечение ${value}`},
      shield:{kind:'shield',label:`Щит ${value}`},
      mana:{kind:'mana',label:`Мана ${value}`},
      empty:{kind:'empty',label:'Пусто'},
      dodge:{kind:'special',label:`СамоУворот ${value}`},
      taunt:{kind:'special',label:`Самощит ${value} + Насмешка`},
      growth:{kind:'strike',label:`Удар, Рост, ${value}`},
      decay:{kind:'strike',label:`Удар, Гниение, ${value}`}
    };
    const def=defs[data.word]!;
    faces[Number(data.index)]={kind:def.kind,value:data.word==='empty'?0:value,label:def.label};
    this.artifactFaces.set(data.playerId,faces);
    this.deathBoundOriginal.get(data.playerId)?.delete(Number(data.index));
    this.decayedFaces.get(data.playerId)?.delete(Number(data.index));
    this.grownFaces.get(data.playerId)?.delete(Number(data.index));this.rechargeFaces.get(data.playerId)?.delete(Number(data.index));
    this.log(`[ТЕСТ] Грань ${6-Number(data.index)} изменена: ${def.label}.`,'system');
  }
  debugApplyStatus(input:unknown){
    this.debugActiveBattle();
    if(!input||typeof input!=='object')throw new BattleError('Неверные параметры.');
    const data=input as Record<string,unknown>;
    const entity=this.debugCombatant(data.id);
    if(!entity.alive)throw new BattleError('Нельзя накладывать эффект на погибшего персонажа.');
    const kinds=['poison','weakness','stun','sleep','paralysis','dodge','regeneration','decay','strength'];
    if(typeof data.kind!=='string'||!kinds.includes(data.kind))throw new BattleError('Неизвестное состояние.');
    if(data.mode!=='add'&&data.mode!=='clear')throw new BattleError('Укажите действие с эффектом.');
    if(data.mode==='add'&&(!Number.isInteger(data.amount)||Number(data.amount)<1||Number(data.amount)>500))
      throw new BattleError('Сила эффекта: от 1 до 500.');
    const kind=data.kind as Parameters<typeof addEffect>[1];
    if(kind==='strength'){
      if(data.mode==='clear')this.spellStrength.delete(entity.id);
      else this.addFaceStrength(entity,Number(data.amount));
    } else if(kind==='decay'){
      // Debug-only: select a face explicitly; legacy debug requests default to face 1.
      if(entity.kind!=='hero')throw new BattleError('Гниение грани задаётся только героям.');
      const index=typeof data.faceIndex==='number'?data.faceIndex:0;
      if(!Number.isInteger(index)||index<0||index>5)throw new BattleError('Укажите грань от 1 до 6.');
      const faces=this.decayedFaces.get(entity.id)??new Map<number,number>();
      if(data.mode==='clear')faces.delete(index);else faces.set(index,(faces.get(index)??0)+Number(data.amount));
      this.decayedFaces.set(entity.id,faces);
    } else if(data.mode==='clear')clearEffect(entity,kind);
    else addEffect(entity,kind,Number(data.amount));
    this.log(`[ТЕСТ] ${entity.name}: ${data.mode==='clear'?'снят':'наложен'} эффект ${kind}${data.mode==='add'?' '+data.amount:''}.`,'system',{type:'mana',targetId:entity.id});
  }
  debugSetRoll(input:unknown){
    if(this.reactiveStrikes.size)throw new BattleError('Сначала выберите цель обязательного удара.');
    if(this.phase!=='roll'||!this.activePlayer())throw new BattleError('Бросок можно задать только до броска активного героя.');
    if(!input||typeof input!=='object')throw new BattleError('Неверные параметры.');
    const data=input as Record<string,unknown>;
    if(!Number.isInteger(data.first)||!Number.isInteger(data.second)||Number(data.first)<1||Number(data.first)>6||Number(data.second)<1||Number(data.second)>6)
      throw new BattleError('Значения кубиков: от 1 до 6.');
    this.dice=this.rollOptions(this.activePlayer()!,[Number(data.first),Number(data.second)]);
    this.phase='choose';
    this.log(`[ТЕСТ] Выданы результаты: ${this.dice.map(n=>7-n).join(', ')}.`,'dice');
    this.startRolledFaces(this.activePlayer()!,this.shown(this.actor(this.activePlayer()!)!));
  }
  debugReplaceFoe(input:unknown){
    this.debugActiveBattle();
    if(!input||typeof input!=='object')throw new BattleError('Неверные параметры.');
    const data=input as Record<string,unknown>;
    const entity=this.debugCombatant(data.id);
    if(entity.kind==='hero')throw new BattleError('Героя нельзя заменить монстром.');
    if(entity.kind==='ally')throw new BattleError('Союзного монстра нельзя заменить противником.');
    if(typeof data.foeId!=='string')throw new BattleError('Выберите противника.');
    const def=this.foes.find(foe=>foe.id===data.foeId&&foe.boss===(entity.kind==='boss'));
    if(!def)throw new BattleError('Противник не найден в каталоге.');
    this.foeDefinitions.set(entity.id,def);
    this.fatBonus.delete(entity.id);this.faceImmortal.delete(entity.id);this.immortalCharges.delete(entity.id);this.spellStrength.delete(entity.id);
    entity.name=def.name;entity.maxHp=def.hp;entity.hp=def.hp;
    entity.alive=true;entity.shield=0;entity.mana=0;entity.effects=[];
    this.hitUntilTurn.delete(entity.id);this.foeFaceChanges.delete(entity.id);
    if(entity.kind==='boss')this.bossPreviousTarget=null;
    if(def.name==='Тень'||hasFoeTrait(def,'Перед выходом: СамоУворот'))addEffect(entity,'dodge',def.abilities?.dodge??1);
    this.log(`[ТЕСТ] ${entity.kind==='boss'?'Босс':'Монстр'} заменён на «${entity.name}» (${entity.hp} HP).`,'system',{type:'turn',targetId:entity.id});
  }
  debugExtendTurn(input:unknown){
    if(!['roll','choose','target','spell','summon'].includes(this.phase))throw new BattleError('Продлить можно только ход героя или союзного монстра.');
    if(!Number.isInteger(input)||Number(input)<10||Number(input)>600)throw new BattleError('Добавьте от 10 до 600 секунд.');
    this.deadlineAt=Math.max(this.deadlineAt??this.now(),this.now())+Number(input)*1000;
    this.log(`[ТЕСТ] Таймер продлён на ${input} сек.`,'system');
  }

  roll(id:string,name:string){
    this.assertActive(id);
    if(this.phase!=='roll')throw new BattleError('Кубики уже брошены. Выберите результат.');
    this.dice=this.rollOptions(id);this.phase='choose';
    this.log(`${name} бросает кубики: ${this.dice.map(n=>7-n).join(', ')}.`,'dice');
    this.startRolledFaces(id,name);
  }
  private startRolledFaces(id:string,name:string){
    const faces=this.computedFaces(id),rolled=(this.dice??[]).map(n=>n-1);
    this.finteQueue=rolled.filter(idx=>!faces[idx]?.blocked&&faces[idx]?.words?.includes('финт'));
    this.finteInProgress=false;
    this.allRollsBlocked=rolled.length>0&&rolled.every(idx=>faces[idx]?.blocked);
    if(this.allRollsBlocked){
      this.log(`${name}: все выпавшие грани на перезарядке.`,'action');
      this.pendingAction={kind:'empty',value:0,label:'Перезарядка · нет доступных граней'};this.completeAction(id);return;
    }
    this.nextFinte(id,name);
  }
  private nextFinte(id:string,name:string):void{
    const idx=this.finteQueue.shift();
    if(idx===undefined){this.finteInProgress=false;this.pendingAction=null;this.phase='choose';if(this.forcedCubeAction)this.applyChoice(id,0,name);return;}
    const face=this.computedFaces(id)[idx];
    if(!face?.words||face.blocked)return this.nextFinte(id,name);
    this.finteInProgress=true;
    this.log(`${name}: Финт — дополнительное применение грани ${6-idx}.`,'action');
    this.beginWordFace(id,{kind:face.kind,value:face.value,label:face.label,faceIndex:idx,words:[...face.words],automatic:'finte'},name);
  }
  private beginWordFace(id:string,action:PendingAction,name:string){
    this.pendingAction=action;
    const words=action.words??[];
    if(words.includes('воскрешение'))action.reviveCount=Math.min(action.value,this.playerIds.filter(t=>this.actor(t)&&!this.actor(t)!.alive).length);
    const mass=massRecipients(words,[...this.combatants.values()]);
    if(mass!==null){this.applyWordFace(id,action,mass,name);return;}
    if(!hasSelectedWord(words)){this.applyWordFace(id,action,[],name);return;}
    this.phase='target';
    if(!this.possibleTargets(id,action).length)this.applyWordFace(id,action,[],name);
  }
  choose(id:string,index:unknown,name:string){
    this.assertActive(id);
    this.applyChoice(id,index,name);
  }
  // A forced roll is part of an already validated command. A second deadline
  // check here could reject it after the item was spent and the dice changed.
  private applyChoice(id:string,index:unknown,name:string){
    if(this.phase!=='choose'||!this.dice)throw new BattleError('Сначала бросьте кубики.');
    if(typeof index!=='number'||!Number.isInteger(index)||index<0||index>=this.dice.length)throw new BattleError('Выберите один из выпавших кубиков.');
    const faceIndex=this.dice[index]!-1;
    const face=this.computedFaces(id)[faceIndex];
    if(!face)throw new BattleError('У героя отсутствует выбранная грань.');
    if(face.blocked)throw new BattleError('Эта грань на перезарядке. Выберите другой кубик.');
    this.log(`${name} выбирает «${face.label}» (грань ${6-faceIndex}).`,'action');
    this.pendingAction={kind:face.kind,value:face.value,label:face.label,faceIndex,...(this.forcedCubeAction?{automatic:'forced' as const}:{}),...(face.words?{words:[...face.words]}:{})};
    if(face.words){this.beginWordFace(id,this.pendingAction,name);return;}
    if(face.kind==='special'){
      if(face.label.includes('СамоУворот')){
        addEffect(this.actor(id)!,'dodge',face.value,id);
        this.log(`${name}: СамоУворот ${face.value}.`,'action',{type:'shield',targetId:id});
        this.completeAction(id);return;
      }
      if(face.label.includes('Насмешка')){
        this.phase='target';
        if(!this.possibleTargets(id,this.pendingAction).length){
          this.actor(id)!.shield+=face.value;
          this.log(`${name}: Самощит ${face.value}; монстра для насмешки нет.`,'action',{type:'shield',targetId:id});
          this.completeAction(id);
        }
        return;
      }
      this.log(`Слово «${face.label}» отсутствует в согласованном словаре; эффект не применяется.`,'system');
      this.completeAction(id);return;
    }
    if(face.kind==='mana'){
      const target=this.actor(id)!;this.gainFaceMana(id,face.value);
      this.log(`${name} получает ${face.value} маны (сейчас ${target.mana}).`,'action',{type:'mana',targetId:id});
      if(face.label.toLocaleLowerCase('ru-RU').includes('боль'))this.harm(target,face.value,`${name} · Боль`,{sourceId:id,pain:true});
      this.completeAction(id);return;
    }
    if(face.kind==='empty'){
      this.log('Пустая грань: эффект отсутствует.','action');
      this.completeAction(id);return;
    }
    this.phase='target';
    if(!this.possibleTargets(id,this.pendingAction).length){
      if(this.pendingAction.label.toLocaleLowerCase('ru-RU').includes('мана')){
        this.gainFaceMana(id,this.pendingAction.value);
        this.log(`${name} получает ${this.pendingAction.value} маны от грани.`, 'action',{type:'mana',targetId:id});
      }
      this.log('Нет доступных целей; действие завершено без эффекта.','system');
      this.completeAction(id);
    }
  }
  cancelChoice(id:string){
    this.assertActive(id);
    if(this.phase!=='target'||!this.dice||!this.pendingAction)throw new BattleError('Отменить можно только выбор цели до применения действия.');
    if(this.pendingAction.automatic)throw new BattleError('Дополнительное действие необходимо завершить.');
    this.phase='choose';this.pendingAction=null;
    this.log('Выбор грани отменён. Можно выбрать другой выпавший результат.','system');
  }

  private addStatus(target:CombatantSnapshot,kind:Parameters<typeof addEffect>[1],amount:number,source?:string){
    if(!target.alive||amount<=0)return;
    if(kind==='weakness'){const strength=this.spellStrength.get(target.id)??0;const cancelled=Math.min(strength,amount);if(cancelled){this.spellStrength.set(target.id,strength-cancelled);amount-=cancelled;}if(amount<=0)return;}
    addEffect(target,kind,amount,source);
    const names:Record<string,string>={poison:'Яд',weakness:'Слабость',stun:'Оглушение',sleep:'Сон',paralysis:'Паралич',dodge:'Уворот',regeneration:'Регенерация',decay:'Гниение',petrified:'Окаменение'};
    this.log(`«${this.shown(target)}»: ${names[kind]}${['stun','sleep','paralysis','petrified'].includes(kind)?'':` ${amount}`}.`,'action',{type:'mana',targetId:target.id});
    this.telemetry?.({type:'status',floor:this.floor,sourceId:source??null,targetId:target.id,status:kind,amount});
  }
  private heal(target:CombatantSnapshot,amount:number,label:string,sourceId?:string,healingWord=false){
    if(!target.alive)return;
    const effective=Math.max(0,amount+(healingWord?this.relicValue(target.id,69):0));
    const before=target.hp,value=Math.min(effective,target.maxHp-target.hp);
    target.hp+=value;
    if(healingWord&&sourceId&&this.activePlayer()===sourceId&&['roll','choose','target','spell'].includes(this.phase)&&effective>value){
      const counts=this.excessHealing.get(sourceId)??{strike:0,mana:0};
      if(this.relic(sourceId,52))counts.strike+=effective-value;
      if(this.relic(sourceId,122))counts.mana+=effective-value;
      if(counts.strike||counts.mana)this.excessHealing.set(sourceId,counts);
    }
    this.telemetry?.({type:'heal',floor:this.floor,sourceId:sourceId??null,targetId:target.id,targetKind:target.kind,amount:value});
    this.log(`${label}: лечение «${this.shown(target)}» на ${value} здоровья.`,'action',{type:'heal',targetId:target.id});
    if(before!==target.hp)this.relicAtTwo(target);
  }
  private harm(target:CombatantSnapshot,amount:number,label:string,options:DamageOptions={}){
    if(options.poison&&this.relic(target.id,72))return 0;
    if(options.pain&&this.relic(target.id,210))return 0;
    const wasAlive=target.alive;
    const applied=this.harmCore(target,amount,label,options);
    if(applied>0&&target.alive)this.relicAtTwo(target);
    if(target.alive&&applied>0&&options.strikeWord&&this.relic(target.id,138))target.maxHp=Math.min(500,target.maxHp+this.relicValue(target.id,138));
    const attacker=options.sourceId?this.actor(options.sourceId):undefined;
    if(wasAlive&&target.alive&&attacker?.alive&&attacker.id!==target.id&&options.strikeWord&&!options.reaction){
      for(const row of [37,176,177,317]){
        const n=this.relicValue(target.id,row);if(!n||!attacker.alive)continue;
        this.harm(attacker,n,'Ответный удар',{sourceId:target.id,strikeWord:true,reaction:true});
        if(row===177)this.heal(target,n,'Ответное самолечение',target.id,true);
        if(row===317&&attacker.alive){this.addStatus(attacker,'poison',n,target.id);this.addStatus(attacker,'weakness',n,target.id);}
      }
    }
    return applied;
  }
  private harmCore(target:CombatantSnapshot,amount:number,label:string,options:DamageOptions={}){
    if(!target.alive||amount<=0)return 0;
    const def=this.foeDefinitions.get(target.id);
    // Sleep is removed by the word «Удар» even when dodged or fully shielded.
    if(options.strikeWord && statusValue(target,'sleep')>0){
      clearEffect(target,'sleep');
      this.log(`«${target.name}» просыпается от слова «Удар».`,'system');
    }
    const ethereal=hasFoeTrait(def,'Бесплотность:');
    if(ethereal&&this.hitUntilTurn.has(target.id)){
      this.log(`«${target.name}»: бесплотность, следующий урон не проходит.`,'system');return 0;
    }
    // A dodge cancels one entire incoming strike, before armor or shield.
    if(!options.poison && (consumeEffect(target,'dodge')||this.consumeSpellDodge(target.id))){
      this.telemetry?.({type:'damage',floor:this.floor,sourceId:options.sourceId??null,targetId:target.id,targetKind:target.kind,targetName:target.name,label,attempted:amount,applied:0,shieldAbsorbed:0,damageType:'strike',dodged:true,killed:false});
      this.log(`«${target.name}» уклоняется от удара (${label}).`,'action',{type:'shield',targetId:target.id});
      return 0;
    }
    let damage=options.poison?amount:Math.max(0,amount-armorFor(def));
    if(!options.poison && hasFoeTrait(def,'Прочность:')) damage=Math.min(def?.abilities?.sturdy??1,damage);
    if(target.kind==='hero'&&!options.poison&&!options.pain&&options.sourceId!==target.id){
      for(const ally of this.allies(target.id)){
        if(damage<=0)break;
        options.interceptedBy?.(ally);
        const before=ally.hp+ally.shield+armorFor(this.foeDefinitions.get(ally.id));
        this.harm(ally,damage,'Защита призванным монстром',{sourceId:options.sourceId,strikeWord:options.strikeWord});
        damage=ally.alive?0:Math.max(0,damage-before);
      }
    }
    const absorbed=options.poison?0:Math.min(target.shield,damage);
    if(!options.poison)target.shield-=absorbed;
    let applied=Math.min(target.hp,Math.max(0,damage-absorbed));
    const immortal=this.timedAmount(this.immortalCharges,target.id)+(this.faceImmortal.has(target.id)?1:0);
    if(immortal>0&&applied>=target.hp&&target.hp>0){
      applied=target.hp-1;
      this.log(`${target.name}: Бессмертие спасает от смертельного удара.`,'system');
    }
    target.hp-=applied;
    if(ethereal&&applied>0)this.hitUntilTurn.add(target.id);
    if(target.hp===0){target.alive=false;target.effects=[];this.clearFaceDeath(target);}
    this.telemetry?.({type:'damage',floor:this.floor,sourceId:options.sourceId??null,targetId:target.id,targetKind:target.kind,targetName:target.name,label,attempted:amount,applied,shieldAbsorbed:absorbed,damageType:options.poison?'poison':'strike',dodged:false,killed:!target.alive});
    this.log(`${label} → «${this.shown(target)}»: ${applied} ${options.poison?'яда':'урона'}${absorbed?`, щит поглотил ${absorbed} (осталось ${target.shield})`:''}.`,'action',{type:'strike',targetId:target.id});
    if(applied>0 && target.kind==='boss' && target.name==='Лич' && !this.lichSummoned && target.hp<=target.maxHp/2){
      this.lichSummoned=true;
      for(const id of this.livingHeroes())this.summon(id,4,'Лич');
    }
    if(applied>0 && options.sourceId && this.foeDefinitions.get(target.id)?.name==='Горгона' && options.faceIndex!==undefined){
      const hero=this.actor(options.sourceId);
      if(hero?.kind==='hero'){
        let faces=this.petrifiedFaces.get(hero.id);
        if(!faces){faces=new Set();this.petrifiedFaces.set(hero.id,faces);}
        faces.add(options.faceIndex);
        this.log(`Горгона обращает в камень грань ${6-options.faceIndex} героя «${hero.name}».`,'system');
      }
    }
    if(!target.alive){
      this.spellDodges.delete(target.id);this.immortalCharges.delete(target.id);this.healingFaces.delete(target.id);this.deferredHealingFaces.delete(target.id);this.remainingExtraTurns.delete(target.id);
      this.petrifiedFaces.delete(target.id);this.decayedFaces.delete(target.id);this.grownFaces.delete(target.id);this.foeFaceChanges.delete(target.id);this.spellStrength.delete(target.id);
      this.log(`${this.shown(target)} погибает.`,'system');
      this.relicDeath(target,options.sourceId);
      if(this.reviveOnDeath(target))return applied;
      if(target.kind==='hero')this.transferMonsters(target.id);
      if(target.kind==='ally'&&target.ownerId&&!this.actor(target.ownerId)?.alive)this.transferMonsters(target.ownerId);
      this.deathStrike(target);
    }
    return applied;
  }
  private transferMonsters(id:string){
    if(this.allies(id).length)return;
    const idx=this.playerIds.indexOf(id);
    const next=[...this.playerIds.slice(idx+1),...this.playerIds.slice(0,idx)].find(p=>this.participating(p));
    if(!next)return;
    for(const c of this.combatants.values())if(c.kind==='monster'&&c.alive&&c.ownerId===id){
      c.ownerId=next;
      this.log(`${c.name} переходит к следующему живому герою.`,'system');
    }
  }
  /** Structured face path: selected and mass targets share the same pre-action calculation. */
  private applyWordFace(id:string,pending:PendingAction,targets:CombatantSnapshot[],name:string,cleanMap:Record<string,unknown>={}){
    const source=this.actor(id)!;
    const table=[...this.combatants.values()];
    const words=new Set(pending.words??[]);
    const actions=targets.map(target=>({target,value:facePower(pending,source,target,table,this.balance.effects),stun:target.hp<=source.hp}));
    const ownPower=actions.length===1?actions[0]!.value:facePower(pending,source,source,table,this.balance.effects);
    for(const {target,value} of actions)if(words.has('очищение'))this.cleanseSelected(target,value,cleanMap[target.id],name,true);
    // Stun compares HP before any mutation, including a simultaneous strike.
    for(const action of actions)if(words.has('оглушение')&&action.stun)this.addStatus(action.target,'stun',1,id);
    for(const {target,value} of actions){
      if(words.has('воскрешение')){if(!target.alive&&target.kind==='hero'){target.alive=true;target.hp=target.maxHp;target.effects=[];target.shield=0;this.log(`${target.name} воскресает с полным здоровьем.`,'action',{type:'heal',targetId:target.id});}continue;}
      if(!target.alive)continue;
      if(words.has('удар'))this.harm(target,value,name,{sourceId:id,faceIndex:pending.faceIndex,strikeWord:true});
      if(!target.alive)continue;
      if(words.has('казнь')&&target.hp<=value){this.slainBySpell(target,name,true,id);continue;}
      if(words.has('жир'))this.addFat(target,value);
      if(words.has('бессмертие'))this.addTimedSpellEffect(this.immortalCharges,target.id,id,1);
      if(words.has('очищение'))this.cleanseSelected(target,value,cleanMap[target.id],name);
      if(words.has('лечение'))this.heal(target,value,name,id,true);
      if(words.has('насмешка'))this.taunt(target,id);
      if(words.has('щит')){target.shield+=value;this.log(`${name}: «${target.name}» получает ${value} щита.`,'action',{type:'shield',targetId:target.id});}
      if(words.has('яд'))this.addStatus(target,'poison',value,id);
      if(words.has('слабость'))this.addStatus(target,'weakness',value,id);
      if(words.has('уворот'))this.addStatus(target,'dodge',value,id);
      if(words.has('регенерация'))this.addStatus(target,'regeneration',value,id);
      if(words.has('усиление'))this.addFaceStrength(target,value);
    }
    if(source.alive){
      if(words.has('жир')&&!targets.length&&!hasSelectedWord([...words]))this.addFat(source,ownPower);
      if(words.has('самолечение'))this.heal(source,ownPower,name,id,true);
      if(words.has('самощит')){source.shield+=ownPower;this.log(`${name}: Самощит ${ownPower}.`,'action',{type:'shield',targetId:id});}
      if(words.has('самоуворот'))this.addStatus(source,'dodge',ownPower,id);
      if(words.has('боль'))this.harm(source,ownPower,`${name} · Боль`,{sourceId:id,pain:true});
      if(source.alive&&words.has('мана')){this.gainFaceMana(id,ownPower);this.log(`${name}: +${ownPower} маны.`,'action',{type:'mana',targetId:id});}
    }
    if(words.has('смерть')&&source.alive)this.slainBySpell(source,'Смерть',true,id);
    // Each actual use updates Growth, Decay and Recharge; Finte/Rage do not end the turn.
    this.pendingAction={...pending,value:ownPower};
    this.applyFaceAftermath(id,this.pendingAction);
    const resolved={...this.pendingAction,faceIndex:undefined};
    this.pendingAction=resolved;
    if(!source.alive||this.livingEnemies().length===0){this.finteQueue=[];this.finteInProgress=false;this.completeAction(id);return;}
    if(source.alive&&words.has('буйство')&&actions.some(a=>!a.target.alive)&&pending.faceIndex!==undefined){
      const face=this.computedFaces(id)[pending.faceIndex];
      if(face?.words){
        const repeat:PendingAction={kind:face.kind,value:face.value,label:face.label,faceIndex:pending.faceIndex,words:[...face.words],automatic:'rage'};
        if(face.words.includes('все монстры')||this.possibleTargets(id,repeat).length){this.log(`${name}: Буйство — повторное применение грани.`,'action');this.beginWordFace(id,repeat,name);return;}
      }
    }
    if(this.finteInProgress&&source.alive){this.nextFinte(id,name);return;}
    this.finteQueue=[];this.finteInProgress=false;
    this.healingFaces.delete(id);
    this.completeAction(id);
  }
  private addFaceStrength(target:CombatantSnapshot,value:number){
    const cancelled=Math.min(statusValue(target,'weakness'),value);
    if(cancelled)consumeEffect(target,'weakness',cancelled);
    const remainder=value-cancelled;
    if(remainder>0)this.spellStrength.set(target.id,(this.spellStrength.get(target.id)??0)+remainder);
    this.log(`${target.name}: Усиление ${value}.`,'action');
  }
  target(id:string,rawTargetId:unknown,name:string){
    if(this.phase==='summon'){
      const targetId=typeof rawTargetId==='string'?rawTargetId:rawTargetId&&typeof rawTargetId==='object'?(rawTargetId as {targetId?:unknown}).targetId:undefined;
      if(typeof targetId!=='string')throw new BattleError('Выберите цель союзного монстра.');
      this.resolveAllyTurn(id,targetId,false,typeof rawTargetId==='object'&&rawTargetId?(rawTargetId as {scatterIds?:unknown}).scatterIds:undefined);return;
    }
    this.assertActive(id);
    if(this.phase!=='target'||!this.pendingAction)throw new BattleError('Сначала выберите грань с действием.');
    const input=typeof rawTargetId==='string'?{targetId:rawTargetId}:rawTargetId && typeof rawTargetId==='object'?rawTargetId as {targetId?:unknown;scatterIds?:unknown;cleanseSelections?:unknown}:{};
    if(typeof input.targetId!=='string'||!this.possibleTargets(id,this.pendingAction).includes(input.targetId))throw new BattleError('Недопустимая цель для выбранного действия.');
    const pending=this.pendingAction;
    const target=this.actor(input.targetId)!;
    const targets=[target];
    const parts=this.faceWords(pending);
    if(parts.includes('воскрешение')){
      const allowed=this.possibleTargets(id,pending).filter(t=>t!==target.id);
      const count=Math.max(0,Math.min(pending.value,allowed.length+1)-1);
      const extra=input.scatterIds??[];
      if(!Array.isArray(extra)||extra.length!==count||new Set(extra).size!==count||extra.some(t=>typeof t!=='string'||!allowed.includes(t)))throw new BattleError(`Выберите ${count} дополнительных целей.`);
      targets.push(...extra.map(t=>this.actor(t as string)!));
    }else if(parts.includes('разброс')){
      const extra=this.selectScatter(target.id,input.scatterIds,this.faceStriker(id,pending));
      targets.push(...extra.map(t=>this.actor(t)!));
    }else if(input.scatterIds!==undefined&&(!Array.isArray(input.scatterIds)||input.scatterIds.length)){
      throw new BattleError('У этой грани нет Разброса.');
    }
    const cleanMap=this.cleanseMap(input.cleanseSelections,parts.includes('очищение')?targets:[]);
    if(pending.words){
      this.applyWordFace(id,pending,targets,name,cleanMap);return;
    }
    if(pending.kind==='strike'||pending.kind==='heal'||pending.kind==='shield'){
      // Validate all selected effects, including face-local effects, before mutation.
      if(parts.includes('очищение'))for(const victim of targets)this.cleanseSelected(victim,pending.value,cleanMap[victim.id],name,true);
      for(const victim of new Map(targets.map(t=>[t.id,t])).values()){
        if(!victim.alive)continue;
        if(pending.kind==='strike')this.harm(victim,pending.value,name,{sourceId:id,faceIndex:pending.faceIndex,strikeWord:true});
        if(pending.kind==='heal')this.heal(victim,pending.value,name,id,true);
        if(pending.kind==='shield'){
          victim.shield+=pending.value;
          this.log(`${name}: «${victim.name}» получает ${pending.value} щита (всего ${victim.shield}).`,'action',{type:'shield',targetId:victim.id});
        }
        if(victim.alive){
          if(parts.includes('яд'))this.addStatus(victim,'poison',pending.value,id);
          if(parts.includes('слабость'))this.addStatus(victim,'weakness',pending.value,id);
          if(parts.includes('очищение'))this.cleanseSelected(victim,pending.value,cleanMap[victim.id],name);
          // Mana always belongs to the owner of the face, not its target.
          if(parts.includes('щит')&&pending.kind!=='shield'){victim.shield+=pending.value;}
          if(parts.includes('лечение')&&pending.kind!=='heal')this.heal(victim,pending.value,name,id,true);
        }
      }
      const self=this.actor(id)!;
      if(parts.includes('мана')){this.gainFaceMana(id,pending.value);this.log(`${name}: +${pending.value} маны (сейчас ${self.mana}).`,'action',{type:'mana',targetId:id});}
      if(parts.includes('самощит'))self.shield+=pending.value;
      if(parts.includes('самолечение'))this.heal(self,pending.value,name,id,true);
      if(parts.includes('самоуворот'))this.addStatus(self,'dodge',pending.value,id);
      if(parts.includes('боль'))this.harm(self,pending.value,`${name} · Боль`,{sourceId:id,pain:true});
    } else if(pending.kind==='special'&&pending.label.includes('Насмешка')){
      const hero=this.actor(id)!;
      hero.shield+=pending.value;
      this.taunt(target,id);
      this.log(`${name}: Самощит +${pending.value} (щит ${hero.shield}); «${target.name}» переманен и ответит на этом ходу. Щит поглощает урон, но не гарантирует неуязвимость.`,'action',{type:'shield',targetId:id});
    } else throw new BattleError('Этот эффект не требует цели.');
    this.completeAction(id);
  }
  private applyStartOfTurn(c:CombatantSnapshot){
    // Ethereal creatures check poison against the previous damage window, then reopen it.
    if(hasFoeTrait(this.foeDefinitions.get(c.id),'Бесплотность:')){
      const net=Math.max(0,statusValue(c,'poison')-statusValue(c,'regeneration'))*this.effect('poison','factor');
      if(net>0)this.harm(c,net,'Яд (начало хода)',{poison:true,sourceId:c.effects?.find(e=>e.kind==='poison')?.sourceId});
    }
    this.hitUntilTurn.delete(c.id);
    if(!c.alive)return;
    this.faceImmortal.delete(c.id);
    clearEffect(c,'dodge'); // previous dodge lasts only until the start of the next own turn
    if(c.kind==='hero'){
      c.shield+=this.relicValue(c.id,95)+this.relicValue(c.id,235);
      const empty=c.mana===0;
      c.mana+=this.relicValue(c.id,57)+this.relicValue(c.id,199)+(empty?this.relicValue(c.id,58):0);
      if(this.relic(c.id,355))for(const id of this.livingHeroes())this.heal(this.actor(id)!,this.relicValue(c.id,355),'Лечение всех героев',c.id,true);
    }
    const regen=statusValue(c,'regeneration');
    const poison=statusValue(c,'poison');
    if(regen>0)this.heal(c,Math.max(0,regen-poison)*this.effect('regeneration','factor'),'Регенерация',c.id);
  }
  private applyEndOfTurn(c:CombatantSnapshot){
    this.temporaryRelicWords.delete(c.id);this.excessHealing.delete(c.id);
    if(!c.alive)return;
    if(c.kind==='hero'&&c.mana>c.maxMana){const n=(c.mana-c.maxMana)*this.relicValue(c.id,56);if(n)this.heal(c,n,'Лечение за избыточную ману',c.id);}
    const poison=statusValue(c,'poison');
    const regen=statusValue(c,'regeneration');
    const net=Math.max(0,poison-regen)*this.effect('poison','factor');
    if(net>0&&!hasFoeTrait(this.foeDefinitions.get(c.id),'Бесплотность:'))this.harm(c,net,'Яд (конец хода)',{poison:true,sourceId:c.effects?.find(e=>e.kind==='poison')?.sourceId});
    clearEffect(c,'weakness');
    clearEffect(c,'paralysis');
    this.spellStrength.delete(c.id);
    if(c.kind==='hero')this.expireRecharge(c.id);
  }
  private checkTerminal():boolean{
    const pending=this.activePlayer();
    if(pending&&this.reactiveStrikes.has(pending)){
      if(this.actor(pending)?.alive&&this.strikeTargets(pending).length)return false;
      this.reactiveStrikes.delete(pending);
    }
    const living=this.livingHeroes();
    if(!living.length&&!this.allies().length){this.finish('party_wiped',[],'Все герои погибли. Партия окончена.');return true;}
    // Leaving the room is distinct from dying: no departed participant can be revived.
    if(this.originalPlayerCount>=2&&this.playerIds.length===1&&living.length===1){this.finish('last_survivor',living,'Остался последний участник. Партия окончена.');return true;}
    if(this.livingEnemies().length===0){
      if(this.floor===6)this.finish('six_floors',living.length?living:[...new Set(this.allies().map(c=>c.ownerId!))],'Шестой этаж пройден! Победа отряда.');
      else{this.phase='rest';this.deadlineAt=null;this.dice=null;this.pendingAction=null;this.pendingMonsterTurn=null;this.beginRest();}
      return true;
    }
    return false;
  }
  private canEscape(){
    const living=this.livingHeroes();
    return this.playerIds.length>=2&&this.phase==='roll'&&living.length===1&&living[0]===this.activePlayer();
  }
  /** The last surviving hero chooses escape, rather than winning automatically. */
  escape(id:string,name:string){
    this.assertActive(id);
    if(!this.canEscape())throw new BattleError('Сбежать может только последний выживший герой до броска кубиков.');
    this.finish('last_survivor',[id],`${name} решает сбежать. Партия окончена.`);
  }
  private finish(reason:NonNullable<BattleSnapshot['result']>['reason'],winnerIds:string[],message:string){
    this.activeSummonId=null;this.alliedQueue=[];this.reactiveStrikes.clear();this.result={reason,winnerIds};this.phase='finished';this.deadlineAt=null;this.dice=null;this.pendingAction=null;this.pendingMonsterTurn=null;
    this.log(message,'system');
  }
  // Only damage can overflow. Status words belong to the first interceptor.
  private enemyHit(enemy:CombatantSnapshot,victim:CombatantSnapshot,damage:number,death=false){
    let interceptor:CombatantSnapshot|undefined;
    this.harm(victim,damage,death?'Гнилец после смерти':enemy.name,{
      sourceId:enemy.id,strikeWord:!death,interceptedBy:ally=>{interceptor??=ally;}
    });
    return interceptor??victim;
  }
  private deathStrike(enemy:CombatantSnapshot){
    const def=this.foeDefinitions.get(enemy.id);
    if(def?.name!=='Гнилец')return;
    const power=def.abilities?.deathStrike??1;
    for(const id of this.livingHeroes()){
      const recipient=this.enemyHit(enemy,this.actor(id)!,power,true);
      this.addStatus(recipient,'poison',power,enemy.id);
    }
  }
  private absorptionBonus(def:FoeDefinition){
    return /(?:^|[^\p{L}])(?:Поглощение|Адсорбер)(?:[^\p{L}]|$)/iu.test(def.description)?this.floorSpellCasts*(def.abilities?.absorption??1):0;
  }
  private attackByEnemy(enemy:CombatantSnapshot,target:CombatantSnapshot,selectedScatter?:readonly string[]){
    const def=this.foeDefinitions.get(enemy.id);
    if(!def||!enemy.alive||!target.alive)return;
    const words=printedFoeAction(def);
    if(!words.strike){if(words.death||hasFoeTrait(def,'Смерть:'))this.slainBySpell(enemy,`${enemy.name} · Смерть`,true,enemy.id);return;}
    // Weakness reduces the creature's CURRENT face before this action; it expires
    // after its own turn, not before the attack. This applies to both monsters and bosses.
    const faceValue=Math.max(0,words.amount+(this.foeFaceChanges.get(enemy.id)??0)+(this.spellStrength.get(enemy.id)??0)+this.absorptionBonus(def)-statusValue(enemy,'weakness')*this.effect('weakness','factor'));
    const power=faceValue+(hasFoeTrait(def,'Пиявка:')?(target.maxHp-target.hp)*(def.abilities?.leech??1):0);
    // Leech raises the value of the WHOLE face, not only the Strike word.
    let damage=power;
    if(words.dying&&enemy.hp<=enemy.maxHp/2)damage*=def.abilities?.dying??2;
    const victimIds=words.allHeroes?(enemy.kind==='ally'?this.livingEnemies().map(c=>c.id):[...this.livingHeroes(),...this.allies().filter(c=>!this.actor(c.ownerId??'')?.alive).map(c=>c.id)]):[target.id];
    const fullTargets=new Set(victimIds);
    if(words.scatter){
      if(selectedScatter!==undefined)for(const id of selectedScatter)fullTargets.add(id);
      else for(const id of victimIds)for(const adjacent of this.selectScatter(id,undefined,enemy.id,true))fullTargets.add(adjacent);
    }
    for(const id of fullTargets){
      const victim=this.actor(id);
      if(!victim?.alive)continue;
      const recipient=this.enemyHit(enemy,victim,damage);
      if(!recipient.alive)continue;
      if(words.poison)this.addStatus(recipient,'poison',power,enemy.id);
      if(words.weakness)this.addStatus(recipient,'weakness',power,enemy.id);
      if(words.sleep)this.addStatus(recipient,'sleep',1,enemy.id);
      if(words.paralysis)this.addStatus(recipient,'paralysis',1,enemy.id);
    }
    if(words.decay||words.growth){
      const delta=words.growth?(def.abilities?.growth??1):-(def.abilities?.decay??1);
      const before=Math.max(0,words.amount+(this.foeFaceChanges.get(enemy.id)??0));
      const next=Math.max(-words.amount, (this.foeFaceChanges.get(enemy.id)??0)+delta);
      this.foeFaceChanges.set(enemy.id,next);
      this.log(`${enemy.name}: ${words.growth?'Рост':'Гниение'} изменяет собственную грань после действия (${before} → ${Math.max(0,words.amount+next)}).`,'system');
    }
    if(words.selfHeal)this.heal(enemy,power,enemy.name,enemy.id);
    if(words.pain && enemy.alive)this.harm(enemy,power,`${enemy.name} · Боль`,{sourceId:enemy.id,pain:true});
    if(enemy.alive&&statusValue(enemy,'paralysis')>0&&power>0)this.harm(enemy,power*this.effect('paralysis','factor'),'Паралич · Боль',{pain:true,sourceId:enemy.effects?.find(e=>e.kind==='paralysis')?.sourceId});
    if((words.death||hasFoeTrait(def,'Смерть:'))&&enemy.alive)this.slainBySpell(enemy,`${enemy.name} · Смерть`,true,enemy.id);
    if(def.name==='Чумной доктор')for(const c of this.livingEnemies())this.heal(c,faceValue,def.name,enemy.id);
  }
  private monsterAction(monster:CombatantSnapshot,playerId:string){
    const target=this.actor(playerId)?.alive?this.actor(playerId):this.allies(playerId)[0]??(!this.livingHeroes().length?this.allies()[0]:undefined);
    if(!target?.alive||!monster.alive)return;
    this.applyStartOfTurn(monster);
    if(!monster.alive)return;
    if(consumeEffect(monster,'stun')){
      this.log(`«${monster.name}» оглушён и пропускает ход.`,'turn');
      this.applyEndOfTurn(monster);return;
    }
    this.log(`Ход монстра «${monster.name}».`,'turn',{type:'turn',targetId:monster.id});
    const def=this.foeDefinitions.get(monster.id);
    if(def?.name==='Надгробие')this.summon(playerId,1,monster.name);
    else this.attackByEnemy(monster,target);
    if(monster.alive && def?.name==='Тень')this.addStatus(monster,'dodge',def.abilities?.dodge??1,monster.id);
    if(monster.alive && hasFoeTrait(def,'Перемещение:')){
      const next=this.playerIds.slice(this.playerIds.indexOf(playerId)+1).concat(this.playerIds.slice(0,this.playerIds.indexOf(playerId))).find(id=>this.participating(id));
      if(next){monster.ownerId=next;this.log(`${monster.name} перемещается к следующему герою.`,'system');}
    }
    if(monster.alive)this.applyEndOfTurn(monster);
  }
  private monsterPhase(playerId:string){
    // Kept as a deterministic helper for focused combat unit tests.
    for(const monster of this.ownMonsters(playerId))this.monsterAction(monster,playerId);
  }
  private bossRandom(def: FoeDefinition|undefined){return /Цель:\s*(?:определяется броском кубика|случайный)/iu.test(def?.description??'');}
  private bossAnchor():string|null{
    const previous=this.bossPreviousTarget;if(!previous)return null;
    const seat=this.playerIds.indexOf(previous);
    if(seat<0)return this.livingHeroes()[0]??null;
    for(let i=0;i<this.playerIds.length;i++){const id=this.playerIds[(seat+i)%this.playerIds.length]!;if(this.actor(id)?.alive)return id;}
    return null;
  }
  private bossPhase(roll?:number){
    const boss=this.actor('boss');const def=this.foeDefinitions.get('boss');
    if(!boss?.alive||!def)return;
    this.applyStartOfTurn(boss);
    if(!boss.alive)return;
    if(consumeEffect(boss,'stun')){this.log(`Босс «${boss.name}» оглушён и пропускает ход.`,'turn');this.applyEndOfTurn(boss);return;}
    const candidates=this.livingHeroes();if(!candidates.length)candidates.push(...this.allies().map(c=>c.id));if(!candidates.length)return;
    this.log(`Ход босса «${boss.name}».`,'turn',{type:'turn',targetId:'boss'});
    const weakest=def.description.includes('наименьшим');
    const strongest=def.description.includes('наибольшим');
    let chosen:string;
    if(weakest||strongest){
      const direction=weakest?1:-1;
      chosen=[...candidates].sort((a,b)=>direction*(this.actor(a)!.hp-this.actor(b)!.hp))[0]!;
    }else if(this.bossRandom(def)){
      const anchor=this.bossAnchor();
      if(anchor&&candidates.includes(anchor)){
        roll??=this.die();
        if(!Number.isInteger(roll)||roll<1||roll>6)throw new BattleError('Ошибка броска кубика цели.');
        this.log(`Кубик цели босса — ${roll}.`,'dice');
        chosen=candidates[(candidates.indexOf(anchor)+roll)%candidates.length]!;
      }else{
        const order=[...this.playerIds.slice(this.firstSeat),...this.playerIds.slice(0,this.firstSeat)];
        chosen=order.find(id=>this.actor(id)?.alive)??candidates[0]!;
      }
      this.bossPreviousTarget=chosen;
    }else chosen=candidates[this.pickIndex(candidates.length)]!;
    this.log(`Цель босса «${boss.name}»: ${this.actor(chosen)?this.shown(this.actor(chosen)!):chosen}.`,'turn',{type:'turn',targetId:chosen});
    this.attackByEnemy(boss,this.actor(chosen)!);
    if(boss.alive && boss.name==='Прокаженный'){
      for(const id of this.livingHeroes()){
        const hero=this.actor(id)!;hero.maxHp=Math.max(1,hero.maxHp-(def.abilities?.plague??1));
        const before=hero.hp;hero.hp=Math.min(hero.hp,hero.maxHp);if(before!==hero.hp)this.relicAtTwo(hero);
        this.log(`Чума: «${hero.name}» теряет ${def.abilities?.plague??1} к максимальному здоровью.`,'action',{type:'strike',targetId:id});
      }
    }
    if(boss.alive)this.applyEndOfTurn(boss);
  }
  private applyFaceAftermath(id:string,action:PendingAction){
    const source=this.actor(id);
    if(source && action.faceIndex !== undefined){
      const idx=action.faceIndex;
      const selfHeal=this.healingFaces.get(id)??0;
      if(source.alive&&selfHeal>0){
        const nativeSelfHeal=action.label.toLocaleLowerCase('ru-RU').includes('самолечение');
        if(action.value>0&&!nativeSelfHeal)this.heal(source,action.value*selfHeal,'Самолечение каждой грани',id);
        if(!this.finteInProgress&&!(action.words?.includes('буйство')))this.healingFaces.delete(id);
      }
      // Paralysis adds «Боль» to every face for one turn. Its damage equals the
      // selected face's PRE-growth/decay value, and ordinary shields absorb it.
      if(source.alive && statusValue(source,'paralysis')>0 && action.value>0)
        this.harm(source,action.value*this.effect('paralysis','factor'),'Паралич · Боль',{pain:true,sourceId:source.effects?.find(e=>e.kind==='paralysis')?.sourceId});
      if(!source.alive)return;
      const printed=this.faceFor(id,idx).label;
      if(action.words?.includes('перезарядка')&&!this.relic(id,71)){const map=this.rechargeFaces.get(id)??new Map<number,number>();map.set(idx,(this.heroTurnSerial.get(id)??0)+1);this.rechargeFaces.set(id,map);}
      const decay=printed.includes('Гниение')&&!this.relic(id,211);
      const growth=printed.includes('Рост');
      if(decay||growth){
        const map=decay?(this.decayedFaces.get(id)??new Map<number,number>()):(this.grownFaces.get(id)??new Map<number,number>());
        const before=action.value;
        map.set(idx,(map.get(idx)??0)+this.effect(decay?'decay':'growth','step'));
        if(decay)this.decayedFaces.set(id,map);else this.grownFaces.set(id,map);
        const after=this.computedFaces(id)[idx]!.value;
        this.log(`${source.name}: «${decay?'Гниение':'Рост'}» меняет грань ${6-idx} после применения (${before} → ${after}).`,'system');
      }
    }
  }
  private completeAction(id:string,resetMisses=true){
    this.forcedCubeAction=false;
    if(resetMisses)this.consecutiveMisses.set(id,0);
    const source=this.actor(id);
    if(this.pendingAction)this.applyFaceAftermath(id,this.pendingAction);
    // A resolved cube action does not consume the chance to cast afterwards.
    // In a legacy turn with no mana/spells, enemies act immediately as before.
    if(resetMisses && this.pendingAction && source?.alive && this.hasSpellOpportunity(id)){
      this.pendingAction=null;
      if(this.checkTerminal())return;
      this.phase='spell';
      return;
    }
    this.finteQueue=[];this.finteInProgress=false;
    if(!this.deferredHealingFaces.delete(id))this.healingFaces.delete(id);
    if(source && source.alive)this.applyEndOfTurn(source);
    this.spelllessLastTurn.set(id,(this.spellCasts.get(id)??0)===0);
    this.spellCasts.delete(id);this.spellUses.delete(id);this.reactiveStrikes.delete(id);
    this.spellStrength.delete(id);
    if(source && source.mana>source.maxMana){
      const overflow=source.mana-source.maxMana;source.mana=source.maxMana;
      this.log(`Избыточная мана (${overflow}) сброшена в конце хода.`,'system');
    }
    this.pendingAction=null;
    if(this.checkTerminal())return;
    this.phase='enemy';this.pendingMonsterTurn=id;
    this.pendingMonsterQueue=this.ownMonsters(id).map(monster=>monster.id);
    this.pendingBossAction=false;this.pendingNextTurn=false;this.deadlineAt=this.now()+this.enemyPauseMs;
  }
  /** Public player action: only end the optional post-dice spell phase. */
  finishTurn(id:string,name:string){
    this.assertActive(id);
    if(this.phase!=='spell')throw new BattleError('Сначала бросьте кубики и примените выбранную грань.');
    this.pass(id,name);
  }
  /** Internal simulation and controlled fixtures may still force a pass. */
  pass(id:string,name:string){
    this.assertActive(id);this.log(`${name} ${this.phase==='spell'||(this.spellCasts.get(id)??0)>0?'завершает ход':'пропускает ход'}.`,'system');this.completeAction(id);
  }
  continueFloor(){
    if(this.phase!=='rest')throw new BattleError('Следующий этаж пока недоступен.');
    if(this.floor>=6)throw new BattleError('Шестой этаж уже пройден.');
    if(this.campPending.size>0)throw new BattleError('Сначала все игроки должны бросить кубик на привале.');
    if(!this.campStartedRewards||this.rewardQueue.length)throw new BattleError('Сначала все игроки должны выбрать награду на привале.');
    this.floor++;
    this.restTransitionDeadlineAt=null;
    this.rewardOffers=[];this.rewardDeck=[];this.rewardChosen=[];this.campPending.clear();this.campRolls.clear();
    this.setupEnemies();this.pendingMonsterTurn=null;this.pendingMonsterQueue=null;this.pendingBossAction=false;this.dice=null;this.pendingAction=null;
    this.spelllessLastTurn.clear();
    this.round=1;this.consecutiveMisses.clear();
    this.log('Артефакты и улучшения кубиков сохранены для следующего этажа.','system');
    this.prepareTurn(true);
  }
  tick(isConnected:(id:string)=>boolean,nameOf:(id:string)=>string):string[]{
    if(this.phase==='rest'){
      if(this.restTransitionDeadlineAt!==null&&this.now()>=this.restTransitionDeadlineAt){
        if(this.campPending.size>0){
          this.log('Время бросков на привале истекло: сервер бросает за оставшихся.','timeout');
          // The final roll starts the same results window as a manual roll.
          for(const id of [...this.campPending])this.rollCamp(id);
        }
        else if(!this.campStartedRewards)this.finishCamp();
        else if(this.campStartedRewards&&!this.rewardQueue.length){this.log('Время перехода истекло: следующий этаж.','timeout');this.continueFloor();}
        return [];
      }
      if(this.campPending.size===0&&this.rewardQueue.length>0&&this.deadlineAt!==null&&this.now()>=this.deadlineAt){
        const timedOut=this.rewardQueue[0]!;
        // Existing safe alternative: no face is overwritten on timeout.
        this.log(`${nameOf(timedOut)}: 60 секунд выбора истекли, автоматически выбран бонус +2 к макс. HP.`, 'timeout');
        this.claimReward(timedOut,'maxhp',undefined,true);
      }
      return [];
    }
    if(this.phase==='summon'){
      if(this.deadlineAt===null||this.now()<this.deadlineAt)return [];
      const owner=this.activePlayer(),targets=this.summonTargets();
      const enemy=targets.find(id=>{const c=this.actor(id);return c?.kind==='monster'||c?.kind==='boss';});
      if(owner&&enemy)this.resolveAllyTurn(owner,enemy,true);
      else if(!this.checkTerminal())this.nextAllyTurn();
      return [];
    }
    if(this.phase==='enemy'){
      if(this.deadlineAt===null||this.now()<this.deadlineAt)return [];
      if(this.pendingExtraTurn){
        this.pendingExtraTurn=false;
        this.prepareTurn();
        return [];
      }
      if(this.pendingNextTurn){
        this.pendingNextTurn=false;
        this.selectNextLivingPlayer();
        return [];
      }
      if(this.pendingBossAction){
        this.pendingBossAction=false;
        this.bossPhase();
        if(!this.checkTerminal()){this.round++;this.queueNextHeroTurn();}
        return [];
      }
      const defender=this.pendingMonsterTurn;
      if(defender && this.pendingMonsterQueue?.length){
        const nextId=this.pendingMonsterQueue.shift()!;
        const monster=this.actor(nextId);
        if(monster?.alive && monster.ownerId===defender)this.monsterAction(monster,defender);
        if(this.checkTerminal())return [];
        if(this.pendingMonsterQueue.length){this.deadlineAt=this.now()+this.enemyPauseMs;return [];}
      }
      this.pendingMonsterTurn=null;this.pendingMonsterQueue=null;
      if(!this.checkTerminal())this.advanceTurn();
      return [];
    }
    if(!['roll','choose','target','spell'].includes(this.phase)||this.deadlineAt===null||this.now()<this.deadlineAt)return [];
    const active=this.activePlayer();if(!active)return [];
    const online=isConnected(active);
    const misses=online?(this.consecutiveMisses.get(active)??0)+1:(this.consecutiveMisses.get(active)??0);
    if(online)this.consecutiveMisses.set(active,misses);
    if(this.reactiveStrikes.has(active)){
      const target=this.strikeTargets(active)[0];
      if(target)this.resolveStrike(active,target,true);
    }
    this.pendingAction=null;this.log(`${nameOf(active)}: время вышло, ход пропущен.`,'timeout');
    this.completeAction(active,false);
    return online&&misses>=2?[active]:[];
  }
  disconnected(id:string){
    this.absent.add(id);
    if(this.activePlayer()===id&&this.deadlineAt!==null)this.deadlineAt=Math.min(this.deadlineAt,this.now()+this.durations.shortMs);
  }
  reconnected(id:string){this.absent.delete(id);}
  remove(id:string,label:string){
    const idx=this.playerIds.indexOf(id);if(idx===-1)return;
    const wasActive=idx===this.activeIndex;
    if(this.bossPreviousTarget===id){this.bossPreviousTarget=[...this.playerIds.slice(idx+1),...this.playerIds.slice(0,idx)].find(p=>this.actor(p)?.alive)??null;}
    const crossedBoundary=this.crossesRoundBoundary();
    for(const [allyId,c] of this.combatants)if(c.kind==='ally'&&c.ownerId===id){this.combatants.delete(allyId);this.foeDefinitions.delete(allyId);}
    if(wasActive){this.activeSummonId=null;this.alliedQueue=[];}
    this.combatants.delete(id);this.rechargeFaces.delete(id);this.heroTurnSerial.delete(id);this.fatBonus.delete(id);this.faceImmortal.delete(id);this.spellStrength.delete(id);this.petrifiedFaces.delete(id);this.decayedFaces.delete(id);this.grownFaces.delete(id);
    this.expireCasterEffects(id);this.spellDodges.delete(id);this.spellUses.delete(id);this.spellCasts.delete(id);this.spelllessLastTurn.delete(id);this.reactiveStrikes.delete(id);this.nextManaBonus.delete(id);this.healingFaces.delete(id);this.deferredHealingFaces.delete(id);this.immortalCharges.delete(id);this.remainingExtraTurns.delete(id);
    this.inventories.delete(id);this.artifactFaces.delete(id);this.faceBonuses.delete(id);this.faceDoubles.delete(id);this.allFaceBonuses.delete(id);
    this.rewardQueue=this.rewardQueue.filter(x=>x!==id);
    const owedRoll=this.campPending.delete(id);
    this.campRolls.delete(id);
    for(const c of [...this.combatants.values()])if(c.kind==='monster'&&c.id===`monster:${this.floor}:${id}`){
      this.combatants.delete(c.id);this.foeDefinitions.delete(c.id);
    }
    for(const c of this.combatants.values())if(c.kind==='monster'&&c.ownerId===id)c.ownerId=this.playerIds.find(x=>x!==id&&this.participating(x))??null;
    this.playerIds.splice(idx,1);this.heroes.delete(id);this.absent.delete(id);this.consecutiveMisses.delete(id);
    this.log(`${label} покидает отряд.`,'system');
    if(!this.playerIds.length){this.activeIndex=0;this.phase='paused';this.deadlineAt=null;this.dice=null;this.pendingAction=null;return;}
    if(idx<this.firstSeat)this.firstSeat--;
    if(this.firstSeat>=this.playerIds.length)this.firstSeat=0;
    if(idx<this.activeIndex)this.activeIndex--;
    if(this.activeIndex>=this.playerIds.length)this.activeIndex=0;
    if(this.phase==='rest'){
      if(owedRoll && !this.campStartedRewards && this.campPending.size===0)this.restTransitionDeadlineAt=this.now()+this.rewardDurationMs;
      else if(this.campStartedRewards && this.rewardQueue.length===0){this.rewardOffers=[];this.deadlineAt=null;this.restTransitionDeadlineAt??=this.now()+this.rewardDurationMs;}
      else if(this.campStartedRewards && this.rewardQueue.length>0)this.deadlineAt=this.now()+this.rewardDurationMs;
      return;
    }
    if(this.phase==='finished')return;
    if(this.checkTerminal())return;
    if(this.pendingNextTurn&&!crossedBoundary&&this.crossesRoundBoundary()){
      this.pendingNextTurn=false;
      this.pendingBossAction=true;
    }
    if(wasActive){
      const bossDue=this.pendingBossAction||(!this.pendingNextTurn&&crossedBoundary);
      this.pendingMonsterTurn=null;this.pendingMonsterQueue=null;this.pendingBossAction=false;
      this.pendingNextTurn=false;this.pendingExtraTurn=false;
      if(bossDue){this.bossPhase();if(this.checkTerminal())return;this.round++;}
      this.prepareTurn(true);
    }
  }
  private selectNextLivingPlayer(){
    for(let count=0;count<this.playerIds.length;count++){
      const next=(this.activeIndex+1+count)%this.playerIds.length;
      if(this.participating(this.playerIds[next]!)){this.activeIndex=next;this.prepareTurn();return;}
    }
    this.checkTerminal();
  }
  private queueNextHeroTurn(){
    this.phase='enemy';this.pendingNextTurn=true;this.deadlineAt=this.now()+this.enemyPauseMs;
    this.log('Пауза перед следующим героем (2 сек.).','system');
  }
  private crossesRoundBoundary(){
    for(let i=1;i<=this.playerIds.length;i++){
      const seat=(this.activeIndex+i)%this.playerIds.length;
      if(seat===this.firstSeat)return true;
      if(this.participating(this.playerIds[seat]!))return false;
    }
    return false;
  }
  private advanceTurn(){
    if(!this.playerIds.length)return;
    const id=this.activePlayer();
    const additional=id?(this.remainingExtraTurns.get(id)??0):0;
    if(id&&additional>0&&this.actor(id)?.alive){
      if(additional===1)this.remainingExtraTurns.delete(id);
      else this.remainingExtraTurns.set(id,additional-1);
      this.pendingExtraTurn=true;this.phase='enemy';this.deadlineAt=this.now()+this.enemyPauseMs;
      this.log(`${this.actor(id)!.name}: дополнительный ход по заклинанию.`,'turn');return;
    }
    // At the round boundary the boss also gets its own 2-second interval.
    if(this.crossesRoundBoundary()){
      this.pendingBossAction=true;this.phase='enemy';this.deadlineAt=this.now()+this.enemyPauseMs;
      return;
    }
    this.queueNextHeroTurn();
  }
  private prepareTurn(first=false,skipAllies=false){
    const owner=this.activePlayer();
    if(!skipAllies&&owner&&this.allies(owner).length){
      this.dice=null;this.pendingAction=null;this.alliedQueue=this.allies(owner).map(c=>c.id);this.nextAllyTurn();return;
    }
    this.allRollsBlocked=false;
    this.phase='roll';this.dice=null;this.pendingAction=null;this.finteQueue=[];this.finteInProgress=false;this.forcedCubeAction=false;
    const next=this.activePlayer();if(next){this.thirdRollUsed.delete(next);this.excessHealing.delete(next);this.temporaryRelicWords.delete(next);}
    const previous=this.activePlayer();if(previous){this.spellUses.delete(previous);this.spellCasts.delete(previous);this.reactiveStrikes.delete(previous);}
    const active=this.activePlayer();
    if(!active){this.phase='paused';this.deadlineAt=null;return;}
    if(!this.actor(active)?.alive){if(!this.checkTerminal())this.selectNextLivingPlayer();return;}
    const hero=this.actor(active)!;
    this.heroTurnSerial.set(active,(this.heroTurnSerial.get(active)??0)+1);
    const locks=this.rechargeFaces.get(active);if(locks)for(const [idx,turn] of locks)if(turn<(this.heroTurnSerial.get(active)??0))locks.delete(idx);
    this.expireCasterEffects(active);
    this.applyStartOfTurn(hero);
    if(this.relicFirstFloor.get(active)!==this.floor){this.relicFirstFloor.set(active,this.floor);const n=this.relicValue(active,217);if(n)this.addFaceStrength(hero,n); }
    if(consumeEffect(hero,'stun')||statusValue(hero,'sleep')>0){
      this.log(`${hero.name} пропускает ход из-за оглушения или сна.`,'timeout',{type:'turn',targetId:active});
      // A skipped turn is still a turn: end-of-turn poison and weakness apply.
      this.spelllessLastTurn.set(active,true);this.healingFaces.delete(active);
      this.applyEndOfTurn(hero);
      if(hero.mana>hero.maxMana)hero.mana=hero.maxMana;
      if(this.checkTerminal())return;
      this.phase='enemy';this.pendingMonsterTurn=active;
      this.pendingMonsterQueue=this.ownMonsters(active).map(m=>m.id);
      this.pendingBossAction=false;this.pendingNextTurn=false;this.deadlineAt=this.now()+this.enemyPauseMs;
      return;
    }
    this.turnSerial++;
    const missed=this.consecutiveMisses.get(active)??0;
    const ms=missed>0||this.absent.has(active)?this.durations.shortMs:this.durations.normalMs;
    this.deadlineAt=this.now()+ms;
    const savedMana=this.nextManaBonus.get(active)??0;
    if(savedMana){hero.mana+=savedMana;this.nextManaBonus.delete(active);this.log(`${hero.name}: получает ${savedMana} маны от заклинания прошлого хода.`,'action');}
    this.log(first?'Первый ход этажа: бросьте кубики.':`Следующий ход (${ms/1000} сек.).`,'turn',{type:'turn',targetId:active});
  }
}
