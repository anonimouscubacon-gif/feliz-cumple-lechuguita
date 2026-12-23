import { Configuration } from '../core/Configuration.js';

/** Modal interactivo del Frasco de Deseos: muestra 1 deseo a la vez con botón "Sacar otro deseo ✨". */
export class Wishes {
  constructor({ textEl, countEl, nextBtn, cardEl, onNext }) {
    this.list = Configuration.wishes;
    this.idx = 0;
    this.textEl = textEl;
    this.countEl = countEl;
    this.cardEl = cardEl;
    this.onNext = onNext;
    nextBtn.addEventListener('click', () => this.next());
    this.render();
  }

  render() {
    this.textEl.textContent = this.list[this.idx];
    this.countEl.textContent = `Deseo ${this.idx + 1} de ${this.list.length}`;
  }

  next() {
    this.idx = (this.idx + 1) % this.list.length;
    if (this.cardEl) {
      this.cardEl.classList.remove('pop');
      void this.cardEl.offsetWidth;
      this.cardEl.classList.add('pop');
    }
    this.render();
    if (this.onNext) this.onNext(this.idx);
  }
}
