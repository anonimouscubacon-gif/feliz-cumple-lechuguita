"""Genera texturas PBR en WebP optimizado, audio WAV, iconos PWA y tarjeta OG en Morado Real + Dorado para Lechuguita."""
import os, glob, wave, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEX = os.path.join(ROOT, 'public', 'textures')
AUD = os.path.join(ROOT, 'public', 'audio')
IMG = os.path.join(ROOT, 'public', 'images')
for d in (TEX, AUD, IMG):
    os.makedirs(d, exist_ok=True)

# Limpiar PNG antiguos en textures/ para publicar solo WebP ligeros
for old_png in glob.glob(os.path.join(TEX, '*.png')):
    os.remove(old_png)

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
    return r / max(1e-6, float(r.max()))


def streak_noise(n, sx, sy):
    a = rng.random((n, n)).astype(np.float32)
    f = np.fft.fft2(a)
    fx = np.fft.fftfreq(n)[:, None]
    fy = np.fft.fftfreq(n)[None, :]
    g = np.exp(-((fx * sy) ** 2 + (fy * sx) ** 2) * 2 * math.pi ** 2)
    r = np.real(np.fft.ifft2(f * g))
    r -= r.min()
    return r / max(1e-6, float(r.max()))


def normal_from_height(h, strength):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    nz = np.ones_like(h)
    ln = np.sqrt(gx ** 2 + gy ** 2 + nz ** 2)
    n = np.stack([-gx / ln, gy / ln, nz / ln], -1)
    return Image.fromarray(((n * 0.5 + 0.5) * 255).astype(np.uint8))


def save_webp(im, name, quality=88, lossless=False):
    im.save(os.path.join(TEX, name), 'WEBP', quality=quality, lossless=lossless, method=6)


# ---------- terciopelo morado real (512x512 PBR: color, normal, roughness) ----------
N = 512
fine = tile_noise(N, 0.85)
mid = tile_noise(N, 3.2)
swirl = tile_noise(N, 9.0)
h = fine * 0.62 + mid * 0.28 + swirl * 0.10
c_hi = np.array(hexc('#6a1b9a'), np.float32)
c_lo = np.array(hexc('#460d6e'), np.float32)
blend = np.clip(0.22 + 0.52 * mid + 0.34 * fine, 0, 1)[..., None]
vel_arr = np.clip(c_lo + (c_hi - c_lo) * blend, 0, 255).astype(np.uint8)
vel_img = Image.fromarray(vel_arr)
save_webp(vel_img, 'velvet_color.webp', quality=90)
save_webp(normal_from_height(h, 2.4), 'velvet_normal.webp', quality=90)
vel_rough = np.clip(175 + 65 * (1.0 - fine * 0.7 - swirl * 0.3), 0, 255).astype(np.uint8)
save_webp(Image.fromarray(vel_rough, 'L'), 'velvet_roughness.webp', quality=88)

# ---------- oro cepillado (512x512 PBR: color, roughness, normal) ----------
s = streak_noise(N, 42, 0.8)
fine_s = streak_noise(N, 95, 0.6)
hg = s * 0.5 + fine_s * 0.5
c1, c2 = np.array(hexc('#f9dd41'), np.float32), np.array(hexc('#c99a14'), np.float32)
t = (0.28 + 0.72 * hg)[..., None]
gold = np.clip(c2 + (c1 - c2) * t, 0, 255).astype(np.uint8)
save_webp(Image.fromarray(gold), 'gold_color.webp', quality=90)
rough = (62 + 84 * fine_s).astype(np.uint8)
save_webp(Image.fromarray(rough, 'L'), 'gold_roughness.webp', quality=88)
save_webp(normal_from_height(hg, 1.35), 'gold_normal.webp', quality=90)

# ---------- relieve sutil de crema batida (256x256 bumpMap) ----------
NC = 256
cb = tile_noise(NC, 2.2) * 0.45 + streak_noise(NC, 18, 2.4) * 0.55
save_webp(Image.fromarray((cb * 255).astype(np.uint8), 'L'), 'cream_bump.webp', quality=88)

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


