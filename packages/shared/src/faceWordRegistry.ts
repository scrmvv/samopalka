import type { DiceFace, HeroId } from './index.js';

export const MAX_FACE_WORDS = 6;

export type FaceWordCategory = 'target' | 'targetEffect' | 'self' | 'mass' | 'range' | 'power' | 'special';

export type FaceWordSpec = {
  id: string;
  label: string;
  category: FaceWordCategory;
  group: string;
  usesValue: boolean;
};

export const FACE_WORD_REGISTRY: readonly FaceWordSpec[] = [
  // Целевые действия (hasSelectedWord)
  { id: 'удар', label: 'Удар', category: 'target', group: 'Действие по цели', usesValue: true },
  { id: 'щит', label: 'Щит', category: 'target', group: 'Действие по цели', usesValue: true },
  { id: 'лечение', label: 'Лечение', category: 'target', group: 'Действие по цели', usesValue: true },
  { id: 'уворот', label: 'Уворот', category: 'target', group: 'Действие по цели', usesValue: true },
  { id: 'усиление', label: 'Усиление', category: 'target', group: 'Действие по цели', usesValue: true },
  { id: 'регенерация', label: 'Регенерация', category: 'target', group: 'Действие по цели', usesValue: true },
  { id: 'казнь', label: 'Казнь', category: 'target', group: 'Действие по цели', usesValue: true },
  { id: 'очищение', label: 'Очищение', category: 'target', group: 'Действие по цели', usesValue: true },
  { id: 'воскрешение', label: 'Воскрешение', category: 'target', group: 'Действие по цели', usesValue: true },
  { id: 'оглушение', label: 'Оглушение', category: 'target', group: 'Действие по цели', usesValue: false },
  { id: 'бессмертие', label: 'Бессмертие', category: 'target', group: 'Действие по цели', usesValue: false },
  { id: 'насмешка', label: 'Насмешка', category: 'target', group: 'Действие по цели', usesValue: false },

  // Дополнительные эффекты по цели
  { id: 'яд', label: 'Яд', category: 'targetEffect', group: 'Эффект по цели', usesValue: true },
  { id: 'слабость', label: 'Слабость', category: 'targetEffect', group: 'Эффект по цели', usesValue: true },

  // Свои действия (и двойное слово Жир)
  { id: 'мана', label: 'Мана', category: 'self', group: 'Своё действие', usesValue: true },
  { id: 'самолечение', label: 'Самолечение', category: 'self', group: 'Своё действие', usesValue: true },
  { id: 'самощит', label: 'Самощит', category: 'self', group: 'Своё действие', usesValue: true },
  { id: 'самоуворот', label: 'Самоуворот', category: 'self', group: 'Своё действие', usesValue: true },
  { id: 'жир', label: 'Жир', category: 'self', group: 'Своё действие', usesValue: true },
  { id: 'боль', label: 'Боль', category: 'self', group: 'Своё действие', usesValue: true },
  { id: 'смерть', label: 'Смерть', category: 'self', group: 'Своё действие', usesValue: false },

  // Массовые цели
  { id: 'все', label: 'Все', category: 'mass', group: 'Массовая цель', usesValue: false },
  { id: 'все герои', label: 'Все герои', category: 'mass', group: 'Массовая цель', usesValue: false },
  { id: 'все монстры', label: 'Все монстры', category: 'mass', group: 'Массовая цель', usesValue: false },
  { id: 'все раненые', label: 'Все раненые', category: 'mass', group: 'Массовая цель', usesValue: false },

  // Дальность и охват
  { id: 'дальность', label: 'Дальность', category: 'range', group: 'Дальность и охват', usesValue: false },
  { id: 'тяжесть', label: 'Тяжесть', category: 'range', group: 'Дальность и охват', usesValue: false },
  { id: 'разброс', label: 'Разброс', category: 'range', group: 'Дальность и охват', usesValue: false },

  // Модификаторы силы
  { id: 'сталь', label: 'Сталь', category: 'power', group: 'Модификатор силы', usesValue: false },
  { id: 'энергия', label: 'Энергия', category: 'power', group: 'Модификатор силы', usesValue: false },
  { id: 'скорбь', label: 'Скорбь', category: 'power', group: 'Модификатор силы', usesValue: false },
  { id: 'кровожадность', label: 'Кровожадность', category: 'power', group: 'Модификатор силы', usesValue: false },
  { id: 'издыхание', label: 'Издыхание', category: 'power', group: 'Модификатор силы', usesValue: false },
  { id: 'милость', label: 'Милость', category: 'power', group: 'Модификатор силы', usesValue: false },
  { id: 'упреждение', label: 'Упреждение', category: 'power', group: 'Модификатор силы', usesValue: false },
  { id: 'эго', label: 'Эго', category: 'power', group: 'Модификатор силы', usesValue: false },

  // Особые свойства
  { id: 'рост', label: 'Рост', category: 'special', group: 'Особое свойство', usesValue: false },
  { id: 'гниение', label: 'Гниение', category: 'special', group: 'Особое свойство', usesValue: false },
  { id: 'финт', label: 'Финт', category: 'special', group: 'Особое свойство', usesValue: false },
  { id: 'буйство', label: 'Буйство', category: 'special', group: 'Особое свойство', usesValue: false },
  { id: 'перезарядка', label: 'Перезарядка', category: 'special', group: 'Особое свойство', usesValue: false },
];

