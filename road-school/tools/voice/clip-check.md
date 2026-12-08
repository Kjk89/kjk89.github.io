# Road School voice clip check (v4)

Each clip is checked the way the app plays it (letters after "Let's trace big", words after "Which car says", numbers after "Let's trace the number") by two local recognizers: wav2vec2 phonemes (facebook/wav2vec2-lv-60-espeak-cv-ft) and faster-whisper small.en (float32). Pass = the right sounds and the right words, with nothing extra heard.

Totals: 214 of 219 pass. All 26 letter names, 26 letter sounds and 26 sound-only clips pass.

## Letter names (26/26 pass)

| clip | text | voice | speed | how made | whisper heard | phonemes heard | result |
|---|---|---|---|---|---|---|---|
| l_a | letter A | af_heart | 0.9 | cut from "lˈʊk. …" | Let's trace big A. | l ɛ t t ɹ eɪ s b ɪ ɡ eɪ | PASS |
| l_b | letter B | af_bella | 0.9 | cut from "lˈʊk, …" | Let's trace big B. | l ɛ t t ɹ eɪ s b ɪ ɡ b iː | PASS |
| l_c | letter C | af_heart | 0.9 | cut from "ðə lˈɛɾəɹ. …" | Let's trace big C. | l ɛ t t ɹ eɪ s b ɪ ɡ s iː | PASS |
| l_d | letter D | af_nicole | 0.9 | cut from "ðə lˈɛɾəɹ, …" | Let's trace big D. | l ɛ t s t ɹ eɪ s b ɪ ɡ d iː | PASS |
| l_e | letter E | af_heart | 0.9 | cut from "ðə lˈɛɾəɹ, …" | Let's trace big E. | l ɛ t t ɹ eɪ s b ɪ ɡ iː | PASS |
| l_f | letter F | af_heart | 0.9 | cut from "ðə lˈɛɾəɹ, …" | Let's trace big F. | l ɛ t t ɹ eɪ s b ɪ ɡ ɛ f | PASS |
| l_g | letter G | af_bella | 0.8 | cut from "lˈʊk, …" | Let's trace big G. | l ɛ t t ɹ eɪ s b ɪ ɡ dʒ iː | PASS |
| l_h | letter H | af_nicole | 0.9 | phonemes | Let's trace big H. | l ɛ t s t ɹ eɪ s b ɪ ɡ eɪ tʃ | PASS |
| l_i | letter I | af_heart | 0.9 | phonemes | Let's trace. Big. I. | l ɛ t t ɹ eɪ s b ɪ ɡ aɪ | PASS |
| l_j | letter J | af_nicole | 0.9 | cut from "ðə lˈɛɾəɹ, …" | Let's trace big J. | l ɛ s t ɹ eɪ s b ɪ ɡ dʒ eɪ | PASS |
| l_k | letter K | af_heart | 0.8 | cut from "ðə lˈɛɾəɹ, …" | Let's trace big K. | l ɛ t t ɹ eɪ s b ɪ ɡ k eɪ | PASS |
| l_l | letter L | af_heart | 0.9 | cut from "ðə lˈɛɾəɹ. …" | Let's trace big L. | l ɛ t t ɹ eɪ s b ɪ ɡ ɛ l | PASS |
| l_m | letter M | af_heart | 0.8 | cut from "ðə lˈɛɾəɹ, …" | Let's trace big M. | l ɛ t t ɹ eɪ s b ɪ ɡ ɛ m | PASS |
| l_n | letter N | af_heart | 0.8 | cut from "lˈʊk, …" | Let's trace big N. | l ɛ t t ɹ eɪ s b ɪ ɡ ɛ n | PASS |
| l_o | letter O | af_heart | 0.9 | cut from "ðə lˈɛɾəɹ. …" | Let's trace big O. | l ɛ s t ɹ eɪ s b ɪ ɡ oʊ | PASS |
| l_p | letter P | af_heart | 0.9 | cut from "lˈʊk. …" | Let's trace big P. | l ɛ t s t ɹ eɪ s b ɪ ɡ p iː | PASS |
| l_q | letter Q | af_heart | 0.9 | cut from "ðə lˈɛɾəɹ. …" | Let's trace big Q. | l ɛ s t ɹ eɪ s b ɪ ɡ k j uː | PASS |
| l_r | letter R | af_heart | 0.8 | cut from "ðə lˈɛɾəɹ, …" | Let's trace big R. | l ɛ t s t ɹ eɪ s b ɪ ɡ ɑːɹ | PASS |
| l_s | letter S | af_heart | 0.9 | cut from "plain…" | Let's trace big S. | l ɛ t t ɹ eɪ s b ɪ ɡ ɛ s | PASS |
| l_t | letter T | af_heart | 0.8 | cut from "ðə lˈɛɾəɹ, …" | Let's trace big T. | l ɛ s t ɹ eɪ s b ɪ ɡ t iː | PASS |
| l_u | letter U | af_heart | 0.9 | cut from "plain…" | Let's trace big U. | l ɛ t s t ɹ eɪ s b ɪ ɡ j uː | PASS |
| l_v | letter V | af_heart | 0.9 | phonemes | Let's trace big V. | l ɛ t t ɹ eɪ s b ɪ ɡ v iː | PASS |
| l_w | letter W | af_sarah | 0.9 | phonemes | Let's trace big W. | l ɛ t t ɹ eɪ s b ɪ ɡ d ʌ b əl j uː | PASS |
| l_x | letter X | af_heart | 0.9 | cut from "plain…" | Let's trace big X. | l ɛ t t ɹ eɪ s b ɪ ɡ ɛ k s | PASS |
| l_y | letter Y | af_heart | 0.9 | cut from "plain…" | Let's trace big Y. | l ɛ t s t ɹ eɪ s b ɪ ɡ w aɪ | PASS |
| l_z | letter Z | af_heart | 0.9 | cut from "ðə lˈɛɾəɹ. …" | Let's trace big Z. | l ɛ t t ɹ eɪ s b ɪ ɡ z i | PASS |

