// Paris's street in French (French step 1), in Belleville: five shops, where the staff say vous. Martine's boulangerie (a baguette or a
// tradition, and 「Bonjour」 before anything else: an order without it is answered 「Bonjour d’abord !」), the Café du Square (a café crème,
// and the bill, which a Paris waiter never brings before it is asked for: 「L’addition, s’il vous plaît !」), Rachid's stall at the
// Belleville market (a kilo or a livre, half a kilo, of tomatoes; fresh mint for tea), Yann's crêpe stand (a crêpe is sweet, a galette is
// savoury) and the counter at Belleville station (a Navigo Easy card, then tickets on it).
import type { AvatarSpec, Character, IntentDef, Scenario } from '../types';
import { L, S, asRecord, node, say } from '../tokyo/dsl';
import { PAY_CHIPS_FR, askToPayFr, payIntentsFr, saleDoneFr, shortOfMoneyFr } from './common';

/** cents, by slot option (at the market by the livre, half a kilo: a kilo is two); a ticket as Île-de-France Mobilités sells it in 2026 */
export const PARIS_PRICES: Record<string, number> = {
  baguette: 120, tradition: 140, croissant: 140, painchoc: 160, eclair: 350, flan: 320,
  cafe: 250, creme: 380, the: 380, chocolat: 450, jus: 550, tartine: 350, omelette: 850,
  tomates: 175, pommes: 140, clementines: 160, courgettes: 150, menthe: 100, coriandre: 100, persil: 100,
  sucre: 400, citron: 450, choco: 500, confiture: 450, oeuf: 750, champignons: 800, limonade: 300,
  navigo: 200, ticket: 255, dix: 2550, jour: 1230,
};

const person = (id: string, name: string, ar: string, age: number, job: [string, string], bio: [string, string], personality: [string, string], interests: string[], voice: 'f' | 'm', avatar: AvatarSpec, scenarioId: string): Character => ({
  id,
  name: { ja: name, reading: name, en: name, ar },
  age,
  job: { en: job[0], ar: job[1] },
  bio: { en: bio[0], ar: bio[1] },
  personality: { en: personality[0], ar: personality[1] },
  interests,
  speaking: { rate: 1, pitch: voice === 'f' ? 1.06 : 0.96, voice },
  avatar,
  locationId: scenarioId,
  scenarioId,
});

export const MARTINE = person('martine', 'Martine Lefèvre', 'مارتين لوفيفر', 58, ['Baker at the boulangerie', 'خبّازة في المخبز'],
  ['Has run the boulangerie on rue de Belleville for thirty years with her husband, who bakes at night. Greets every customer with a firm “Bonjour !” and waits for one back.', 'تدير المخبز في شارع بيلفيل منذ ثلاثين عامًا مع زوجها الذي يخبز ليلًا. تستقبل كل زبون بـ«Bonjour!» واضحة، وتنتظر مثلها.'],
  ['Polite, exacting, generous', 'مهذّبة، صارمة، كريمة'], ['food', 'books'], 'f',
  { skin: '#f1d3bd', hair: { style: 'bun', color: '#a8a29a' }, top: '#f6efe4', bottom: '#3d3530', shoes: '#2b2420', accent: '#b5651d', accessories: ['apron', 'glasses'] }, 'par_boulangerie');
export const ANTOINE = person('antoine', 'Antoine Dubois', 'أنطوان دوبوا', 41, ['Waiter at the Café du Square', 'نادل في «كافيه دو سكوار»'],
  ['Has waited tables on the boulevard for twenty years. Quick and dry, and never brings the bill before it is asked for: in Paris, that would be rushing a customer.', 'يعمل نادلًا على الجادة منذ عشرين عامًا. سريع وجاف الطبع، ولا يُحضر الحساب أبدًا قبل أن يُطلب: ففي باريس يُعدّ ذلك استعجالًا للزبون.'],
  ['Quick, dry, secretly kind', 'سريع، جاف الطبع، طيّب في السر'], ['sports', 'movies'], 'm',
  { skin: '#efcfb4', hair: { style: 'short', color: '#2a2420' }, top: '#ffffff', bottom: '#1a1a1a', shoes: '#111111', accent: '#1a1a1a', accessories: ['apron', 'tie'] }, 'par_cafe');
