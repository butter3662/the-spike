# 판타지풍 효과음 합성기: 전부 수식으로 직접 만든 소리(외부 음원 없음). 결과 = public/sfx.mp3(모든 소리를 이어 붙인 파일) + public/sfx.json(이름: [시작, 길이])
# 실행: python3 tools/make-sfx.py   (numpy, scipy, ffmpeg 필요)
import numpy as np, json, subprocess, os, sys
from scipy.signal import butter, sosfilt, fftconvolve
SR = 44100; R = np.random.default_rng(7); OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public')
T = lambda d: np.arange(int(d * SR)) / SR
nz = lambda d: R.standard_normal(int(d * SR))
def flt(x, kind, f, o=2): return sosfilt(butter(o, np.clip(np.array(f) / (SR / 2), 1e-4, .99), kind, output='sos'), x)
bp = lambda x, a, b, o=2: flt(x, 'band', [a, b], o); lp = lambda x, f, o=2: flt(x, 'low', f, o); hp = lambda x, f, o=2: flt(x, 'high', f, o)
def env(d, a, k): t = T(d); return np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) * k)
def swell(d, p=.5, sh=2.0): t = T(d) / d; return np.where(t < p, (t / p) ** sh, ((1 - t) / (1 - p)) ** sh)
def add(L, *parts):
    out = np.zeros(int(L * SR))
    for at, g, x in parts:
        i = int(at * SR); n = min(len(x), len(out) - i)
        if n > 0: out[i:i + n] += g * x[:n]
    return out
def modal(d, fs, ks, gs, jit=.004):  # 물체가 울리는 소리(북·금속·돌): 여러 고유 진동수의 합
    t = T(d); return sum(g * np.sin(2 * np.pi * f * (1 + jit * R.uniform(-1, 1)) * t + R.uniform(0, 6)) * np.exp(-k * t) for f, k, g in zip(fs, ks, gs))
def drop(d, f0, f1, k, sp=18): t = T(d); f = f1 + (f0 - f1) * np.exp(-sp * t); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-k * t)  # 묵직한 저음
def sweep(d, fs, q=1.2, src=None):  # 필터가 움직이는 바람 소리. fs = [(시각 비율, 주파수)…]
    x = nz(d) if src is None else src; n = len(x); f = np.interp(np.arange(n) / n, [a for a, _ in fs], [b for _, b in fs])
    g = np.tan(np.pi * np.minimum(f, SR * .45) / SR); k = 1 / q; a = b = 0.0; o = np.empty(n)
    for i in range(n):
        gi = g[i]; h = (x[i] - (k + gi) * a - b) / (1 + gi * (gi + k)); v = a + gi * h; a = v + gi * h; w = b + gi * v; b = w + gi * v; o[i] = v
    return o
sat = lambda x, g=1.5: np.tanh(x * g) / np.tanh(g)
nm = lambda x: x / (np.max(np.abs(x)) + 1e-9)
def bell(d, f, k=4, g=1): return g * modal(d, [f, 2.0 * f, 2.76 * f, 5.4 * f, 8.93 * f], [k, k * 1.4, k * 1.9, k * 3, k * 4.5], [1, .35, .5, .25, .12], .001)
def grains(d, n, lo, hi, gl=.012, p=1.0):  # 부스러기·불씨·물방울
    o = np.zeros(int(d * SR))
    for _ in range(n):
        at = R.random() ** p * (d - gl); i = int(at * SR); x = hp(nz(gl), 500) * np.exp(-T(gl) * 500) if hi < 0 else np.sin(2 * np.pi * R.uniform(lo, hi) * T(gl)) * np.exp(-T(gl) * 300)
        o[i:i + len(x)] += x * R.uniform(.2, 1)
    return o
def crackle(d, n, p=1.0):
    o = np.zeros(int(d * SR) + 900)
    for _ in range(n):
        i = int(R.random() ** p * d * SR); m = int(R.integers(40, 500)); o[i:i + m] += R.standard_normal(m) * np.exp(-np.arange(m) / (m / 5)) * R.uniform(.1, 1) ** 2
    return bp(o[:int(d * SR)], 900, 9000)
def voice(d, f0, f1, forms, growl=28, br=.25):  # 짐승·합창 느낌: 성대 파형 + 포먼트
    t = T(d); f = np.linspace(f0, f1, len(t)) * (1 + .03 * lp(R.standard_normal(len(t)), 12) * 40); ph = np.cumsum(f) / SR; s = 2 * (ph % 1) - 1
    s = s * (1 - .55 * (np.sin(2 * np.pi * growl * t + 2 * np.sin(2 * np.pi * 5 * t)) > 0)) + br * nz(d)[:len(t)]
    return sum(g * bp(s, a * .82, a * 1.2) for a, g in forms)
