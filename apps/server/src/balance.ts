import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';
import {
  HEROES, HERO_DICE, FACE_WORD_REGISTRY,
  defaultHeroFaceWords, faceValueRange, formatFaceLabel, inferFaceKind, sameWordList, validateFaceWords,
  type HeroId, type DiceFace
} from '@samopalka/shared';
import { FOES, type FoeDefinition } from './foes.js';
import { armorFor, printedFoeAction } from './effectRules.js';
import { ARTIFACTS_C, ARTIFACTS_D, ARTIFACTS_F } from './artifacts.js';
import { WORD_ROWS, CONTENT_ROWS, defaultContent, type ContentBalance } from './balanceContent.js';

export type AbilityKey = 'armor'|'dodge'|'sturdy'|'leech'|'plague'|'deathStrike'|'growth'|'decay'|'dying'|'absorption';
export type HeroBalance = { hp:number; maxMana:number; faces:number[]; faceWords?:string[][] };
export type FoeBalance = { hp:number; strength:number|null; abilities:Partial<Record<AbilityKey,number>> };
export type Balance = { revision:number; heroes:Record<string,HeroBalance>; foes:Record<string,FoeBalance> } & ContentBalance;
export class BalanceError extends Error {}
export class BalanceConflict extends BalanceError {}
export const ABILITY_LABELS:Record<AbilityKey,string> = {absorption:'Адсорбер: прибавка за заклинание',armor:'Броня: снижение урона',dodge:'СамоУворот: количество',sturdy:'Прочность: предел урона',leech:'Пиявка: бонус за недостающее HP',plague:'Чума: потеря максимального HP',deathStrike:'Посмертный удар и яд',growth:'Рост: прибавка за применение',decay:'Гниение: потеря за применение',dying:'Издыхание: множитель урона'};
function abilities(def:FoeDefinition):FoeBalance['abilities'] {
  const out:FoeBalance['abilities']={}; const desc=def.description; const action=printedFoeAction(def);
  if(desc.includes('Броня:'))out.armor=armorFor(def);
  if(def.name==='Тень')out.dodge=1;
  if(desc.includes('Прочность:'))out.sturdy=1;
  if(desc.includes('Пиявка:'))out.leech=1;
  if(def.name==='Прокаженный')out.plague=1;
  if(def.name==='Гнилец')out.deathStrike=1;
  if(action.growth)out.growth=1;
  if(action.decay)out.decay=1;
  if(def.name==='Сфинкс')out.absorption=1;
  if(action.dying)out.dying=2;
  return out;
}
export function defaultBalance():Balance {
  return {...defaultContent(),revision:0,heroes:Object.fromEntries(HEROES.map(h=>[h.id,{hp:h.hp,maxMana:3,faces:HERO_DICE[h.id].map(f=>f.value)}])),foes:Object.fromEntries(FOES.map(f=>[f.id,{hp:f.hp,strength:printedFoeAction(f).strike?printedFoeAction(f).amount:null,abilities:abilities(f)}]))};
}
function object(v:unknown,label:string):Record<string,unknown>{if(!v||typeof v!=='object'||Array.isArray(v))throw new BalanceError(`${label}: ожидается объект.`);return v as Record<string,unknown>;}
function exact(v:Record<string,unknown>,expected:string[],label:string){const keys=Object.keys(v);if(keys.length!==expected.length||expected.some(k=>!Object.hasOwn(v,k)))throw new BalanceError(`${label}: неизвестные или отсутствующие поля.`);}
function integer(v:unknown,min:number,max:number,label:string):number {if(typeof v!=='number'||!Number.isInteger(v)||v<min||v>max)throw new BalanceError(`${label}: целое число от ${min} до ${max}.`);return v;}
export function validateBalance(input:unknown):Balance {
  const d=defaultBalance(),root=object(input,'Баланс');exact(root,['revision','heroes','foes','artifacts','spells','effects'],'Баланс');
  const revision=integer(root.revision,0,Number.MAX_SAFE_INTEGER-1,'Ревизия');
  const heroes=object(root.heroes,'Герои'),foes=object(root.foes,'Противники');exact(heroes,Object.keys(d.heroes),'Герои');exact(foes,Object.keys(d.foes),'Противники');
  for(const h of HEROES){
    const row=object(heroes[h.id],h.name);
    const hasWords=Object.hasOwn(row,'faceWords');
    exact(row,hasWords?['hp','maxMana','faces','faceWords']:['hp','maxMana','faces'],h.name);
    if(!Array.isArray(row.faces)||row.faces.length!==6)throw new BalanceError(`${h.name}: нужны шесть граней.`);
    const defaultWords=defaultHeroFaceWords(h.id);
    let wordsByFace:string[][]=defaultWords;
    if(hasWords){
      if(!Array.isArray(row.faceWords)||row.faceWords.length!==6)throw new BalanceError(`${h.name}: нужны слова для шести граней.`);
      wordsByFace=row.faceWords.map((entry,i)=>{
        if(!Array.isArray(entry)||entry.some(w=>typeof w!=='string'))throw new BalanceError(`${h.name}, грань ${6-i}: ожидается список слов.`);
        return [...entry];
      });
    }
    const faceValues=row.faces;
    const validatedFaces=wordsByFace.map((words,i)=>{
      const label=`${h.name}, грань ${6-i}`;
      const wordError=validateFaceWords(words);
      if(wordError)throw new BalanceError(`${label}: ${wordError}`);
      const {min,max}=faceValueRange(words);
      return integer(faceValues[i],min,max,label);
    });
    const wordsChanged=wordsByFace.some((words,i)=>!sameWordList(words,defaultWords[i]!));
    d.heroes[h.id]={
      hp:integer(row.hp,1,500,h.name+' HP'),
      maxMana:integer(row.maxMana,0,100,h.name+' мана'),
      faces:validatedFaces,
      ...(wordsChanged?{faceWords:wordsByFace}:{})
    };
  }
  for(const f of FOES){const row=object(foes[f.id],f.name),base=d.foes[f.id]!;exact(row,['hp','strength','abilities'],f.name);const values=object(row.abilities,f.name+' способности');exact(values,Object.keys(base.abilities),f.name+' способности');const result:FoeBalance['abilities']={};for(const k of Object.keys(base.abilities) as AbilityKey[]) result[k]=integer(values[k],k==='dying'?1:0,k==='dying'?10:100,`${f.name}: ${ABILITY_LABELS[k]}`);if(base.strength===null&&row.strength!==null)throw new BalanceError(`${f.name}: нет числовой атакующей грани.`);d.foes[f.id]={hp:integer(row.hp,1,500,f.name+' HP'),strength:base.strength===null?null:integer(row.strength,0,100,f.name+' сила'),abilities:result};}
  for(const key of ['artifacts','spells','effects'] as const){
    const rows=object(root[key],key);exact(rows,Object.keys(d[key]),key);
    for(const spec of CONTENT_ROWS[key]){const row=object(rows[spec.id],spec.name);exact(row,spec.fields.map(f=>f.key),spec.name);for(const f of spec.fields)d[key][spec.id]![f.key]=integer(row[f.key],f.min,f.max,`${spec.name}: ${f.label}`);}
  }
  return {...d,revision};
}
export function heroFaces(balance:Balance,id:HeroId):DiceFace[]{
  const hero=balance.heroes[id]!;
  const defaults=defaultHeroFaceWords(id);
  return HERO_DICE[id].map((f,i)=>{
    const value=hero.faces[i]!;
    const words=hero.faceWords?.[i];
    if(!words||sameWordList(words,defaults[i]!)){
      return {...f,value,label:value===f.value?f.label:f.label.replace(/\d+(?!.*\d)/,String(value))};
    }
    if(words.length===0)return {kind:'empty',value:0,label:'Пусто'};
    return {kind:inferFaceKind(words),value,label:formatFaceLabel(words,value),words:[...words]};
  });
}
export function effectiveFoes(balance:Balance):FoeDefinition[]{return FOES.map(f=>{const b=balance.foes[f.id]!,a=b.abilities;let description=f.description;
  if(b.strength!==null)description=description.replace(/^\s*"[^"]+"/,m=>m.replace(/\d+(?!.*\d)/,String(b.strength)));
  if(a.absorption!==undefined)description=description.replace(/Адсорбер: \+\d+/,`Адсорбер: +${a.absorption}`);
  if(a.armor!==undefined)description=description.replace(/(Броня:\s*Получает на\s*)\d+/,(_,p)=>p+a.armor);
  if(a.dodge!==undefined)description=description.replace(/(СамоУворот,\s*)\d+/g,(_,p)=>p+a.dodge);
  if(a.sturdy!==undefined)description=description.replace(/(снимает ему\s*)\d+/,(_,p)=>p+a.sturdy);
  if(a.leech!==undefined)description=description.replace(/(Пиявка:\s*\+)\d+/,(_,p)=>p+a.leech);
  if(a.plague!==undefined)description=description.replace(/(Чума:\s*-)\d+/,(_,p)=>p+a.plague);
  if(a.deathStrike!==undefined)description=description.replace(/(После смерти:[^\n]*,\s*)\d+/,(_,p)=>p+a.deathStrike);
  return {...f,hp:b.hp,description,abilities:{...a}};
});}
export function balanceCatalogue(){return {heroes:HEROES.map(h=>({...h,faces:HERO_DICE[h.id],defaultWords:defaultHeroFaceWords(h.id)})),foes:FOES,abilityLabels:ABILITY_LABELS,content:CONTENT_ROWS,faceWords:FACE_WORD_REGISTRY,defaults:defaultBalance()};}
// Only disk files with a recognized old schema are migrated. PUT requests remain strict.
const ARTIFACTS_B_IDS = ['artifact-v4-029','artifact-v4-059','artifact-v4-096','artifact-v4-128','artifact-v4-165','artifact-v4-269'];
export function loadBalance(input:unknown):Balance {
  let root=object(input,'Баланс');
  // Only upgrade a complete legacy roster without face arrays. Partial data stays invalid.
  const heroes=object(root.heroes,'Герои');
  if(Object.keys(heroes).length===HEROES.length && HEROES.every(h=>!Object.hasOwn(object(heroes[h.id],h.name),'faces'))){
    root={...root,heroes:Object.fromEntries(HEROES.map(h=>[h.id,{
      ...object(heroes[h.id],h.name),faces:HERO_DICE[h.id].map(f=>f.value)
    }]))};
  }
  // Disk files can contain any subset of the 4.6B settings.
  const foes=object(root.foes,'Противники');
  const sphinx=object(foes.foe_24,'Сфинкс');
  const traits=object(sphinx.abilities,'Сфинкс');
  if(!Object.hasOwn(traits,'absorption')){
    root={...root,foes:{...foes,foe_24:{...sphinx,abilities:{...traits,absorption:1}}}};
  }
  if(Object.keys(root).length===3&&['revision','heroes','foes'].every(k=>Object.hasOwn(root,k)))return validateBalance({...defaultContent(),...root});
  const effects={...object(root.effects,'Эффекты')};
  for(const spec of WORD_ROWS){
    const row=Object.hasOwn(effects,spec.id)?object(effects[spec.id],spec.name):{};
    const defaults=Object.fromEntries(spec.fields.map(f=>[f.key,f.value]));
    effects[spec.id]={...defaults,...row};
  }
  // Historical counts were used as a boolean, even in otherwise current files.
  const spells=object(root.spells,'Заклинания');
  const immortal=object(spells['spell-spellcard-305'],'Бессмертие');
  const enabled=integer(immortal.part0,0,100,'Бессмертие')===0?0:1;
  root={...root,effects,spells:{...spells,'spell-spellcard-305':{...immortal,part0:enabled}}};
  // Recognize exact 3.4.5 (157 cards) and B (163 cards) disk schemas.
  // Fill only the known additions; reject arbitrary missing/extra rows and invalid values.
  if(Object.hasOwn(root,'artifacts')){
    // Pre-4.6 files have no usage fields anywhere. Never repair a partially
    // written new schema, or add missing rows outside the known migrations.
    const catalogs=['artifacts','spells'] as const;
    const hasLimits=catalogs.some(key=>Object.values(object(root[key],key)).some(entry=>{
      const row=object(entry,key);
      return Object.hasOwn(row,'uses')||Object.hasOwn(row,'usesPerTurn');
    }));
    if(!hasLimits){
      for(const key of catalogs){
        const rows={...object(root[key],key)};
        const limit=key==='artifacts'?'uses':'usesPerTurn';
        for(const spec of CONTENT_ROWS[key]){
          const field=spec.fields.find(f=>f.key===limit);
          if(field&&Object.hasOwn(rows,spec.id))rows[spec.id]={...object(rows[spec.id],spec.name),[limit]:field.value};
        }
        root={...root,[key]:rows};
      }
    }
    const rows=object(root.artifacts,'artifacts');
    const defaults=defaultContent().artifacts;
    const cIds=ARTIFACTS_C.map(c=>c.id);
    const dIds=ARTIFACTS_D.map(c=>c.id);
    const fIds=ARTIFACTS_F.map(c=>c.id);
    for(const missingIds of [fIds.filter(id=>id!=='artifact-v4-227'),fIds,[...dIds,...fIds],[...cIds,...dIds,...fIds],[...ARTIFACTS_B_IDS,...cIds,...dIds,...fIds]]){
      const previousIds=Object.keys(defaults).filter(id=>!missingIds.includes(id));
      if(Object.keys(rows).length===previousIds.length&&previousIds.every(id=>Object.hasOwn(rows,id))){
        const additions=Object.fromEntries(missingIds.map(id=>[id,defaults[id]]));
        return validateBalance({...root,artifacts:{...rows,...additions}});
      }
    }
  }
  return validateBalance(root);
}
export class BalanceStore {
  private current:Balance;
  constructor(private readonly file:string){this.current=existsSync(file)?loadBalance(JSON.parse(readFileSync(file,'utf8'))):defaultBalance();}
  snapshot():Balance{return structuredClone(this.current);}
  save(input:unknown):Balance {
    const value=validateBalance(input);if(value.revision!==this.current.revision)throw new BalanceConflict('Баланс уже изменён. Обновите страницу перед сохранением.');
    value.revision++;mkdirSync(dirname(this.file),{recursive:true,mode:0o700});
    if(existsSync(this.file))this.atomic(this.file+'.bak',readFileSync(this.file,'utf8'));
    this.atomic(this.file,JSON.stringify(value,null,2)+'\n');this.current=value;return this.snapshot();
  }
  private atomic(file:string,content:string){const tmp=file+'.'+randomUUID()+'.tmp';try{writeFileSync(tmp,content,{mode:0o600,flag:'wx',flush:true});renameSync(tmp,file);}finally{if(existsSync(tmp))unlinkSync(tmp);}}
}
