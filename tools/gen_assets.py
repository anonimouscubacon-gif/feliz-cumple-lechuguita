"""Genera texturas PBR, sprites, audio WAV e iconos PWA reales para Mi Cristalito."""
import os, wave, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEX = os.path.join(ROOT, 'public', 'textures')
AUD = os.path.join(ROOT, 'public', 'audio')
IMG = os.path.join(ROOT, 'public', 'images')
for d in (TEX, AUD, IMG):
    os.makedirs(d, exist_ok=True)
rng = np.random.default_rng(7)
FD = 'C:/Windows/Fonts/'


def font(names, size):
    for n in names:
        try:
            return ImageFont.truetype(FD + n, size)
        except OSError:
            pass
    return ImageFont.load_default()


SERIF_B = ['georgiab.ttf', 'timesbd.ttf']
SCRIPT = ['BRUSHSCI.TTF', 'LHANDW.TTF', 'georgiaz.ttf']


def hexc(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def tile_noise(n, sigma):
    a = rng.random((n, n)).astype(np.float32)
    f = np.fft.fft2(a)
    fx = np.fft.fftfreq(n)[:, None]
    fy = np.fft.fftfreq(n)[None, :]
    g = np.exp(-(fx ** 2 + fy ** 2) * (sigma ** 2) * 2 * math.pi ** 2)
    r = np.real(np.fft.ifft2(f * g))
    r -= r.min()
    return r / r.max()


def streak_noise(n, sx, sy):
    a = rng.random((n, n)).astype(np.float32)
    f = np.fft.fft2(a)
    fx = np.fft.fftfreq(n)[:, None]
    fy = np.fft.fftfreq(n)[None, :]
    g = np.exp(-((fx * sy) ** 2 + (fy * sx) ** 2) * 2 * math.pi ** 2)
    r = np.real(np.fft.ifft2(f * g))
    r -= r.min()
    return r / r.max()


def normal_from_height(h, strength):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    nz = np.ones_like(h)
    ln = np.sqrt(gx ** 2 + gy ** 2 + nz ** 2)
    n = np.stack([-gx / ln, gy / ln, nz / ln], -1)
    return Image.fromarray(((n * 0.5 + 0.5) * 255).astype(np.uint8))


def save(im, name, folder=TEX, **kw):
    im.save(os.path.join(folder, name), optimize=True, **kw)


# ---------- terciopelo carmesi ----------
N = 512
fine = tile_noise(N, 0.8)
mid = tile_noise(N, 3)
h = fine * 0.7 + mid * 0.3
base = np.array(hexc('#eb145e'), np.float32)
shade = 0.78 + 0.34 * mid + 0.22 * fine
vel = np.clip(base[None, None, :] * shade[..., None], 0, 255).astype(np.uint8)
save(Image.fromarray(vel), 'velvet_color.png')
save(normal_from_height(h, 2.2), 'velvet_normal.png')

# ---------- oro cepillado ----------
s = streak_noise(N, 40, 0.8)
fine_s = streak_noise(N, 90, 0.6)
hg = s * 0.5 + fine_s * 0.5
c1, c2 = np.array(hexc('#f9dd41'), np.float32), np.array(hexc('#c99a14'), np.float32)
t = (0.25 + 0.75 * hg)[..., None]
gold = np.clip(c2 + (c1 - c2) * t, 0, 255).astype(np.uint8)
save(Image.fromarray(gold), 'gold_color.png')
rough = (70 + 80 * fine_s).astype(np.uint8)
save(Image.fromarray(rough, 'L'), 'gold_roughness.png')
save(normal_from_height(hg, 1.2), 'gold_normal.png')

# ---------- utilidades de dibujo ----------
GOLD = hexc('#f9dd41')
GOLD_T = hexc('#e6c950')


def heart_pts(cx, cy, size, n=80):
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        x = 16 * math.sin(a) ** 3
        y = 13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)
        pts.append((cx + x * size / 17, cy - y * size / 17))
    return pts


def star4(d, cx, cy, r, fill):
    pts = []
    for i in range(8):
        a = math.pi / 4 * i - math.pi / 2
        rr = r if i % 2 == 0 else r * 0.28
        pts.append((cx + math.cos(a) * rr, cy + math.sin(a) * rr))
    d.polygon(pts, fill=fill)


def centered(d, text, f, cx, cy, fill, stroke=0, sfill=None):
    d.text((cx, cy), text, font=f, fill=fill, anchor='mm', stroke_width=stroke, stroke_fill=sfill)