export const RACHID = person('rachid', 'Rachid Mansouri', 'رشيد منصوري', 52, ['Greengrocer at the Belleville market', 'بائع خضار وفاكهة في سوق بيلفيل'],
  ['Has sold fruit and vegetables at the Belleville market every Tuesday and Friday for twenty-five years. Calls out his prices louder than anyone and always has fresh mint for tea.', 'يبيع الخضار والفاكهة في سوق بيلفيل كل ثلاثاء وجمعة منذ خمسة وعشرين عامًا. ينادي بأسعاره أعلى من الجميع، وعنده دائمًا نعناع طازج للشاي.'],
  ['Loud, funny, generous', 'عالي الصوت، مرح، كريم'], ['food', 'sports'], 'm',
  { skin: '#c89a74', hair: { style: 'short', color: '#3a3a3a' }, top: '#2f6b3a', bottom: '#3b3631', shoes: '#2a2a2a', accent: '#e0a526', accessories: ['cap', 'apron'] }, 'par_marche');
export const YANN = person('yann', 'Yann Le Goff', 'يان لوغوف', 34, ['Crêpe maker on the boulevard', 'صانع كريب على الجادة'],
  ['Came from Brittany, the home of crêpes, with his grandmother’s recipe and a hot plate. A galette is savoury and made of buckwheat, a crêpe is sweet: he will say it twice.', 'جاء من بريتاني، موطن الكريب، بوصفة جدته وصفيحة ساخنة. «الغاليت» مالحة ومن دقيق الحنطة السوداء، و«الكريب» حلوة: وسيقول ذلك مرتين.'],
  ['Cheerful, proud of Brittany, chatty', 'مرح، فخور ببريتاني، كثير الكلام'], ['food', 'music'], 'm',
  { skin: '#f0d2bc', hair: { style: 'spiky', color: '#c08a4a' }, top: '#1f3f7a', bottom: '#2c2c34', shoes: '#3a2a1e', accent: '#ffffff', accessories: ['apron', 'beanie'] }, 'par_creperie');
export const SYLVIE = person('sylvie', 'Sylvie Martin', 'سيلفي مارتان', 49, ['Station agent at the Métro', 'موظفة في محطة المترو'],
  ['Has worked at Belleville station for fifteen years. Explains the Navigo Easy card to every newcomer, slowly, and twice if needed.', 'تعمل في محطة بيلفيل منذ خمسة عشر عامًا. تشرح بطاقة «نافيغو إيزي» لكل قادم جديد، ببطء، ومرتين إن لزم الأمر.'],
  ['Calm, clear, patient', 'هادئة، واضحة، صبورة'], ['travel', 'books'], 'f',
  { skin: '#e9c4a6', hair: { style: 'bob', color: '#5a3d2b' }, top: '#1b4f9c', bottom: '#2a2d38', shoes: '#1c1c1c', accent: '#30b46a', accessories: ['glasses'] }, 'par_metro');

const steps = (...s: Array<[string, string, string]>) => s.map(([id, en, ar]) => ({ id, text: { en, ar } }));
const shop = (id: string, characterId: string, level: 'A1' | 'A2', title: [string, string], setup: [string, string], st: Array<[string, string, string]>, nodes: Scenario['nodes']): Scenario => ({
  id,
  locationId: id,
  characterId,
  level,
  title: { en: title[0], ar: title[1] },
  setup: { en: setup[0], ar: setup[1] },
  minutes: 3,
  steps: steps(...st),
  start: 'start',
  nodes,
});

/** a greeting, without which a French shop is not entered */
const HELLO = ['bonjour', 'bonsoir'];
/** a question rather than an order */
const ASKING = ['quoi', 'qu’est-ce', 'différence', 'combien'];

