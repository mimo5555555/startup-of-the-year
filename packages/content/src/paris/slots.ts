// The slots of Paris's French conversations. Keys are compared the French way (@lw/core frMatchForms): any letter case, accents or not
// (café = cafe, œuf = oeuf), an apostrophe or a hyphen as a word break or left out (d’Égypte = d egypte, demi-kilo = demi kilo), from the
// start of a word (「croissant」 is in 「croissants」); a key of one or two letters is a whole word (「un」 is not in 「une」). On a tie the
// longer key wins: 「café crème」 is not 「café」, 「pain au chocolat」 is not 「pain」, 「galette aux champignons」 is not 「galette」.
import type { SlotOption } from '../types';
import { FR_LEXICON } from './lexicon';

/** A slot option whose French is dictionary words; the gloss is the last word's unless given; its own words are a key. */
const opt = (id: string, fr: string, keys: string[], en: string[], ar: string[], gloss?: { en: string; ar: string }): SlotOption => {
  const last = fr.split(/[\s’]+/).at(-1)!;
  const e = FR_LEXICON.get(last);
  if (!e) throw new Error(`Slot option ${id}: ${last} is not in the French dictionary`);
  return { id, ja: fr, gloss: gloss ?? { en: e.en.replace(/ \(.*\)$/, ''), ar: e.ar.replace(/ \(.*\)$/, '') }, keys: { ja: [fr, ...keys], en, ar } };
};