def velvet_bg(w, h, color=None):
    tile = Image.open(os.path.join(TEX, 'velvet_color.png')).convert('RGB')
    im = Image.new('RGB', (w, h))
    for x in range(0, w, N):
        for y in range(0, h, N):
            im.paste(tile, (x, y))
    if color:
        arr = np.asarray(im, np.float32) / 255.0
        lum = arr.mean(-1, keepdims=True) / 0.55
        arr = np.clip(np.array(color, np.float32)[None, None, :] / 255 * lum, 0, 1)
        im = Image.fromarray((arr * 255).astype(np.uint8))
    return im


def gold_line(d, box, width=6):
    d.rectangle(box, outline=GOLD, width=width)


def gift(d, x, y, s, col):
    d.rectangle((x - s, y - s * 0.6, x + s, y + s), fill=col)
    d.rectangle((x - s * 1.1, y - s, x + s * 1.1, y - s * 0.5), fill=col)
    d.rectangle((x - s * 0.15, y - s, x + s * 0.15, y + s), fill=GOLD)
    d.ellipse((x - s * 0.55, y - s * 1.5, x - s * 0.02, y - s * 0.9), outline=GOLD, width=4)
    d.ellipse((x + s * 0.02, y - s * 1.5, x + s * 0.55, y - s * 0.9), outline=GOLD, width=4)


def balloon(d, x, y, s, col):
    d.ellipse((x - s * 0.7, y - s, x + s * 0.7, y + s * 0.8), fill=col)
    d.ellipse((x - s * 0.4, y - s * 0.75, x - s * 0.15, y - s * 0.45), fill=(255, 255, 255))
    d.line((x, y + s * 0.8, x - s * 0.1, y + s * 1.8), fill=(255, 230, 240), width=3)


def ground_tex_fix(im):
    return im


# ---------- panel frontal ----------
W, H = 1024, 480
im = velvet_bg(W, H)
d = ImageDraw.Draw(im)
gold_line(d, (14, 14, W - 14, H - 14), 8)
gold_line(d, (34, 34, W - 34, H - 34), 3)
# banderines
cols = [hexc('#35e0d0'), hexc('#ffd23f'), hexc('#ff8fb8'), hexc('#ffffff')]
n = 18
for i in range(n):
    x0 = 50 + i * (W - 100) / n
    x1 = x0 + (W - 100) / n
    d.polygon([(x0, 46), (x1, 46), ((x0 + x1) / 2, 98)], fill=cols[i % 4])
d.line((50, 46, W - 50, 46), fill=GOLD, width=4)
# cinta dorada
d.rectangle((140, 14, 215, H - 14), fill=GOLD)
d.rectangle((152, 14, 156, H - 14), fill=hexc('#fff3a0'))
# titulos
f1 = font(SCRIPT, 70)
f2 = font(SERIF_B, 66)
centered(d, 'Feliz Cumpleaños', f1, 600, 205, GOLD_T, 2, hexc('#7a5500'))
centered(d, 'Mi Cristalito', f2, 590, 305, (255, 246, 236), 2, hexc('#8a0838'))
d.polygon(heart_pts(900, 318, 40), fill=hexc('#a45cf0'), outline=hexc('#e8d2ff'))
star4(d, 940, 266, 24, hexc('#f4e6ff'))
star4(d, 826, 370, 14, hexc('#f4e6ff'))
star4(d, 380, 395, 12, GOLD)
gift(d, 300, 340, 30, hexc('#35e0d0'))
gift(d, 950, 400, 24, hexc('#ff8fb8'))
balloon(d, 90, 255, 38, hexc('#ff8fb8'))
balloon(d, 120, 330, 30, hexc('#ffd23f'))
# luces/puntos dorados
for x in range(260, W - 90, 46):
    d.ellipse((x - 5, 430 - 5, x + 5, 430 + 5), fill=GOLD)
save(im, 'front_panel.png')