# 울림: 넓은 석조 홀(초기 반사 + 어두워지는 꼬리), 좌우 다름
def ir(d, k, dark):
    n = int(d * SR); o = []
    for _ in range(2):
        x = R.standard_normal(n) * np.exp(-T(d) * k); y = lp(x, dark) * .8 + hp(x, dark) * np.exp(-T(d) * k * 1.6) * .35
        for _ in range(9): y[int(R.uniform(.008, .07) * SR)] += R.uniform(2, 6) * R.choice([-1, 1])
        o.append(y / np.sqrt(np.sum(y ** 2)))
    return o
HALL = ir(1.9, 3.6, 2600); ROOM = ir(.7, 9, 3800)
S = {}
def put(name, x, wet=.2, vol=.8, hall=True, tail=.9, drive=1.4):
    x = nm(x); low = lp(x, 190); x = x - .35 * low + 1.1 * bp(np.tanh(low * 5) * np.abs(np.tanh(low * 5)) ** .3, 210, 1100)  # 작은 스피커(태블릿·폰)에서도 묵직하게 들리게: 저음을 줄이고 그 배음을 보탬
    x = sat(nm(x), drive); I = HALL if hall else ROOM; L = int((len(x) / SR + tail) * SR); ch = []
    for c in range(2):
        w = fftconvolve(x, I[c])[:L]; y = np.zeros(L); y[:len(x)] = x; w = np.pad(w, (0, L - len(w))); ch.append(y + wet * w)
    y = np.stack(ch); y = hp(y, 28); lv = np.abs(y).max(0); e = np.nonzero(lv > lv.max() * .004)[0][-1] + int(.1 * SR); y = y[:, :min(e, L)]; f = int(.12 * SR); y[:, -f:] *= np.linspace(1, 0, f) ** 1.5
    S[name] = y / np.max(np.abs(y)) * vol
# ---------- 공 ----------
def slap(p): return add(.3, (0, 1, hp(nz(.02), 1800) * env(.02, .0006, 260)), (.001, .9, bp(nz(.07), 500, 2600) * env(.07, .001, 70)), (0, .55, modal(.25, [178, 262, 341, 517, 803], [26, 30, 36, 45, 60], [1, .7, .55, .4, .25])), (0, .5 + .5 * p, drop(.3, 190, 58, 15)))
for i, (nme, p, v) in enumerate([('spike1', .15, .62), ('spike2', .5, .78), ('spike3', 1, .95), ('spike4', 1, .95)]):
    w = sweep(.42, [(0, 2600), (.25, 1500), (1, 300)], 1.1) * env(.42, .02, 8.5)
    x = add(.75, (0, 1, nm(slap(p))), (.012, .16 + .28 * p, nm(w)))
    if p == 1: x += add(.75, (0, .75, drop(.7, 130, 38, 6.5, 11)), (.004, .35, hp(nz(.09), 3200) * env(.09, .001, 45)), (.02, .22, lp(nz(.7), 220) * env(.7, .01, 6) * 4))
    put(nme, x, .12 + .16 * p, v, True, .9, 1.4 + .8 * p)
for nme, p, v in [('serve1', .2, .55), ('serve2', .8, .8)]:
    put(nme, add(.7, (0, 1, nm(slap(p))), (.015, .3 + .2 * p, nm(sweep(.55, [(0, 700), (.3, 1700), (1, 420)], 1.0) * env(.55, .06, 6)))), .2, v)
for i in (1, 2):  # 리시브: 가죽 보호대에 맞는 묵직한 퍽
    put(f'bump{i}', add(.35, (0, 1, lp(nz(.09), 1100 + 150 * i) * env(.09, .002, 48)), (0, .75, modal(.3, [112 + 9 * i, 186, 274, 410], [18, 24, 32, 44], [1, .6, .35, .2])), (.006, .14, bp(nz(.06), 2200, 5000) * env(.06, .004, 70))), .16, .62, False, .5)
    put(f'set{i}', add(.3, (0, .6, bp(nz(.035), 900, 3200) * env(.035, .003, 110)), (.013, .5, bp(nz(.03), 700, 2400) * env(.03, .003, 120)), (0, .5, modal(.16, [250 + 20 * i, 402, 640], [34, 44, 60], [1, .5, .3])), (.01, .12, nm(sweep(.24, [(0, 900), (1, 2400)], 1.4) * swell(.24, .3)))), .16, .45, False, .45)