export const FR_SLOTS: Record<string, SlotOption[]> = {
  // the boulangerie: a plain 「pain」 is a baguette; a tradition is the old-style one
  pain: [
    opt('baguette', 'baguette', ['baguettes', 'pain'], ['baguette', 'bread', 'a loaf'], ['باغيت', 'خبز'], { en: 'baguette', ar: 'باغيت (خبز فرنسي طويل)' }),
    opt('tradition', 'tradition', ['traditions', 'tradi', 'baguette tradition', 'baguette de tradition'], ['tradition', 'traditional baguette', 'old-style baguette'], ['تراديسيون', 'باغيت تقليدية'], { en: 'tradition (the old-style baguette)', ar: '«تراديسيون» (باغيت على الطريقة القديمة)' }),
    opt('croissant', 'croissant', ['croissants'], ['croissant', 'croissants'], ['كرواسون']),
    opt('painchoc', 'pain au chocolat', ['pains au chocolat', 'chocolatine', 'chocolatines'], ['pain au chocolat', 'chocolate croissant', 'chocolate pastry'], ['بان أو شوكولا', 'كرواسون بالشوكولاتة'], { en: 'pain au chocolat (a chocolate pastry)', ar: '«بان أو شوكولا» (معجّنات بالشوكولاتة)' }),
  ],
  gateau: [
    opt('eclair', 'éclair au chocolat', ['éclair', 'éclairs', 'éclairs au chocolat'], ['éclair', 'eclair', 'chocolate éclair'], ['إكلير'], { en: 'chocolate éclair', ar: 'إكلير بالشوكولاتة' }),
    opt('flan', 'part de flan', ['flan', 'flans', 'flan pâtissier'], ['flan', 'custard tart', 'a slice of flan'], ['فلان', 'قطعة فلان'], { en: 'slice of flan (custard tart)', ar: 'قطعة «فلان» (تارت بالكاسترد)' }),
  ],
  // the café: a plain 「café」 is an espresso, the café crème comes with milk
  boisson: [
    opt('cafe', 'café', ['cafés', 'expresso', 'espresso', 'petit noir', 'un noir'], ['coffee', 'espresso', 'black coffee'], ['قهوة', 'إسبريسو'], { en: 'coffee (an espresso)', ar: 'قهوة («إسبريسو»)' }),
    opt('creme', 'café crème', ['crème', 'un crème', 'cafés crème', 'café au lait', 'cappuccino'], ['latte', 'coffee with milk', 'milky coffee', 'café crème'], ['قهوة بالحليب'], { en: 'café crème (coffee with milk)', ar: 'قهوة بالحليب («كافيه كريم»)' }),
    opt('the', 'thé', ['thés', 'thé à la menthe', 'thé vert', 'infusion'], ['tea', 'mint tea'], ['شاي']),
    opt('chocolat', 'chocolat chaud', ['chocolat', 'chocolats', 'chocolats chauds'], ['hot chocolate', 'chocolate'], ['شوكولاتة ساخنة'], { en: 'hot chocolate', ar: 'شوكولاتة ساخنة' }),
    opt('jus', 'jus d’orange', ['jus', 'orange pressée', 'jus de fruits'], ['orange juice', 'juice'], ['عصير برتقال', 'عصير'], { en: 'orange juice', ar: 'عصير برتقال' }),
  ],
  cafeManger: [
    opt('tartine', 'tartine', ['tartines', 'tartine beurrée', 'pain beurre', 'beurre confiture'], ['tartine', 'toast', 'bread and butter'], ['تارتين', 'خبز بالزبدة'], { en: 'tartine (bread with butter and jam)', ar: '«تارتين» (خبز بالزبدة والمربى)' }),
    opt('omelette', 'omelette', ['omelettes', 'omelette au fromage', 'omelette nature'], ['omelette', 'omelet', 'cheese omelette'], ['أومليت', 'عجة']),
  ],
  // Rachid's stall
  marche: [
    opt('tomates', 'tomates', ['tomate'], ['tomatoes', 'tomato'], ['طماطم']),
    opt('pommes', 'pommes', ['pomme'], ['apples', 'apple'], ['تفاح']),
    opt('clementines', 'clémentines', ['clémentine', 'mandarines', 'mandarine'], ['clementines', 'clementine', 'mandarins', 'tangerines'], ['يوسفي', 'كليمنتين', 'مندرين']),
    opt('courgettes', 'courgettes', ['courgette'], ['courgettes', 'courgette', 'zucchini'], ['كوسة', 'كوسا']),
  ],
  // priced by the livre, half a kilo: a livre is one, a kilo two, two kilos four
  poids: [
    opt('one', 'une livre', ['livre', 'demi-kilo', 'un demi-kilo', '500 grammes', 'cinq cents grammes'], ['half a kilo', 'half kilo', '500 grams', 'a pound'], ['نصف كيلو', '500 غرام'], { en: 'a livre (half a kilo)', ar: '«ليفر» (نصف كيلو)' }),
    opt('four', 'deux kilos', ['2 kilos', '2 kg', 'deux kg'], ['two kilos', '2 kilos'], ['كيلوان', '2 كيلو'], { en: 'two kilos', ar: 'كيلوان' }),
    opt('two', 'kilo', ['un kilo', '1 kilo', 'kilos', 'kg'], ['a kilo', 'one kilo', 'kilo'], ['كيلو', 'كيلوغرام'], { en: 'a kilo', ar: 'كيلو' }),
  ],
  // fresh herbs by the bunch (botte): mint for tea
  herbes: [
    opt('menthe', 'botte de menthe', ['menthe', 'de la menthe', 'menthe fraîche'], ['mint', 'a bunch of mint', 'fresh mint'], ['نعناع', 'حزمة نعناع'], { en: 'bunch of mint', ar: 'حزمة نعناع' }),
    opt('coriandre', 'botte de coriandre', ['coriandre'], ['coriander', 'cilantro'], ['كزبرة'], { en: 'bunch of coriander', ar: 'حزمة كزبرة' }),
    opt('persil', 'botte de persil', ['persil'], ['parsley'], ['بقدونس'], { en: 'bunch of parsley', ar: 'حزمة بقدونس' }),
  ],
  // Yann's crêpes, sweet; a plain 「crêpe」 is the sugar one. No bare 「chocolat」 key: 「un chocolat chaud」 is a drink
  crepe: [
    opt('sucre', 'crêpe au sucre', ['sucre', 'au sucre', 'crêpe', 'crêpes', 'beurre sucre', 'crêpe nature'], ['sugar crêpe', 'crêpe with sugar', 'crepe', 'sugar'], ['كريب بالسكر', 'كريب'], { en: 'sugar crêpe', ar: 'كريب بالسكر' }),
    opt('citron', 'crêpe au citron', ['citron', 'au citron', 'sucre citron'], ['lemon crêpe', 'lemon'], ['كريب بالليمون', 'ليمون'], { en: 'lemon crêpe', ar: 'كريب بالليمون' }),
    opt('choco', 'crêpe au chocolat', ['au chocolat', 'crêpe chocolat', 'nutella', 'crêpe nutella'], ['chocolate crêpe', 'nutella'], ['كريب بالشوكولاتة'], { en: 'chocolate crêpe', ar: 'كريب بالشوكولاتة' }),
    opt('confiture', 'crêpe à la confiture', ['confiture', 'à la confiture'], ['jam crêpe', 'crêpe with jam', 'jam'], ['كريب بالمربى', 'مربى'], { en: 'jam crêpe', ar: 'كريب بالمربى' }),
  ],
  // and his galettes, savoury (buckwheat); a plain 「galette」 is the egg-and-cheese one
  galette: [
    opt('oeuf', 'galette œuf-fromage', ['œuf-fromage', 'œuf', 'fromage', 'galette', 'galettes'], ['egg and cheese galette', 'egg and cheese', 'galette'], ['غاليت بالبيض والجبن', 'غاليت'], { en: 'egg-and-cheese galette', ar: 'غاليت بالبيض والجبن' }),
    opt('champignons', 'galette aux champignons', ['champignons', 'champignon', 'aux champignons'], ['mushroom galette', 'mushrooms'], ['غاليت بالفطر', 'فطر'], { en: 'mushroom galette', ar: 'غاليت بالفطر' }),
  ],
  // the drink at the crêpe stand; only 「chocolat chaud」 or 「un chocolat」 is the drink, never a crêpe 「au chocolat」
  crepeBoisson: [
    opt('limonade', 'limonade', ['limonades'], ['lemonade', 'lemon soda'], ['ليموناضة', 'مشروب غازي'], { en: 'lemonade (a fizzy one)', ar: 'ليموناضة (غازية)' }),
    opt('chocolat', 'chocolat chaud', ['un chocolat', 'chocolats chauds'], ['hot chocolate'], ['شوكولاتة ساخنة'], { en: 'hot chocolate', ar: 'شوكولاتة ساخنة' }),
  ],
  // the Métro: the card, bought once, that the tickets go on
  passe: [
    opt('navigo', 'carte Navigo Easy', ['carte', 'navigo', 'navigo easy', 'carte navigo', 'passe navigo', 'passe'], ['navigo card', 'navigo easy', 'travel card', 'card'], ['بطاقة نافيغو', 'بطاقة'], { en: 'Navigo Easy card (for Métro tickets)', ar: 'بطاقة «نافيغو إيزي» (لتذاكر المترو)' }),
  ],
  titre: [
    opt('dix', 'dix tickets', ['10 tickets', 'dix', 'carnet', 'un carnet'], ['ten tickets', '10 tickets', 'ten'], ['عشر تذاكر', '10 تذاكر'], { en: 'ten tickets', ar: 'عشر تذاكر' }),
    opt('ticket', 'ticket', ['tickets', 'un ticket', 'billet', 'billets', 'ticket de métro'], ['ticket', 'a ticket', 'one ticket', 'tickets'], ['تذكرة', 'تذاكر']),
    opt('jour', 'forfait Navigo Jour', ['forfait', 'navigo jour', 'forfait jour', 'pass jour', 'forfait navigo jour'], ['day pass', 'day ticket', 'navigo day pass'], ['اشتراك يومي', 'تذكرة يوم'], { en: 'Navigo Jour (a day pass)', ar: '«نافيغو جور» (اشتراك ليوم واحد)' }),
  ],
  // where you are from, with the preposition French puts after 「Je viens」 (d’Égypte, du Maroc, des États-Unis), so that 「Tu viens
  // {country}」 reads right; a nationality said (「Je suis égyptienne」) is understood too; a country not listed is taken as said
  country: [
    opt('egypt', 'd’Égypte', ['Égypte', 'égyptien'], ['egypt'], ['مصر']),
    opt('morocco', 'du Maroc', ['Maroc', 'marocain'], ['morocco'], ['المغرب']),
    opt('algeria', 'd’Algérie', ['Algérie', 'algérien'], ['algeria'], ['الجزائر']),
    opt('tunisia', 'de Tunisie', ['Tunisie', 'tunisien'], ['tunisia'], ['تونس']),
    opt('lebanon', 'du Liban', ['Liban', 'libanais'], ['lebanon'], ['لبنان']),
    opt('syria', 'de Syrie', ['Syrie', 'syrien'], ['syria'], ['سوريا', 'سورية']),
    opt('saudi', 'd’Arabie saoudite', ['Arabie saoudite', 'Arabie', 'saoudien'], ['saudi arabia', 'saudi'], ['السعودية'], { en: 'Saudi Arabia', ar: 'السعودية' }),
    opt('turkey', 'de Turquie', ['Turquie', 'turc', 'turque'], ['turkey', 'türkiye'], ['تركيا']),
    opt('england', 'd’Angleterre', ['Angleterre', 'Royaume-Uni', 'Grande-Bretagne', 'anglais'], ['england', 'uk', 'britain'], ['إنجلترا', 'بريطانيا']),
    opt('usa', 'des États-Unis', ['États-Unis', 'Amérique', 'américain'], ['usa', 'america', 'the us'], ['أمريكا', 'الولايات المتحدة'], { en: 'the United States', ar: 'الولايات المتحدة' }),
    opt('japan', 'du Japon', ['Japon', 'japonais'], ['japan'], ['اليابان']),
    opt('germany', 'd’Allemagne', ['Allemagne', 'allemand'], ['germany'], ['ألمانيا']),
    opt('spain', 'd’Espagne', ['Espagne', 'espagnol'], ['spain'], ['إسبانيا']),
  ],
  // a hobby, as it reads after 「J’aime」: a verb, or a noun with its article
  hobby: [
    opt('cooking', 'cuisiner', ['cuisine', 'la cuisine', 'faire la cuisine', 'pâtisserie'], ['cooking', 'cook'], ['الطبخ', 'أطبخ']),
    opt('music', 'la musique', ['musique', 'chanter', 'je chante', 'guitare', 'piano', 'concerts'], ['music'], ['الموسيقى', 'موسيقى']),
    opt('sports', 'le sport', ['sport', 'sports', 'foot', 'football', 'jouer au foot', 'courir', 'je cours', 'nager', 'natation', 'vélo', 'basket', 'tennis'], ['sport', 'sports', 'football', 'running'], ['الرياضة', 'كرة القدم']),
    opt('games', 'les jeux vidéo', ['jeux vidéo', 'jeu vidéo', 'jeux', 'console'], ['games', 'gaming', 'video games'], ['الألعاب', 'ألعاب الفيديو'], { en: 'video games', ar: 'ألعاب الفيديو' }),
    opt('travel', 'voyager', ['voyages', 'les voyages', 'voyage'], ['travel', 'travelling'], ['السفر', 'أسافر']),
    opt('movies', 'le cinéma', ['cinéma', 'ciné', 'films', 'les films', 'séries', 'les séries'], ['movies', 'films', 'cinema'], ['الأفلام', 'السينما'], { en: 'films, the cinema', ar: 'الأفلام، السينما' }),
    opt('books', 'lire', ['lecture', 'la lecture', 'livres', 'les livres', 'je lis', 'bouquins'], ['reading', 'books'], ['القراءة', 'الكتب']),
    opt('drawing', 'dessiner', ['dessin', 'le dessin', 'peindre', 'peinture', 'art'], ['drawing', 'painting', 'art'], ['الرسم', 'أرسم']),
  ],
  payMethod: [
    opt('card', 'par carte', ['carte', 'la carte', 'carte bancaire', 'cb', 'sans contact'], ['card', 'by card', 'credit card'], ['بطاقة', 'بالبطاقة']),
    opt('cash', 'en espèces', ['espèces', 'liquide', 'en liquide', 'cash'], ['cash', 'in cash'], ['نقدًا', 'كاش']),
  ],
  // `one` comes last: on a tie of key length the first option wins, and 「deux croissants et un café」 is two
  qty: [
    opt('two', 'deux', ['2'], ['two', '2'], ['اثنان', 'اثنين', '2']),
    opt('three', 'trois', ['3'], ['three', '3'], ['ثلاثة', '3']),
    opt('four', 'quatre', ['4'], ['four', '4'], ['أربعة', '4']),
    opt('one', 'un', ['une', '1'], ['one', 'a', '1'], ['واحد', 'واحدة', '1']),
  ],
};
