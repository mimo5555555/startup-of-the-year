// Paris's three friends, first meetings (French step 1). Friends say tu from the first word, as young people in Paris do: Camille, your
// flatmate in the coloc, Lucas from the fourth floor (and football: the PSG), Théo at the language exchange (the tandem), who studies Arabic
// at INALCO. Each asks your name; Camille asks where you are from and what you like doing. Nothing guesses the player's gender: the
// player never has to say enchanté or enchantée, and never hears 「je t’ai vu」 or 「je t’ai vue」 (Lucas saw your suitcases) or nouveau or
// nouvelle.
import type { AvatarSpec, Character, IntentDef, Line, Scenario } from '../types';
import { L, S, asRecord, node, say } from '../tokyo/dsl';

/** what Paris's characters say to the global intents (thanks, slow, a greeting, …) and when they did not understand; the same for tu and vous */
export const FR_REACTIONS = {
  greet: L('Bonjour !', 'Hello!', 'مرحبًا!'),
  thanks: L('De rien !', 'You’re welcome!', 'عفوًا!'),
  excuse: L('Oui ?', 'Yes?', 'نعم؟'),
  how_are_you: L('Ça va bien, merci !', 'I’m fine, thanks!', 'بخير، شكرًا!'),
  slow: L('Bien sûr. Je parle plus lentement.', 'Of course. I’ll speak more slowly.', 'بالطبع. سأتكلّم ببطء أكثر.'),
  goodbye: L('Au revoir !', 'Goodbye!', 'مع السلامة!'),
  go_ahead: L('Je vous écoute.', 'I’m listening.', 'تفضّل.'),
  fallback: L('Pardon ? Encore une fois ?', 'Sorry? Once more?', 'عفوًا؟ مرة أخرى؟'),
  give_up: L('On en parle une autre fois. Au revoir !', 'Let’s talk about it another time. Goodbye!', 'لنتحدث في وقت آخر. مع السلامة!'),
} satisfies Record<string, Line>;

const tellName = (next: string): IntentDef => ({
  id: 'name',
  any: ['je m’appelle', 'moi, c’est', 'mon prénom', 'je suis', 'appelle-moi'],
  capture: 'name',
  next,
  step: 'name',
  ideal: L('Je m’appelle {name}.', 'My name is {name}.', 'اسمي {name}.'),
});
const NAME_CHIPS = [S('Je m’appelle {name}.', 'My name is {name}.', 'اسمي {name}.'), S('Moi, c’est {name}. Salut !', 'I’m {name}. Hi!', 'أنا {name}. أهلًا!')];

const friend = (id: string, name: string, ar: string, age: number, job: [string, string], bio: [string, string], personality: [string, string], interests: string[], voice: 'f' | 'm', avatar: AvatarSpec, scenarioId: string, locationId: string): Character => ({
  id,
  name: { ja: name, reading: name, en: name, ar },
  age,
  job: { en: job[0], ar: job[1] },
  bio: { en: bio[0], ar: bio[1] },
  personality: { en: personality[0], ar: personality[1] },
  interests,
  speaking: { rate: 1.02, pitch: voice === 'f' ? 1.1 : 0.98, voice },
  avatar,
  locationId,
  scenarioId,
});

export const CAMILLE = friend('camille', 'Camille Petit', 'كامي بوتي', 25, ['Illustrator, your flatmate', 'رسّامة، شريكتك في السكن'],
  ['Shares the flat in Belleville with you and draws for children’s books. Paints murals in rue Dénoyez at weekends and knows every bakery in the neighbourhood.', 'تشاركك الشقة في بيلفيل وترسم لكتب الأطفال. ترسم الجداريات في شارع دونوايي في عطلة نهاية الأسبوع، وتعرف كل مخبز في الحيّ.'],
  ['Open, funny, a little chaotic', 'منفتحة، مرحة، فوضوية قليلًا'], ['art', 'food', 'music'], 'f',
  { skin: '#f2d4c0', hair: { style: 'bob', color: '#7a3b2e' }, top: '#e9c46a', bottom: '#264653', shoes: '#f4f1de', accent: '#e76f51', accessories: ['scarf'] }, 'par_camille', 'par_appart');