put('toss', add(.32, (0, .5, lp(nz(.05), 1300) * env(.05, .004, 80)), (.01, .3, nm(sweep(.3, [(0, 500), (1, 1700)], 1.2) * swell(.3, .35)))), .14, .32, False, .4)
# 블로킹: 큰 방패에 막히는 소리
SH = [143, 231, 389, 612, 987, 1493, 2210]
put('soft', add(.6, (0, 1, nm(slap(.3))), (0, .4, modal(.5, SH, [11, 13, 15, 18, 22, 26, 30], [1, .8, .6, .5, .4, .25, .15]))), .22, .72)
put('block', add(1.3, (0, 1, nm(slap(1))), (0, .85, nm(modal(1.2, SH, [4.5, 5, 6, 7, 8.5, 10, 13], [1, .85, .7, .6, .5, .35, .22]))), (0, .9, drop(.9, 120, 36, 5, 10)), (.03, .28, crackle(.5, 60, 1.8))), .32, .95, True, 1.2, 2.2)
for i in (1, 2):  # 바닥: 돌바닥을 때리는 쿵 + 부스러기
    put(f'floor{i}', add(1.0, (0, 1, drop(.9, 128 + 8 * i, 34, 5.6, 13)), (0, .7, lp(nz(.2), 620) * env(.2, .002, 22) * 2.4), (0, .45, bp(nz(.04), 1300, 5200) * env(.04, .0008, 90)), (0, .35, modal(.5, [88, 137, 219, 330], [9, 12, 16, 22], [1, .7, .5, .3])), (.05, .3, crackle(.55, 45, 1.9))), .34, .88, True, 1.2, 2.0)
put('net', add(.6, *[(i * .03 + R.random() * .008, .6 * (1 - i / 10), bp(nz(.06), 380 + 60 * R.random(), 1500) * env(.06, .004, 55)) for i in range(9)], (0, .35, modal(.4, [96, 151, 243], [12, 15, 20], [1, .6, .4]))), .2, .5, False, .5)
put('body', add(.4, (0, 1, lp(nz(.1), 800) * env(.1, .002, 40) * 2), (0, .8, drop(.3, 150, 62, 13)), (.01, .15, crackle(.12, 14))), .16, .66, False, .5)
put('fail', add(.8, (0, 1, lp(nz(.1), 900) * env(.1, .002, 38) * 2), (0, .9, drop(.7, 115, 40, 6, 9)), (.03, .3, modal(.7, [207, 219, 311, 329], [6, 6, 7, 8], [1, .9, .6, .5]))), .3, .72)
for i in (1, 2):  # 슬라이딩: 흙먼지를 가르며 미끄러짐
    put(f'slide{i}', add(.5, (0, .9, nm(sweep(.46, [(0, 700), (.2, 2300 + 200 * i), (1, 500)], .9) * env(.46, .03, 7))), (.02, .4, crackle(.38, 90, 1.4)), (0, .3, lp(nz(.12), 400) * env(.12, .004, 28) * 3)), .12, .42, False, .4)
# ---------- 마법 ----------
def shimmer(d, base, n=16, up=True):
    sc = [1, 1.125, 1.25, 1.5, 1.6875, 2, 2.25, 2.5, 3, 3.375, 4]; o = np.zeros(int((d + 1) * SR))
    for i in range(n):
        at = (i / n) ** .85 * d; u = i / n if up else 1 - i / n; f = base * sc[min(10, int(u * 9 + R.integers(0, 2)))]; x = bell(.9, f, 6, .5 + .5 * R.random()); j = int(at * SR); m = min(len(x), len(o) - j); o[j:j + m] += x[:m]
    return o