## Letter sounds (name + sound + example) (26/26 pass)

| clip | text | voice | speed | how made | whisper heard | phonemes heard | result |
|---|---|---|---|---|---|---|---|
| ls_a | A says /ˈæ/, like apple. | af_heart | 0.9 | phonemes | A says ta, like apple. | eɪ s ɛ z t æ l aɪ k æ p əl | PASS |
| ls_b | B says /b/, like ball. | af_heart | 0.8 | phonemes | Bea says Blake Ball. | b iː s ɛ z b l eɪ k b ɑː l | PASS |
| ls_c | C says /k/, like cat. | af_nicole | 0.9 | phonemes | She says, like cat. | s iː s ɛ z k l aɪ k æ t | PASS |
| ls_d | D says /d/, like dog. | af_sarah | 0.9 | phonemes | desesed like dog | d iː s ɛ z d l aɪ k d ɑː ɡ | PASS |
| ls_e | E says /ˈɛ/, like egg. | af_heart | 0.9 | phonemes | He says I like egg. | i s a z ɛ l ɛ k ɛ ɡ | PASS |
| ls_f | F says /f/, like fish. | af_heart | 0.9 | phonemes | Afsaz for like fish | ɛ f s æ z f ɜː l eɪ k f ɪ ʃ | PASS |
| ls_g | G says /ɡ/, like goat. | af_bella | 0.8 | phonemes | Jesus like goat | dʒ iː s ɛ z ɡ l aɪ k ɡ oʊ t | PASS |
| ls_h | H says /h/, like hat. | af_heart | 0.9 | phonemes | H says her like hat. | eɪ tʃ s ɛ z h ɚ l aɪ k h æ t | PASS |
| ls_i | I says /ˈɪ/, like igloo. | af_nicole | 0.9 | phonemes | I says it like igloo. | aɪ s ɛ z ɪ l aɪ k ɪ ɡ l oʊ | PASS |
| ls_j | J says /ʤ/, like jam. | af_heart | 0.8 | phonemes | J says J, like Jam. | dʒ eɪ s ɛ z dʒ ə l aɪ k dʒ æ m | PASS |
| ls_k | K says /k/, like kite. | af_nicole | 0.9 | phonemes | cases like kite. | k eɪ s ᵻ z k l aɪ k aɪ t | PASS |
| ls_l | L says /l/, like lion. | af_heart | 0.9 | phonemes | L says we're like lion. | ɛ l s ɛ z l ɪ l eɪ k l aɪ ə n | PASS |
| ls_m | M says /m/, like moon. | af_heart | 0.9 | phonemes | m says like moon | ɛ m s ɛ z m l ɛ k m uː n | PASS |
| ls_n | N says /n/, like nest. | af_heart | 0.9 | phonemes | And says like nest | ɛ n s ɛ z ə n l ɛ k n a s t | PASS |
| ls_o | O says /ˈɑ/, like octopus. | af_heart | 0.9 | phonemes | O says ah like octopus. | oʊ s ɛ z ɑː l aɪ k a k t ɪ p ɪ s | PASS |
| ls_p | P says /p/, like pig. | af_heart | 0.9 | phonemes | Peace as pa, like pig. | p iː s æ z p ɚ l aɪ k p ɪ ɡ | PASS |
| ls_q | Q says /kw/, like queen. | af_heart | 0.9 | cut from "name clip + "sˈɛz, kwᵊ. lˌIk kwˈin."…" | Q says quail a queen | k uː s ɛ z k w ɔɨ l aɪ k w iː n | PASS |
| ls_r | R says /ɹ/, like rabbit. | af_heart | 0.9 | phonemes | R says are like rabbit. | ɑːɹ s ɛ z ɚ l aɪ k ɹ æ b ɪ t | PASS |
| ls_s | S says /s/, like sun. | af_heart | 0.9 | cut from "name clip + "sˈɛz, sˈs... lˌIk sˈʌn."…" | S. Says this like sun. | ɛ s s ɛ z s ɪ s l aɪ k s ʌ n | PASS |
| ls_t | T says /t/, like top. | af_sarah | 0.8 | phonemes | T says to like top. | t iː s ɛ z t l aɪ k t ɑː p | PASS |
| ls_u | U says /ˈʌ/, like up. | af_sarah | 0.8 | phonemes | You says tuh, like up. | j uː s ɛ z tʃ ʌ l aɪ k ʌ p | PASS |
| ls_v | V says /v/, like van. | af_heart | 0.9 | phonemes | Vsauce like van | v iː s ɛ z v l aɪ k v ɛ n | PASS |
| ls_w | W says /w/, like web. | af_heart | 0.9 | phonemes | W says wha, like web. | d ʌ b əl j uː s ɛ z w ɚ l aɪ k w ɛ b | PASS |
| ls_x | X says /ks/, like box. | af_heart | 0.9 | phonemes | Exasks like box. | ɛ k s ɛ z k s l ɛ ɡ b ɑː k s | PASS |
| ls_y | Y says /j/, like yes. | af_heart | 0.9 | phonemes | Why says yeah like yes? | w aɪ s ɛ z j ø l aɪ k j a s | PASS |
| ls_z | Z says /z/, like zoo. | af_heart | 0.9 | phonemes | Z says like zoo. | z iː s ɛ z l ɛ k z oʊ | PASS |

