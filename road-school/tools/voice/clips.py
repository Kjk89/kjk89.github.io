WORDS=['the','a','i','see','go','to','and','is','my','can','up','we','look','red','big','you','it','in','play','said',
 'me','here','run','jump','help','come','down','find','for','funny','little','make','not','one','three','two','where','yellow','blue','away']
SAY_WORD={'a':'uh.','i':'I.'}
LET={'a':'ay','b':'bee','c':'see','d':'dee','e':'ee','f':'eff','g':'jee','h':'aitch','i':'eye','j':'jay','k':'kay','l':'el','m':'em',
 'n':'en','o':'oh','p':'pee','q':'cue','r':'are','s':'ess','t':'tee','u':'you','v':'vee','w':'double you','x':'ex','y':'why','z':'zee'}
NUMS=['one','two','three','four','five','six','seven','eight','nine']
PROMPTS={
 'which':'Which car says,',
 'thatsays':'Almost!',
 'tryagain':"Good try! Let's try again.",
 'yay1':'Yay! You did it!','yay2':'Great job!','yay3':'You got it!','yay4':'Super reading!','yay5':'Awesome!',
 'newword':'Ooh, a new word!',
 'garage':'Welcome to the sight word garage!',
 'trace':'Trace the road!',
 'letstrace':"Let's trace",
 'number':'the number',
 'bigletters':'Big letters!','littleletters':'Little letters!','numbers':'Numbers!','yourname':'Your name!',
 'writename':"Let's write your name!",
 'start':'Start at the green dot.',
 'follow':'Follow the road!',
 'spells':'That spells',
 'star':'You earned a star!',
 'roundwin':'You parked all the cars! Hooray!',
 'traced':'You traced it! Great job!',
 'pick':'Pick one!',
 'drive':'Drive it into the garage!',
 'stars':'Look at all your stars!',
}

# v2: Kokoro af_heart. Friendly rewrites and pacing per clip.
VOICE_V2='af_heart'
SPEED=0.9
SAY_WORD_V2={'a':'a.','i':'I!'}

# v3: picture sentences (s_<key>), picture nouns (nw_<noun>) and letter sounds (ls_<letter>)
NOUNS=['car','bus','truck','train','boat','plane','dog','cat','ball','sun','house','fish','dogs']
# letter sounds in Kokoro phonemes (espeak-style IPA). "k-uh" style sounds with a light schwa.
SND={'a':'æ','b':'bʌ','c':'kʌ','d':'dʌ','e':'ɛ','f':'fː','g':'ɡʌ','h':'hʌ','i':'ɪ','j':'dʒʌ','k':'kʌ','l':'lː','m':'mː',
 'n':'nː','o':'ɑ','p':'pʌ','q':'kwʌ','r':'ɹʌ','s':'sː','t':'tʌ','u':'ʌ','v':'vː','w':'wʌ','x':'ks','y':'jʌ','z':'zː'}
SPELL={'a':'A','b':'B','c':'C','d':'D','e':'E','f':'F','g':'G','h':'H','i':'I','j':'J','k':'K','l':'L','m':'M','n':'N','o':'O','p':'P','q':'Q','r':'R','s':'S','t':'T','u':'U','v':'V','w':'W','x':'X','y':'Y','z':'Z'}
LSOUND={k:SPELL[k]+' says [x](/'+v+'/).' for k,v in SND.items()}  # played after the letter-name clip l_<x>
PROMPTS.update({
 'sentence':'Great reading!',
 'readit':"Let's read!",
 'tapwords':'Tap the words!',
 'sticker':'You got a new truck sticker!',
 'book':'Look at all your stickers!',
})