choir = lambda d, f: sum(voice(d, f * r * .997, f * r * 1.003, [(620, 1), (1080, .6), (2500, .25)], .01, .12) for r in (1, 1.5, 2.002))
put('skill', add(1.5, (0, .35, nm(sweep(.6, [(0, 250), (.7, 3200), (1, 1500)], 1.4) * swell(.6, .72))), (.05, .55, nm(shimmer(.45, 523, 14))), (.3, .55, nm(choir(1.0, 196) * swell(1.0, .15, 1.2))), (.4, .6, drop(.8, 110, 44, 5, 9))), .42, .72, True, 1.3)
fire = lambda d, a=.05, k=3: nm(lp(nz(d), 480) * env(d, a, k) * 3 + bp(nz(d), 500, 2600) * env(d, a, k * 1.4) * (1 + .5 * lp(R.standard_normal(int(d * SR)), 18) * 30) * .7) + .35 * crackle(d, int(150 * d), 1.2)
put('fire', add(1.3, (0, 1, fire(1.2)), (0, .7, drop(.8, 95, 38, 5, 8)), (0, .3, nm(sweep(.5, [(0, 300), (.3, 1900), (1, 400)], 1) * env(.5, .06, 6)))), .28, .82, True, 1.1, 1.9)
put('helios', add(1.7, (0, .9, nm(slap(1))), (0, 1, drop(1.4, 140, 31, 3.4, 9)), (.02, .95, fire(1.5, .03, 2.6)), (.03, .28, nm(bell(1.4, 784, 3.4) + bell(1.4, 1176, 4)))), .4, 1.0, True, 1.4, 2.6)
put('impact', add(1.9, (0, 1, nm(slap(1))), (0, 1.2, drop(1.8, 165, 27, 2.6, 8)), (.003, .7, hp(nz(.16), 2500) * env(.16, .001, 26)), (.02, .8, lp(nz(1.5), 260) * env(1.5, .02, 2.8) * 5), (.05, .5, voice(1.1, 92, 52, [(330, 1), (760, .7), (1500, .3)], 31) * env(1.1, .05, 3)), (.1, .3, crackle(1.1, 120, 1.7))), .45, 1.0, True, 1.6, 3.2)
put('roar', add(1.5, (0, 1, nm(voice(1.35, 118, 64, [(360, 1), (820, .75), (1650, .4), (2900, .18)], 34, .4) * swell(1.35, .22, 1.1))), (0, .4, lp(nz(1.2), 200) * swell(1.2, .25) * 5)), .4, .85, True, 1.3, 2.2)
put('dragon', add(1.7, (0, .9, nm(slap(1))), (0, .9, drop(1.2, 150, 34, 3.8, 9)), (.02, .75, nm(voice(1.4, 170, 70, [(420, 1), (980, .8), (2100, .45)], 26, .5) * env(1.4, .05, 2.6))), (0, .45, nm(sweep(1.0, [(0, 900), (.25, 3200), (1, 500)], 1.6) * env(1.0, .06, 3.5)))), .42, 1.0, True, 1.4, 2.5)
wind = lambda d, hi, q=1.8: nm(sweep(d, [(0, 350), (.22, hi), (.5, hi * .6), (1, 260)], q) * swell(d, .24, 1.3) + .5 * sweep(d, [(0, 700), (.3, hi * 1.7), (1, 500)], q * 1.6) * swell(d, .3, 1.5))
put('gust', add(.9, (0, 1, wind(.8, 1900)), (.03, .3, hp(nz(.3), 4500) * swell(.3, .3) * .8), (0, .35, drop(.4, 120, 50, 8))), .26, .7)
put('windhit', add(1.2, (0, 1, nm(slap(1))), (.0, .75, wind(1.0, 2700, 2.4)), (0, .7, drop(.8, 140, 40, 6)), (.01, .35, hp(nz(.12), 5000) * env(.12, .002, 34))), .32, .95, True, 1.1, 2.0)
put('typhoon', add(2.0, (0, 1, wind(1.9, 1500, 2.2)), (.1, .6, lp(nz(1.7), 240) * swell(1.7, .3) * 5), (.05, .3, nm(shimmer(.7, 392, 10)))), .4, .85, True, 1.2)
def bolt(d):
    o = np.zeros(int(d * SR))
    for at, g in [(0, 1), (.035, .7), (.07, .85), (.13, .5), (.21, .35)]:
        x = hp(nz(.09), 1400) * env(.09, .0006, 48); i = int(at * SR); o[i:i + len(x)] += g * x
    return o