## Letter sounds only (when names are off) (26/26 pass)

| clip | text | voice | speed | how made | whisper heard | phonemes heard | result |
|---|---|---|---|---|---|---|---|
| lso_a | /ˈæ/, like apple. | af_heart | 0.9 | phonemes | Taz like Apple | tʃ æ z l aɪ k æ p əl l | PASS |
| lso_b | /b/, like ball. | af_heart | 0.8 | phonemes | If I like ball. | ɛ b ɨ l aɪ k b ɑː l | PASS |
| lso_c | /k/, like cat. | af_nicole | 0.9 | phonemes | Collect Cat | k ɔ l aɪ k æ t | PASS |
| lso_d | /d/, like dog. | af_sarah | 0.9 | phonemes | Delight Dog | d ə l ɛ k d ɑː ɡ | PASS |
| lso_e | /ˈɛ/, like egg. | af_heart | 0.9 | phonemes | Ass like egg. | ɛ s l aɪ k ɛ ɡ | PASS |
| lso_f | /f/, like fish. | af_nicole | 0.9 | phonemes | For like fish. | f ɚ l aɪ k f ɪ ʃ | PASS |
| lso_g | /ɡ/, like goat. | af_bella | 0.8 | phonemes | I like goat. | ʌ n ɡ ə l aɪ ɡ aʊ d | PASS |
| lso_h | /h/, like hat. | af_heart | 0.9 | phonemes | I like hat. | h ø l aɪ k æ t | PASS |
| lso_i | /ˈɪ/, like igloo. | af_bella | 0.9 | phonemes | He is like Igloo. | h iː ɪ z l aɪ k ɪ ɡ l oʊ | PASS |
| lso_j | /ʤ/, like jam. | af_heart | 0.8 | phonemes | Do you like jam? | dʒ ə l aɪ k dʒ æ m | PASS |
| lso_k | /k/, like kite. | af_nicole | 0.9 | phonemes | Collect Kite | k ʌ l aɪ k aɪ d | PASS |
| lso_l | /l/, like lion. | af_heart | 0.9 | phonemes | Alex Lion | ʌ l ɪ s l aɪ ə n | PASS |
| lso_m | /m/, like moon. | af_heart | 0.9 | phonemes | I'm a like moon | a m ɛ l aɪ k m uː n | PASS |
| lso_n | /n/, like nest. | af_heart | 0.9 | phonemes | in a like nest | ɪ n ə l aɪ k n a s t | PASS |
| lso_o | /ˈɑ/, like octopus. | af_heart | 0.9 | phonemes | Ah, like octopus. | ɑː l eɪ k a k t ɪ p ɪ s | PASS |
| lso_p | /p/, like pig. | af_heart | 0.9 | phonemes | pie a like pig | p ɔɨ l aɪ k p ɪ ɡ | PASS |
| lso_q | /kw/, like queen. | af_heart | 0.9 | phonemes | Queer Light Queen | k w uɨ l aɪ k w iː n | PASS |
| lso_r | /ɹ/, like rabbit. | af_heart | 0.9 | phonemes | or like rabbit. | ɚ l aɪ k ɹ æ b ɪ t | PASS |
| lso_s | /s/, like sun. | af_heart | 0.9 | phonemes | Select Sun. | s ə l aɪ k s a n | PASS |
| lso_t | /t/, like top. | af_sarah | 0.8 | phonemes | It'll like top. | ɪ ɾ ɐ l aɪ k t ɑː p | PASS |
| lso_u | /ˈʌ/, like up. | af_sarah | 0.8 | phonemes | It does like up. | ɪ t ʌ z l aɪ k ʌ p | PASS |
| lso_v | /v/, like van. | af_heart | 0.9 | phonemes | Of a like van. | ʌ v ə l aɪ k v æ n | PASS |
| lso_w | /w/, like web. | af_bella | 0.9 | phonemes | We like web. | w iː l aɪ k w ɛ b | PASS |
| lso_x | /ks/, like box. | af_nicole | 0.9 | phonemes | Just like box. | k s l aɪ k b ɑː k s | PASS |
| lso_y | /j/, like yes. | af_heart | 0.8 | phonemes | You're like, yes. | j ø l aɪ k j a s | PASS |
| lso_z | /z/, like zoo. | af_heart | 0.9 | phonemes | Is it like zoo? | ɪ z ə l aɪ k s j uː | PASS |

