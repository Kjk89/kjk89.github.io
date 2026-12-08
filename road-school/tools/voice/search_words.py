"""Same idea as search_letters.py for single words said on their own (sight words w_, numbers n_, picture words nw_):
try the plain clip first, then the word said at the end of its real lead-in phrase and cut out at the pause.
usage: RS_CLIPS=<clip-dir> asr-venv/bin/python search_words.py <out-picks.json> [ids...]"""
import sys,os,json
import numpy as np, soundfile as sf
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
OUT=sys.argv[1]; IDS=sys.argv[2:]
sys.argv=[sys.argv[0],os.environ['RS_CLIPS']]
import search_letters as S
G=S.G; D=S.D; J=S.J
def wnorm(u):
    s=' '.join(u).replace('ʌ','ə').replace('ɔ','ɑ').replace('t ʃ r','t r').replace('d ʒ r','d r').replace('tʃ r','t r').replace('dʒ r','d r').replace('ɪ r','i r')
    return s.split(' ')
def ctx(cid): return ['p_letstrace','p_number'] if cid.startswith('n_') else ['p_which']
CARR={'w':[('wˈɪʧ kˈɑɹ sˈɛz, ','?'),('lˈʊk, ','.'),('ðə wˈɜɹd ɪz, ','.')],'n':[('lˈɛts tɹˈAs ðə nˈʌmbəɹ, ','.'),('lˈʊk, ','.')]}
def check(cid,a,phw):
    pre=ctx(cid); parts=[];pph=''
    for q in pre: parts+=[S.dec(os.path.join(D,q+'.mp3')),S.GAP]; pph+=J[q]['ph']+' '
    full=np.concatenate(parts+[a]); en=wnorm(S.norm(pph+phw,mis=True)); k0=len(S.norm(pph,mis=True))
    res=[S.seg(en,wnorm(S.norm(r)),k0,len(en)) for r in S.two_ways(full)]
    return all(o for o,_ in res),[g for _,g in res]
picks=json.load(open(OUT)) if os.path.exists(OUT) else {}
for cid in IDS:
    phw=J[cid]['ph'].rstrip('.!?'); found=None; tries=[]
    for v in ['af_heart','af_bella','af_sarah','af_nicole','af_aoede','af_kore']:
        for sp in [0.9,0.8]:
            # 1) the plain word
            s,sr=G.render(phw+'.',v,sp); _,a=S.to_mp3_audio(s,sr,cid); ok,g=check(cid,a,phw); tries.append((v,sp,'plain',g))
            if ok: found={'voice':v,'speed':sp,'how':'plain','ph':phw+'.','heard':g[0]}; break
            # 2) cut from the end of a lead-in phrase
            for pre,post in CARR['n' if cid.startswith('n_') else 'w']:
                s,sr=G.render(pre+phw+post,v,sp); t=S.crop_last(s,sr)
                if t is None: continue
                pad=np.zeros(int(.04*sr),np.float32); t=np.concatenate([pad,t,pad]); _,a=S.to_mp3_audio(t,sr,cid); ok,g=check(cid,a,phw); tries.append((v,sp,pre,g))
                if ok:
                    os.makedirs(os.path.join(HERE,'crops'),exist_ok=True); sf.write(os.path.join(HERE,'crops',cid+'.wav'),t,sr)
                    found={'voice':v,'speed':sp,'how':'crop','carrier':pre,'crop':'crops/'+cid+'.wav','heard':g[0]}; break
            if found: break
        if found: break
    if found: found['tries']=len(tries); picks[cid]=found; print('OK',cid,found['voice'],found['speed'],found['how'],found['heard'],'tries',len(tries),flush=True)
    else: picks[cid]={'fail':True,'tries':[str(t) for t in tries]}; print('FAIL',cid,tries[:3],flush=True)
    json.dump(picks,open(OUT,'w'),indent=1,ensure_ascii=False)