// ---------- the boulangerie: 「Bonjour」 first ----------
const buyBread: IntentDef = {
  id: 'buy',
  slot: 'pain',
  slotRequired: true,
  alsoSlots: ['qty', 'gateau'],
  none: ASKING,
  next: 'more',
  step: 'bread',
  request: true,
  ideal: L('Une baguette, s’il vous plaît.', 'A baguette, please.', 'باغيت من فضلك.'),
};
const askTradition: IntentDef = { id: 'ask_tradition', all: [['tradition'], ['quoi', 'qu’est-ce', 'différence']], next: 'explain', boost: 10 };
export const PAR_BOULANGERIE = shop('par_boulangerie', 'martine', 'A1', ['A baguette at the boulangerie', 'باغيت من المخبز'],
  ['Martine’s boulangerie on rue de Belleville. In France «Bonjour» comes before anything else. Then buy some bread, maybe something sweet, and pay.', 'مخبز مارتين في شارع بيلفيل. في فرنسا تأتي «Bonjour» قبل أي شيء، ثم الخبز، وربما شيء حلو، ثم الدفع.'],
  [['greet', 'Say hello first', 'التحية أولًا'], ['bread', 'Buy bread', 'شراء خبز'], ['more', 'Anything else?', 'شيء آخر؟'], ['pay', 'Pay', 'الدفع']],
  asRecord([
    node({
      id: 'start',
      emotion: 'happy',
      say: [say(L('Bonjour ! Je vous écoute.', 'Hello! What can I do for you?', 'مرحبًا! بماذا أخدمك؟'))],
      suggestions: [
        S('Bonjour madame !', 'Hello, madam!', 'مرحبًا يا سيدتي!'),
        S('Bonjour ! Une baguette, s’il vous plaît.', 'Hello! A baguette, please.', 'مرحبًا! باغيت من فضلك.'),
        S('Bonjour ! C’est quoi, une tradition ?', 'Hello! What’s a tradition?', 'مرحبًا! ما هي «التراديسيون»؟'),
      ],
      intents: [
        { ...buyBread, id: 'greet_order', all: [HELLO], step: 'greet', ideal: L('Bonjour ! Une baguette, s’il vous plaît.', 'Hello! A baguette, please.', 'مرحبًا! باغيت من فضلك.') },
        { ...askTradition, id: 'greet_ask', all: [HELLO, ...askTradition.all!], step: 'greet', boost: 12 },
        { id: 'greet', any: HELLO, next: 'order', step: 'greet' },
        {
          id: 'salut',
          any: ['salut', 'coucou'],
          none: HELLO,
          stay: true,
          boost: 10,
          reply: L('« Salut » ? Ça, c’est pour les copains ! Ici, on dit « bonjour ».', '“Salut”? That’s for your mates! Here we say “bonjour”.', '«Salut»؟ هذه للأصحاب! هنا نقول «bonjour».'),
        },
        {
          id: 'no_hello',
          slot: 'pain',
          slotRequired: true,
          none: HELLO,
          stay: true,
          boost: 5,
          reply: L('Bonjour d’abord, s’il vous plaît ! En France, on dit toujours bonjour.', 'Hello first, please! In France we always say hello.', 'التحية أولًا من فضلك! في فرنسا نقول «bonjour» دائمًا.'),
        },
      ],
    }),
    node({
      id: 'order',
      say: [say(L('Alors, qu’est-ce qu’il vous faut ?', 'So, what would you like?', 'إذن، ماذا أحضر لك؟'))],
      suggestions: [
        S('Une baguette, s’il vous plaît.', 'A baguette, please.', 'باغيت من فضلك.'),
        S('Deux croissants, s’il vous plaît.', 'Two croissants, please.', 'كرواسونان من فضلك.'),
        S('Deux pains au chocolat, s’il vous plaît.', 'Two pains au chocolat, please.', 'قطعتا «بان أو شوكولا» من فضلك.'),
      ],
      intents: [buyBread, askTradition],
    }),
    node({
      id: 'explain',
      emotion: 'excited',
      say: [say(L('La tradition, c’est la baguette à l’ancienne : plus croustillante, et un peu plus chère.', 'The tradition is the old-style baguette: crustier, and a little dearer.', '«التراديسيون» هي الباغيت على الطريقة القديمة: أكثر قرمشة، وأغلى قليلًا.'))],
      suggestions: [S('Alors une tradition, s’il vous plaît.', 'A tradition, then, please.', 'إذن «تراديسيون» من فضلك.'), S('Une baguette, s’il vous plaît.', 'A baguette, please.', 'باغيت من فضلك.')],
      intents: [buyBread],
    }),
    node({
      id: 'more',
      step: 'bread',
      say: [say(L('Et avec ceci ?', 'Anything else?', 'وماذا أيضًا؟'))],
      suggestions: [
        S('Un éclair au chocolat, s’il vous plaît.', 'A chocolate éclair, please.', 'إكلير بالشوكولاتة من فضلك.'),
        S('Une part de flan, s’il vous plaît.', 'A slice of flan, please.', 'قطعة «فلان» من فضلك.'),
        S('Ce sera tout, merci.', 'That’s all, thank you.', 'هذا كل شيء، شكرًا.'),
      ],
      intents: [
        { id: 'sweet', slot: 'gateau', slotRequired: true, next: 'pay', step: 'more', request: true, ideal: L('Un éclair au chocolat, s’il vous plaît.', 'A chocolate éclair, please.', 'إكلير بالشوكولاتة من فضلك.') },
        { id: 'no_more', any: ['ce sera tout', 'c’est tout', 'rien', 'non', 'ça ira'], next: 'pay', step: 'more' },
      ],
    }),
    node({ id: 'pay', say: askToPayFr(), suggestions: PAY_CHIPS_FR, intents: payIntentsFr('bye') }),
    saleDoneFr(L('Merci ! Bonne journée !', 'Thank you! Have a good day!', 'شكرًا! يومك سعيد!')),
    shortOfMoneyFr(),
  ]),
);

