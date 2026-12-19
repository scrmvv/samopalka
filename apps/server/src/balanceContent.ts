import type { ArtifactCard } from '@samopalka/shared';
import { ARTIFACTS } from './artifacts.js';
import { HERO_SPELLS, ARTIFACT_SPELLS, SPELL_ARTIFACT_CARDS, SPELL_PASSIVE_CARDS, type SpellDefinition } from './spells.js';

export type NumericField = { key:string; label:string; value:number; min:number; max:number };
export type ContentRow = {id:string; name:string; description:string; group:string; tier:number|null; fields:NumericField[]};
export type NumericRows = Record<string,Record<string,number>>;
export type ContentBalance = {artifacts:NumericRows; spells:NumericRows; effects:NumericRows};
const field=(key:string,label:string,value:number,min=0,max=100):NumericField=>({key,label,value,min,max});
const passiveFields:Record<string,NumericField[]>={
  'spellpassive-026':[field('amount','HP за каждое заклинание',1)],
  'spellpassive-138':[field('amount','Сила ответного удара',1)],
  'spellpassive-341':[field('amount','Щит за каждое заклинание',3)],
  'spellpassive-348':[field('amount','Скидка за каждое предыдущее заклинание',1)],
};
const wordLabels:Record<string,string>={strike:'Урон',shield:'Щит',heal:'Лечение',strengthen:'Усиление',poison:'Яд',weakness:'Слабость',pain:'Боль',taunt:'Насмешка',execute:'Порог казни (HP)',cleanse:'Очки очищения',maxhp:'Максимальное HP',painFaces:'Боль на гранях',healFaces:'Самолечение',nextMana:'Мана в следующий ход',regeneration:'Регенерация',dodge:'Уворот',immortal:'Бессмертие',sethp:'Установить HP',revive:'Количество воскрешаемых героев',extraTurn:'Дополнительные ходы',kill:'Уничтожение'};
const groupLabels:Record<string,string>={selected:'цель',self:'сам',allHeroes:'все герои',allMonsters:'все монстры',allEntities:'все сущности',allWounded:'все раненые'};
const spellDefs=[...HERO_SPELLS,...ARTIFACT_SPELLS];
const dLabels:Record<string,string>={"artifact-v4-052":"Урон за единицу избыточного лечения","artifact-v4-122":"Мана за единицу избыточного лечения","artifact-v4-146":"Очки очищения","artifact-v4-215":"Лечение при 2 HP","artifact-v4-353":"Количество воскрешаемых героев","artifact-v4-037": "Ответный урон", "artifact-v4-040": "Мана за погибшего героя", "artifact-v4-056": "Лечение за избыточную ману", "artifact-v4-057": "Мана в начале хода", "artifact-v4-058": "Мана при пустом запасе", "artifact-v4-069": "Дополнительное лечение", "artifact-v4-073": "Бонус грани", "artifact-v4-077": "Мана при использовании", "artifact-v4-095": "Щит в начале хода", "artifact-v4-138": "Макс. HP за потерю HP", "artifact-v4-141": "Бонус за единицу Яда", "artifact-v4-142": "Бонус на 6 этаже", "artifact-v4-147": "Регенерация", "artifact-v4-176": "Ответный урон", "artifact-v4-177": "Ответный урон и самолечение", "artifact-v4-199": "Мана в начале хода", "artifact-v4-208": "Мана каждому герою", "artifact-v4-212": "Фиксированное значение", "artifact-v4-214": "Усиление", "artifact-v4-216": "Лечение за погибшего героя", "artifact-v4-217": "Усиление в первом ходу", "artifact-v4-218": "Бонус ударных граней", "artifact-v4-235": "Щит в начале хода", "artifact-v4-237": "Бонус щитовых граней", "artifact-v4-253": "Бонус лечебных граней", "artifact-v4-268": "Мана за своё убийство", "artifact-v4-282": "Бонус грани", "artifact-v4-286": "Регенерация", "artifact-v4-287": "Множитель при полном HP", "artifact-v4-317": "Ответный урон, Яд, Слабость", "artifact-v4-333": "Бонус граней маны", "artifact-v4-339": "Мана за гибель существа", "artifact-v4-350": "Дополнительные варианты броска", "artifact-v4-354": "Дополнительные ходы", "artifact-v4-355": "Лечение всех в начале хода", "artifact-v4-357": "Множитель при низком HP"};
const dSecondaryLabels:Record<string,string>={"artifact-v4-057":"Снижение максимальной маны","artifact-v4-069":"Бонус максимального HP","artifact-v4-073":"Уменьшение числа вариантов броска"};
const artifactDefs=[...ARTIFACTS,...SPELL_ARTIFACT_CARDS,...SPELL_PASSIVE_CARDS];
function itemLimit(a:ArtifactCard):NumericField[]{
  return a.kind==='consumable'||a.id==='artifact-v4-348'||a.id==='spellpassive-278'
    ? [field('uses','Использований на экземпляр (1–10)',1,1,10)] : [];
}
function turnLimit(s:SpellDefinition):NumericField[]{
  return s.once||/один раз за ход/iu.test(s.description)
    ? [field('usesPerTurn','Применений за ход (1–10)',1,1,10)] : [];
}
export const ARTIFACT_ROWS:ContentRow[]=artifactDefs.map(a=>({id:a.id,name:a.title,description:a.description,group:a.group,tier:a.tier,fields:[...itemLimit(a),...(a.face?(a.face.words?.length===1&&['оглушение','бессмертие'].includes(a.face.words[0]!)?[]:[field('faceValue',a.face.words?.includes('воскрешение')?'Количество воскрешаемых героев':'Сила грани',a.face.value,a.face.words?.includes('воскрешение')?1:0,a.face.words?.includes('воскрешение')?6:100)]):a.kind==='doubleface'?[field('amount','Множитель грани',a.amount??2,1,10)]:a.kind==='hpmaxmana'?[field('amount','Бонус HP',a.amount??0),field('manaAmount','Бонус максимальной маны',a.manaAmount??0)]:a.kind==='maxmana'?[field('amount','Бонус максимальной маны',a.amount??0)]:a.amount!==undefined&&dLabels[a.id]?[field('amount',dLabels[a.id]!,a.amount,a.id==="artifact-v4-353"?1:["artifact-v4-287","artifact-v4-357"].includes(a.id)?1:0,["artifact-v4-287","artifact-v4-357"].includes(a.id)?10:a.id==="artifact-v4-353"?6:100),...(a.secondaryAmount!==undefined?[field("secondaryAmount",dSecondaryLabels[a.id]!,a.secondaryAmount,0,a.id==="artifact-v4-073"?5:100)]:[])]:a.amount!==undefined?[field('amount',a.kind==='consumable'?'Лечение (HP)':a.kind==='buffall'?'Бонус ко всем граням':'Бонус HP',a.amount)]:passiveFields[a.id]??[])]}));
export const SPELL_ROWS:ContentRow[]=spellDefs.map(s=>({id:s.id,name:s.title,description:s.description,group:s.artifactId?(artifactDefs.find(a=>a.id===s.artifactId)?.group??'Артефакты'):'Врождённые',tier:s.artifactId?(artifactDefs.find(a=>a.id===s.artifactId)?.tier??null):null,fields:[...turnLimit(s),field('cost','Стоимость маны',s.cost,1),...s.parts.flatMap((p,i)=>['taunt','kill','painFaces'].includes(p.word)?[]:[field('part'+i,`${wordLabels[p.word]} · ${groupLabels[p.group]}`,p.amount,['sethp','revive'].includes(p.word)?1:0,p.word==='immortal'?1:p.word==='extraTurn'?5:100)]),...(s.killMana!==undefined?[field('killMana','Мана за уничтожение цели',s.killMana)]:[]),...(s.repeatCost?[field('repeatDiscount','Скидка за каждое повторение',1)]:[])]}));
function word(id:string,name:string,description:string,multiply=false):ContentRow{
  const parameter=multiply?field('multiplier','Множитель',2,1,10):field('factor','Прибавка за единицу',1,0,10);
  return {id,name,description,group:'Игровые слова',tier:null,fields:[parameter]};
}
export const WORD_ROWS=[
  word('steel','Сталь','За каждую единицу щита владельца. Действует на грани и заклинания.'),
  word('energy','Энергия','За каждую единицу маны владельца.'),
  word('grief','Скорбь','За каждого погибшего героя.'),
  word('bloodlust','Кровожадность','За каждое живое раненое существо.'),
  word('mercy','Милость','У цели не больше половины максимального HP.',true),
  word('ego','Эго','Герой применяет грань на себя.',true),
  word('preempt','Упреждение','У цели полное здоровье. Действует на грани и заклинания.',true),
  word('dying','Издыхание','У владельца грани не больше половины максимального HP. Для противников множитель задаётся в их карточках.',true)
];
export const EFFECT_ROWS:ContentRow[]=[
  ...WORD_ROWS,
  {id:'poison',name:'Яд',description:'Урон в конце собственного хода. По-прежнему игнорирует броню, щит и прочность; отменяется регенерацией.',group:'Общие эффекты',tier:null,fields:[field('factor','Урон за единицу Яда',1,0,10)]},
  {id:'regeneration',name:'Регенерация',description:'Лечение в начале собственного хода, после взаимной отмены с Ядом.',group:'Общие эффекты',tier:null,fields:[field('factor','Лечение за единицу Регенерации',1,0,10)]},
  {id:'weakness',name:'Слабость',description:'Снижает силу грани до минимума 0. Снимается после хода.',group:'Общие эффекты',tier:null,fields:[field('factor','Снижение за единицу Слабости',1,0,10)]},
  {id:'growth',name:'Рост',description:'Прибавка к грани героя после использования. У монстров индивидуальный параметр в их карточках.',group:'Общие эффекты',tier:null,fields:[field('step','Прибавка к грани героя',1,0,10)]},
  {id:'decay',name:'Гниение',description:'Снижение грани героя после использования, не ниже 0. У монстров индивидуальный параметр.',group:'Общие эффекты',tier:null,fields:[field('step','Снижение грани героя',1,0,10)]},
  {id:'paralysis',name:'Паралич',description:'Боль при использовании грани героя. Сам статус остаётся бинарным.',group:'Общие эффекты',tier:null,fields:[field('factor','Множитель боли от грани',1,0,10)]},
];
export const CONTENT_ROWS={artifacts:ARTIFACT_ROWS,spells:SPELL_ROWS,effects:EFFECT_ROWS};
export function defaultContent():ContentBalance {const rows=(xs:ContentRow[])=>Object.fromEntries(xs.map(x=>[x.id,Object.fromEntries(x.fields.map(f=>[f.key,f.value]))]));return {artifacts:rows(ARTIFACT_ROWS),spells:rows(SPELL_ROWS),effects:rows(EFFECT_ROWS)};}
export type BalancedSpell = SpellDefinition & {usesPerTurn?:number;repeatDiscount?:number;modified?:boolean};
const plurals=new Intl.PluralRules('ru');
function manaCost(n:number){
  const form=plurals.select(n);
  return `${n} ${form==='one'?'мана':form==='few'?'единицы маны':'единиц маны'}`;
}
export function effectiveSpells(b:ContentBalance):BalancedSpell[]{return spellDefs.map(s=>{const values=b.spells[s.id]!;const row=SPELL_ROWS.find(r=>r.id===s.id)!;const changed=row.fields.some(f=>values[f.key]!==f.value);const parts=s.parts.map((p,i)=>({...p,amount:values['part'+i]??p.amount}));const details=parts.map(p=>p.word==='immortal'?`Бессмертие ${p.amount?'включено':'выключено'}`:`${wordLabels[p.word]}${['taunt','kill','painFaces'].includes(p.word)?'':` ${p.amount}`} (${groupLabels[p.group]})`).join('; ');return {...s,usesPerTurn:values.usesPerTurn,cost:values.cost!,parts,...(s.killMana!==undefined?{killMana:values.killMana}:{}),...(s.repeatCost?{repeatDiscount:values.repeatDiscount}:{}),...(changed?{modified:true,title:`✧ ${details}`,description:`Стоимость: ${manaCost(values.cost!)}. ${details}.${s.killMana!==undefined?` Мана за уничтожение: ${values.killMana}.`:''}${s.repeatCost?` Скидка за повтор: ${values.repeatDiscount}, минимум 1.`:''} Исходное правило: ${s.description.replace(/один раз за ход/iu,'лимит за ход — '+values.usesPerTurn)}`}:{})};});}
function usageText(text:string,uses=1){
  if(uses===1)return text;
  return text.replace(/Затем сбросьте этот артефакт\.?/iu,'После последнего применения сбросьте этот артефакт.')
    .replace('один раз бесплатно','бесплатно')
    .replace('Бесплатное заклинание (расходуется)','Бесплатное заклинание')
    .replace('Если вы погибаете, то примените "СамоВоскрешение, 1".','При гибели вы автоматически воскресаете с полным здоровьем.');
}