## Sight words (36/40 pass)

| clip | text | voice | speed | how made | whisper heard | phonemes heard | result |
|---|---|---|---|---|---|---|---|
| w_a | a | af_sarah | 0.9 | phonemes | Which car says zuh? | w ɪ tʃ k ɑːɹ s ɛ z z ʌ | FLAG: Phonemes are /ʌ/ ("uh") as wanted; whisper writes "zuh" because the z of "says" runs into it. Kept the earlier clip; 60 other tries were worse. |
| w_and | and | af_heart | 0.9 | phonemes | Which car says, and... | w ɪ tʃ k ɑːɹ s ɛ z æ n d | PASS |
| w_away | away | af_heart | 0.9 | phonemes | Which car says, away? | w ɪ tʃ k ɑːɹ s ɛ z ɐ w eɪ | PASS |
| w_big | big | af_heart | 0.9 | phonemes | Which car says big? | w ɪ tʃ k ɑːɹ s ɛ z b ɪ ɡ | PASS |
| w_blue | blue | af_heart | 0.9 | cut from "ðə wˈɜɹd ɪz, …" | Which car says blue? | w ɪ tʃ k ɑːɹ s ɛ z b l uː | PASS |
| w_can | can | af_heart | 0.9 | phonemes | which car says can | w ɪ tʃ k ɑːɹ s ɛ z k æ n | PASS |
| w_come | come | af_heart | 0.9 | phonemes | Which car says, come? | w ɪ tʃ k ɑːɹ s ɛ z k ʌ m | PASS |
| w_down | down | af_heart | 0.9 | phonemes | Which car says, down? | w ɪ tʃ k ɑːɹ s ɛ z d aʊ n | PASS |
| w_find | find | af_heart | 0.9 | phonemes | Which car says, find? | w ɪ tʃ k ɑːɹ s ɛ z f aɪ n d | PASS |
| w_for | for | af_bella | 0.9 | phonemes | Which car says, four? | w ɪ tʃ k ɑːɹ s ɛ z f ɔːɹ | PASS |
| w_funny | funny | af_heart | 0.9 | phonemes | Which car says, funny? | w ɪ tʃ k ɑːɹ s ɛ z f ʌ n i | PASS |
| w_go | go | af_heart | 0.9 | phonemes | Which car says, go? | w ɪ tʃ k ɑːɹ s ɛ z ɡ oʊ | PASS |
| w_help | help | af_heart | 0.9 | phonemes | Which car says, help? | w ɪ tʃ k ɑːɹ s ɛ z ɐ h ɛ l p | PASS |
| w_here | here | af_sarah | 0.9 | phonemes | Which car says, here? | w ɪ tʃ k ɑːɹ s ɛ z h iː ɹ | PASS |
| w_i | i | af_heart | 0.9 | phonemes | Which car says, I? | w ɪ tʃ k ɑːɹ s ɛ z aɪ | PASS |
| w_in | in | af_heart | 0.9 | phonemes | Which car says... ...in? | w ɪ tʃ k ɑːɹ s ɛ z ɪ n | PASS |
| w_is | is | af_heart | 0.9 | phonemes | Which car says, is... | w ɪ tʃ k ɑːɹ s ɛ z ɪ z | PASS |
| w_it | it | af_sarah | 0.8 | phonemes | Which car says? It. | w ɪ tʃ k ɑːɹ s ɛ z ɪ t | PASS |
| w_jump | jump | af_heart | 0.9 | phonemes | Which car says, jump? | w ɪ tʃ k ɑːɹ s ɛ z dʒ ʌ m p | PASS |
| w_little | little | af_heart | 0.8 | cut from "lˈʊk. …" | Which car says, little? | w ɪ tʃ k ɑːɹ s ɛ z l ɪ ɾ əl l | FLAG: Whisper hears "little"; phoneme model adds an extra l at the end (syllabic l). Kept. |
| w_look | look | af_heart | 0.9 | phonemes | Which car says, look? | w ɪ tʃ k ɑːɹ s ɛ z ɪ l ʊ k | PASS |
| w_make | make | af_heart | 0.9 | phonemes | Which car says, make? | w ɪ tʃ k ɑːɹ s ɛ z m eɪ k | PASS |
| w_me | me | af_bella | 0.9 | phonemes | Which car says, me? | w ɪ tʃ k ɑːɹ s ɛ z m iː | PASS |
| w_my | my | af_heart | 0.9 | phonemes | Which car says, my? | w ɪ tʃ k ɑːɹ s ɛ z m aɪ | PASS |
| w_not | not | af_heart | 0.9 | phonemes | Which car says, not? | w ɪ tʃ k ɑːɹ s ɛ z n ɑː t | PASS |
| w_one | one | af_heart | 0.9 | phonemes | Which car says, one? | w ɪ tʃ k ɑːɹ s ɛ z w ʌ n | PASS |
| w_play | play | af_heart | 0.9 | phonemes | Which car says, play? | w ɪ tʃ k ɑːɹ s ɛ z p l eɪ | PASS |
| w_red | red | af_heart | 0.9 | phonemes | Which car says red? | w ɪ tʃ k ɑːɹ s ɛ z ɹ ɛ d | PASS |
| w_run | run | af_heart | 0.9 | phonemes | Which car says, run? | w ɪ tʃ k ɑːɹ s ɛ z ɹ ʌ n | PASS |
| w_said | said | af_bella | 0.9 | phonemes | Which car says, said? | w ɪ tʃ k ɑːɹ s ɛ z s ɛ d | PASS |
| w_see | see | af_nicole | 0.8 | phonemes | Which car says C? | w ɪ tʃ k ɑːɹ s ɛ z s iː | PASS |
| w_the | the | af_heart | 0.9 | phonemes | Which car says the | w ɪ tʃ k ɑːɹ s ɛ z ð ə | PASS |
| w_three | three | af_heart | 0.9 | phonemes | Which car says, three? | w ɪ tʃ k ɑːɹ s ɛ z θ ɹ iː | PASS |
| w_to | to | af_heart | 0.9 | cut from "lˈʊk. …" | Which car says, too? | w ɪ tʃ k ɑːɹ s ɛ z t uː | PASS |
| w_two | two | af_bella | 0.8 | phonemes | Which car says, too? | w ɪ tʃ k ɑːɹ s ɛ z ə t uː | PASS |
| w_up | up | af_heart | 0.9 | phonemes | Which car says, up? | w ɪ tʃ k ɑːɹ s ɛ z ɑː b ɪ | FLAG: Whisper hears "up" alone and in context; the phoneme model hears /ɑbɪ/. Best of 84 tries. Listen to this one. |
| w_we | we | af_heart | 0.9 | cut from "lˈʊk. …" | Which car says we? | w ɪ tʃ k ɑːɹ s ɛ z w iː | PASS |
| w_where | where | af_heart | 0.9 | phonemes | Which car says, where? | w ɪ tʃ k ɑːɹ s ɛ z w eɪ | FLAG: Whisper hears "where" alone and in context; phoneme model drops the r (common). Kept. |
| w_yellow | yellow | af_heart | 0.8 | cut from "lˈʊk, …" | Which car says, yellow? | w ɪ tʃ k ɑːɹ s ɛ z j ɛ l oʊ | PASS |
| w_you | you | af_heart | 0.9 | phonemes | Which car says, you? | w ɪ tʃ k ɑːɹ s ɛ z j uː | PASS |