// ---------- the Café du Square: the bill is asked for ----------
const orderCafe: IntentDef = {
  id: 'order',
  slot: 'boisson',
  slotRequired: true,
  alsoSlots: ['qty', 'cafeManger'],
  next: 'food',
  step: 'order',
  request: true,
  ideal: L('Un café, s’il vous plaît.', 'A coffee, please.', 'قهوة من فضلك.'),
};
export const PAR_CAFE = shop('par_cafe', 'antoine', 'A1', ['A coffee at the café', 'قهوة في المقهى'],
  ['The Café du Square, on the boulevard. Order a drink and maybe something to eat. In Paris the waiter never brings the bill before it is asked for: ask for «l’addition», then pay.', 'مقهى «كافيه دو سكوار» على الجادة: طلب مشروب، وربما شيء للأكل. في باريس لا يُحضر النادل الحساب قبل أن يُطلب: طلب «l’addition»، ثم الدفع.'],
  [['order', 'Order a drink', 'طلب مشروب'], ['food', 'Something to eat?', 'شيء للأكل؟'], ['bill', 'Ask for the bill', 'طلب الحساب'], ['pay', 'Pay', 'الدفع']],
  asRecord([
    node({
      id: 'start',
      emotion: 'happy',
      say: [say(L('Bonjour ! Qu’est-ce que je vous sers ?', 'Hello! What can I get you?', 'مرحبًا! ماذا أقدّم لك؟'))],
      suggestions: [
        S('Bonjour ! Un café, s’il vous plaît.', 'Hello! A coffee, please.', 'مرحبًا! قهوة من فضلك.'),
        S('Un café crème, s’il vous plaît.', 'A café crème, please.', 'قهوة بالحليب من فضلك.'),
        S('Qu’est-ce que vous me conseillez ?', 'What do you recommend?', 'بماذا تنصحني؟'),
      ],
      intents: [orderCafe, { id: 'recommend', any: ['conseillez', 'conseilles', 'recommandez', 'recommandes', 'conseil'], next: 'tip' }],
    }),
    node({
      id: 'tip',
      emotion: 'excited',
      say: [say(L('Un café crème et une tartine : c’est le petit déjeuner parisien !', 'A café crème and a tartine: the Parisian breakfast!', 'قهوة بالحليب و«تارتين» (خبز بالزبدة والمربى): إنه الفطور الباريسي!'))],
      suggestions: [S('Alors un café crème, s’il vous plaît.', 'A café crème, then, please.', 'إذن قهوة بالحليب من فضلك.'), S('Un chocolat chaud, s’il vous plaît.', 'A hot chocolate, please.', 'شوكولاتة ساخنة من فضلك.')],
      intents: [orderCafe],
    }),
    node({
      id: 'food',
      say: [
        say(L('Très bien. Autre chose ?', 'Very good. Anything else?', 'حسنًا. شيء آخر؟'), { slot: 'cafeManger', in: ['tartine', 'omelette'] }),
        say(L('Très bien. Et avec ça, une tartine ? Une omelette ?', 'Very good. And with that, a tartine? An omelette?', 'حسنًا. ومعه «تارتين»؟ أم «أومليت»؟')),
      ],
      suggestions: [
        S('Une tartine, s’il vous plaît.', 'A tartine, please.', '«تارتين» من فضلك.'),
        S('Une omelette au fromage, s’il vous plaît.', 'A cheese omelette, please.', 'أومليت بالجبن من فضلك.'),
        S('Non merci, c’est tout.', 'No thanks, that’s all.', 'لا شكرًا، هذا كل شيء.'),
      ],
      intents: [
        { id: 'food', slot: 'cafeManger', slotRequired: true, next: 'served', request: true, ideal: L('Une tartine, s’il vous plaît.', 'A tartine, please.', '«تارتين» من فضلك.') },
        { id: 'no_more', any: ['c’est tout', 'ce sera tout', 'rien', 'non', 'ça ira'], next: 'served' },
      ],
    }),
    node({
      id: 'served',
      step: 'food',
      say: [say(L('Et voilà ! Bonne dégustation.', 'There you go! Enjoy.', 'ها هو! بالهناء والشفاء.'))],
      suggestions: [
        S('Merci ! C’est très bon.', 'Thanks! It’s very good.', 'شكرًا! إنه لذيذ جدًا.'),
        S('L’addition, s’il vous plaît !', 'The bill, please!', 'الحساب من فضلك!'),
        S('Je peux payer, s’il vous plaît ?', 'Can I pay, please?', 'هل يمكنني الدفع من فضلك؟'),
      ],
      intents: [
        { id: 'bill', any: ['addition', 'payer', 'je vous dois', 'combien'], next: 'pay', step: 'bill', request: true, ideal: L('L’addition, s’il vous plaît !', 'The bill, please!', 'الحساب من فضلك!') },
        { id: 'good', any: ['bon', 'délicieux', 'excellent', 'parfait', 'merci'], none: ['addition', 'payer'], stay: true, reply: L('Merci ! Prenez votre temps.', 'Thank you! Take your time.', 'شكرًا! على راحتك.') },
      ],
    }),
    node({ id: 'pay', say: askToPayFr(), suggestions: PAY_CHIPS_FR, intents: payIntentsFr('bye') }),
    saleDoneFr(L('Merci beaucoup, bonne journée !', 'Thank you very much, have a good day!', 'شكرًا جزيلًا، يومك سعيد!')),
    shortOfMoneyFr(),
  ]),
);