# ---------- interior de la tapa ----------
W, H = 1024, 672
im = velvet_bg(W, H, hexc('#7a0c38'))
d = ImageDraw.Draw(im)
gold_line(d, (16, 16, W - 16, H - 16), 8)
gold_line(d, (40, 40, W - 40, H - 40), 3)
cx, cy = W // 2, H // 2 + 6
d.polygon(heart_pts(cx, cy, 285), fill=GOLD)
d.polygon(heart_pts(cx, cy + 4, 262), fill=hexc('#a0123f'))
d.polygon(heart_pts(cx, cy + 4, 236), outline=hexc('#f3c65a'), fill=hexc('#8a0c3a'))
centered(d, 'Happy Birthday', font(SCRIPT, 50), cx, cy - 70, GOLD_T, 1, hexc('#5a3a00'))
centered(d, 'Mi Cristalito', font(SERIF_B, 44), cx, cy - 4, (255, 240, 244))
centered(d, 'Te Amo', font(SCRIPT, 62), cx, cy + 70, GOLD_T, 1, hexc('#5a3a00'))
d.polygon(heart_pts(cx, cy + 135, 20), fill=hexc('#a45cf0'))
star4(d, cx + 150, cy - 130, 22, hexc('#f4e6ff'))
# iconos decorativos
d.polygon([(80, 120), (100, 90), (120, 115), (140, 90), (160, 120), (160, 138), (80, 138)], fill=GOLD)
gift(d, 130, 210, 22, hexc('#ff8fb8'))
balloon(d, 880, 130, 30, hexc('#ff8fb8'))
balloon(d, 930, 185, 24, hexc('#ffd23f'))
gift(d, 905, 520, 24, hexc('#35e0d0'))
star4(d, 120, 540, 22, GOLD)
save(im, 'lid_interior.png')

# ---------- sprites ----------
S = 256
yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
xn, yn = (xx - S / 2) / (S / 2), (yy - S / 2) / (S / 2)
# corazon luminoso
big = Image.new('L', (S, S), 0)
ImageDraw.Draw(big).polygon(heart_pts(S / 2, S / 2 + 6, S * 0.36), fill=255)
core = np.asarray(big.filter(ImageFilter.GaussianBlur(1.5)), np.float32) / 255
glow = np.asarray(big.filter(ImageFilter.GaussianBlur(16)), np.float32) / 255
a = np.clip(core * 0.95 + glow * 0.9, 0, 1)
rgb = np.stack([np.ones_like(a), 0.35 + 0.5 * core, 0.62 + 0.3 * core], -1)
heart = np.dstack([np.clip(rgb, 0, 1) * 255, a * 255]).astype(np.uint8)
save(Image.fromarray(heart, 'RGBA'), 'heart_glow.png')# destello de estrella
r = np.sqrt(xn ** 2 + yn ** 2) + 1e-4
spike = np.exp(-np.abs(xn) * 22) * np.exp(-np.abs(yn) * 2.2) + np.exp(-np.abs(yn) * 22) * np.exp(-np.abs(xn) * 2.2)
halo = np.exp(-r * r * 14)
a = np.clip(spike * 0.9 + halo * 0.9, 0, 1)
star = np.dstack([np.ones_like(a) * 255, (0.92 * 255) * np.ones_like(a), (0.62 * 255) * np.ones_like(a), a * 255]).astype(np.uint8)
save(Image.fromarray(star, 'RGBA'), 'star_spark.png')
# humo / glow suave
a = np.clip(np.exp(-r * r * 4.5) * (0.8 + 0.2 * tile_noise(S, 6)), 0, 1)
sm = np.dstack([np.ones_like(a) * 235, np.ones_like(a) * 225, np.ones_like(a) * 240, a * 255]).astype(np.uint8)
save(Image.fromarray(sm, 'RGBA'), 'smoke.png')
# llama
a = np.clip(np.exp(-((xn / 0.45) ** 2 + (yn / 0.9 + 0.0) ** 2) * 2.2), 0, 1)
fl = np.dstack([np.ones_like(a) * 255, (150 + 100 * a) , 40 + 160 * a * a, a * 255]).clip(0, 255).astype(np.uint8)
save(Image.fromarray(fl, 'RGBA'), 'flame_glow.png')
# velas rayadas
im = Image.new('RGB', (64, 256), (255, 255, 255))
d = ImageDraw.Draw(im)
pal = [hexc('#ff5c8a'), hexc('#ffffff'), hexc('#35c7e0'), hexc('#ffffff'), hexc('#ffd23f'), hexc('#ffffff')]
for i in range(-8, 40):
    c = pal[i % len(pal)]
    d.polygon([(0, i * 16), (64, i * 16 - 40), (64, i * 16 - 24), (0, i * 16 + 16)], fill=c)
save(im, 'candle_stripes.png')