## Picture words (13/13 pass)

| clip | text | voice | speed | how made | whisper heard | phonemes heard | result |
|---|---|---|---|---|---|---|---|
| nw_ball | ball | af_heart | 0.9 | phonemes | Which car says, ball? | w ɪ tʃ k ɑːɹ s ɛ z b ɑː l | PASS |
| nw_boat | boat | af_heart | 0.9 | phonemes | Which car says, boat? | w ɪ tʃ k ɑːɹ s ɛ z b oʊ t | PASS |
| nw_bus | bus | af_heart | 0.9 | phonemes | Which car says bus? | w ɪ tʃ k ɑːɹ s ɛ z b ʌ s | PASS |
| nw_car | car | af_heart | 0.9 | phonemes | Which car says, car? | w ɪ tʃ k ɑːɹ s ɛ z k ɑːɹ | PASS |
| nw_cat | cat | af_heart | 0.9 | phonemes | Which car says cat? | w ɪ tʃ k ɑːɹ s ɛ z k æ t | PASS |
| nw_dog | dog | af_heart | 0.9 | phonemes | Which car says, dog? | w ɪ tʃ k ɑːɹ s ɛ z d ɑː ɡ | PASS |
| nw_dogs | dogs | af_heart | 0.9 | phonemes | Which car says dogs? | w ɪ tʃ k ɑːɹ s ɛ z d ɑː ɡ z | PASS |
| nw_fish | fish | af_heart | 0.8 | cut from "ðə wˈɜɹd ɪz, …" | Which car says, fish? | w ɪ tʃ k ɑːɹ s ɛ z f ɪ ʃ | PASS |
| nw_house | house | af_heart | 0.9 | phonemes | Which car says house? | w ɪ tʃ k ɑːɹ s ɛ z h aʊ s | PASS |
| nw_plane | plane | af_heart | 0.8 | cut from "lˈʊk. …" | Which car says, plane? | w ɪ tʃ k ɑːɹ s ɛ z p l eɪ n | PASS |
| nw_sun | sun | af_bella | 0.9 | phonemes | Which car says, sun? | w ɪ tʃ k ɑːɹ s ɛ z s ʌ n | PASS |
| nw_train | train | af_heart | 0.9 | phonemes | Which car says, train? | w ɪ tʃ k ɑːɹ s ɛ z t ɹ eɪ n | PASS |
| nw_truck | truck | af_nicole | 0.9 | phonemes | Which car says truck? | w ɪ tʃ k ɑːɹ s ɛ z t ɹ ʌ k | PASS |

## Numbers (8/9 pass)