export const LUCAS = friend('lucas', 'Lucas Moreau', 'لوكا مورو', 29, ['Cook at a bistro, your neighbour on the fourth floor', 'طبّاخ في مطعم صغير، جارك في الطابق الرابع'],
  ['Cooks at a bistro by the Canal Saint-Martin and has never missed a PSG match at home. Knows the name of everyone in the building.', 'يطبخ في مطعم صغير قرب قناة سان مارتان، ولم تفته مباراة لباريس سان جيرمان على أرضه قط. يعرف اسم كل من في العمارة.'],
  ['Friendly, talkative, a football fan', 'ودود، كثير الكلام، مشجّع لكرة القدم'], ['food', 'sports'], 'm',
  { skin: '#e8c0a0', hair: { style: 'short', color: '#2b2118' }, top: '#004170', bottom: '#222222', shoes: '#ffffff', accent: '#da291c', accessories: ['cap'] }, 'par_lucas', 'par_cour');
export const THEO = friend('theo', 'Théo Bernard', 'تيو برنار', 23, ['Student of Arabic, your language-exchange partner', 'طالب لغة عربية، شريكك في تبادل اللغة'],
  ['Studies Arabic at INALCO and dreams of a year in Cairo. Comes to the language exchange every Thursday to practise, and collects Egyptian films.', 'يدرس العربية في معهد «إينالكو» ويحلم بسنة في القاهرة. يأتي إلى لقاء تبادل اللغة كل خميس ليتمرّن، ويجمع الأفلام المصرية.'],
  ['Curious, earnest, very kind', 'فضولي، جادّ، لطيف جدًا'], ['books', 'movies', 'travel'], 'm',
  { skin: '#f0d5c4', hair: { style: 'short', color: '#4a3424' }, top: '#5c7a5a', bottom: '#2c2c34', shoes: '#5a4030', accent: '#d9b26f', accessories: ['glasses', 'backpack'] }, 'par_theo', 'par_tandem');

export const CAMILLE_MEET: Scenario = {
  id: 'par_camille',
  locationId: 'par_appart',
  characterId: 'camille',
  level: 'A1',
  title: { en: 'Meet your flatmate', ar: 'التعرّف على شريكتك في السكن' },
  setup: { en: 'Camille is in the kitchen of your new flatshare. Tell her your name, where you are from and what you like doing.', ar: 'كامي في مطبخ شقتك المشتركة الجديدة: اسمك، وبلدك، وهواياتك.' },
  minutes: 4,
  steps: [
    { id: 'name', text: { en: 'Say your name', ar: 'ذكر اسمك' } },
    { id: 'country', text: { en: 'Say where you are from', ar: 'ذكر بلدك' } },
    { id: 'hobby', text: { en: 'Say what you like doing', ar: 'ذكر هواياتك' } },
  ],
  start: 'start',
  nodes: asRecord([
    node({
      id: 'start',
      emotion: 'happy',
      say: [say(L('Salut ! Tu es là ! Moi, c’est Camille, j’habite dans la chambre d’à côté. Tu t’appelles comment ?', 'Hi! You’re here! I’m Camille, I live in the room next door. What’s your name?', 'أهلًا! وصلت! أنا كامي، أسكن في الغرفة المجاورة. ما اسمك؟'))],
      suggestions: NAME_CHIPS,
      intents: [tellName('from')],
    }),
    node({
      id: 'from',
      say: [say(L('Bienvenue, {name} ! Tu viens d’où ?', 'Welcome, {name}! Where are you from?', 'أهلًا بك يا {name}! من أين أنت؟'))],
      suggestions: [S('Je viens d’Égypte.', 'I’m from Egypt.', 'أنا من مصر.'), S('Je viens du Maroc.', 'I’m from Morocco.', 'أنا من المغرب.'), S('Je viens d’Angleterre.', 'I’m from England.', 'أنا من إنجلترا.')],
      intents: [{ id: 'from_country', slot: 'country', capture: 'country', slotRequired: true, next: 'hobby', step: 'country', ideal: L('Je viens d’Égypte.', 'I’m from Egypt.', 'أنا من مصر.') }],
    }),
    node({
      id: 'hobby',
      emotion: 'excited',
      say: [say(L('Ah, tu viens {country} ! Trop bien. Et tu aimes faire quoi, pendant ton temps libre ?', 'Oh, you’re from {country}! How great. And what do you like doing in your free time?', 'آه، أنت من {country}! رائع. وما الذي يعجبك في وقت فراغك؟'))],
      suggestions: [S('J’aime cuisiner.', 'I like cooking.', 'أحب الطبخ.'), S('J’aime la musique.', 'I like music.', 'أحب الموسيقى.'), S('J’aime le foot.', 'I like football.', 'أحب كرة القدم.')],
      intents: [{ id: 'hobby', slot: 'hobby', slotRequired: true, next: 'welcome', step: 'hobby', remember: { fact: 'hobby', from: 'slot' }, ideal: L('J’aime cuisiner.', 'I like cooking.', 'أحب الطبخ.') }],
    }),
    node({
      id: 'welcome',
      end: true,
      emotion: 'happy',
      say: [
        say(L('Génial ! Alors on cuisine ensemble un de ces jours. Fais comme chez toi, {name} !', 'Great! Then let’s cook together one of these days. Make yourself at home, {name}!', 'رائع! إذن نطبخ معًا في أحد هذه الأيام. البيت بيتك يا {name}!'), { slot: 'hobby', in: ['cooking'] }),
        say(L('Moi aussi, je dessine ! On fera un dessin ensemble. Fais comme chez toi, {name} !', 'I draw too! We’ll do a drawing together. Make yourself at home, {name}!', 'أنا أيضًا أرسم! سنرسم معًا. البيت بيتك يا {name}!'), { slot: 'hobby', in: ['drawing'] }),
        say(L('Trop bien ! On fera ça ensemble un de ces jours. Fais comme chez toi, {name} !', 'Great! We’ll do that together one of these days. Make yourself at home, {name}!', 'رائع! سنفعل ذلك معًا في أحد هذه الأيام. البيت بيتك يا {name}!')),
      ],
      intents: [],
    }),
  ]),
};

