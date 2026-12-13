import type { CombatantSnapshot, PendingAction } from '@samopalka/shared';

export function dynamicBonuses(words:readonly string[],actor:CombatantSnapshot,table:readonly CombatantSnapshot[]){
  const bonuses:{name:string;amount:number}[]=[];
  if(words.includes('энергия'))bonuses.push({name:'Энергия',amount:actor.mana});
  if(words.includes('скорбь'))bonuses.push({name:'Скорбь',amount:table.filter(c=>c.kind==='hero'&&!c.alive).length});
  if(words.includes('кровожадность'))bonuses.push({name:'Кровожадность',amount:table.filter(c=>c.alive&&c.hp<c.maxHp).length});
  return bonuses;
}

/** Numeric modifiers for structured Artifacts C faces. Values are computed once
 * from the pre-action state, not after applying healing, shields or mana. */
export function facePower(action:PendingAction, actor:CombatantSnapshot, target:CombatantSnapshot, table:readonly CombatantSnapshot[]):number {
  const words=new Set(action.words??[]);
  let value=action.value;
  if(words.has('сталь'))value+=actor.shield;
  for(const bonus of dynamicBonuses(action.words??[],actor,table))value+=bonus.amount;
  if(words.has('издыхание')&&actor.hp*2<=actor.maxHp)value*=2;
  if(words.has('милость')&&target.hp*2<=target.maxHp)value*=2;
  if(words.has('упреждение')&&target.hp===target.maxHp)value*=2;
  if(words.has('эго')&&actor.id===target.id)value*=2;
  return Math.max(0,value);
}
export function hasSelectedWord(words:readonly string[]):boolean {
  return words.some(w=>['удар','щит','лечение','уворот','оглушение','усиление','регенерация','казнь','бессмертие','воскрешение','очищение','насмешка'].includes(w));
}
export function massRecipients(words:readonly string[],table:readonly CombatantSnapshot[]):CombatantSnapshot[]|null {
  if(words.includes('все монстры'))return table.filter(c=>c.alive&&(c.kind==='monster'||c.kind==='boss'));
  if(words.includes('все'))return table.filter(c=>c.alive);
  if(words.includes('все герои'))return table.filter(c=>c.alive&&c.kind==='hero');
  if(words.includes('все раненые'))return table.filter(c=>c.alive&&c.hp<c.maxHp);
  return null;
}
