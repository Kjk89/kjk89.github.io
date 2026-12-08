"""Road School voice clip list (v4). Every clip is spoken from explicit phonemes (Kokoro/misaki
symbols: A=eɪ, I=aɪ, O=oʊ, W=aʊ, ʤ=dʒ, ʧ=tʃ, ᵊ=light schwa), never from a bare letter, so the
voice cannot guess a letter wrong (v3's "A" was typed as "ay", which the phonemizer read as "eye").
Plain text clips are phonemized with espeak, then converted to misaki symbols (see gen_kokoro.py).
Ids: w_<sight word>, l_<letter name>, n_<number>, p_<prompt>, s_<sentence>, nw_<noun>,
ls_<letter> ("A says /æ/, like apple." The app plays ls_ alone, so the name is said once)."""
VOICE='af_heart'
SPEED=0.9
WORDS=['the','a','i','see','go','to','and','is','my','can','up','we','look','red','big','you','it','in','play','said',
 'me','here','run','jump','help','come','down','find','for','funny','little','make','not','one','three','two','where','yellow','blue','away']
# words said from fixed phonemes (a bare "a"/"I" is ambiguous to the phonemizer)
WORD_PH={'a':'ˈʌ.','i':'ˈI.'}
NUMS=['one','two','three','four','five','six','seven','eight','nine']
# letter names, American English, misaki symbols
LNAME={'a':'ˈA','b':'bˈi','c':'sˈi','d':'dˈi','e':'ˈi','f':'ˈɛf','g':'ʤˈi','h':'ˈAʧ','i':'ˈI','j':'ʤˈA','k':'kˈA',
 'l':'ˈɛl','m':'ˈɛm','n':'ˈɛn','o':'ˈO','p':'pˈi','q':'kjˈu','r':'ˈɑɹ','s':'ˈɛs','t':'tˈi','u':'jˈu','v':'vˈi',
 'w':'dˈʌbᵊljˌu','x':'ˈɛks','y':'wˈI','z':'zˈi'}
# letter sounds: short vowels, clean consonants (variants are tried in order until the check passes)
LSND={'a':['ˈæ'],'b':['b','bᵊ'],'c':['k','kᵊ'],'d':['d','dᵊ'],'e':['ˈɛ'],'f':['f','ff','fᵊ','fff','fə'],'g':['ɡ','ɡᵊ'],'h':['h','hᵊ','hə'],
 'i':['ˈɪ'],'j':['ʤ','ʤᵊ'],'k':['k','kᵊ'],'l':['l','ll','lᵊ','lll','lə'],'m':['m','mm','mᵊ'],'n':['n','nn','nᵊ'],'o':['ˈɑ'],'p':['p','pᵊ'],
 'q':['kw','kwᵊ'],'r':['ɹ','ɹɹ','ɹᵊ'],'s':['s','ss','sᵊ'],'t':['t','tᵊ'],'u':['ˈʌ'],'v':['v','vv','vᵊ'],'w':['w','wᵊ','wə'],'x':['ks'],
 'y':['j','jᵊ','jə'],'z':['z','zz','zᵊ']}
# anchor words (the sound is at the start, except x as in box)
ANCHOR={'a':'apple','b':'ball','c':'cat','d':'dog','e':'egg','f':'fish','g':'goat','h':'hat','i':'igloo','j':'jam','k':'kite',
 'l':'lion','m':'moon','n':'nest','o':'octopus','p':'pig','q':'queen','r':'rabbit','s':'sun','t':'top','u':'up','v':'van',
 'w':'web','x':'box','y':'yes','z':'zoo'}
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
 'sentence':'Great reading!',
 'readit':"Let's read!",
 'tapwords':'Tap the words!',
 'sticker':'You got a new truck sticker!',
 'book':'Look at all your stickers!',
 'tapdot':'Now tap the dot!',
}
# "big"/"little" used before a letter name in "Let's trace big A"
NOUNS=['car','bus','truck','train','boat','plane','dog','cat','ball','sun','house','fish','dogs']
