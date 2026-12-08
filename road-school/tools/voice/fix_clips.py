"""Re-make clips that failed check_clips.py: try voices, speeds and ways of saying it until the clip passes the
same check (check_clips.evaluate, in the app's context). Winners are merged into picks.json-style output.
usage: RS_CLIPS=<checked-clip-dir> asr/venv/bin/python fix_clips.py <out-picks.json> ids..."""
import sys,os,json
import numpy as np, soundfile as sf
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
import clips as C, gen_kokoro as G, check_clips as K
VOICES=['af_heart','af_bella','af_sarah','af_nicole','af_aoede','af_kore']; SPEEDS=[0.9,0.8]
CARR={'l':[('ðə lˈɛɾəɹ, ','.'),('lˈʊk, ','.'),('ðə lˈɛɾəɹ. ','.'),('lˈʊk. ','!')],'w':[('lˈʊk, ','.'),('lˈʊk. ','!'),('wˈɪʧ kˈɑɹ sˈɛz, ','?')],'n':[('lˈʊk, ','.'),('lˈʊk. ','!')]}
SND_EXTRA={'e':['ʔˈɛ','ˈɛh'],'i':['ʔˈɪ','ˈɪh'],'u':['ʔˈʌ','ˈʌh'],'a':['ʔˈæ'],'o':['ʔˈɑ','ˈɑh'],'s':['s','ss','sss'],'b':['bᵊ','bə','b'],'q':['kw','kwᵊ','kwə']}
ONLYP=['{S}. lˌIk {A}.','{S}, lˌIk {A}.','{S}... {A}.','{S}... lˌIk {A}.']
TMP='/tmp/rs_fix'; os.makedirs(TMP,exist_ok=True)
def crop_last(s,sr):
    f=int(.01*sr); e=np.array([np.sqrt(np.mean(s[i:i+f]**2)+1e-12) for i in range(0,len(s)-f,f)]); thr=np.max(e)*10**(-32/20)
    q=e<thr; w=np.where(~q)[0]
    if not len(w): return None
    i=w[-1]
    while i>0 and not q[i]: i-=1
    j=i
    while j>0 and q[j]: j-=1
    if i-j<7: return None
    t=s[max(j+1,i-3)*f:].copy(); ff=int(.008*sr); t[:ff]*=np.linspace(0,1,ff)
    pad=np.zeros(int(.04*sr),np.float32); return np.concatenate([pad,t,pad])
def cands(cid,text,base):
    kind=cid.split('_')[0]
    for v in VOICES:
        for sp in SPEEDS:
            if kind=='lso':
                x=cid[4:]; A=G.ph(C.ANCHOR[x]+'.').rstrip('.')
                for sv in C.LSND[x]+[q for q in SND_EXTRA.get(x,[]) if q not in C.LSND[x]]:
                    for pat in ONLYP: yield v,sp,pat.format(S=sv,A=A),None
            elif kind in ('s','p'):
                yield v,sp,base,None
                if '!' in base: yield v,sp,base.replace('!','.'),None
            else:
                b=base.rstrip('.!?')
                yield v,sp,b+'.',None
                yield v,sp,b+'!',None
                for pre,post in CARR['l' if kind=='l' else 'n' if kind=='n' else 'w']: yield v,sp,b+'.',(pre,post)
def main():
    out=sys.argv[1]; ids=sys.argv[2:]; picks=json.load(open(out)) if os.path.exists(out) else {}
    J0=G.jobs(); BASE={}
    for x,n in C.LNAME.items(): BASE['l_'+x]=n+'.'
    for cid in ids:
        text=J0[cid][0]; base=BASE.get(cid) or (G.ph(text+'.') if cid.startswith(('w_','nw_','n_')) and cid[2:] not in C.WORD_PH else J0[cid][1])
        if cid.startswith('w_') and cid[2:] in C.WORD_PH: base=C.WORD_PH[cid[2:]]
        found=None; n=0
        for v,sp,phon,car in cands(cid,text,base):
            n+=1
            if car:
                s,sr=G.render(car[0]+phon.rstrip('.!?')+car[1],v,sp); t=crop_last(s,sr)
                if t is None: continue
            else: t,sr=G.render(phon,v,sp)
            p=os.path.join(TMP,cid+'.mp3'); G.write_mp3(t,sr,p); a=K.audio(p)
            row=K.evaluate(cid,{'text':text,'ph':phon,'voice':v,'speed':sp},a)
            if row['pass']: found=(v,sp,phon,car,t,sr,row); break
        if not found: picks[cid]={'fail':True,'tries':n}; print('STILL FAILS',cid,'after',n,flush=True)
        else:
            v,sp,phon,car,t,sr,row=found
            if car:
                os.makedirs(os.path.join(HERE,'crops'),exist_ok=True); sf.write(os.path.join(HERE,'crops',cid+'.wav'),t,sr)
                picks[cid]={'voice':v,'speed':sp,'carrier':car[0],'crop':'crops/'+cid+'.wav'}
            else: picks[cid]={'voice':v,'speed':sp,'ph':phon}
            picks[cid]['heard']=row['heard']; print('FIXED',cid,picks[cid],'tries',n,flush=True)
        json.dump(picks,open(out,'w'),indent=1,ensure_ascii=False)
if __name__=='__main__': main()
