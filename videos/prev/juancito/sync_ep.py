#!/usr/bin/env python3
"""Uso: python3 sync_ep.py N -> epN/cue.json (anclas diseno->video + trozos con tiempos) y epN/epN_audio.wav (voz recortada). Alinea por silencios + DP de silabas."""
import sys,os,re,json,wave,numpy as np
N=int(sys.argv[1]);D=os.path.join(os.path.dirname(os.path.abspath(__file__)),f'ep{N}')
text=open(os.path.join(D,'voz.txt'),encoding='utf8').read().strip()
w=wave.open(os.path.join(D,'voz_raw.wav'));sr=w.getframerate();x=np.frombuffer(w.readframes(w.getnframes()),dtype=np.int16).astype(np.float32)/32768;w.close();TOT=len(x)/sr
win=int(sr*.01);n=len(x)//win;db=20*np.log10(np.sqrt((x[:n*win].reshape(n,win)**2).mean(1)+1e-12));sil=db<-38;sils=[];i=0
while i<n:
    if sil[i]:
        j=i
        while j<n and sil[j]:j+=1
        if (j-i)*.01>=.2:sils.append((i*.01,j*.01))
        i=j
    else:i+=1
lead=sils[0][1] if sils and sils[0][0]<.05 else 0.0
sils=[s for s in sils if s[0]>.05 and s[1]<TOT-.05]
b=[lead]+[v for s in sils for v in s]+[TOT];segs=[(b[k],b[k+1]) for k in range(0,len(b)-1,2) if b[k+1]-b[k]>.05]
chunks=[c.strip() for c in re.split(r'(?<=[\.\:\!\?…])\s+',text) if c.strip()]
syl=lambda s:max(1,len(re.findall(r'[aeiouáéíóúü]+',s.lower())));cs=[syl(c) for c in chunks];m,k=len(segs),len(chunks)
rate=sum(e-s for s,e in segs)/sum(cs);INF=1e18;dp=[[INF]*(m+1) for _ in range(k+1)];bk=[[0]*(m+1) for _ in range(k+1)];dp[0][0]=0
for a in range(1,k+1):
    for bb in range(a,m+1):
        for L in range(1,9):
            p=bb-L
            if p<a-1 or dp[a-1][p]>=INF:continue
            dur=segs[bb-1][1]-segs[p][0];exp=cs[a-1]*rate;c=dp[a-1][p]+(dur-exp)**2/(exp+.3)
            if c<dp[a][bb]:dp[a][bb]=c;bk[a][bb]=p
if dp[k][m]>=INF:raise SystemExit(f'DP sin solucion segs={m} trozos={k}')
bb=m;asg=[None]*k
for a in range(k,0,-1):
    p=bk[a][bb];asg[a-1]=(segs[p][0],segs[bb-1][1]);bb=p
shift=max(0,lead-.15)
ch=[{'text':c,'t0':round(a-shift,2),'t1':round(e-shift,2)} for c,(a,e) in zip(chunks,asg)]
def at(prefix):
    for i,c in enumerate(chunks):
        if c.lower().startswith(prefix.lower()):return ch[i]['t0']
    raise SystemExit('no encuentro '+prefix)
cfg=json.load(open(os.path.join(D,'anclas.json'),encoding='utf8'))
anc=[[0,0]]+[[d,round(at(p)+off,2)] for d,p,off in cfg['anclas']]
dur=round(ch[-1]['t1']+1.4,2);anc.append([cfg['dur_diseno'],dur])
json.dump({'anclas':anc,'chunks':ch,'dur':dur},open(os.path.join(D,'cue.json'),'w'),ensure_ascii=False,indent=1)
y=x[int(shift*sr):];o=wave.open(os.path.join(D,f'ep{N}_audio.wav'),'wb');o.setnchannels(1);o.setsampwidth(2);o.setframerate(sr);o.writeframes((y*32767).astype(np.int16).tobytes());o.close()
print('segs',m,'trozos',k,'dur',dur);print('\n'.join(f"{c['t0']:6.2f}-{c['t1']:6.2f} {c['text'][:60]}" for c in ch));print(anc)