def velvet_panel_bg(w, h, center_hex, edge_hex):
    im = Image.new('RGB', (w, h))
    for x in range(0, w, N):
        for y in range(0, h, N):
            im.paste(vel_img, (x, y))
    arr = np.asarray(im, np.float32) / 255.0
    lum = arr.mean(-1, keepdims=True) / max(1e-4, float(arr.mean()))
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    nx = (xx - w * 0.5) / (w * 0.5)
    ny = (yy - h * 0.5) / (h * 0.5)
    vig = np.clip(np.sqrt(nx * nx * 0.85 + ny * ny * 1.05), 0, 1)[..., None] ** 1.35
    cc = np.array(hexc(center_hex), np.float32)[None, None, :] / 255.0
    ce = np.array(hexc(edge_hex), np.float32)[None, None, :] / 255.0
    base = cc * (1.0 - vig) + ce * vig
    out = np.clip(base * (0.76 + 0.30 * lum), 0, 1)
    return Image.fromarray((out * 255).astype(np.uint8))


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
    d.line((x, y + s * 0.8, x - s * 0.1, y + s * 1.8), fill=(245, 232, 255), width=3)


# ---------- panel frontal (1024x480 <= 1024x512, morado real #6a1b9a -> viñeta #2a0845) ----------
W, H = 1024, 480
im = velvet_panel_bg(W, H, '#6a1b9a', '#2a0845')
d = ImageDraw.Draw(im)
gold_line(d, (14, 14, W - 14, H - 14), 8)
gold_line(d, (34, 34, W - 34, H - 34), 3)
cols = [hexc('#c77dff'), hexc('#ffd23f'), hexc('#9d4edd'), hexc('#fff8f0')]
n = 18
for i in range(n):
    x0 = 50 + i * (W - 100) / n
    x1 = x0 + (W - 100) / n
    d.polygon([(x0, 46), (x1, 46), ((x0 + x1) / 2, 98)], fill=cols[i % 4])
d.line((50, 46, W - 50, 46), fill=GOLD, width=4)
# cinta dorada
d.rectangle((140, 14, 215, H - 14), fill=GOLD)
d.rectangle((152, 14, 156, H - 14), fill=hexc('#fff3a0'))
# titulos intactos
f1 = font(SCRIPT, 70)
f2 = font(SERIF_B, 66)
centered(d, 'Feliz Cumpleaños', f1, 600, 205, GOLD_T, 2, hexc('#3b1f00'))
centered(d, 'Lechuguita', f2, 590, 305, (255, 248, 255), 3, hexc('#2a0845'))
d.polygon(heart_pts(900, 318, 40), fill=hexc('#b565f2'), outline=hexc('#f3e5ff'))
star4(d, 940, 266, 24, hexc('#fff3b0'))
star4(d, 826, 370, 14, hexc('#f4e6ff'))
star4(d, 380, 395, 12, GOLD)
gift(d, 300, 340, 30, hexc('#b565f2'))
gift(d, 950, 400, 24, hexc('#ce93d8'))
balloon(d, 90, 255, 38, hexc('#ce93d8'))
balloon(d, 120, 330, 30, hexc('#ffd23f'))
for x in range(260, W - 90, 46):
    d.ellipse((x - 5, 430 - 5, x + 5, 430 + 5), fill=GOLD)
save_webp(im, 'front_panel.webp', quality=92)

# ---------- interior de la tapa (1024x512, morado ciruela #3b0a5e) ----------
W, H = 1024, 512
im = velvet_panel_bg(W, H, '#3b0a5e', '#1e0433')
d = ImageDraw.Draw(im)
gold_line(d, (14, 14, W - 14, H - 14), 7)
gold_line(d, (34, 34, W - 34, H - 34), 3)
cx, cy = W // 2, H // 2 + 4
d.polygon(heart_pts(cx, cy, 224), fill=GOLD)
d.polygon(heart_pts(cx, cy + 3, 205), fill=hexc('#511281'))
d.polygon(heart_pts(cx, cy + 3, 185), outline=hexc('#f3c65a'), fill=hexc('#3b0a5e'))
centered(d, 'Happy Birthday', font(SCRIPT, 44), cx, cy - 56, GOLD_T, 1, hexc('#3b2200'))
centered(d, 'Lechuguita', font(SERIF_B, 38), cx, cy - 4, (255, 244, 255))
centered(d, 'Con Cariño', font(SCRIPT, 42), cx, cy + 52, GOLD_T, 1, hexc('#3b2200'))
d.polygon(heart_pts(cx, cy + 104, 17), fill=hexc('#c77dff'))
star4(d, cx + 120, cy - 100, 18, hexc('#fff3b0'))
# corona, regalos, globos y estrella intactos
d.polygon([(80, 102), (100, 74), (120, 96), (140, 74), (160, 102), (160, 118), (80, 118)], fill=GOLD)
gift(d, 130, 178, 20, hexc('#c77dff'))
balloon(d, 880, 108, 26, hexc('#ce93d8'))
balloon(d, 930, 155, 21, hexc('#ffd23f'))
gift(d, 905, 405, 21, hexc('#9d4edd'))
star4(d, 120, 415, 20, GOLD)
save_webp(im, 'lid_interior.webp', quality=92)