export const LUCAS_MEET: Scenario = {
  id: 'par_lucas',
  locationId: 'par_cour',
  characterId: 'lucas',
  level: 'A1',
  title: { en: 'Meet your neighbour in the courtyard', ar: 'التعرّف على جارك في الفناء' },
  setup: { en: 'Lucas from the fourth floor stops you in the courtyard of your building. Answer his question, tell him your name, and talk about football.', ar: 'لوكا من الطابق الرابع يوقفك في فناء العمارة: إجابة عن سؤاله، ثم اسمك، ثم حديث عن كرة القدم.' },
  minutes: 3,
  steps: [
    { id: 'hello', text: { en: 'Answer his question', ar: 'الإجابة عن سؤاله' } },
    { id: 'name', text: { en: 'Say your name', ar: 'ذكر اسمك' } },
    { id: 'football', text: { en: 'Talk about football', ar: 'حديث عن كرة القدم' } },
  ],
  start: 'start',
  nodes: asRecord([
    node({
      id: 'start',
      emotion: 'happy',
      say: [say(L('Salut ! C’est toi qui viens d’arriver au troisième ? J’ai vu tes valises hier !', 'Hi! Are you the one who’s just moved in on the third floor? I saw your suitcases yesterday!', 'أهلًا! هل وصلت للتو إلى الطابق الثالث؟ رأيت حقائبك أمس!'))],
      suggestions: [S('Oui, je viens d’arriver.', 'Yes, I’ve just arrived.', 'نعم، وصلت للتو.'), S('Oui, j’habite au troisième.', 'Yes, I live on the third floor.', 'نعم، أسكن في الطابق الثالث.'), S('Oui, depuis une semaine.', 'Yes, for a week now.', 'نعم، منذ أسبوع.')],
      intents: [{ id: 'hello', any: ['oui', 'je viens', 'arriver', 'habite', 'depuis', 'non', 'c’est moi'], next: 'name', step: 'hello', ideal: L('Oui, je viens d’arriver.', 'Yes, I’ve just arrived.', 'نعم، وصلت للتو.') }],
    }),
    node({
      id: 'name',
      say: [say(L('Bienvenue dans l’immeuble ! Moi, c’est Lucas, j’habite au quatrième. Et toi, tu t’appelles comment ?', 'Welcome to the building! I’m Lucas, I live on the fourth floor. And you, what’s your name?', 'أهلًا بك في العمارة! أنا لوكا، أسكن في الطابق الرابع. وأنت، ما اسمك؟'))],
      suggestions: NAME_CHIPS,
      intents: [tellName('football')],
    }),
    node({
      id: 'football',
      say: [say(L('Enchanté, {name} ! Dis, tu aimes le foot ? Ce soir, il y a un match du PSG.', 'Nice to meet you, {name}! Say, do you like football? There’s a PSG match tonight.', 'تشرّفت يا {name}! هل كرة القدم من اهتماماتك؟ الليلة مباراة لباريس سان جيرمان.'))],
      suggestions: [S('Oui, j’adore le foot !', 'Yes, I love football!', 'نعم، أعشق كرة القدم!'), S('Pas trop, en fait.', 'Not really, actually.', 'ليس كثيرًا، في الحقيقة.'), S('Contre qui ?', 'Against who?', 'ضد من؟')],
      intents: [
        { id: 'which_match', any: ['contre qui', 'quel match', 'qui joue', 'contre'], next: 'match' },
        { id: 'likes', any: ['oui', 'j’adore', 'j’aime', 'bien sûr', 'carrément'], none: ['pas trop', 'je n’aime pas', 'pas vraiment'], next: 'team', step: 'football' },
        { id: 'not_much', any: ['non', 'pas trop', 'pas vraiment', 'je n’aime pas', 'bof'], next: 'bye_no', step: 'football' },
      ],
    }),
    node({
      id: 'match',
      emotion: 'excited',
      say: [say(L('Contre Marseille ! Le Classique ! On le regarde ensemble au café du coin ?', 'Against Marseille! Le Classique! Shall we watch it together at the café on the corner?', 'ضد مرسيليا! «الكلاسيكو» الفرنسي! هل نشاهدها معًا في المقهى المجاور؟'))],
      suggestions: [S('Oui, avec plaisir !', 'Yes, with pleasure!', 'نعم، بكل سرور!'), S('Ce soir, je ne peux pas. Une autre fois ?', 'I can’t tonight. Another time?', 'لا أستطيع الليلة. في مرة أخرى؟')],
      intents: [
        { id: 'yes', any: ['oui', 'avec plaisir', 'd’accord', 'carrément', 'volontiers', 'ok'], none: ['je ne peux pas', 'peux pas'], next: 'bye_yes', step: 'football' },
        { id: 'no', any: ['non', 'je ne peux pas', 'peux pas', 'une autre fois', 'pas ce soir'], next: 'bye_no', step: 'football' },
      ],
    }),
    node({
      id: 'team',
      emotion: 'excited',
      say: [say(L('Génial ! Et tu es fan de quelle équipe ? Moi, c’est le PSG, évidemment.', 'Great! And which team are you a fan of? Mine’s PSG, obviously.', 'رائع! ومن فريقك المفضّل؟ أنا أشجّع باريس سان جيرمان طبعًا.'))],
      suggestions: [S('Je suis fan d’Al-Ahly !', 'I’m an Al Ahly fan!', 'أنا من مشجّعي الأهلي!'), S('Le PSG, comme toi !', 'PSG, like you!', 'باريس سان جيرمان، مثلك!'), S('Aucune, en fait.', 'None, actually.', 'لا فريق، في الحقيقة.')],
      intents: [{ id: 'team', any: ['psg', 'ahly', 'al-ahly', 'zamalek', 'marseille', 'om', 'real', 'barça', 'liverpool', 'aucune', 'aucun', 'fan', 'équipe', 'je supporte', 'comme toi'], next: 'bye_yes', step: 'football' }],
    }),
    node({
      id: 'bye_yes',
      end: true,
      emotion: 'happy',
      say: [say(L('Super ! Ce soir, vingt et une heures, au café du coin. À plus, {name} !', 'Great! Tonight, nine o’clock, at the café on the corner. See you, {name}!', 'رائع! الليلة في التاسعة، في المقهى المجاور. إلى اللقاء يا {name}!'))],
      intents: [],
    }),
    node({
      id: 'bye_no',
      end: true,
      say: [say(L('Pas de souci. Si tu as besoin de quelque chose, je suis au quatrième. À plus, {name} !', 'No worries. If you need anything, I’m on the fourth floor. See you, {name}!', 'لا مشكلة. إن احتجت شيئًا فأنا في الطابق الرابع. إلى اللقاء يا {name}!'))],
      intents: [],
    }),
  ]),
};

