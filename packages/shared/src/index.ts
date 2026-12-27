export const HEROES = [
  { id: 'warrior', name: 'Воин', title: 'Стальной страж', hp: 11, symbol: '⚔', color: '#e9b77a', description: 'Сбалансированные атаки и защита.' },
  { id: 'berserker', name: 'Берсерк', title: 'Ярость битвы', hp: 8, symbol: '✦', color: '#e88a7d', description: 'Сильные удары ценой уязвимости.' },
  { id: 'knight', name: 'Рыцарь', title: 'Несокрушимый', hp: 12, symbol: '♜', color: '#9dbdd2', description: 'Щиты и стойкость в бою.' },
  { id: 'healer', name: 'Лекарь', title: 'Хранитель жизни', hp: 11, symbol: '✚', color: '#b6cea4', description: 'Лечение и поддержка команды.' },
  { id: 'adept', name: 'Адепт', title: 'Повелитель маны', hp: 9, symbol: '✧', color: '#c7a6e6', description: 'Управление маной и заклинаниями.' },
  { id: 'archer', name: 'Лучник', title: 'Меткий стрелок', hp: 9, symbol: '➶', color: '#94c5a7', description: 'Атаки на расстоянии.' }
] as const;

export type HeroId = typeof HEROES[number]['id'];
export type RoomStatus = 'lobby' | 'started';
export type PlayerPublic = {
  id: string;
  nickname: string;
  heroId: HeroId | null;
  ready: boolean;
  connected: boolean;
  isHost: boolean;
};
export type RoomSnapshot = {
  code: string;
  name: string;
  maxPlayers: number;
  status: RoomStatus;
  campaign: string;
  players: PlayerPublic[];
  updatedAt: number;
  game?: BattleSnapshot;
  heroHp?: Record<string,number>;
  debug?: {
    foes: { id:string; name:string; floor:number; hp:number; boss:boolean }[];
    artifacts: { id:string; title:string; description:string; tier:number; group:string; kind:ArtifactCard['kind'] }[];
  };
};
export type Ack<T = undefined> = { ok: true; data: T } | { ok: false; error: string };
export type CreateRoomData = { nickname: string; name: string; maxPlayers: number; token: string };
export type JoinRoomData = { nickname: string; code: string; token: string };

// Starter dice from the printed hero cards. Special words are handled in later milestones.
export type DiceFace = { kind: 'strike' | 'shield' | 'heal' | 'mana' | 'empty' | 'special'; value: number; label: string; note?: string; words?: string[]; blocked?: boolean };
const face = (kind: DiceFace['kind'], value: number, label: string, note?: string): DiceFace => ({ kind, value, label, ...(note ? { note } : {}) });
export const HERO_DICE: Record<HeroId, readonly DiceFace[]> = {
  warrior: [face('heal',2,'Лечение 2'),face('shield',2,'Щит 2'),face('strike',2,'Удар 2'),face('strike',2,'Удар 2'),face('empty',0,'Пусто'),face('empty',0,'Пусто')],
  berserker: [face('special',1,'СамоУворот 1'),face('strike',1,'Удар 1'),face('strike',2,'Удар 2'),face('strike',4,'Удар 4'),face('empty',0,'Пусто'),face('empty',0,'Пусто')],
  knight: [face('special',1,'Самощит 1 + Насмешка'),face('special',2,'Самощит 2 + Насмешка'),face('shield',2,'Щит 2'),face('shield',3,'Щит 3'),face('strike',2,'Удар 2'),face('empty',0,'Пусто')],
  healer: [face('mana',1,'Мана 1'),face('mana',2,'Мана 2'),face('heal',3,'Лечение 3'),face('heal',3,'Лечение 3'),face('strike',2,'Удар 2'),face('empty',0,'Пусто')],
  adept: [face('mana',1,'Мана 1'),face('mana',2,'Мана 2'),face('mana',2,'Мана 2'),face('mana',3,'Мана 3'),face('empty',0,'Пусто'),face('empty',0,'Пусто')],
  archer: [face('heal',2,'Лечение 2'),face('strike',2,'Удар 2 + Дальность'),face('strike',2,'Удар 2 + Дальность'),face('strike',3,'Удар 3 + Дальность'),face('empty',0,'Пусто'),face('empty',0,'Пусто')]
};