# ---------- sprites (256x256 WebP con canal alfa) ----------
S = 256
yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
xn, yn = (xx - S / 2) / (S / 2), (yy - S / 2) / (S / 2)
# corazon luminoso morado/lila
big = Image.new('L', (S, S), 0)
ImageDraw.Draw(big).polygon(heart_pts(S / 2, S / 2 + 6, S * 0.36), fill=255)
core = np.asarray(big.filter(ImageFilter.GaussianBlur(1.5)), np.float32) / 255
glow = np.asarray(big.filter(ImageFilter.GaussianBlur(16)), np.float32) / 255
a = np.clip(core * 0.95 + glow * 0.9, 0, 1)
rgb = np.stack([0.72 + 0.25 * core, 0.34 + 0.48 * core, np.ones_like(a)], -1)
heart = np.dstack([np.clip(rgb, 0, 1) * 255, a * 255]).astype(np.uint8)
save_webp(Image.fromarray(heart, 'RGBA'), 'heart_glow.webp', quality=90)

# destello de estrella dorada
r = np.sqrt(xn ** 2 + yn ** 2) + 1e-4
spike = np.exp(-np.abs(xn) * 22) * np.exp(-np.abs(yn) * 2.2) + np.exp(-np.abs(yn) * 22) * np.exp(-np.abs(xn) * 2.2)
halo = np.exp(-r * r * 14)
a = np.clip(spike * 0.9 + halo * 0.9, 0, 1)
star = np.dstack([np.ones_like(a) * 255, (0.92 * 255) * np.ones_like(a), (0.62 * 255) * np.ones_like(a), a * 255]).astype(np.uint8)
save_webp(Image.fromarray(star, 'RGBA'), 'star_spark.webp', quality=90)

# humo / glow suave
a = np.clip(np.exp(-r * r * 4.5) * (0.8 + 0.2 * tile_noise(S, 6)), 0, 1)
sm = np.dstack([np.ones_like(a) * 238, np.ones_like(a) * 228, np.ones_like(a) * 248, a * 255]).astype(np.uint8)
save_webp(Image.fromarray(sm, 'RGBA'), 'smoke.webp', quality=88)

# llama (intacta)
a = np.clip(np.exp(-((xn / 0.45) ** 2 + (yn / 0.9) ** 2) * 2.2), 0, 1)
fl = np.dstack([np.ones_like(a) * 255, (150 + 100 * a), 40 + 160 * a * a, a * 255]).clip(0, 255).astype(np.uint8)
save_webp(Image.fromarray(fl, 'RGBA'), 'flame_glow.webp', quality=90)

# velas rayadas (intactas)
im = Image.new('RGB', (64, 256), (255, 255, 255))
d = ImageDraw.Draw(im)
pal = [hexc('#ff5c8a'), hexc('#ffffff'), hexc('#35c7e0'), hexc('#ffffff'), hexc('#ffd23f'), hexc('#ffffff')]
for i in range(-8, 40):
    c = pal[i % len(pal)]
    d.polygon([(0, i * 16), (64, i * 16 - 40), (64, i * 16 - 24), (0, i * 16 + 16)], fill=c)
save_webp(im, 'candle_stripes.webp', quality=92)


# ---------- iconos PWA (morado real + dorado) ----------
def icon(size):
    s = size
    yy2, xx2 = np.mgrid[0:s, 0:s].astype(np.float32) / s
    d2 = np.sqrt((xx2 - 0.5) ** 2 + (yy2 - 0.35) ** 2)
    c0, c1 = np.array(hexc('#9b26d6'), np.float32), np.array(hexc('#08000d'), np.float32)
    t2 = np.clip(d2 * 1.55, 0, 1)[..., None]
    px = c0 + (c1 - c0) * t2
    im2 = Image.fromarray(px.astype(np.uint8))
    dd = ImageDraw.Draw(im2, 'RGBA')
    dd.polygon(heart_pts(s / 2, s * 0.52, s * 0.35), fill=GOLD)
    dd.polygon(heart_pts(s / 2, s * 0.525, s * 0.31), fill=hexc('#7b1fa2'))
    dd.polygon(heart_pts(s / 2, s * 0.525, s * 0.25), fill=(210, 140, 255, 95))
    star4(dd, s * 0.73, s * 0.27, s * 0.1, hexc('#fff3b0'))
    star4(dd, s * 0.25, s * 0.71, s * 0.055, hexc('#fff3b0'))
    return im2


