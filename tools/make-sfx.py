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
# 공·바닥·네트 소리는 client.js의 SFX0(원래 소리)가 냄. 아래 pang은 폭발음 재료
# ---------- 가죽 공의 "팡" = 아주 짧은 딱 + 가운데 음역 몸통(살짝 내려감) ----------
def pang(f, k, br, d=.2):
    t = T(d); fr = f * (1 + .55 * np.exp(-t * 90)); body = np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-k * t)
    return add(d, (0, br, nm(click(.012, 2200, 420))), (0, .8, nm(bp(nz(.05), 700, 3200) * env(.05, .0006, 105))), (0, .75, body), (0, .3, modal(d, [f * 1.83, f * 2.71], [k * 1.5, k * 2.2], [1, .6])))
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
put('helios', add(.4, (0, .6, drop(.2, 190, 85, 16)), (.005, .7, nm(bp(nz(.34), 400, 2600) * env(.34, .01, 11)))), .4, .04, .36)
put('dragon', add(.4, (0, .5, drop(.2, 200, 90, 17)), (.005, .7, W(.34, 1200, 3600, 700, 2))), .4, .04, .36)
put('impact', add(.5, (0, .9, drop(.36, 210, 72, 10)), (.004, .5, nm(bp(nz(.4), 300, 2000) * env(.4, .004, 9)))), .6, .06, .48)
put('explode', add(.45, (0, .8, pang(280, 24, 1.1)), (0, .7, drop(.3, 200, 75, 12)), (0, .5, nm(lp(nz(.36), 1500) * env(.36, .003, 12)))), .76, .06, .4)
put('roar', nm(voice(.5, 150, 95, [(420, 1), (950, .7), (1900, .3)], 30, .3) * swell(.5, .2, 1.1)), .32, .04, .5)
put('thunder', add(.6, (0, 1, nm(click(.06, 1500, 75))), (.03, .7, nm(click(.06, 1200, 70))), (.02, .7, nm(lp(nz(.55), 420) * env(.55, .01, 7)))), .62, .05, .55)
put('blade', add(.28, (0, .8, W(.16, 5200, 3600, 1500, 1.8)), (.01, .3, modal(.24, [2590, 3880], [22, 28], [1, .6]))), .28, .03, .26)
# 패링(이사벨): 날카로운 칼날끼리 부딪히는 '챙!' = 아주 짧은 고음 딱 두 번 + 높은 쇳소리(살짝 어긋난 두 음이 떨림) + 날을 긁고 지나가는 '스릉' → 칼들이 돌아오는 자잘한 소리 → 마지막 '챙'
ME0 = [2380, 3370, 4810, 6250]
steel0 = lambda d, sc=1, k=13: nm(modal(d, [f * sc for f in ME0], [k, k * 1.2, k * 1.5, k * 2], [1, .8, .6, .4]) + .8 * np.pad(click(.01, 4000, 420), (0, int(d * SR) - int(.01 * SR))))
_ = add(1.5, (0, 1, steel0(.34)), *[(.78, .1, steel0(.05, R.uniform(.9, 1.4), 60)) for q in range(18)], (1.18, .5, steel0(.26, .85)))  # 난수 순서를 예전과 같게(뒤의 소리들이 바뀌지 않게)
R0, R = R, np.random.default_rng(21)
BF = [3150, 4720, 6830, 9400, 12300]
def blade(d, sc=1, k=10, scr=.5):
    f = [a * sc for a in BF]; ring = modal(d, f, [k, k * 1.25, k * 1.7, k * 2.6, k * 4], [.8, 1, .95, .7, .45]) + .6 * modal(d, [a * 1.007 for a in f], [k, k * 1.25, k * 1.7, k * 2.6, k * 4], [.8, 1, .95, .7, .45])
    x = add(d, (0, 1.5, nm(click(.006, 6500, 900))), (.011, .8, nm(click(.005, 7500, 950))), (0, 1, sat(nm(ring), 1.8)))
    if scr: x += add(d, (.012, scr, nm(hp(sweep(.2, [(0, 4200), (1, 11500)], 3) * swell(.2, .25, 1.3), 3500))))
    return nm(x)
put('parry', hp(add(1.5, (0, 1, blade(.6)), *[(.78 + q / 18 * .38, .1 + .12 * q / 18, blade(.05, R.uniform(.95, 1.35), 70, 0)) for q in range(18)], (1.18, .6, blade(.27, 1.12, 15, .35))), 1800), .64, .03, 1.45)
R = R0
# 태풍 칼바람 목표 점: 유리가 날카롭게 터지는 소리 = 아주 짧은 고음 '쨍' 세 겹(저음 없음) + 얇은 유리의 높은 울림 + 사방으로 튀는 조각들(처음에 몰리고 점점 드물게)
R = np.random.default_rng(33)
for i in (1, 2, 3):
    fs = np.sort(R.uniform(3600, 13500, 14)); d = .3
    crack = add(d, (0, 1.6, nm(click(.004, 7000, 1100))), (.004, 1.1, nm(click(.004, 8500, 1200))), (.0095, .8, nm(click(.005, 6500, 900))), (0, .8, nm(click(.03, 5000, 150))))
    ring = nm(modal(d, fs, R.uniform(22, 60, 14), R.uniform(.5, 1, 14)))
    sh = [(.012 + .22 * R.random() ** 1.7, R.uniform(.15, .55), nm(modal(.045, R.uniform(5200, 15000, 3), [85, 120, 160], [1, .7, .5]) + .5 * np.pad(click(.003, 8000, 1400), (0, int(.045 * SR) - int(.003 * SR))))) for _ in range(22)]
    put(f'glass{i}', hp(add(d, (0, 1, crack), (0, .75, ring), *sh), 2800), .6, .03, .3)
if __name__ == '__main__':
    # 맨 앞에 '딱' 표시(0.05초): mp3를 풀 때 기기마다 앞에 붙는 빈 시간이 달라서, 게임이 이 표시를 찾아 시각을 맞춤
    pos = 0.3; m = {}; h = np.zeros((2, int(.3 * SR))); h[:, int(.05 * SR):int(.05 * SR) + 40] = .9; parts = [h]
    for k, y in S.items(): d = y.shape[1] / SR; m[k] = [round(pos, 4), round(d, 3)]; parts += [y, np.zeros((2, int(.06 * SR)))]; pos += d + int(.06 * SR) / SR
    a = np.concatenate(parts, 1).T.astype(np.float32); p = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-b:a', '160k', os.path.join(OUT, 'sfx.mp3')], input=a.tobytes()); assert p.returncode == 0
    json.dump(m, open(os.path.join(OUT, 'sfx.json'), 'w'), separators=(',', ':')); print(len(S), '개', round(pos, 1), '초', os.path.getsize(os.path.join(OUT, 'sfx.mp3')) // 1024, 'KB')
    np.save('/tmp/snd/all.npy', a)
