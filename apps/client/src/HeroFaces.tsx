import * as React from 'react';
import type { DiceFace } from '@samopalka/shared';

type Props = {
  faces: readonly DiceFace[];
  values: number[];
  defaults: number[];
  onChange: (values: number[]) => void;
};

export function HeroFaces({faces, values, defaults, onChange}: Props) {
  return <React.Fragment>
    <h2>Начальные грани кубика</h2>
    <p>Целые числа от 0 до 100. Пустые грани остаются пустыми.</p>
    <div className="admin-faces">
      {faces.map((face, index) => {
        const action = face.label.replace(/\s*\d+/, '');
        return <div className="admin-field admin-face" key={index}>
          <strong>{6 - index}</strong>
          <span>{action}</span>
          {face.kind !== 'empty' && <input
            aria-label={`Грань ${6 - index}, ${action}`}
            type="number" min={0} max={100} step={1} required
            value={Number.isNaN(values[index]) ? '' : values[index]}
            onChange={event => {
              const next = [...values];
              next[index] = event.currentTarget.valueAsNumber;
              onChange(next);
            }}
          />}
        </div>;
      })}
    </div>
    <button type="button" className="admin-reset" disabled={values.every((v,i) => v === defaults[i])}
      onClick={() => onChange([...defaults])}>Сбросить только грани</button>
  </React.Fragment>;
}