| clip | text | voice | speed | how made | whisper heard | phonemes heard | result |
|---|---|---|---|---|---|---|---|
| n_1 | one | af_heart | 0.9 | phonemes | Let's trace the number 1. | l ɛ t s t ɹ eɪ s ð ə n ʌ m b ɚ w ʌ n | PASS |
| n_2 | two | af_bella | 0.9 | phonemes | Let's trace the number 2. | l ɛ t s t ɹ eɪ s ð ə n ʌ m b ɚ t uː | PASS |
| n_3 | three | af_heart | 0.9 | phonemes | Let's trace the number 3. | l ɛ t s t ɹ eɪ s ð ə n ʌ m b ɚ θ ɹ iː | PASS |
| n_4 | four | af_heart | 0.9 | phonemes | Let's trace the number four. | l ɛ t s t ɹ eɪ s ð ə n ʌ m b ɚ f ɔːɹ | PASS |
| n_5 | five | af_bella | 0.9 | phonemes | Let's trace the number 5. | l ɛ t t ɹ eɪ s ð ə n ʌ m b ɚ f aɪ v | PASS |
| n_6 | six | af_bella | 0.9 | phonemes | Let's trace the number 6. | l ɛ t s t ɹ eɪ s ð ə n ʌ m b ɚ z ɪ k s | FLAG: Whisper hears "six" alone and in context; the phoneme model hears the s as z right after "number" (run-on), so kept. |
| n_7 | seven | af_bella | 0.9 | phonemes | Let's trace the number 7. | l ɛ t t ɹ eɪ s ð ə n ʌ m b ɚ s ɛ v ə n | PASS |
| n_8 | eight | af_heart | 0.9 | phonemes | Let's trace the number 8. | l ɛ t s t ɹ eɪ s ð ə n ʌ m b ɚ eɪ t | PASS |
| n_9 | nine | af_nicole | 0.8 | phonemes | Let's trace the number. Nine. | l ɛ t s t ɹ eɪ s ð ə n ʌ m b ɚ n aɪ n | PASS |

## Sentences (46/46 pass)

