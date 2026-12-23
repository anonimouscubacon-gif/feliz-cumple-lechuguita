import { CODE_LINES, codeProgress } from '../three/Choreography.js';

function tokens(l) {
  if (l.type === 'sel') return [['sel', l.k], ['pun', l.rest]];
  if (l.type === 'end') return [['pun', l.k]];
  const v = l.v;
  const t = [['prop', l.p], ['pun', ': ']];
  if (/^var\(/.test(v)) t.push(['fn', 'var'], ['pun', '('], ['var', v.slice(4, -1)], ['pun', ')']);
  else if (/^translateX/.test(v)) t.push(['fn', 'translateX'], ['pun', '('], ['num', v.slice(11, -1)], ['pun', ')']);
  else if (/^"/.test(v)) t.push(['str', v]);
  else if (/^\d/.test(v)) t.push(['num', v]);
  else t.push(['kw', v]);
  if (l.type !== 'sel') t.push(['pun', ';']);
  return t;
}

/** Panel Style.css: el texto se escribe según el tiempo de la línea de tiempo. */
export class CodePanel {
  constructor(el) {
    this.el = el;
    this.lines = CODE_LINES.map((l) => ({ tok: tokens(l), el: null }));
    this.last = -1;
    el.innerHTML = '';
    this.lines.forEach((l, i) => {
      const row = document.createElement('div');
      row.className = 'ln';
      row.innerHTML = `<span class="no">${i + 1}</span><span class="tx"></span>`;
      el.appendChild(row);
      l.el = row.querySelector('.tx');
      l.len = l.tok.reduce((n, [, s]) => n + s.length, 0);
    });
  }
  update(t) {
    const p = codeProgress(t);
    const key = Math.floor(p * 40);
    if (key === this.last) return;
    this.last = key;
    this.lines.forEach((l, i) => {
      const f = Math.min(1, Math.max(0, p - i));
      let n = Math.floor(f * l.len);
      let html = '';
      for (const [cls, s] of l.tok) {
        if (n <= 0) break;
        const part = s.slice(0, n); n -= s.length;
        html += `<span class="${cls}">${part.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span>`;
      }
      const active = f > 0 && f < 1;
      l.el.innerHTML = html + (active ? '<i class="caret"></i>' : '');
    });
  }
}