// ---------- the Belleville market: by the kilo or the livre ----------
/** the fruit or vegetables named with their weight in one breath (「Un kilo de tomates」): straight to the extras */
const PRODUCE = ['tomate', 'tomates', 'pomme', 'pommes', 'clémentine', 'clémentines', 'courgette', 'courgettes'];
const pickWeighed: IntentDef = {
  id: 'pick_weighed',
  slot: 'poids',
  slotRequired: true,
  alsoSlots: ['marche'],
  all: [PRODUCE],
  none: ['combien', 'prix'],
  next: 'extra',
  step: 'pick',
  request: true,
  boost: 5,
  ideal: L('Un kilo de tomates, s’il vous plaît.', 'A kilo of tomatoes, please.', 'كيلو طماطم من فضلك.'),
};
const pickProduce: IntentDef = { id: 'pick', slot: 'marche', slotRequired: true, none: ['combien', 'prix'], next: 'weight', step: 'pick', request: true, ideal: L('Des tomates, s’il vous plaît.', 'Some tomatoes, please.', 'طماطم من فضلك.') };
export const PAR_MARCHE = shop('par_marche', 'rachid', 'A1', ['Fruit and vegetables at the market', 'خضار وفاكهة من السوق'],
  ['Rachid’s stall at the Belleville market, on Tuesdays and Fridays. Choose some fruit or vegetables, say how much (a livre is half a kilo), maybe take some fresh mint, and pay.', 'كشك رشيد في سوق بيلفيل، أيام الثلاثاء والجمعة: اختيار خضار أو فاكهة، ثم الكمية («الليفر» نصف كيلو)، وربما نعناع طازج، ثم الدفع.'],
  [['pick', 'Choose fruit or vegetables', 'اختيار خضار أو فاكهة'], ['weight', 'Say how much', 'ذكر الكمية'], ['pay', 'Pay', 'الدفع']],
  asRecord([
    node({
      id: 'start',
      emotion: 'happy',
      say: [say(L('Bonjour ! Allez, regardez mes belles tomates ! Qu’est-ce que je vous mets ?', 'Hello! Come on, look at my lovely tomatoes! What can I get you?', 'مرحبًا! هيا، انظروا إلى طماطمي الجميلة! ماذا أضع لك؟'))],
      suggestions: [
        S('Bonjour ! Un kilo de tomates, s’il vous plaît.', 'Hello! A kilo of tomatoes, please.', 'مرحبًا! كيلو طماطم من فضلك.'),
        S('Une livre de clémentines, s’il vous plaît.', 'Half a kilo of clementines, please.', 'نصف كيلو يوسفي من فضلك.'),
        S('Elles sont à combien, les pommes ?', 'How much are the apples?', 'بكم التفاح؟'),
      ],
      intents: [pickWeighed, pickProduce, { id: 'price', any: ['combien', 'prix', 'ça coûte'], next: 'price', boost: 10 }],
    }),
    node({
      id: 'price',
      emotion: 'excited',
      say: [say(L('Tout est à petit prix aujourd’hui ! Le prix est sur l’étiquette, c’est le prix du kilo.', 'Everything’s cheap today! The price is on the label: it’s the price per kilo.', 'كل شيء رخيص اليوم! السعر على البطاقة، وهو سعر الكيلو.'))],
      suggestions: [
        S('Alors un kilo de pommes, s’il vous plaît.', 'A kilo of apples, then, please.', 'إذن كيلو تفاح من فضلك.'),
        S('Une livre de tomates, s’il vous plaît.', 'Half a kilo of tomatoes, please.', 'نصف كيلو طماطم من فضلك.'),
        S('Des courgettes, s’il vous plaît.', 'Some courgettes, please.', 'كوسة من فضلك.'),
      ],
      intents: [pickWeighed, pickProduce],
    }),
    node({
      id: 'weight',
      say: [say(L('Très bien. Je vous en mets combien ?', 'Very good. How much shall I give you?', 'حسنًا. كم أضع لك؟'))],
      suggestions: [S('Un kilo, s’il vous plaît.', 'A kilo, please.', 'كيلو من فضلك.'), S('Une livre, s’il vous plaît.', 'Half a kilo, please.', 'نصف كيلو من فضلك.'), S('Deux kilos, s’il vous plaît.', 'Two kilos, please.', 'كيلوان من فضلك.')],
      intents: [{ id: 'weigh', slot: 'poids', slotRequired: true, next: 'extra', step: 'weight', request: true, ideal: L('Un kilo, s’il vous plaît.', 'A kilo, please.', 'كيلو من فضلك.') }],
    }),
    node({
      id: 'extra',
      step: 'weight',
      say: [say(L('Et avec ça ? J’ai de la menthe fraîche, pour le thé !', 'Anything else? I have fresh mint, for tea!', 'وماذا أيضًا؟ عندي نعناع طازج، للشاي!'))],
      suggestions: [S('Oui, une botte de menthe, s’il vous plaît.', 'Yes, a bunch of mint, please.', 'نعم، حزمة نعناع من فضلك.'), S('Non merci, c’est tout.', 'No thanks, that’s all.', 'لا شكرًا، هذا كل شيء.')],
      intents: [
        { id: 'herbs', slot: 'herbes', slotRequired: true, next: 'pay', request: true, ideal: L('Une botte de menthe, s’il vous plaît.', 'A bunch of mint, please.', 'حزمة نعناع من فضلك.') },
        { id: 'no_more', any: ['c’est tout', 'ce sera tout', 'rien', 'non', 'ça ira'], next: 'pay' },
      ],
    }),
    node({ id: 'pay', say: askToPayFr(), suggestions: PAY_CHIPS_FR, intents: payIntentsFr('bye') }),
    saleDoneFr(L('Merci, et à la prochaine !', 'Thanks, and see you next time!', 'شكرًا، وإلى المرة القادمة!')),
    shortOfMoneyFr(),
  ]),
);

