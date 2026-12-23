# 효과음 합성기(짧고 깔끔한 타격음): 전부 수식으로 직접 만든 소리(외부 음원 없음). 결과 = public/sfx.mp3(모든 소리를 이어 붙인 파일) + public/sfx.json(이름: [시작, 길이])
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
# 울림: 작은 방(좌우 다름)
def ir(d, k, dark):
    n = int(d * SR); o = []
    for _ in range(2):
        x = R.standard_normal(n) * np.exp(-T(d) * k); y = lp(x, dark) * .8 + hp(x, dark) * np.exp(-T(d) * k * 1.6) * .35
        for _ in range(9): y[int(R.uniform(.008, .07) * SR)] += R.uniform(2, 6) * R.choice([-1, 1])
        o.append(y / np.sqrt(np.sum(y ** 2)))
    return o
ROOM = ir(.35, 16, 4500)
S = {}
def put(name, x, vol=.6, wet=.05, cut=.3):  # 짧고 마른 소리: 아주 작은 방 울림만 살짝, cut초에서 끝
    x = nm(x); L = int(cut * SR); ch = []
    for c in range(2):
        y = np.zeros(L); n = min(L, len(x)); y[:n] = x[:n]; w = fftconvolve(x, ROOM[c])[:L]; y[:len(w)] += wet * w; ch.append(y)
    y = hp(np.stack(ch), 70); f = int(min(.06, cut * .35) * SR); y[:, -f:] *= np.linspace(1, 0, f) ** 1.5
    S[name] = y / np.max(np.abs(y)) * vol
click = lambda d, lo, k: hp(nz(d), lo) * env(d, .0004, k)
# ---------- 공: 가죽 공의 "팡" = 아주 짧은 딱 + 가운데 음역 몸통(살짝 내려감) ----------
def pang(f, k, br, d=.2):
    t = T(d); fr = f * (1 + .55 * np.exp(-t * 90)); body = np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-k * t)
    return add(d, (0, br, nm(click(.012, 2200, 420))), (0, .8, nm(bp(nz(.05), 700, 3200) * env(.05, .0006, 105))), (0, .75, body), (0, .3, modal(d, [f * 1.83, f * 2.71], [k * 1.5, k * 2.2], [1, .6])))
for nme, f, k, br, v, cut in [('spike1', 250, 38, .4, .42, .2), ('spike2', 285, 34, .7, .56, .22), ('spike3', 320, 28, 1.1, .74, .26), ('spike4', 335, 29, 1.15, .74, .26), ('serve1', 255, 36, .4, .4, .2), ('serve2', 300, 31, .9, .62, .24)]:
    x = pang(f, k, br)
    if f >= 320: x = add(.26, (0, 1, x), (0, .4, drop(.14, 170, 85, 26)), (.012, .1, nm(sweep(.2, [(0, 2600), (1, 900)], 1.1) * env(.2, .01, 17))))
    put(nme, x, v, .05, cut)
for i in (1, 2):
    put(f'bump{i}', add(.16, (0, .8, nm(lp(nz(.035), 1500) * env(.035, .001, 110))), (0, .8, modal(.15, [188 + 12 * i, 301, 452], [36, 44, 58], [1, .5, .3]))), .4, .04, .16)
    put(f'set{i}', add(.1, (0, .5, nm(bp(nz(.018), 1100, 3600) * env(.018, .001, 230))), (0, .6, modal(.09, [395 + 25 * i, 640], [62, 80], [1, .45]))), .26, .04, .1)
put('toss', add(.1, (0, .5, nm(lp(nz(.02), 1700) * env(.02, .002, 190))), (0, .4, modal(.08, [340], [65], [1]))), .17, .03, .1)
put('soft', add(.2, (0, 1, pang(365, 42, .6)), (.016, .5, pang(330, 50, .3))), .5, .05, .18)
put('block', add(.3, (0, 1, pang(300, 30, 1)), (.012, .7, pang(262, 32, .6)), (0, .5, drop(.2, 180, 80, 20))), .7, .06, .28)
for i in (1, 2): put(f'floor{i}', add(.24, (0, .8, modal(.22, [142 + 8 * i, 236, 388], [24, 32, 46], [1, .6, .35])), (0, .5, nm(bp(nz(.03), 500, 2600) * env(.03, .0008, 130)))), .5, .07, .24)
put('net', add(.28, *[(q * .022, .6 * (1 - q / 8), nm(bp(nz(.03), 900, 3400) * env(.03, .003, 100))) for q in range(7)]), .22, .03, .26)
put('body', add(.16, (0, .9, nm(lp(nz(.04), 1000) * env(.04, .001, 95))), (0, .7, modal(.14, [165, 262], [38, 50], [1, .5]))), .4, .04, .15)
put('fail', add(.22, (0, 1, nm(lp(nz(.04), 1100) * env(.04, .001, 90))), (0, .8, drop(.2, 330, 165, 20, 14))), .42, .05, .22)
# ---------- 능력: 가볍게 0.3~0.5초 ----------
def notes(fs, gap, d, k=11): return add(d, *[(q * gap, 1, modal(d - q * gap, [f, 2 * f, 3.01 * f], [k, k * 1.7, k * 2.6], [1, .25, .1])) for q, f in enumerate(fs)])
W = lambda d, a, b, c, q=1.3: nm(sweep(d, [(0, a), (.35, b), (1, c)], q) * swell(d, .3, 1.4))
put('skill', notes([784, 1175], .06, .42), .26, .06, .42)
put('light', notes([1319, 1760], .05, .38, 13), .22, .06, .38)
put('heal', notes([659, 880, 1109], .06, .46), .22, .06, .46)
put('dark', add(.4, (0, 1, drop(.38, 420, 150, 9, 9)), (0, .25, W(.36, 1500, 700, 300))), .24, .05, .38)
put('water', add(.3, (0, 1, drop(.12, 420, 980, 24, 26)), (.07, .7, drop(.12, 560, 1250, 28, 26))), .24, .06, .28)
put('gust', W(.3, 700, 3000, 900), .24, .02, .3)
put('typhoon', W(.6, 500, 2300, 600), .3, .03, .6)

