import { Configuration } from '../core/Configuration.js';

/** Carta de solo lectura (conserva intacto el texto de Configuration.js). */
export class Letter {
  constructor({ title, body, sign }) {
    this.t = title;
    this.b = body;
    this.s = sign;
    this.render();
  }
  render() {
    const data = Configuration.letter;
    this.t.textContent = data.title;
    this.b.textContent = data.body;
    if (this.s) {
      this.s.textContent = data.sign || '';
      this.s.hidden = !data.sign;
    }
  }
}