// ---------- the crêpe stand: a crêpe is sweet, a galette savoury ----------
const orderCrepe: IntentDef = {
  id: 'crepe',
  slot: 'crepe',
  slotRequired: true,
  alsoSlots: ['qty', 'galette', 'crepeBoisson'],
  none: ['différence', 'c’est quoi'],
  next: 'drink',
  step: 'order',
  request: true,
  ideal: L('Une crêpe au sucre, s’il vous plaît.', 'A sugar crêpe, please.', 'كريب بالسكر من فضلك.'),
};
const orderGalette: IntentDef = {
  ...orderCrepe,
  id: 'galette',
  slot: 'galette',
  alsoSlots: ['qty', 'crepe', 'crepeBoisson'],
  ideal: L('Une galette œuf-fromage, s’il vous plaît.', 'An egg-and-cheese galette, please.', 'غاليت بالبيض والجبن من فضلك.'),
};
export const PAR_CREPERIE = shop('par_creperie', 'yann', 'A1', ['A crêpe on the boulevard', 'كريب على الجادة'],
  ['Yann’s crêpe stand on the boulevard. A crêpe is sweet, a galette (buckwheat) is savoury. Choose one, something to drink, and pay.', 'كشك يان للكريب على الجادة: «الكريب» حلوة، و«الغاليت» (من الحنطة السوداء) مالحة. اختيار واحدة، ومشروب، ثم الدفع.'],
  [['order', 'Order a crêpe or a galette', 'طلب كريب أو غاليت'], ['drink', 'Something to drink', 'شيء للشرب'], ['pay', 'Pay', 'الدفع']],
  asRecord([
    node({
      id: 'start',
      emotion: 'happy',
      say: [say(L('Bonjour ! Une crêpe ? Une galette ? Tout est fait minute !', 'Hello! A crêpe? A galette? Everything’s made to order!', 'مرحبًا! كريب؟ غاليت؟ كل شيء يُحضَّر في الحال!'))],
      suggestions: [
        S('Bonjour ! Une crêpe au chocolat, s’il vous plaît.', 'Hello! A chocolate crêpe, please.', 'مرحبًا! كريب بالشوكولاتة من فضلك.'),
        S('Une galette œuf-fromage, s’il vous plaît.', 'An egg-and-cheese galette, please.', 'غاليت بالبيض والجبن من فضلك.'),
        S('C’est quoi, la différence ?', 'What’s the difference?', 'ما الفرق؟'),
      ],
      intents: [orderCrepe, orderGalette, { id: 'difference', any: ['différence', 'c’est quoi', 'qu’est-ce que c’est'], next: 'explain', boost: 10 }],
    }),
    node({
      id: 'explain',
      emotion: 'excited',
      say: [say(L('La galette, c’est salé, avec de la farine de sarrasin. La crêpe, c’est sucré. En Bretagne, on mange les deux !', 'A galette is savoury, made with buckwheat flour. A crêpe is sweet. In Brittany we eat both!', 'الغاليت مالحة ومن دقيق الحنطة السوداء، والكريب حلوة. في بريتاني نأكل الاثنتين!'))],
      suggestions: [
        S('Alors une galette aux champignons, s’il vous plaît.', 'A mushroom galette, then, please.', 'إذن غاليت بالفطر من فضلك.'),
        S('Une crêpe au citron, s’il vous plaît.', 'A lemon crêpe, please.', 'كريب بالليمون من فضلك.'),
      ],
      intents: [orderCrepe, orderGalette],
    }),
    node({
      id: 'drink',
      say: [
        say(L('C’est parti ! Autre chose ?', 'Coming up! Anything else?', 'حالًا! شيء آخر؟'), { slot: 'crepeBoisson', in: ['limonade', 'chocolat'] }),
        say(L('C’est parti ! Et avec ça, une boisson ?', 'Coming up! And with that, a drink?', 'حالًا! ومعها مشروب؟')),
      ],
      suggestions: [S('Une limonade, s’il vous plaît.', 'A lemonade, please.', 'ليموناضة من فضلك.'), S('Un chocolat chaud, s’il vous plaît.', 'A hot chocolate, please.', 'شوكولاتة ساخنة من فضلك.'), S('Non merci, ça ira.', 'No thanks, that’s fine.', 'لا شكرًا، هذا يكفي.')],
      intents: [
        { id: 'drink', slot: 'crepeBoisson', slotRequired: true, next: 'pay', step: 'drink', request: true, ideal: L('Une limonade, s’il vous plaît.', 'A lemonade, please.', 'ليموناضة من فضلك.') },
        { id: 'no_drink', any: ['non', 'ça ira', 'c’est tout', 'ce sera tout', 'rien'], next: 'pay', step: 'drink' },
      ],
    }),
    node({ id: 'pay', say: askToPayFr(), suggestions: PAY_CHIPS_FR, intents: payIntentsFr('bye') }),
    saleDoneFr(L('Merci ! Attention, c’est chaud. Bon appétit !', 'Thanks! Careful, it’s hot. Enjoy your meal!', 'شكرًا! حذارِ، إنها ساخنة. بالهناء والشفاء!')),
    shortOfMoneyFr(),
  ]),
);

