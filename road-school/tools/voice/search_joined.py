"""Letters whose name gets blurred inside "Q says ..." (q) or whose sound is a bare hiss (s).
The letter-sound clip is joined from the already-verified letter-name clip (crops/l_x.wav) plus a separately
spoken "says, SOUND. like ANCHOR." The sound part is checked with the phoneme recognizer the same two ways;
for a bare /s/ (which the recognizer tends not to transcribe on its own) a hiss check is also recorded:
the sound must be a >=120 ms stretch whose energy sits mostly above 3 kHz.
usage: asr/venv/bin/python search_joined.py <clip-dir> <out.json> letters"""
import sys,os,json
import numpy as np, soundfile as sf
import search_letters as S
C,G=S.C,S.G
OUT=sys.argv[2]; ONLY=sys.argv[3]
EXTRA={'s':['s','ss','sss','s…','sˈs'],'q':['kw','kwᵊ','kwə','kwɪ']}
PATS=['sˈɛz, {S}. lˌIk {A}.','sˈɛz, {S}... lˌIk {A}.','sˈɛz. {S}. lˌIk {A}.']
ONLYP=['{S}. lˌIk {A}.','{S}, lˌIk {A}.','{S}... {A}.']
def hiss(a,sr=16000):
    f=int(.01*sr); fr=[a[i:i+f] for i in range(0,len(a)-f,f)]
    best=run=0
    for x in fr:
        e=np.sum(x**2)
        if e<1e-5*f: run=0; continue
        sp=np.abs(np.fft.rfft(x*np.hanning(f)))**2; fq=np.fft.rfftfreq(f,1/sr)
        run=run+1 if sp[fq>3000].sum()>0.6*sp.sum() else 0; best=max(best,run)
    return best*10
def main():
    picks=json.load(open(OUT)) if os.path.exists(OUT) else {}
    for x in ONLY:
        nm,sr0=sf.read(os.path.join(S.HERE,'crops','l_'+x+'.wav'),dtype='float32')
        A=G.ph(C.ANCHOR[x]+'.').rstrip('.'); found=None; tries=[]
        for v in S.VOICES:
            for sp in S.SPEEDS:
                for pat in PATS:
                    for sv in EXTRA.get(x,C.LSND[x]):
                        phs=pat.format(S=sv,A=A); s,sr=G.render(phs,v,sp)
                        if sr!=sr0: continue
                        j=np.concatenate([nm,np.zeros(int(.12*sr),np.float32),s])
                        _,a=S.to_mp3_audio(j,sr,'ls_'+x)
                        # check the spoken tail alone (its own phonemes), sound segment after "says"
                        _,t=S.to_mp3_audio(s,sr,'lst_'+x); en=S.norm(phs,mis=True); k=3; nS=len(S.norm(sv,mis=True))
                        res=[S.seg(en,S.norm(r),k,k+nS) for r in S.two_ways(t)]
                        # and the joined clip still starts with the right name, in the app context
                        full=np.concatenate(S.CTX_L+[a]); en2=S.norm(S.CTX_L_PH+C.LNAME[x],mis=True); k0=len(S.norm(S.CTX_L_PH,mis=True))
                        rn=[S.seg(en2+S.norm(phs,mis=True),S.norm(r),k0,len(en2)) for r in S.two_ways(full)]
                        h=hiss(t) if x=='s' else None
                        tries.append((v,sp,pat[:8],sv,[g for _,g in res],[g for _,g in rn],h))
                        okS=all(o for o,_ in res) or (x=='s' and h>=120 and all(g.replace('-','')=='' or 's' in g for _,g in res))
                        if okS and all(o for o,_ in rn):
                            found=dict(voice=v,speed=sp,ph=phs,heard=res[0][1],name_heard=rn[0][1],hiss_ms=h,audio=j,sr=sr,by=('recognizer' if all(o for o,_ in res) else 'hiss check')); break
                    if found: break
                if found: break
            if found: break
        if not found:
            picks['ls_'+x]={'fail':True,'tries':[str(t) for t in tries]}; print('JOINED FAIL',x,flush=True)
        else:
            sf.write(os.path.join(S.HERE,'crops','ls_'+x+'.wav'),found['audio'],found['sr'])
            picks['ls_'+x]={'voice':found['voice'],'speed':found['speed'],'ph':C.LNAME[x]+' '+found['ph'],'crop':'crops/ls_'+x+'.wav',
                'carrier':'name clip + "'+found['ph']+'"','heard':found['heard'],'name_heard':found['name_heard'],'hiss_ms':found['hiss_ms'],'by':found['by'],'tries':len(tries)}
            print('JOINED OK',x,{k:v for k,v in picks['ls_'+x].items()},flush=True)
        # sound-only clip
        so=None
        for v in S.VOICES:
            for sp in S.SPEEDS:
                for pat in ONLYP:
                    for sv in EXTRA.get(x,C.LSND[x]):
                        ph2=pat.format(S=sv,A=A); s2,sr2=G.render(ph2,v,sp); _,a2=S.to_mp3_audio(s2,sr2,'lso_'+x)
                        e2=S.norm(ph2,mis=True); nS=len(S.norm(sv,mis=True)); r2=[S.seg(e2,S.norm(r),0,nS) for r in S.two_ways(a2)]
                        h=hiss(a2[:int(.8*16000)]) if x=='s' else None
                        if all(o for o,_ in r2) or (x=='s' and h>=120): so={'voice':v,'speed':sp,'ph':ph2,'heard':r2[0][1],'hiss_ms':h,'by':'recognizer' if all(o for o,_ in r2) else 'hiss check'}; break
                    if so: break
                if so: break
            if so: break
        picks['lso_'+x]=so or {'fail':True}; print('ONLY',x,so,flush=True)
        json.dump(picks,open(OUT,'w'),indent=1,ensure_ascii=False)
if __name__=='__main__': main()
