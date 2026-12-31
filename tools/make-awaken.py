"""각성·기합·충전·포효 소리를 만들어 public/sfx.mp3 뒤에 붙이고 sfx.json에 적음(이미 있으면 바꿈).
실행: python3 tools/make-awaken.py"""
import json,os,subprocess
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter,sosfilt
R=44100;rng=np.random.default_rng(5)
T=lambda d:np.arange(int(d*R))/R
def bp(x,lo,hi,o=2):return sosfilt(butter(o,[lo,hi],'band',fs=R,output='sos'),x)
def lp(x,f):return sosfilt(butter(2,f,'low',fs=R,output='sos'),x)
def hp(x,f):return sosfilt(butter(2,f,'high',fs=R,output='sos'),x)
def swp(f0,f1,d,p=1.0):
    t=T(d);f=f0*(f1/f0)**((t/d)**p);return np.sin(2*np.pi*np.cumsum(f)/R)
def whoosh(d,lo,hi):
    n=rng.standard_normal(int(d*R));out=np.zeros_like(n);K=24;u=np.linspace(0,1,len(n))
    for q in np.linspace(0,1,K):
        f=lo*(hi/lo)**q;out+=bp(n,f*.8,min(f*1.25,20000))*np.exp(-((u-q)*K/2.2)**2)
    return out/np.abs(out).max()
def put(o,x,at,g):
    i=int(at*R);x=x[:len(o)-i];o[i:i+len(x)]+=x*g
def boom(d=.6,f0=150,f1=42):
    t=T(d);return np.sin(2*np.pi*np.cumsum(f1+(f0-f1)*np.exp(-t*22))/R)*np.exp(-t*6)
def crash(d,lo=2500):
    t=T(d);return hp(rng.standard_normal(len(t)),lo)*np.exp(-t*5)*.35
def bell(fs,d,k=4):
    t=T(d);return sum(np.sin(2*np.pi*f*t)*np.exp(-t*(k+i*.7))/(1+i*.35) for i,f in enumerate(fs))
def fin(o,fade=.12): # 태블릿 스피커에서도 들리게 저음을 줄이고 150~700 Hz를 살림
    o=o/np.abs(o).max();o=hp(hp(o,130),90);o=o+.5*np.tanh(3*bp(o,150,700));o=np.tanh(o/np.abs(o).max()*1.5);e=int(fade*R);o[-e:]*=np.linspace(1,0,e);return o/np.abs(o).max()*.85
def burst(up,d): # 기가 모였다가 터짐
    o=np.zeros(int(d*R));u=T(up);put(o,whoosh(up,300,7000)*(u/up)**2,0,.7);put(o,swp(180,900,up,1.6)*(u/up)**2,0,.18);put(o,boom(),up,1);put(o,crash(min(.9,d-up)),up,1);return fin(o)
def charge(up=.35,d=.95): # 전기가 차오르다 방전
    o=np.zeros(int(d*R));t=T(up);w=swp(220,1900,up,1.3)+.5*swp(331,2850,up,1.3);put(o,w*(t/up)**1.5,0,.3)
    put(o,hp(rng.standard_normal(len(t)),3000)*(rng.random(len(t))<.004+.03*(t/up))*(t/up),0,.7)
    z=T(.5);zz=hp(rng.standard_normal(len(z)),1800)*np.exp(-z*11)*(.55+.45*np.sign(np.sin(2*np.pi*170*z+3*np.sin(2*np.pi*23*z))));put(o,zz,up,.7);put(o,boom(.45,190,55),up,.9);return fin(o)
def tiger(d=1.25): # 호랑이: 숨소리(잡음)를 목 울림 자리로 거르고, 빠르기가 흔들리는 그르렁을 얹음
    t=T(d);u=t/d;env=np.clip(u/.1,0,1)*np.clip((1-u)/.55,0,1)**1.2;n=rng.standard_normal(len(t));o=np.zeros_like(n)
    for f0,f1,g in((420,300,1),(900,620,.9),(1700,1250,.55),(3100,2500,.25)):
        a=bp(n,f0*.75,f0*1.3);b=bp(n,f1*.75,f1*1.3);k=np.clip((u-.25)/.6,0,1);o+=g*(a*(1-k)+b*k)/np.abs(a).max()
    rate=np.cumsum(38-16*u+4*lp(rng.standard_normal(len(t)),6)*40)/R;am=.35+.65*np.abs(np.sin(np.pi*rate))**.6;return fin(np.tanh(o*env*am*2.2),.2)
NEW={'awaken':burst(.5,1.5),'surge':burst(.13,.95),'charge':charge(),'roar':tiger()}
P=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','public');J=os.path.join(P,'sfx.json');M=os.path.join(P,'sfx.mp3')
m=json.load(open(J));raw=subprocess.run(['ffmpeg','-v','error','-i',M,'-ac','2','-ar',str(R),'-f','f32le','-'],check=True,capture_output=True).stdout
x=np.frombuffer(raw,np.float32).reshape(-1,2);keep=max(v[0]+v[1] for k,v in m.items() if k not in NEW);x=x[:int((keep+.06)*R)]
parts=[x];at=len(x)/R
for k,o in NEW.items():
    o=o*(.42 if k=='roar' else .72)
    m[k]=[round(at,4),round(len(o)/R,3)];parts+=[np.repeat(o[:,None],2,1),np.zeros((int(.08*R),2))];at+=len(o)/R+int(.08*R)/R
y=np.clip(np.concatenate(parts),-1,1);wavfile.write('/tmp/sfx-new.wav',R,(y*32767).astype(np.int16))
subprocess.run(['ffmpeg','-v','error','-y','-i','/tmp/sfx-new.wav','-b:a','160k',M],check=True);json.dump(m,open(J,'w'),separators=(',',':'));print(m)