// ---------- the Métro counter: a Navigo Easy card, then tickets ----------
const askCard: IntentDef = {
  id: 'card',
  slot: 'passe',
  slotRequired: true,
  alsoSlots: ['qty'],
  next: 'how_many',
  step: 'card',
  request: true,
  ideal: L('Je voudrais une carte Navigo Easy, s’il vous plaît.', 'I’d like a Navigo Easy card, please.', 'أريد بطاقة «نافيغو إيزي» من فضلك.'),
};
/** the card and its tickets in one breath (「Une carte et dix tickets」): straight to the till */
const cardAndTickets: IntentDef = {
  ...askCard,
  id: 'card_tickets',
  slot: 'titre',
  alsoSlots: ['passe', 'qty'],
  all: [['carte', 'navigo', 'passe']],
  next: 'pay',
  boost: 5,
  ideal: L('Une carte et dix tickets, s’il vous plaît.', 'A card and ten tickets, please.', 'بطاقة وعشر تذاكر من فضلك.'),
};
export const PAR_METRO = shop('par_metro', 'sylvie', 'A1', ['Tickets for the Métro', 'تذاكر للمترو'],
  ['The counter at Belleville station. Tickets go on a Navigo Easy card (two euros, once). Ask for the card, say how many tickets, and pay.', 'شبّاك محطة بيلفيل: التذاكر تُحمَّل على بطاقة «نافيغو إيزي» (يوروان، مرة واحدة). طلب البطاقة، ثم عدد التذاكر، ثم الدفع.'],
  [['card', 'Ask for a Navigo Easy card', 'طلب بطاقة «نافيغو إيزي»'], ['tickets', 'Say how many tickets', 'ذكر عدد التذاكر'], ['pay', 'Pay', 'الدفع']],
  asRecord([
    node({
      id: 'start',
      emotion: 'happy',
      say: [say(L('Bonjour ! Je peux vous aider ?', 'Hello! Can I help you?', 'مرحبًا! هل يمكنني مساعدتك؟'))],
      suggestions: [
        S('Bonjour ! Je voudrais une carte Navigo Easy, s’il vous plaît.', 'Hello! I’d like a Navigo Easy card, please.', 'مرحبًا! أريد بطاقة «نافيغو إيزي» من فضلك.'),
        S('Une carte et dix tickets, s’il vous plaît.', 'A card and ten tickets, please.', 'بطاقة وعشر تذاكر من فضلك.'),
        S('Comment ça marche, le métro ?', 'How does the Métro work?', 'كيف يعمل المترو؟'),
      ],
      intents: [
        cardAndTickets,
        askCard,
        {
          id: 'tickets_first',
          any: ['ticket', 'tickets', 'forfait'],
          stay: true,
          reply: L('D’abord, il vous faut une carte Navigo Easy : les tickets vont dessus.', 'First you need a Navigo Easy card: the tickets go on it.', 'أولًا تلزمك بطاقة «نافيغو إيزي»: التذاكر تُحمَّل عليها.'),
        },
        { id: 'how', any: ['comment ça marche', 'comment', 'expliquer', 'expliquez'], next: 'explain', boost: 5 },
      ],
    }),
    node({
      id: 'explain',
      say: [say(L('C’est simple : vous achetez une carte Navigo Easy, deux euros, et vous mettez des tickets dessus. Un ticket, c’est un trajet.', 'It’s simple: you buy a Navigo Easy card, two euros, and put tickets on it. One ticket is one journey.', 'الأمر بسيط: تُشترى بطاقة «نافيغو إيزي» بيورويْن، وتُحمَّل عليها التذاكر. كل تذكرة رحلة واحدة.'))],
      suggestions: [S('D’accord. Une carte Navigo Easy, s’il vous plaît.', 'Okay. A Navigo Easy card, please.', 'حسنًا. بطاقة «نافيغو إيزي» من فضلك.'), S('Une carte et dix tickets, s’il vous plaît.', 'A card and ten tickets, please.', 'بطاقة وعشر تذاكر من فضلك.')],
      intents: [cardAndTickets, askCard],
    }),
    node({
      id: 'how_many',
      say: [say(L('Voilà votre carte. Je vous mets combien de tickets dessus ?', 'Here’s your card. How many tickets shall I put on it?', 'هذه بطاقتك. كم تذكرة أحمّل عليها؟'))],
      suggestions: [
        S('Dix tickets, s’il vous plaît.', 'Ten tickets, please.', 'عشر تذاكر من فضلك.'),
        S('Deux tickets, s’il vous plaît.', 'Two tickets, please.', 'تذكرتان من فضلك.'),
        S('Un forfait Navigo Jour, s’il vous plaît.', 'A Navigo day pass, please.', 'اشتراك «نافيغو جور» ليوم واحد من فضلك.'),
      ],
      intents: [{ id: 'tickets', slot: 'titre', slotRequired: true, alsoSlots: ['qty'], next: 'pay', step: 'tickets', request: true, ideal: L('Dix tickets, s’il vous plaît.', 'Ten tickets, please.', 'عشر تذاكر من فضلك.') }],
    }),
    node({ id: 'pay', step: 'tickets', say: askToPayFr(), suggestions: PAY_CHIPS_FR, intents: payIntentsFr('bye') }),
    saleDoneFr(L('Voilà ! Vous passez la carte sur le tourniquet. Bon voyage !', 'There you go! You tap the card on the turnstile. Have a good trip!', 'تم! تُمرَّر البطاقة على البوابة الدوّارة. رحلة سعيدة!')),
    shortOfMoneyFr(),
  ]),
);
