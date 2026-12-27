import * as React from 'react';
import {
  MAX_FACE_WORDS,
  faceNeedsValue,
  faceValueRange,
  formatFaceAction,
  sameWordList,
  validateFaceWords,
  type DiceFace,
  type FaceWordSpec,
} from '@samopalka/shared';

type Props = {
  faces: readonly DiceFace[];
  values: number[];
  defaults: number[];
  onChange: (values: number[]) => void;
  words?: string[][];
  defaultWords?: readonly (readonly string[])[];
  wordRegistry?: readonly FaceWordSpec[];
  onFacesChange?: (values: number[], words: string[][]) => void;
};

function groupWords(registry: readonly FaceWordSpec[]) {
  const groups = new Map<string, FaceWordSpec[]>();
  for (const spec of registry) {
    const list = groups.get(spec.group) ?? [];
    list.push(spec);
    groups.set(spec.group, list);
  }
  return [...groups.entries()];
}

function adjustValueForWords(prevWords: readonly string[], nextWords: readonly string[], prevValue: number): number {
  const { min, max } = faceValueRange(nextWords);
  if (min === 0 && max === 0) return 0;
  if (!Number.isInteger(prevValue)) return Math.max(min, 1);
  if (prevWords.length === 0 && prevValue === 0) return Math.max(min, 1);
  return Math.min(max, Math.max(min, prevValue));
}

export function HeroFaces({
  faces,
  values,
  defaults,
  onChange,
  words,
  defaultWords,
  wordRegistry,
  onFacesChange,
}: Props) {
  const editableWords = Boolean(words && defaultWords && wordRegistry && onFacesChange);
  const grouped = editableWords ? groupWords(wordRegistry!) : [];
  const wordsDirty = Boolean(
    words && defaultWords && words.some((list, idx) => !sameWordList(list, defaultWords[idx]!))
  );
  const valuesDirty = values.some((v, i) => v !== defaults[i]);

  const updateFace = (index: number, nextFaceWords: string[], nextValue?: number) => {
    if (!words || !onFacesChange) return;
    const prevFaceWords = words[index] ?? [];
    const nextAllWords = words.map((list, i) => (i === index ? nextFaceWords : [...list]));
    const nextAllValues = [...values];
    nextAllValues[index] = nextValue ?? adjustValueForWords(prevFaceWords, nextFaceWords, values[index] ?? 0);
    onFacesChange(nextAllValues, nextAllWords);
  };

  return <React.Fragment>
    <h2>Начальные грани кубика</h2>
    <p>{editableWords
      ? 'Расположение граней: 6–5–4 / 3–2–1. Можно менять слова из реестра и числовые значения; пустые и составные грани поддерживаются.'
      : 'Целые числа от 0 до 100. Пустые грани остаются пустыми.'}</p>
    <div className="admin-faces">
      {faces.map((face, index) => {
        const faceNumber = 6 - index;
        const currentWords = words?.[index];
        const isDefaultWords = Boolean(currentWords && defaultWords && sameWordList(currentWords, defaultWords[index]!));
        const action = currentWords
          ? (isDefaultWords ? face.label.replace(/\s*\d+/, '') : formatFaceAction(currentWords))
          : face.label.replace(/\s*\d+/, '');
        const needsValue = currentWords ? faceNeedsValue(currentWords) : face.kind !== 'empty';
        const range = currentWords ? faceValueRange(currentWords) : { min: 0, max: face.kind === 'empty' ? 0 : 100 };
        const faceError = currentWords ? validateFaceWords(currentWords, values[index]) : null;

        return <div className={`admin-field admin-face${faceError ? ' admin-face-invalid' : ''}`} key={index}>
          <div className="admin-face-head">
            <strong>{faceNumber}</strong>
            {editableWords && currentWords && currentWords.length > 0 && <button
              type="button"
              className="admin-face-clear"
              aria-label={`Очистить грань ${faceNumber}`}
              onClick={() => updateFace(index, [], 0)}
            >Пусто</button>}
          </div>
          <span>{action}</span>
          {editableWords && currentWords && <div className="admin-face-words">
            {currentWords.map((word, wordIdx) => (
              <div className="admin-face-word" key={`${word}-${wordIdx}`}>
                <select
                  aria-label={`Грань ${faceNumber}, слово ${wordIdx + 1}`}
                  value={word}
                  onChange={event => {
                    const replacement = event.currentTarget.value;
                    const nextList = [...currentWords];
                    nextList[wordIdx] = replacement;
                    updateFace(index, nextList);
                  }}
                >
                  {grouped.map(([groupName, specs]) => (
                    <optgroup label={groupName} key={groupName}>
                      {specs.map(spec => (
                        <option
                          key={spec.id}
                          value={spec.id}
                          disabled={spec.id !== word && currentWords.includes(spec.id)}
                        >
                          {spec.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <button
                  type="button"
                  className="admin-face-del"
                  aria-label={`Удалить слово ${formatFaceAction([word])} с грани ${faceNumber}`}
                  onClick={() => updateFace(index, currentWords.filter((_, i) => i !== wordIdx))}
                >×</button>
              </div>
            ))}
            {currentWords.length < MAX_FACE_WORDS && (
              <select
                className="admin-face-add"
                aria-label={`Добавить слово на грань ${faceNumber}`}
                value=""
                onChange={event => {
                  const added = event.currentTarget.value;
                  if (!added || currentWords.includes(added)) return;
                  updateFace(index, [...currentWords, added]);
                }}
              >
                <option value="">+ Добавить слово</option>
                {grouped.map(([groupName, specs]) => {
                  const available = specs.filter(spec => !currentWords.includes(spec.id));
                  if (!available.length) return null;
                  return (
                    <optgroup label={groupName} key={groupName}>
                      {available.map(spec => (
                        <option key={spec.id} value={spec.id}>{spec.label}</option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
            )}
          </div>}
          {needsValue ? <input
            aria-label={`Грань ${faceNumber}, ${action}`}
            type="number" min={range.min} max={range.max} step={1} required
            value={Number.isNaN(values[index]) ? '' : values[index]}
            onChange={event => {
              const next = [...values];
              next[index] = event.currentTarget.valueAsNumber;
              if (editableWords && words && onFacesChange) {
                onFacesChange(next, words.map(list => [...list]));
              } else {
                onChange(next);
              }
            }}
          /> : (editableWords && currentWords && currentWords.length > 0 && <small className="admin-face-note">Числовое значение не используется</small>)}
          {faceError && <small className="admin-face-err" role="alert">{faceError}</small>}
        </div>;
      })}
    </div>
    <button
      type="button"
      className="admin-reset"
      disabled={!valuesDirty && !wordsDirty}
      onClick={() => {
        if (editableWords && defaultWords && onFacesChange) {
          onFacesChange([...defaults], defaultWords.map(list => [...list]));
        } else {
          onChange([...defaults]);
        }
      }}
    >Сбросить только грани</button>
  </React.Fragment>;
}