export const THEO_MEET: Scenario = {
  id: 'par_theo',
  locationId: 'par_tandem',
  characterId: 'theo',
  level: 'A1',
  title: { en: 'Meet your language-exchange partner', ar: 'لقاء شريكك في تبادل اللغة' },
  setup: { en: 'The language exchange meets every Thursday in a café in Belleville. Théo studies Arabic at INALCO. Tell him your name, how long you have been learning French, and plan the next meeting.', ar: 'لقاء تبادل اللغة كل خميس في مقهى في بيلفيل، وتيو يدرس العربية في معهد «إينالكو»: اسمك، ومدة تعلّمك للفرنسية، ثم الاتفاق على اللقاء القادم.' },
  minutes: 3,
  steps: [
    { id: 'name', text: { en: 'Say your name', ar: 'ذكر اسمك' } },
    { id: 'time', text: { en: 'Say how long you have been learning', ar: 'مدة تعلّمك' } },
    { id: 'plan', text: { en: 'Agree on the next meeting', ar: 'الاتفاق على اللقاء القادم' } },
  ],
  start: 'start',
  nodes: asRecord([
    node({
      id: 'start',
      emotion: 'happy',
      say: [say(L('Salut ! Tu viens pour le tandem ? Moi, c’est Théo. J’apprends l’arabe à l’INALCO. Tu t’appelles comment ?', 'Hi! Are you here for the language exchange? I’m Théo. I’m learning Arabic at INALCO. What’s your name?', 'أهلًا! هل جئت من أجل تبادل اللغة؟ أنا تيو. أتعلّم العربية في معهد «إينالكو». ما اسمك؟'))],
      suggestions: [S('Oui ! Je m’appelle {name}.', 'Yes! My name is {name}.', 'نعم! اسمي {name}.'), S('Oui, moi, c’est {name}.', 'Yes, I’m {name}.', 'نعم، أنا {name}.')],
      intents: [tellName('since')],
    }),
    node({
      id: 'since',
      say: [say(L('Trop bien, {name} ! Tu apprends le français depuis combien de temps ?', 'Great, {name}! How long have you been learning French?', 'رائع يا {name}! منذ متى بدأ تعلّمك للفرنسية؟'))],
      suggestions: [S('Depuis trois mois.', 'For three months.', 'منذ ثلاثة أشهر.'), S('Depuis un an.', 'For a year.', 'منذ سنة.'), S('Je commence !', 'I’m just starting!', 'ما زلت في البداية!')],
      intents: [{ id: 'how_long', any: ['mois', 'an', 'ans', 'année', 'semaine', 'semaines', 'jours', 'commence', 'débute', 'depuis'], next: 'next_week', step: 'time', ideal: L('Depuis trois mois.', 'For three months.', 'منذ ثلاثة أشهر.') }],
    }),
    node({
      id: 'next_week',
      emotion: 'excited',
      say: [say(L('Tu parles déjà bien ! Alors, on se revoit jeudi prochain ? Une demi-heure en français, une demi-heure en arabe.', 'You already speak well! So, shall we meet again next Thursday? Half an hour in French, half an hour in Arabic.', 'كلامك جيد من الآن! إذن، هل نلتقي الخميس القادم؟ نصف ساعة بالفرنسية، ونصف ساعة بالعربية.'))],
      suggestions: [S('Oui, bonne idée !', 'Yes, good idea!', 'نعم، فكرة جيدة!'), S('Jeudi, je ne peux pas. Vendredi ?', 'I can’t on Thursday. Friday?', 'لا أستطيع يوم الخميس. الجمعة؟')],
      intents: [
        { id: 'friday', any: ['vendredi', 'je ne peux pas', 'peux pas', 'un autre jour'], next: 'bye_friday', step: 'plan', boost: 5 },
        { id: 'yes', any: ['oui', 'bonne idée', 'd’accord', 'avec plaisir', 'parfait', 'super', 'ok', 'volontiers'], next: 'bye', step: 'plan', ideal: L('Oui, bonne idée !', 'Yes, good idea!', 'نعم، فكرة جيدة!') },
      ],
    }),
    node({ id: 'bye', end: true, emotion: 'happy', say: [say(L('Génial ! À jeudi, {name}. Salut !', 'Great! See you Thursday, {name}. Bye!', 'رائع! إلى الخميس يا {name}. سلام!'))], intents: [] }),
    node({ id: 'bye_friday', end: true, emotion: 'happy', say: [say(L('Pas de problème, vendredi alors ! À vendredi, {name}.', 'No problem, Friday then! See you Friday, {name}.', 'لا مشكلة، الجمعة إذن! إلى الجمعة يا {name}.'))], intents: [] }),
  ]),
};