export const FACE_WORD_BY_ID: ReadonlyMap<string, FaceWordSpec> = new Map(
  FACE_WORD_REGISTRY.map(spec => [spec.id, spec])
);

const SELECTED_WORDS = new Set(FACE_WORD_REGISTRY.filter(w => w.category === 'target').map(w => w.id));
const TARGET_EFFECT_WORDS = new Set(FACE_WORD_REGISTRY.filter(w => w.category === 'targetEffect').map(w => w.id));
const MASS_WORDS = new Set(FACE_WORD_REGISTRY.filter(w => w.category === 'mass').map(w => w.id));
const SELF_INCLUDING_MASS = new Set(['все', 'все герои', 'все раненые']);
const NUMERIC_MODIFIERS = new Set([
  'сталь', 'энергия', 'скорбь', 'кровожадность',
  'издыхание', 'милость', 'упреждение', 'эго',
  'рост', 'гниение',
]);
const NON_SELF_SELECTED = new Set(['удар', 'оглушение', 'казнь', 'насмешка', 'воскрешение']);

export const HERO_DEFAULT_FACE_WORDS: Record<HeroId, readonly (readonly string[])[]> = {
  warrior: [['лечение'], ['щит'], ['удар'], ['удар'], [], []],
  berserker: [['самоуворот'], ['удар'], ['удар'], ['удар'], [], []],
  knight: [['самощит', 'насмешка'], ['самощит', 'насмешка'], ['щит'], ['щит'], ['удар'], []],
  healer: [['мана'], ['мана'], ['лечение'], ['лечение'], ['удар'], []],
  adept: [['мана'], ['мана'], ['мана'], ['мана'], [], []],
  archer: [['лечение'], ['удар', 'дальность'], ['удар', 'дальность'], ['удар', 'дальность'], [], []],
};

export function defaultHeroFaceWords(heroId: HeroId): string[][] {
  return HERO_DEFAULT_FACE_WORDS[heroId].map(face => [...face]);
}

export function sameWordList(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((word, idx) => word === b[idx]);
}

export function faceNeedsValue(words: readonly string[]): boolean {
  return words.some(w => FACE_WORD_BY_ID.get(w)?.usesValue === true);
}

export function faceValueRange(words: readonly string[]): { min: number; max: number } {
  if (!faceNeedsValue(words)) return { min: 0, max: 0 };
  if (words.includes('воскрешение')) return { min: 1, max: 6 };
  return { min: 0, max: 100 };
}

export function inferFaceKind(words: readonly string[]): DiceFace['kind'] {
  if (words.length === 0) return 'empty';
  if (words.includes('удар')) return 'strike';
  if (words.includes('щит')) return 'shield';
  if (words.includes('лечение')) return 'heal';
  if (words.length === 1 && words[0] === 'мана') return 'mana';
  return 'special';
}

export function formatFaceAction(words: readonly string[]): string {
  if (words.length === 0) return 'Пусто';
  return words.map(w => FACE_WORD_BY_ID.get(w)?.label ?? (w[0] ? w[0].toLocaleUpperCase('ru-RU') + w.slice(1) : w)).join(', ');
}

export function formatFaceLabel(words: readonly string[], value: number): string {
  if (words.length === 0) return 'Пусто';
  const action = formatFaceAction(words);
  return faceNeedsValue(words) ? `${action}, ${value}` : action;
}