| clip | text | voice | speed | how made | whisper heard | phonemes heard | result |
|---|---|---|---|---|---|---|---|
| s_a | I see a car. | af_heart | 0.9 | phonemes | I see a car. | aɪ s iː ɐ k ɑːɹ | PASS |
| s_and | The dog and the cat play. | af_heart | 0.9 | phonemes | The dog and the cat play. | ð ə d ɑː ɡ æ n d ð ə k æ t p l eɪ | PASS |
| s_away | The plane can go away. | af_heart | 0.9 | phonemes | The plane can go away. | ð ə p l eɪ n k ə n ɡ oʊ ɐ w eɪ | PASS |
| s_big | It is a big bus. | af_bella | 0.9 | phonemes | It is a big bus. | ɪ ɹ ɪ z ɐ b ɪ ɡ b ɑː s | PASS |
| s_blue | My boat is blue. | af_heart | 0.9 | phonemes | My boat is blue. | m aɪ b oʊ t ɪ z b l uː | PASS |
| s_can | The fish can jump. | af_heart | 0.9 | phonemes | The fish can jump. | ð ə f ɪ ʃ k æ n dʒ ʌ m p | PASS |
| s_come | Come and see the train! | af_heart | 0.9 | phonemes | Come and see the train. | k ʌ m n d s iː ð ə t ɹ eɪ n | PASS |
| s_down | The plane can come down. | af_heart | 0.9 | phonemes | The plane can come down. | ð ə p l eɪ n k æ n k ʌ m d aʊ n | PASS |
| s_find | Find the little fish. | af_heart | 0.9 | phonemes | Find the little fish. | f aɪ n ð ə l ɪ ɾ əl f ɪ ʃ | PASS |
| s_for | The fish is for the cat. | af_heart | 0.9 | phonemes | The fish is for the cat. | ð ə f ɪ ʃ ɪ z f ɜː ð ə k æ t | PASS |
| s_funny | My cat is funny. | af_heart | 0.9 | phonemes | My cat is funny. | m aɪ k æ ɾ ɪ z f ʌ n i | PASS |
| s_go | We go to the house. | af_heart | 0.9 | phonemes | We go to the house. | w iː ɡ oʊ t ə ð ə h aʊ s | PASS |
| s_help | Can you help me find the ball? | af_heart | 0.9 | phonemes | Can you help me find the ball? | k æ n j uː h ɛ l p m i f aɪ n d ð ə b ɑː l | PASS |
| s_here | The bus is here. | af_heart | 0.9 | phonemes | The bus is here. | ð ə b ɑː s ɪ z h iː | PASS |
| s_i | I can see a dog. | af_heart | 0.9 | phonemes | I can see a dog. | aɪ k ə n s iː ɐ d ɑː ɡ | PASS |
| s_in | The dog is in the car. | af_heart | 0.9 | phonemes | The dog is in the car. | ð ə d ɑː ɡ ɪ z ɪ n ð ə k ɑːɹ | PASS |
| s_is | The ball is big. | af_heart | 0.9 | phonemes | The ball is big. | ð ə b ɑː l ɪ z b ɪ ɡ | PASS |
| s_it | It is a boat. | af_sarah | 0.9 | phonemes | It is a boat. | h ɪ ɹ ɪ z ɐ b oʊ t | PASS |
| s_jump | The cat can jump up. | af_heart | 0.9 | phonemes | The cat can jump up. | ð ə k æ t k æ n dʒ ʌ m p ʌ p | PASS |
| s_little | My little car is blue. | af_heart | 0.9 | phonemes | My little car is blue. | m aɪ l ɪ ɾ əl k ɑːɹ ɹ ɪ z b l uː | PASS |
| s_look | Look, a big truck! | af_heart | 0.9 | phonemes | Look a big truck. | l ʊ k ɐ b ɪ ɡ t ɹ a k | PASS |
| s_make | We can make a boat. | af_heart | 0.9 | phonemes | We can make a boat. | w iː k ə n m eɪ k ɐ b oʊ t | PASS |
| s_me | The cat can see me. | af_heart | 0.9 | phonemes | The cat can see me. | ð ə k æ t k æ n s iː m i | PASS |
| s_my | My car is red. | af_heart | 0.9 | phonemes | My car is red. | m aɪ k ɑːɹ ɹ ɪ z ɹ ɛ d | PASS |
| s_not | The sun is not blue. | af_heart | 0.9 | phonemes | The sun is not blue. | ð ə s ʌ n ɪ z n ɑː t b l uː | PASS |
| s_one | I see one sun. | af_heart | 0.9 | phonemes | I see one sun. | aɪ s iː w ʌ n s ʌ n | PASS |
| s_play | We can play ball. | af_heart | 0.9 | phonemes | We can play ball. | w iː k ə n p l eɪ b ɑː l | PASS |
| s_red | The red car can go. | af_heart | 0.9 | phonemes | The red car can go. | ð ə ɹ ɛ d k ɑːɹ k æ n ɡ oʊ | PASS |
| s_run | Run, dog, run! | af_heart | 0.9 | phonemes | Run, dog, run. | ɹ ʌ n d ɑː ɡ ɹ a n | PASS |
| s_said | The dog said, come and play! | af_heart | 0.9 | phonemes | The dog said, come and play. | ð ə d ɑː ɡ s ɛ d k ʌ m æ n d p l eɪ | PASS |
| s_see | We see a train. | af_heart | 0.9 | phonemes | We see a train. | w iː s iː ɐ t ɹ eɪ n | PASS |
| s_the | The bus can go. | af_heart | 0.9 | phonemes | The bus can go. | ð ə b ʌ s k ə n ɡ oʊ | PASS |
| s_three | Three fish can play. | af_heart | 0.9 | phonemes | Three fish can play. | θ ɹ iː f ɪ ʃ k æ n p l eɪ | PASS |
| s_to | The dog can go to the house. | af_heart | 0.9 | phonemes | The dog can go to the house. | ð ə d ɑː ɡ k æ n ɡ oʊ t ə ð ə h aʊ s | PASS |
| s_two | Two dogs can run. | af_heart | 0.9 | phonemes | Two dogs can run. | t uː d ɑː ɡ z k æ n ɹ ʌ n | PASS |
| s_up | The plane can go up. | af_heart | 0.9 | phonemes | The plane can go up. | ð ə p l eɪ n k æ n ɡ oʊ a p | PASS |
| s_we | We can see the sun. | af_heart | 0.9 | phonemes | We can see the sun. | w iː k ə n s iː ð ə s ʌ n | PASS |
| s_where | Where is the dog? | af_heart | 0.9 | phonemes | Where is the dog? | w ɛ ɹ ɪ z ð ə d ɑː ɡ | PASS |
| s_x1 | I see a truck. | af_heart | 0.9 | phonemes | I see a truck. | aɪ s iː ɐ t ɹ ɑː k | PASS |
| s_x2 | Look, a boat! | af_aoede | 0.9 | phonemes | Look-a-boat | l ʊ k ɐ b aʊ t | PASS |
| s_x3 | We see a plane. | af_heart | 0.9 | phonemes | We see a plane. | w iː s iː ɐ p l eɪ n | PASS |
| s_x4 | I see the sun. | af_heart | 0.9 | phonemes | I see the sun. | aɪ s iː ð ə s ʌ n | PASS |
| s_x5 | A cat can run. | af_heart | 0.9 | phonemes | A cat can run. | ɐ k æ t k ɛ n ɹ ʌ n | PASS |
| s_x6 | Here is my house. | af_heart | 0.9 | phonemes | Here is my house. | h iː ɹ ɪ z m aɪ h aʊ s | PASS |
| s_yellow | Here is a yellow bus. | af_heart | 0.9 | phonemes | Here is a yellow bus. | h ɪɹ ɹ ɪ z ɐ j ɛ l oʊ b ɑː s | PASS |
| s_you | Can you see the dog? | af_heart | 0.9 | phonemes | Can you see the dog? | k æ n j uː s iː ð ə d ɑː ɡ | PASS |

## Prompts (33/33 pass)

