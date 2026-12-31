import wave,numpy as np
sr=44100
def rd(n):
  w=wave.open(n);return np.frombuffer(w.readframes(w.getnframes()),np.int16).reshape(-1,2).astype(float)/32768
def go(ln,out,skip):
  L=int(15*sr);m=np.zeros((L,2))
  def add(a,t,g):
    i=int(t*sr);n=min(len(a),L-i);m[i:i+n]+=a[:n]*g
  def fade(a,fi,fo):
    a=a.copy();x=int(fi*sr);y=int(fo*sr)
    if x:a[:x]*=np.linspace(0,1,x)[:,None]
    if y:a[-y:]*=np.linspace(1,0,y)[:,None]
    return a
  bg=rd('a_bgm_boss.wav');add(fade(bg[:int(3.7*sr)],.1,.5),0,.4)
  add(rd('a_fire.wav'),2.5,.8);add(rd('a_dark.wav'),3.0,.8)
  l=rd(ln);l/=abs(l).max()
  g=fade(l[int(.75*sr):int(1.98*sr)],.05,.12);h=fade(l[int(2.86*sr):],.05,.1)
  v=np.zeros((int(5.2*sr),2));v[:len(g)]+=g*.75;k=int(1.12*sr);v[k:k+len(h)]+=h
  # 空間回音
  rng=np.random.default_rng(3);n=int(1.6*sr);ir=rng.normal(size=(n,2))*np.exp(-np.arange(n)/sr*3.6)[:,None];ir[:int(.02*sr)]=0
  N=len(v)+n;wet=np.stack([np.fft.irfft(np.fft.rfft(v[:,c],N)*np.fft.rfft(ir[:,c],N),N) for c in(0,1)],1);wet/=abs(wet).max()
  s=np.zeros((N,2));s[:len(v)]+=v*.85;s+=wet*.32
  cut=int(2.78*sr);s=s[:cut];s[-int(.06*sr):]*=np.linspace(1,0,int(.06*sr))[:,None]      # 現身時切斷
  add(s,5.0,.95)
  add(rd('a_fire.wav'),6.15,.7);add(rd('a_boom.wav'),7.75,1.0)
  b=rd('a_bgm_final.wav')[int(skip*sr):int((skip+8.85)*sr)].copy();q=np.arange(len(b))/sr
  b*=np.interp(q,[0,.12,1.5,1.7],[0,.30,.36,.5])[:,None];add(fade(b,0,1.0),6.15,1.0)      # 王冠點燃就進，先墊在笑聲底下，現身時推大
  m=np.tanh(m*1.05);m/=max(1,abs(m).max()/.95)
  w=wave.open(out,'w');w.setnchannels(2);w.setsampwidth(2);w.setframerate(sr);w.writeframes((m*32767).astype(np.int16).tobytes());w.close()
  for t in np.arange(5,13,.5):print(f'{t:.2f}',round(20*np.log10(np.sqrt((m[int(t*sr):int((t+.25)*sr)]**2).mean())+1e-6),1),end=' | ')
  print()
go('a_laugh.wav','m1.wav',0);go('a_laugh.wav','m2.wav',4.6)
