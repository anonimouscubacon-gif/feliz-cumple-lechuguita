import { Configuration } from '../core/Configuration.js';
import { listPhotos, addPhoto, removePhoto } from '../core/Storage.js';

async function shrink(file, max = 1600) {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86));
    if (bmp.close) bmp.close();
    return blob ? new File([blob], file.name || 'foto.jpg', { type: 'image/jpeg' }) : file;
  } catch { return file; }
}

/** Ruleta Polaroid 3D (CSS 3D) con swipe táctil. Sin fotos => espacios limpios. */
export class Gallery {
  constructor({ ring, caption, input, uploadBtn, toast, onInteract, audio }) {
    this.ring = ring; this.caption = caption; this.input = input; this.toast = toast;
    this.onInteract = onInteract; this.audio = audio;
    this.items = []; this.pos = 0; this.target = 0; this.urls = [];
    this.drag = null; this.raf = 0;
    uploadBtn.addEventListener('click', () => this.input.click());
    input.addEventListener('change', () => this.handleFiles([...input.files]).then(() => { input.value = ''; }));
    const wheel = ring.parentElement;
    wheel.addEventListener('pointerdown', (e) => this.down(e));
    wheel.addEventListener('pointermove', (e) => this.move(e));
    wheel.addEventListener('pointerup', (e) => this.up(e));
    wheel.addEventListener('pointercancel', (e) => this.up(e));
    wheel.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') this.go(1); if (e.key === 'ArrowLeft') this.go(-1); });
  }

  async load() {
    this.urls.forEach((u) => URL.revokeObjectURL(u)); this.urls = [];
    const items = Configuration.photos.map((p) => ({ src: p.src, caption: p.caption || '', fixed: true }));
    const db = await listPhotos();
    db.forEach((p) => {
      const u = URL.createObjectURL(p.blob); this.urls.push(u);
      items.push({ src: u, id: p.id, caption: (p.name || '').replace(/\.[^.]+$/, '') });
    });
    this.items = items;
    this.pos = this.target = Math.min(this.target, Math.max(0, items.length - 1));
    this.build();
  }

  async handleFiles(files) {
    const imgs = files.filter((f) => f.type.startsWith('image/'));
    if (!imgs.length) { this.toast('Elige imágenes (JPG, PNG, HEIC…)'); return; }
    this.toast(`Guardando ${imgs.length} foto${imgs.length > 1 ? 's' : ''}…`);
    let ok = 0;
    for (const f of imgs) { try { await addPhoto(await shrink(f)); ok++; } catch { /* cuota o modo privado */ } }
    await this.load();
    this.target = Math.max(0, this.items.length - 1);
    this.start();
    this.toast(ok ? `✓ ${ok} foto${ok > 1 ? 's' : ''} guardada${ok > 1 ? 's' : ''} en tu móvil` : 'No se pudieron guardar (¿modo privado?)');
  }

  build() {
    this.ring.innerHTML = '';
    this.cards = [];
    const list = this.items.length ? this.items : [{ empty: true }, { empty: true }, { empty: true }];
    list.forEach((it, i) => {
      const card = document.createElement('div');
      card.className = 'polaroid' + (it.empty ? ' empty' : '');
      if (it.empty) {
        card.innerHTML = '<div class="ph"><span class="ph-ico">📷</span><span>Tu foto aquí</span></div><div class="cap">Tu recuerdo</div>';
        card.addEventListener('click', () => { if (Math.abs(this.pos - i) < 0.2) this.input.click(); else { this.target = i; this.start(); } });
      } else {
        const img = new Image(); img.src = it.src; img.alt = it.caption || 'Recuerdo'; img.draggable = false; img.decoding = 'async';
        const ph = document.createElement('div'); ph.className = 'ph'; ph.appendChild(img);
        card.appendChild(ph);
        const cap = document.createElement('div'); cap.className = 'cap'; cap.textContent = it.caption || '♡'; card.appendChild(cap);
        if (it.id != null) {
          const x = document.createElement('button'); x.className = 'del'; x.setAttribute('aria-label', 'Quitar foto'); x.textContent = '✕';
          x.addEventListener('click', async (e) => { e.stopPropagation(); await removePhoto(it.id); await this.load(); this.toast('Foto quitada'); });
          card.appendChild(x);
        }
        card.addEventListener('click', () => { if (Math.abs(this.pos - i) > 0.2) { this.target = i; this.start(); } });
      }
      this.ring.appendChild(card); this.cards.push(card);
    });
    this.count = list.length;
    this.layout();
  }

  layout() {
    const n = this.count;
    this.cards.forEach((c, i) => {
      const d = i - this.pos, a = Math.abs(d);
      c.style.transform = `translate(-50%,-50%) translateX(${d * 92}px) translateZ(${-Math.min(a, 3) * 90}px) rotateY(${Math.max(-1, Math.min(1, -d)) * 40}deg) scale(${1 - Math.min(a, 2) * 0.06})`;
      c.style.opacity = a > 2.4 ? 0 : 1 - a * 0.28;
      c.style.zIndex = 100 - Math.round(a * 10);
      c.style.pointerEvents = a > 2.4 ? 'none' : 'auto';
      c.classList.toggle('center', a < 0.5);
    });
    const idx = Math.round(this.pos);
    const it = this.items[idx];
    this.caption.textContent = it ? (it.caption || `Recuerdo ${idx + 1} de ${n}`) : 'Aún no hay fotos: carga las tuyas con 📷';
  }

  go(k) { this.target = Math.max(0, Math.min(this.count - 1, Math.round(this.target) + k)); this.start(); this.audio && this.audio.sfx('swipe'); }
  start() { cancelAnimationFrame(this.raf); const step = () => { const d = this.target - this.pos; this.pos += d * 0.18; if (Math.abs(d) < 0.003) this.pos = this.target; this.layout(); if (this.pos !== this.target) this.raf = requestAnimationFrame(step); }; step(); }
  down(e) { this.onInteract(); this.drag = { x: e.clientX, p: this.pos, moved: false }; e.currentTarget.setPointerCapture(e.pointerId); cancelAnimationFrame(this.raf); }
  move(e) {
    if (!this.drag) return;
    const dx = e.clientX - this.drag.x;
    if (Math.abs(dx) > 4) this.drag.moved = true;
    this.pos = Math.max(-0.3, Math.min(this.count - 0.7, this.drag.p - dx / 92));
    this.layout();
  }
  up(e) {
    if (!this.drag) return;
    const dx = e.clientX - this.drag.x;
    this.target = Math.max(0, Math.min(this.count - 1, Math.round(this.pos - Math.sign(dx) * (Math.abs(dx) > 30 ? 0.15 : 0))));
    this.drag = null; this.start();
    if (Math.abs(dx) > 30 && this.audio) this.audio.sfx('swipe');
  }
}