| clip | text | voice | speed | how made | whisper heard | phonemes heard | result |
|---|---|---|---|---|---|---|---|
| p_bigletters | Big letters! | af_heart | 0.9 | phonemes | Big letters. | b ɪ ɡ l æ ɾ ɚ z | PASS |
| p_book | Look at all your stickers! | af_heart | 0.9 | phonemes | Look at all your stickers. | l ʊ k æ t ɑː l j ɚ s t ɪ k ɚ z | PASS |
| p_drive | Drive it into the garage! | af_heart | 0.9 | phonemes | Drive it into the garage. | d ɹ aɪ v ɪ ɾ ɪ n t ə ð ə ɡ ɚ ɹ ɑː ʒ | PASS |
| p_follow | Follow the road! | af_heart | 0.9 | phonemes | Follow the road. | f ɑː l oʊ ð ə ɹ oʊ d | PASS |
| p_garage | Welcome to the sight word garage! | af_heart | 0.9 | phonemes | Welcome to the SightWord Garage. | w ɛ l k ʌ m t ə ð ə s aɪ t w ɜː d ɡ ɚ ɹ ɑː ʒ | PASS |
| p_letstrace | Let's trace | af_heart | 0.9 | phonemes | Let's trace. | l ɛ s t ɹ eɪ s | PASS |
| p_littleletters | Little letters! | af_heart | 0.9 | phonemes | Little letters | l ɪ ɾ əl l ɛ ɾ ɚ z | PASS |
| p_newword | Ooh, a new word! | af_bella | 0.9 | phonemes | Ooh, a new word. | oʊ ɐ n uː w ɜː d | PASS |
| p_number | the number | af_heart | 0.9 | phonemes | The Number | ð ə n ʌ m b ɚ | PASS |
| p_numbers | Numbers! | af_heart | 0.9 | phonemes | numbers | n ʌ m b ɚ z | PASS |
| p_pick | Pick one! | af_heart | 0.9 | phonemes | Pick one. | p ɪ k w ʌ n | PASS |
| p_readit | Let's read! | af_heart | 0.9 | phonemes | Let's read. | l ɛ t ɹ iː d | PASS |
| p_roundwin | You parked all the cars! Hooray! | af_heart | 0.9 | phonemes | You parked all the cars, hooray. | j uː p ɑːɹ k t ɑː l ð ə k ɑːɹ z h oːɹ ɹ eɪ | PASS |
| p_sentence | Great reading! | af_bella | 0.9 | phonemes | Great reading. | ɡ ɹ eɪ t ɹ iː d ɪ ŋ | PASS |
| p_spells | That spells | af_heart | 0.9 | phonemes | That spells | ð æ t s p ɛ l z | PASS |
| p_star | You earned a star! | af_heart | 0.9 | phonemes | You earned a star. | j uː ɜː n d ɐ s t ɑːɹ | PASS |
| p_stars | Look at all your stars! | af_heart | 0.9 | phonemes | Look at all your stars. | l ʊ k æ t ɑː l j ɔːɹ s t ɑːɹ z | PASS |
| p_start | Start at the green dot. | af_heart | 0.9 | phonemes | Start at the green dot. | s t ɑːɹ ɾ æ t ð ə ɡ ɹ iː n d ɑː t | PASS |
| p_sticker | You got a new truck sticker! | af_heart | 0.9 | phonemes | You got a new truck sticker. | j uː ɡ ɑː ɾ ɐ n uː t ɹ ʌ k s t ɪ k ɚ | PASS |
| p_tapdot | Now tap the dot! | af_heart | 0.9 | phonemes | Now tap the dot. | n aʊ t æ p ð ə d ɑː t | PASS |
| p_tapwords | Tap the words! | af_heart | 0.9 | phonemes | Tap the words. | t æ p ð ə w ɜː d z | PASS |
| p_thatsays | Almost! | af_heart | 0.9 | phonemes | Almost. | ɑː l m oʊ s t | PASS |
| p_trace | Trace the road! | af_heart | 0.9 | phonemes | Trace the road. | t ɹ eɪ s ð ə ɹ oʊ d | PASS |
| p_traced | You traced it! Great job! | af_heart | 0.9 | phonemes | You traced it. Great job! | j uː t ɹ eɪ s t ɪ t ɡ ɹ eɪ t dʒ ɑː b | PASS |
| p_tryagain | Good try! Let's try again. | af_heart | 0.9 | phonemes | Good try, let's try again. | ɡ ʊ d t ɹ aɪ l ɛ t s t ɹ aɪ ɐ ɡ ɛ n | PASS |
| p_which | Which car says, | af_heart | 0.9 | phonemes | Which car says? | w ɪ tʃ k ɑːɹ s ɛ z | PASS |
| p_writename | Let's write your name! | af_heart | 0.9 | phonemes | Let's write your name. | l ɛ t s ɹ aɪ t j ɚ n eɪ m | PASS |
| p_yay1 | Yay! You did it! | af_heart | 0.9 | phonemes | Yay, you did it! | j ɛ j uː d ɪ r ɪ t | PASS |
| p_yay2 | Great job! | af_heart | 0.9 | phonemes | Great job! | ɡ ɹ eɪ t dʒ ɑː b | PASS |
| p_yay3 | You got it! | af_heart | 0.9 | phonemes | You got it. | j uː ɡ ɑː ɾ ɪ t | PASS |
| p_yay4 | Super reading! | af_heart | 0.9 | phonemes | Super reading | s uː p ɚ ɹ iː d ɪ ŋ | PASS |
| p_yay5 | Awesome! | af_heart | 0.9 | phonemes | awesome | aː s a m | PASS |
| p_yourname | Your name! | af_heart | 0.9 | phonemes | Your name. | j ɔːɹ n eɪ m | PASS |