put('thunder', add(2.4, (0, 1, nm(bolt(.4))), (.01, 1, drop(2.0, 110, 26, 2.2, 7)), (.04, .9, lp(nz(2.2), 170) * env(2.2, .05, 1.9) * (1 + .7 * lp(R.standard_normal(int(2.2 * SR)), 9) * 40) * 5)), .42, .95, True, 1.5, 2.6)
put('water', add(.9, (0, .8, grains(.8, 34, 420, 1500, .035, 1.2)), (0, .5, nm(sweep(.6, [(0, 420), (.4, 1300), (1, 380)], 3) * swell(.6, .3))), (0, .3, nm(bell(.8, 988, 7)))), .4, .6)
put('light', add(1.4, (0, .9, nm(shimmer(.28, 784, 9))), (0, .5, nm(bell(1.3, 1175, 3) + .7 * bell(1.3, 1762, 3.6)))), .45, .55, True, 1.2)
put('heal', add(1.7, (0, .8, nm(shimmer(.75, 440, 16))), (.1, .5, nm(choir(1.4, 220) * swell(1.4, .35, 1.2)))), .45, .55, True, 1.2)
put('dark', add(1.6, (0, .8, nm(voice(1.5, 62, 48, [(210, 1), (480, .6), (1250, .2)], 11, .5) * swell(1.5, .3, 1.3))), (0, .7, drop(1.3, 90, 29, 3, 6)), (.02, .35, nm(sweep(1.2, [(0, 2200), (1, 180)], 2.6) * env(1.2, .02, 3)))), .45, .82, True, 1.3, 2.0)
put('blade', add(.9, (0, .7, hp(nz(.05), 3000) * env(.05, .001, 80)), (0, .6, nm(sweep(.32, [(0, 5200), (1, 900)], 2) * env(.32, .01, 11))), (.01, .4, nm(modal(.8, [1730, 2590, 3380, 4710, 6120], [7, 8, 10, 13, 17], [1, .8, .7, .5, .3])))), .3, .7)
put('explode', add(1.7, (0, 1, drop(1.5, 150, 29, 3, 8)), (0, .9, lp(nz(1.4), 520) * env(1.4, .004, 4.5) * 4), (0, .5, hp(nz(.12), 1500) * env(.12, .001, 30)), (.05, .4, crackle(1.2, 160, 1.6))), .4, 1.0, True, 1.4, 2.8)
# 패링: 1.18초에 칼들이 돌아와 꽂힘(화면 연출과 같은 시각)
ME = [1980, 2860, 3790, 5120, 6890]
steel = lambda d, g=1, s=1: nm(modal(d, [f * s for f in ME], [5, 6, 7.5, 10, 14], [1, .85, .7, .5, .3]) + 1.2 * np.pad(hp(nz(.03), 3500) * env(.03, .0006, 130), (0, int(d * SR) - int(.03 * SR)))) * g
put('parry', add(1.9, (0, 1, steel(1.1)), (.05, .45, steel(.8, 1, 1.19)), (0, .5, drop(.5, 170, 60, 9)), *[(.78 + i / 20 * .38 + R.random() * .008, .1 + .16 * i / 20, steel(.12, 1, R.uniform(.9, 1.5))) for i in range(20)], (1.18, .7, steel(.6, 1, .84)), (1.18, .5, drop(.4, 130, 50, 10))), .35, .85, True, 1.1)
put('tick', bell(.35, 880, 14) + .3 * np.pad(hp(nz(.01), 4000) * env(.01, .0005, 400), (0, int(.35 * SR) - int(.01 * SR))), .3, .45, True, .6)
# 전투 뿔나팔: 경기 시작·끝
def horn(d, f):
    t = T(d); vib = 1 + .006 * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t / .5); fr = f * vib * (1 - .06 * np.exp(-t * 16)); ph = np.cumsum(fr) / SR; s = sum(np.sin(2 * np.pi * k * ph) / k ** (1.05) for k in range(1, 15))
    br = np.minimum(1, t / .13) * np.minimum(1, (d - t) / .22); return (lp(s, 750) * .8 + lp(s, 2600) * br ** 2 * .5 + bp(nz(d), 250, 900) * .1) * br
put('horn', add(1.8, (0, .7, nm(horn(.5, 146.8) + .8 * horn(.5, 220.2))), (.42, 1, nm(horn(1.3, 196) + .8 * horn(1.3, 293.7) + .5 * horn(1.3, 98)))), .5, .75, True, 1.5, 1.8)
if __name__ == '__main__':
    # 맨 앞에 '딱' 표시(0.05초): mp3를 풀 때 기기마다 앞에 붙는 빈 시간이 달라서, 게임이 이 표시를 찾아 시각을 맞춤
    pos = 0.3; m = {}; h = np.zeros((2, int(.3 * SR))); h[:, int(.05 * SR):int(.05 * SR) + 40] = .9; parts = [h]
    for k, y in S.items(): d = y.shape[1] / SR; m[k] = [round(pos, 4), round(d, 3)]; parts += [y, np.zeros((2, int(.06 * SR)))]; pos += d + int(.06 * SR) / SR
    a = np.concatenate(parts, 1).T.astype(np.float32); p = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-b:a', '112k', os.path.join(OUT, 'sfx.mp3')], input=a.tobytes()); assert p.returncode == 0
    json.dump(m, open(os.path.join(OUT, 'sfx.json'), 'w'), separators=(',', ':')); print(len(S), '개', round(pos, 1), '초', os.path.getsize(os.path.join(OUT, 'sfx.mp3')) // 1024, 'KB')
    np.save('/tmp/snd/all.npy', a)