icon(192).save(os.path.join(IMG, 'icon-192.png'), optimize=True)
icon(512).save(os.path.join(IMG, 'icon-512.png'), optimize=True)


# ---------- tarjeta Open Graph (1200x630, Morado Real + Dorado) ----------
def build_og():
    ow, oh = 1200, 630
    yy3, xx3 = np.mgrid[0:oh, 0:ow].astype(np.float32)
    yn3 = yy3 / oh
    c_top = np.array(hexc('#9b26d6'), np.float32)
    c_mid = np.array(hexc('#26043d'), np.float32)
    c_bot = np.array(hexc('#08000d'), np.float32)
    bg = np.where((yn3 < 0.52)[..., None],
                  c_top + (c_mid - c_top) * (yn3 / 0.52)[..., None],
                  c_mid + (c_bot - c_mid) * ((yn3 - 0.52) / 0.48)[..., None])
    og = Image.fromarray(np.clip(bg, 0, 255).astype(np.uint8))
    od = ImageDraw.Draw(og, 'RGBA')
    for (hx, hy, hs, ha) in [(120, 110, 42, 75), (1080, 120, 48, 85), (160, 510, 36, 70),
                             (1050, 500, 40, 75), (960, 260, 26, 60), (250, 260, 24, 60)]:
        od.polygon(heart_pts(hx, hy, hs), fill=(195, 110, 255, ha), outline=(235, 195, 255, ha + 40))
    od.rounded_rectangle((70, 52, ow - 70, oh - 52), radius=34, fill=(19, 6, 38, 236), outline=GOLD, width=4)
    od.rounded_rectangle((86, 68, ow - 86, oh - 68), radius=26, outline=(230, 201, 80, 125), width=2)
    shot_path = os.path.join(ROOT, 'qa', 'p-open.png')
    left_cx = 280
    if os.path.exists(shot_path):
        sh = Image.open(shot_path).convert('RGB')
        sw, shh = sh.size
        crop = sh.crop((int(sw * 0.03), int(shh * 0.12), int(sw * 0.97), int(shh * 0.80)))
        crop = crop.resize((350, 350), Image.Resampling.LANCZOS)
        mask = Image.new('L', (350, 350), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, 350, 350), radius=26, fill=255)
        og.paste(crop, (left_cx - 175, 140), mask)
        od.rounded_rectangle((left_cx - 175, 140, left_cx + 175, 490), radius=26, outline=GOLD, width=3)
    else:
        od.polygon(heart_pts(left_cx, 315, 155), fill=GOLD)
        od.polygon(heart_pts(left_cx, 319, 138), fill=hexc('#5b148a'))
        od.polygon(heart_pts(left_cx, 319, 108), fill=hexc('#b565f2'))
    tx = 785
    centered(od, '¡Feliz Cumpleaños!', font(SCRIPT, 56), tx, 185, GOLD_T, 2, hexc('#4a2c00'))
    centered(od, 'Lechuguita', font(SERIF_B, 68), tx - 24, 285, (255, 246, 255), 2, hexc('#3b0a5e'))
    od.polygon(heart_pts(tx + 215, 288, 32), fill=hexc('#b565f2'), outline=hexc('#f3e5ff'))
    star4(od, tx + 250, 248, 20, hexc('#fff3b0'))
    centered(od, 'Un regalo 3D especial hecho para ti', font(SERIF_B, 27), tx, 375, (232, 208, 250))
    od.rounded_rectangle((tx - 235, 428, tx + 235, 494), radius=33, fill=hexc('#f5b82e'), outline=hexc('#ffe88a'), width=2)
    centered(od, 'Abrir Regalo con Música', font(SERIF_B, 28), tx, 461, hexc('#2a0845'))
    star4(od, 150, 108, 16, GOLD)
    star4(od, 1055, 520, 18, GOLD)
    og.save(os.path.join(IMG, 'og.jpg'), 'JPEG', quality=88, optimize=True, progressive=True)


build_og()

# ---------- audio WAV (solo regenerar si no existe para ahorrar tiempo, identico PCM 16-bit 19.533s) ----------
wav_path = os.path.join(AUD, 'happy_birthday.wav')
if not os.path.exists(wav_path):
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
    with wave.open(wav_path, 'wb') as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())
print('ok')