# ---------- icono / og ----------
def icon(size):
    s = size
    im = Image.new('RGB', (s, s))
    px = np.zeros((s, s, 3), np.float32)
    yy2, xx2 = np.mgrid[0:s, 0:s].astype(np.float32) / s
    d2 = np.sqrt((xx2 - 0.5) ** 2 + (yy2 - 0.35) ** 2)
    c0, c1 = np.array(hexc('#c5007d'), np.float32), np.array(hexc('#080003'), np.float32)
    t = np.clip(d2 * 1.6, 0, 1)[..., None]
    px = c0 + (c1 - c0) * t
    im = Image.fromarray(px.astype(np.uint8))
    dd = ImageDraw.Draw(im, 'RGBA')
    dd.polygon(heart_pts(s / 2, s * 0.52, s * 0.34), fill=hexc('#a45cf0'))
    dd.polygon(heart_pts(s / 2, s * 0.52, s * 0.28), fill=(255, 255, 255, 40))
    star4(dd, s * 0.72, s * 0.28, s * 0.1, hexc('#fff3b0'))
    star4(dd, s * 0.26, s * 0.7, s * 0.055, hexc('#fff3b0'))
    return im

icon(192).save(os.path.join(IMG, 'icon-192.png'), optimize=True)
icon(512).save(os.path.join(IMG, 'icon-512.png'), optimize=True)

# ---------- tarjeta Open Graph (1200x630, WhatsApp / Telegram) ----------
def build_og():
    ow, oh = 1200, 630
    yy3, xx3 = np.mgrid[0:oh, 0:ow].astype(np.float32)
    yn3 = yy3 / oh
    c_top = np.array(hexc('#c5007d'), np.float32)
    c_mid = np.array(hexc('#300025'), np.float32)
    c_bot = np.array(hexc('#080003'), np.float32)
    bg = np.where((yn3 < 0.52)[..., None],
                  c_top + (c_mid - c_top) * (yn3 / 0.52)[..., None],
                  c_mid + (c_bot - c_mid) * ((yn3 - 0.52) / 0.48)[..., None])
    og = Image.fromarray(np.clip(bg, 0, 255).astype(np.uint8))
    od = ImageDraw.Draw(og, 'RGBA')
    # corazones luminosos decorativos de fondo
    for (hx, hy, hs, ha) in [(120, 110, 42, 70), (1080, 120, 48, 80), (160, 510, 36, 65),
                             (1050, 500, 40, 70), (960, 260, 26, 55), (250, 260, 24, 55)]:
        od.polygon(heart_pts(hx, hy, hs), fill=(255, 110, 195, ha), outline=(255, 185, 230, ha + 40))
    # tarjeta interior estilo escenario 3D
    od.rounded_rectangle((70, 52, ow - 70, oh - 52), radius=34, fill=(24, 8, 42, 232), outline=GOLD, width=4)
    od.rounded_rectangle((86, 68, ow - 86, oh - 68), radius=26, outline=(230, 201, 80, 120), width=2)
    # insertar render 3D real si existe en qa/, o emblema de cofre + corazon
    shot_path = os.path.join(ROOT, 'qa', 's-004.8.png')
    left_cx = 280
    if os.path.exists(shot_path):
        sh = Image.open(shot_path).convert('RGB')
        sw, shh = sh.size
        crop = sh.crop((int(sw * 0.04), int(shh * 0.08), int(sw * 0.96), int(shh * 0.54)))
        crop = crop.resize((350, 350), Image.Resampling.LANCZOS)
        mask = Image.new('L', (350, 350), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, 350, 350), radius=26, fill=255)
        og.paste(crop, (left_cx - 175, 140), mask)
        od.rounded_rectangle((left_cx - 175, 140, left_cx + 175, 490), radius=26, outline=GOLD, width=3)
    else:
        od.polygon(heart_pts(left_cx, 315, 155), fill=GOLD)
        od.polygon(heart_pts(left_cx, 319, 138), fill=hexc('#a0123f'))
        od.polygon(heart_pts(left_cx, 319, 108), fill=hexc('#a45cf0'))
    # textos principales a la derecha
    tx = 785
    centered(od, '¡Feliz Cumpleaños!', font(SCRIPT, 56), tx, 185, GOLD_T, 2, hexc('#5a3a00'))
    centered(od, 'Mi Cristalito', font(SERIF_B, 68), tx - 24, 285, (255, 246, 240), 2, hexc('#7a0c38'))
    od.polygon(heart_pts(tx + 245, 288, 32), fill=hexc('#a45cf0'), outline=hexc('#f0dcff'))
    star4(od, tx + 280, 248, 20, hexc('#fff3b0'))
    centered(od, 'Un regalo 3D hecho con amor para ti', font(SERIF_B, 28), tx, 375, (243, 211, 230))
    od.rounded_rectangle((tx - 235, 428, tx + 235, 494), radius=33, fill=hexc('#f5b82e'), outline=hexc('#ffe88a'), width=2)
    centered(od, 'Abrir Regalo con Música', font(SERIF_B, 28), tx, 461, hexc('#3a1200'))
    star4(od, 150, 108, 16, GOLD)
    star4(od, 1055, 520, 18, GOLD)
    og.save(os.path.join(IMG, 'og.jpg'), 'JPEG', quality=88, optimize=True, progressive=True)