/** Public combat data. HP values for monsters and the boss are temporary test values in 3.1. */
export type CombatantSnapshot = {
  id: string;
  kind: 'hero' | 'monster' | 'boss' | 'ally';
  ownerId: string | null;
  name: string;
  hp: number;
  maxHp: number;
  shield: number;
  mana: number;
  maxMana: number;
  alive: boolean;
  effects?: StatusEffect[];
};
export type StatusEffect = {
  kind: 'poison' | 'weakness' | 'stun' | 'sleep' | 'paralysis' | 'dodge' | 'regeneration' | 'decay' | 'petrified' | 'immortal' | 'extraTurn' | 'healFaces' | 'strength';
  amount: number;
  sourceId?: string;
};
export function scatterCount(candidates:readonly string[]){return Math.min(2,candidates.length);}
export function needsCleanseChoice(points:number,effects:readonly {amount:number}[]){
  return points>0&&effects.length>1&&points<effects.reduce((sum,effect)=>sum+effect.amount,0);
}
type ScatterOptions = {
  scatterCandidates?: Record<string,string[]>;
  /** Primary target IDs for which the server automatically applies all neighbors. */
  scatterAutomatic?: string[];
};
/** A spell is an explicitly selected server-side action, not a dice face. */
export type SpellChoice = ScatterOptions & {
  remainingUses?: number;
  usesPerTurn?: number;
  id: string;
  artifactId: string | null;
  title: string;
  description: string;
  cost: number;
  targets: string[];
  available: boolean;
  reviveCount?: number;
  cleansePoints?: number;
  cleanseAllHeroIds?: string[];
};
export type ArtifactCard = {
  uses?: number;
  id: string;
  title: string;
  description: string;
  tier: number;
  group: string;
  kind: 'face' | 'hp' | 'maxhp' | 'maxmana' | 'hpmaxmana' | 'consumable' | 'buffall' | 'doubleface' | 'spell' | 'spellpassive' | 'relic';
  face?: DiceFace;
  amount?: number;
  /** Independent empty mana capacity bonus for combined HP/mana relics. */
  manaAmount?: number;
  /** Independent secondary modifier for a unique relic. */
  secondaryAmount?: number;
};
export type ArtifactItem = ArtifactCard & { instanceId: string; remainingUses?: number; spent: boolean; faceIndex?: number };
export type ArtifactAction={instanceId:string;kind:"use"|"target"|"face"|"cleanse";available:boolean;targets?:string[];faceIndices?:number[];amount?:number;charges?:number;count?:number};
export type RewardDraft = { playerId: string | null; offers: ArtifactCard[]; completed: boolean; chosenIds: string[] };
export type CampRollResult = { playerId: string; die: number; healed: number; hp: number; maxHp: number };
export type CampRest = { pendingPlayerIds: string[]; results: CampRollResult[]; completed: boolean };
export type PendingAction = { kind: DiceFace['kind']; value: number; label: string; faceIndex?: number; words?: string[]; reviveCount?: number; automatic?: 'finte' | 'rage' | 'forced' };
export type BattleVisual = { type: 'turn' | 'strike' | 'heal' | 'shield' | 'mana' | 'spell'; actorId?: string; targetId?: string };
export type BattleEvent = { id: number; kind: 'system' | 'turn' | 'dice' | 'action' | 'timeout'; text: string; visual?: BattleVisual };
export type BattleSnapshot = ScatterOptions & {
  floor: number;
  round: number;
  activePlayerId: string | null;
  phase: 'roll' | 'choose' | 'target' | 'spell' | 'summon' | 'enemy' | 'rest' | 'paused' | 'finished';
  canEscape?: boolean;
  activeSummonId?: string | null;
  bossRollPlayerId?: string | null;
  deadlineAt: number | null;
  serverTime: number;
  rolls: number[] | null;
  events: BattleEvent[];
  missedTurns: Record<string,number>;
  combatants: CombatantSnapshot[];
  turnSerial?: number;
  diceFaces?: Record<string,DiceFace[]>;
  /** Descriptions from the source monster catalogue. Available to every player. */
  foeInfo?: Record<string,{description:string;floor:number;boss:boolean;currentAction?:string}>;
  rewardDraft?: RewardDraft | null;
  campRest?: CampRest | null;
  restTransitionDeadlineAt?: number | null;
  inventories?: Record<string, ArtifactItem[]>;
  useTokens?: Record<string,string>;
  artifactActions?: Record<string,ArtifactAction[]>;
  spells?: Record<string,SpellChoice[]>;
  spellFree?: Record<string,boolean>;
  pendingAction: PendingAction | null;
  availableTargetIds: string[];
  targetPowers?: Record<string,number>;
  cleanseOptions?: Record<string,{key:string;label:string;amount:number}[]>;
  result: null | { reason: 'six_floors' | 'last_survivor' | 'party_wiped'; winnerIds: string[] };
};

export * from './faceWordRegistry.js';
