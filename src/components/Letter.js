import { loadLetter, saveLetter, resetLetter } from '../core/Storage.js';

/** Carta editable en vivo (se guarda en localStorage). */
export class Letter {
  constructor({ title, body, sign, textarea, editBtn, toast, onInteract }) {
    this.t = title; this.b = body; this.s = sign; this.ta = textarea; this.btn = editBtn; this.toast = toast;
    this.editing = false;
    this.data = loadLetter();
    this.reset = document.createElement('button');
    this.reset.className = 'pill ghost'; this.reset.textContent = '↩︎ Restaurar original'; this.reset.hidden = true;
    editBtn.parentElement.insertBefore(this.reset, editBtn.nextSibling);
    editBtn.addEventListener('click', () => this.toggle());
    this.reset.addEventListener('click', () => { this.data = resetLetter(); this.ta.value = this.data.body; this.render(); this.toast('Carta original restaurada'); });
    [textarea, body].forEach((el) => el.addEventListener('pointerdown', onInteract));
    textarea.addEventListener('focus', onInteract);
    this.render();
  }
  render() {
    this.t.textContent = this.data.title;
    this.b.textContent = this.data.body;
    this.s.textContent = this.data.sign || '';
    this.s.hidden = !this.data.sign;
  }
  toggle() {
    if (!this.editing) {
      this.editing = true;
      this.ta.value = this.data.body; this.ta.hidden = false; this.b.hidden = true;
      this.btn.textContent = '💾 Guardar Carta'; this.reset.hidden = false;
      this.ta.focus();
    } else {
      const body = this.ta.value.trim() || this.data.body;
      this.data = { ...this.data, body };
      const ok = saveLetter(this.data);
      this.editing = false; this.ta.hidden = true; this.b.hidden = false;
      this.btn.textContent = '✏️ Editar Carta'; this.reset.hidden = true;
      this.render();
      this.toast(ok ? '✓ Carta guardada en tu móvil' : 'No se pudo guardar (almacenamiento bloqueado)');
    }
  }
  stopEditing() { if (this.editing) this.toggle(); }
}