build_og()

# ---------- audio: Happy Birthday caja de musica (19.533 s, loop) ----------
SR = 22050
DUR = 19.533
beat = 0.78
total = int(SR * DUR)
buf = np.zeros(total, np.float32)
NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}

def freq(name):
    n = NOTE[name[0]] + 12 * (int(name[1]) - 4) - 9
    return 440.0 * 2 ** (n / 12)

def tone(start, f0, dur, amp, kind='box'):
    i0 = int(start * SR)
    n = int(min(dur, DUR - start) * SR)
    if n <= 0:
        return
    t = np.arange(n) / SR
    if kind == 'box':
        w = (np.sin(2 * np.pi * f0 * t) + 0.45 * np.sin(2 * np.pi * f0 * 2 * t) * np.exp(-t * 6)
             + 0.25 * np.sin(2 * np.pi * f0 * 4.02 * t) * np.exp(-t * 14))
        env = np.exp(-t * 3.2) * np.minimum(1, t * 400)
    else:
        w = np.sin(2 * np.pi * f0 * t) + 0.2 * np.sin(2 * np.pi * f0 * 2 * t)
        env = np.exp(-t * 1.4) * np.minimum(1, t * 60)
    seg = w * env * amp
    buf[i0:i0 + n] += seg[:max(0, min(n, total - i0))]

mel = [
    ('G4', .75), ('G4', .25), ('A4', 1), ('G4', 1), ('C5', 1), ('B4', 2),
    ('G4', .75), ('G4', .25), ('A4', 1), ('G4', 1), ('D5', 1), ('C5', 2),
    ('G4', .75), ('G4', .25), ('G5', 1), ('E5', 1), ('C5', 1), ('B4', .75), ('A4', 1.25),
    ('F5', .75), ('F5', .25), ('E5', 1), ('C5', 1), ('D5', 1), ('C5', 2),
]
tb = 0.0
for name, b in mel:
    tone(tb * beat, freq(name), 2.2, 0.30)
    tb += b
# acompanamiento (arpegios suaves cada 3 tiempos)
chords = ['C3E3G3', 'C3E3G3', 'G2B2D3', 'C3E3G3', 'C3E3G3', 'G2B2D3', 'C3E3G3', 'F3A3C3'][:8]
prog = [('C', 'E', 'G', 3), ('C', 'E', 'G', 3), ('G', 'B', 'D', 3), ('C', 'E', 'G', 3),
        ('C', 'E', 'G', 3), ('G', 'B', 'D', 3), ('C', 'E', 'G', 3), ('F', 'A', 'C', 3)]
for bar in range(8):
    r_, th, fi, o = prog[bar]
    names = [r_ + str(o - 1 if r_ == 'G' else o), th + str(o), fi + str(o + 1 if fi == 'C' else o)]
    for k, nm in enumerate(names):
        tone((bar * 3 + k) * beat, freq(nm), 1.4, 0.13, 'pad')
fade = np.ones(total, np.float32)
nf = int(0.25 * SR)
fade[-nf:] = np.linspace(1, 0, nf)
buf *= fade
buf = buf / max(1e-6, np.abs(buf).max()) * 0.85
pcm = (buf * 32767).astype('<i2')
with wave.open(os.path.join(AUD, 'happy_birthday.wav'), 'wb') as wf:
    wf.setnchannels(1)
    wf.setsampwidth(2)
    wf.setframerate(SR)
    wf.writeframes(pcm.tobytes())
print('ok')