put('fire', add(.4, (0, 1, nm(bp(nz(.38), 350, 2200) * env(.38, .02, 10))), (0, .3, crackle(.3, 26, 1.2))), .28, .03, .38)
put('helios', add(.4, (0, 1, pang(310, 26, 1.2)), (0, .5, drop(.2, 190, 85, 16)), (.005, .35, nm(bp(nz(.34), 400, 2600) * env(.34, .01, 11)))), .78, .05, .36)
put('dragon', add(.4, (0, 1, pang(330, 27, 1.2)), (0, .45, drop(.2, 200, 90, 17)), (.005, .35, W(.34, 1200, 3600, 700, 2))), .78, .05, .36)
put('impact', add(.5, (0, 1, pang(290, 20, 1.3)), (0, .8, drop(.36, 210, 72, 10)), (.004, .35, nm(bp(nz(.4), 300, 2000) * env(.4, .004, 9)))), .88, .07, .48)
put('explode', add(.45, (0, .8, pang(280, 24, 1.1)), (0, .7, drop(.3, 200, 75, 12)), (0, .5, nm(lp(nz(.36), 1500) * env(.36, .003, 12)))), .76, .06, .4)
put('roar', nm(voice(.5, 150, 95, [(420, 1), (950, .7), (1900, .3)], 30, .3) * swell(.5, .2, 1.1)), .32, .04, .5)
put('thunder', add(.6, (0, 1, nm(click(.06, 1500, 75))), (.03, .7, nm(click(.06, 1200, 70))), (.02, .7, nm(lp(nz(.55), 420) * env(.55, .01, 7)))), .62, .05, .55)
put('blade', add(.28, (0, .8, W(.16, 5200, 3600, 1500, 1.8)), (.01, .3, modal(.24, [2590, 3880], [22, 28], [1, .6]))), .28, .03, .26)
ME = [2380, 3370, 4810, 6250]
steel = lambda d, sc=1, k=13: nm(modal(d, [f * sc for f in ME], [k, k * 1.2, k * 1.5, k * 2], [1, .8, .6, .4]) + .8 * np.pad(click(.01, 4000, 420), (0, int(d * SR) - int(.01 * SR))))
put('parry', add(1.5, (0, 1, steel(.34)), *[(.78 + q / 18 * .38, .1 + .1 * q / 18, steel(.05, R.uniform(.9, 1.4), 60)) for q in range(18)], (1.18, .5, steel(.26, .85))), .5, .05, 1.45)
put('tick', modal(.09, [1050, 2100], [48, 70], [1, .3]), .3, .02, .09)
if __name__ == '__main__':
    # 맨 앞에 '딱' 표시(0.05초): mp3를 풀 때 기기마다 앞에 붙는 빈 시간이 달라서, 게임이 이 표시를 찾아 시각을 맞춤
    pos = 0.3; m = {}; h = np.zeros((2, int(.3 * SR))); h[:, int(.05 * SR):int(.05 * SR) + 40] = .9; parts = [h]
    for k, y in S.items(): d = y.shape[1] / SR; m[k] = [round(pos, 4), round(d, 3)]; parts += [y, np.zeros((2, int(.06 * SR)))]; pos += d + int(.06 * SR) / SR
    a = np.concatenate(parts, 1).T.astype(np.float32); p = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-b:a', '160k', os.path.join(OUT, 'sfx.mp3')], input=a.tobytes()); assert p.returncode == 0
    json.dump(m, open(os.path.join(OUT, 'sfx.json'), 'w'), separators=(',', ':')); print(len(S), '개', round(pos, 1), '초', os.path.getsize(os.path.join(OUT, 'sfx.mp3')) // 1024, 'KB')
    np.save('/tmp/snd/all.npy', a)