export function validateFaceWords(words: readonly string[], value?: number): string | null {
  if (words.length === 0) {
    if (value !== undefined && (!Number.isInteger(value) || value !== 0)) {
      return 'Пустая грань должна иметь значение 0.';
    }
    return null;
  }
  if (words.length > MAX_FACE_WORDS) {
    return `На одной грани может быть не более ${MAX_FACE_WORDS} слов.`;
  }

  const seen = new Set<string>();
  for (const w of words) {
    const spec = FACE_WORD_BY_ID.get(w);
    if (!spec) return `Неизвестное игровое слово: «${w}».`;
    if (seen.has(w)) return `Слово «${spec.label}» указано повторно.`;
    seen.add(w);
  }

  const hasSelected = words.some(w => SELECTED_WORDS.has(w));
  const hasTargetEffect = words.some(w => TARGET_EFFECT_WORDS.has(w));
  const hasSelf = words.some(w => FACE_WORD_BY_ID.get(w)?.category === 'self');
  if (!hasSelected && !hasTargetEffect && !hasSelf) {
    return 'Добавьте хотя бы одно основное действие или эффект.';
  }

  const massWords = words.filter(w => MASS_WORDS.has(w));
  if (massWords.length > 1) {
    return 'На грани может быть только одно массовое слово.';
  }
  const hasMass = massWords.length === 1;

  if (seen.has('воскрешение')) {
    if (hasMass) return 'Воскрешение нельзя сочетать с массовыми словами.';
    const hasOtherTarget = words.some(w => w !== 'воскрешение' && (SELECTED_WORDS.has(w) || TARGET_EFFECT_WORDS.has(w) || w === 'жир'));
    if (hasOtherTarget) return 'Воскрешение нельзя сочетать с другими действиями по цели.';
    if (words.some(w => ['дальность', 'тяжесть', 'разброс', 'буйство', 'милость', 'упреждение', 'эго'].includes(w))) {
      return 'Воскрешение не сочетается с Дальностью, Тяжестью, Разбросом, Буйством, Милостью, Упреждением и Эго.';
    }
  }

  if (hasMass) {
    const hasTargetable = hasSelected || hasTargetEffect || seen.has('жир');
    if (!hasTargetable) {
      return 'Массовое слово требует действие или эффект по цели.';
    }
    if (seen.has('дальность') || seen.has('тяжесть') || seen.has('разброс')) {
      return 'Дальность, Тяжесть и Разброс не сочетаются с массовыми словами.';
    }
  }

  if (hasTargetEffect && !hasSelected && !hasMass) {
    return 'Яд и Слабость требуют целевое действие или массовую цель.';
  }

  if ((seen.has('дальность') || seen.has('тяжесть') || seen.has('разброс')) && (!hasSelected || hasMass)) {
    return 'Дальность, Тяжесть и Разброс требуют целевое действие.';
  }
  if (seen.has('дальность') && seen.has('тяжесть')) {
    return 'Дальность и Тяжесть взаимно отменяют друг друга.';
  }
  if (seen.has('насмешка') && (seen.has('дальность') || seen.has('тяжесть'))) {
    return 'Насмешка уже действует на любого доступного монстра без Дальности и Тяжести.';
  }

  if (seen.has('буйство') && !seen.has('удар') && !seen.has('казнь')) {
    return 'Буйство требует Удар или Казнь.';
  }

  const numeric = faceNeedsValue(words);
  if (!numeric && words.some(w => NUMERIC_MODIFIERS.has(w))) {
    return 'Числовые модификаторы требуют слово с числовым значением.';
  }

  if (seen.has('эго')) {
    const selfMass = hasMass && SELF_INCLUDING_MASS.has(massWords[0]!);
    const selfSingle = !hasMass && hasSelected && !words.some(w => NON_SELF_SELECTED.has(w));
    if (!selfMass && !selfSingle) {
      return 'Эго требует возможность выбрать целью самого себя.';
    }
  }

  if (value !== undefined) {
    const { min, max } = faceValueRange(words);
    if (!Number.isInteger(value) || value < min || value > max) {
      return min === max
        ? `Для этой грани значение должно быть ${min}.`
        : `Значение должно быть целым числом от ${min} до ${max}.`;
    }
  }

  return null;
}
