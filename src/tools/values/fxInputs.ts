// 옵션 한 줄의 수치 칸 (C.1003): 카드의 줄과 고르는 창의 3단계가 같이 쓴다. 틀린 글자는 넣지 않고 그 자리에서 알린다.
import type { PatchFx } from '../../config/patch/core';
import { button, el } from '../../ui/bha/dom';
import { fieldError, raceOptions, rangeText, type FxDetail, type FxField } from './fxCatalog';

export interface FxInputs {
  el: HTMLElement;
  /** 지금 칸에 든 틀린 것 ('' = 괜찮음) */
  error(): string;
}

/** 넘기기 쉬운 간격: 1 아래는 0.1, 그 밖은 1 (배율은 0.05) */
const stepOf = (x: FxField, v: number): number => (x.unit === '배' ? 0.05 : !x.int && v < 2 ? 0.1 : 1);

/** onChange(새 줄, 바뀐 칸) — 맞는 값일 때만. onState = 틀림·풀림이 바뀔 때마다 */
export function fxInputs(det: FxDetail, start: PatchFx, opts: { range?: boolean; name: string; onChange(f: PatchFx, key: string): void; onState(): void; onEnter?(): void }): FxInputs {
  let fx = { ...start };
  const bad = new Map<string, string>();
  const root = el('div', 'bha-pt-fxin');
  const put = (key: string, v: number | string): void => {
    fx = { ...fx, [key]: v };
    opts.onChange(fx, key);
  };
  if (det.race) {
    const s = el('select', 'bha-pt-input bha-pt-fxrace');
    s.setAttribute('aria-label', `${opts.name} 종족`);
    for (const r of raceOptions()) {
      const o = el('option', '', r.name);
      o.value = r.id;
      s.append(o);
    }
    s.value = String(fx.race);
    s.onchange = () => { put('race', s.value); opts.onState(); };
    const l = el('label', 'bha-pt-fxf');
    l.append(el('span', 'bha-pt-fxf__name', '종족'), s);
    root.append(l);
  }
  for (const x of det.fields) {
    const box = el('div', 'bha-pt-fxf');
    const t = el('input', 'bha-pt-input bha-pt-fxnum');
    t.type = 'text';
    t.inputMode = 'decimal';
    t.autocomplete = 'off';
    t.dataset.key = x.key;
    t.setAttribute('aria-label', `${opts.name} ${x.label} (${x.unit})`);
    const fill = (): void => { t.value = String(fx[x.key]); };
    const read = (): void => {
      const s = t.value.trim().replace(/,/g, '').replace(/\s*%$/, '');
      const err = /^(\d+\.?\d*|\.\d+)$/.test(s) ? fieldError(x, Number(s)) : '0보다 큰 숫자를 넣어 주세요.';
      if (err) bad.set(x.key, err);
      else {
        bad.delete(x.key);
        put(x.key, Number(s));
      }
      t.setAttribute('aria-invalid', String(!!err));
      opts.onState();
    };
    const nudge = (dir: number): void => {
      const v = fx[x.key] as number;
      const step = stepOf(x, dir < 0 ? v - 1e-9 : v);
      const next = Math.round((v + dir * step) * 1e6) / 1e6;
      if (fieldError(x, next)) return;
      t.value = String(next);
      read();
    };
    t.oninput = read;
    t.onfocus = () => t.select();
    t.onblur = () => { if (bad.delete(x.key)) { fill(); t.setAttribute('aria-invalid', 'false'); opts.onState(); } };
    t.onkeydown = (e) => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); nudge(e.key === 'ArrowUp' ? 1 : -1); }
      else if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); opts.onEnter?.(); }
    };
    fill();
    const minus = button({ label: '−', onClick: () => nudge(-1) });
    const plus = button({ label: '+', onClick: () => nudge(1) });
    minus.setAttribute('aria-label', `${x.label} 줄이기`);
    plus.setAttribute('aria-label', `${x.label} 늘리기`);
    const line = el('span', 'bha-pt-fxf__in');
    line.append(minus, t, plus, el('span', 'bha-pt-fxf__unit', x.unit));
    if (det.fields.length > 1 || opts.range || x.label !== '수치') box.append(el('span', 'bha-pt-fxf__name', x.label));
    box.append(line);
    if (opts.range) box.append(el('small', 'bha-pt-fxf__range', rangeText(det, x)));
    root.append(box);
  }
  return { el: root, error: () => [...bad.values()][0] ?? '' };
}