export function effectiveArtifacts(b:ContentBalance,spells=effectiveSpells(b)):ArtifactCard[]{
  return artifactDefs.map(a=>{
    const values=b.artifacts[a.id]!;
    const row=ARTIFACT_ROWS.find(r=>r.id===a.id)!;
    const changed=row.fields.some(f=>values[f.key]!==f.value);
    const card:ArtifactCard={
      ...a,
      ...(values.uses!==undefined?{uses:values.uses}:{}),
      ...(a.face?{face:{...a.face,value:values.faceValue??a.face.value,
        label:values.faceValue===undefined||values.faceValue===a.face.value?a.face.label:a.face.label.replace(/\d+(?!.*\d)/,String(values.faceValue))}}:{}),
      ...(a.amount!==undefined||values.amount!==undefined?{amount:values.amount}:{}),
      ...(a.manaAmount!==undefined?{manaAmount:values.manaAmount}:{}),
      ...(a.secondaryAmount!==undefined?{secondaryAmount:values.secondaryAmount}:{})
    };
    if(changed){
      card.title=a.face?`Грань · ${card.face!.label}`:usageText(a.title,card.uses)+' · баланс';
      const details=row.fields.map(f=>f.key==='uses'?`Всего применений — ${card.uses}`:`${f.label}: ${values[f.key]}`);
      card.description=details.join('; ')+'. Исходная карта: '+usageText(a.description,card.uses);
    }
    if(a.kind==='spell'){
      const variants=spells.filter(s=>s.artifactId===a.id);
      if(variants.some(s=>s.modified)){
        card.description=variants.map(s=>s.description).join('\n');
        card.title='Заклинание · '+variants.map(s=>s.title.replace(/^✧ /,'')).join(' / ');
      }
    }
    return card;
  });
}
