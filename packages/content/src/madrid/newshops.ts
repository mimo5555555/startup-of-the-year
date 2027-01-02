// Madrid's three new places (Spanish step 6), open from the first day: La Percha, a clothes shop with a fitting room (Sofía, tú), Correos,
// the post office (Begoña, usted), and Toni's ice-cream cart on the plaza (tú). The shape of each conversation is every town's
// (townshops.ts); the lines, the prices and the people are Madrid's. What fits or does not is said of the size (「Esta talla me queda
// grande」), so no line has to know whether the piece is a jersey or a camiseta.
import type { Character, Scenario } from '../types';
import { L, S } from '../tokyo/dsl';
import { buildClothesShop, buildPostOffice, buildStand, townClothes, type TownTill } from '../townshops';
import { PAY_CHIPS_ES, askToPayEs, payIntentsEs } from './common';
import { ES_SLOTS } from './slots';

const person = (c: Omit<Character, 'speaking'> & { voice: 'f' | 'm'; pitch: number }): Character => {
  const { voice, pitch, ...rest } = c;
  return { ...rest, speaking: { rate: 1, pitch, voice } };
};
const TILL: TownTill = { ask: askToPayEs(), chips: PAY_CHIPS_ES, intents: payIntentsEs };
/** every Spanish word of a slot's options */
const wordsOf = (slot: string): string[] => ES_SLOTS[slot]!.flatMap((o) => o.keys.ja);

/** cents: the clothes by the piece, the post by what is sent (and the express extra), the ice cream by cone or tub (and a second scoop) */
export const NEWSHOP_PRICES_ES: Record<string, number> = {
  tee: 1200, jumper: 2500, trainers: 3900, jeans: 2900, coat: 4900, cap: 1000, scarf: 900,
  parcel: 1450, postcard: 175, letter: 540, urgent: 600,
  cone: 250, tub: 280, two: 100,
};

// ---------------------------------------------------------------------------------------------------------------
// La Percha
// ---------------------------------------------------------------------------------------------------------------

export const SOFIA: Character = person({
  id: 'sofia',
  name: { ja: 'Sofía Marín', reading: 'Sofía Marín', en: 'Sofía Marín', ar: 'صوفيا مارين' },
  age: 31,
  job: { en: 'Runs the clothes shop La Percha', ar: 'صاحبة متجر الملابس «لا بيرتشا»' },
  bio: {
    en: 'Sews half of what hangs in her shop herself. Can tell your size from across the street, and is always honest about a colour.',
    ar: 'تخيط بنفسها نصف ما هو معلّق في متجرها. تعرف المقاس من آخر الشارع، وصريحة دائمًا في رأيها بالألوان.',
  },
  personality: { en: 'Lively, honest, full of ideas', ar: 'حيوية، صريحة، كثيرة الأفكار' },
  interests: ['drawing', 'music'],
  voice: 'f',
  pitch: 1.08,
  avatar: { skin: '#e6bd9b', hair: { style: 'bun', color: '#7a3b22' }, top: '#d9536f', bottom: '#2c2c3a', shoes: '#f0e6d8', accent: '#f4c95d', accessories: ['scarf'] },
  locationId: 'mad_ropa',
  scenarioId: 'mad_ropa',
});

const OTRO_DIA = S('No, mejor otro día.', 'No, another day perhaps.', 'لا، ربما في يوم آخر.');
const PENSARLO = S('Voy a pensarlo.', 'I’ll think about it.', 'سأفكّر في الأمر.');

const TAKE_IT = ['me lo llevo', 'me la llevo', 'me los llevo', 'me las llevo', 'lo compro', 'la compro', 'lo quiero', 'la quiero'];

export const MAD_ROPA: Scenario = buildClothesShop({
  id: 'mad_ropa',
  locationId: 'mad_ropa',
  characterId: 'sofia',
  setup: {
    en: 'La Percha, the clothes shop on your street. Say what you are looking for (Busco una camiseta), choose a size, try it on, and pay.',
    ar: 'متجر الملابس «لا بيرتشا» في شارعك: القطعة المطلوبة (Busco una camiseta)، ثم المقاس، ثم القياس، ثم الدفع.',
  },
  till: TILL,
  hello: L('¡Hola! ¿Buscas algo en especial?', 'Hi! Are you looking for anything special?', 'أهلًا! هل تبحث عن شيء معيّن؟'),
  helloChips: [
    S('Busco una camiseta.', 'I’m looking for a T-shirt.', 'أبحث عن قميص تي شيرت.'),
    S('Busco un abrigo.', 'I’m looking for a coat.', 'أبحث عن معطف.'),
    S('¿Qué ropa hay?', 'What clothes are there?', 'ما الملابس الموجودة؟'),
    S('Solo estoy mirando.', 'I’m just looking.', 'أتفرّج فقط.'),
  ],
  lookingKeys: ['mirando', 'solo miro', 'mirar', 'echar un vistazo', 'no'],
  looking: L('Claro, mira tranquilamente. Si necesitas algo, aquí estoy.', 'Of course, take your time. If you need anything, I’m here.', 'بالطبع، خذ وقتك. إن احتجت إلى شيء فأنا هنا.'),
  haveKeys: ['que ropa', 'que hay', 'que tienes', 'que teneis', 'que mas', 'si', 'claro'],
  shelves: L(
    'Hay camisetas, jerséis, vaqueros, zapatillas, gorras, bufandas y abrigos. ¿Qué te gusta?',
    'There are T-shirts, jumpers, jeans, trainers, caps, scarves and coats. What do you like?',
    'هناك قمصان وكنزات وبناطيل جينز وأحذية رياضية وقبعات وأوشحة ومعاطف. ماذا يعجبك؟',
  ),
  shelfChips: [
    S('Unos vaqueros, por favor.', 'A pair of jeans, please.', 'بنطال جينز من فضلك.'),
    S('Una gorra.', 'A cap.', 'قبعة.'),
    S('Un jersey, por favor.', 'A jumper, please.', 'كنزة من فضلك.'),
    S('Unas zapatillas.', 'A pair of trainers.', 'حذاءً رياضيًا.'),
  ],
  pick: L('Busco una camiseta.', 'I’m looking for a T-shirt.', 'أبحث عن قميص تي شيرت.'),
  size: L('¡Muy bien! ¿Qué talla usas, la S, la M o la L?', 'Great! What size do you take, S, M or L?', 'جيد جدًا! ما مقاسك، S أم M أم L؟'),
  sizeChips: [S('La M, por favor.', 'M, please.', 'M من فضلك.'), S('La L.', 'L.', 'L.'), S('La S.', 'S.', 'S.'), S('No sé mi talla.', 'I don’t know my size.', 'لا أعرف مقاسي.')],
  sizeIdeal: L('La M, por favor.', 'M, please.', 'M من فضلك.'),
  noIdeaKeys: ['no se', 'no lo se', 'ni idea'],
  noIdea: L(
    'No pasa nada. La S es pequeña, la M es mediana y la L es grande. ¿Cuál quieres?',
    'No problem. S is small, M is medium and L is large. Which one would you like?',
    'لا بأس. S صغير، وM وسط، وL كبير. أيّها تريد؟',
  ),
  oneSize: L('Es de talla única, así que te va bien seguro. ¿Te gusta?', 'It’s one size, so it’ll fit you for sure. Do you like it?', 'مقاسه واحد للجميع، فسيناسبك بالتأكيد. هل يعجبك؟'),
  oneSizeChips: [S('Sí, me gusta mucho.', 'Yes, I like it a lot.', 'نعم، يعجبني كثيرًا.'), S('¿Cuánto cuesta?', 'How much is it?', 'كم سعره؟'), PENSARLO],
  likeKeys: ['si', 'me gusta', 'me encanta', 'cuanto', 'vale', 'claro', 'bonito', 'bonita'],
  colour: L(
    '¿Y de qué color? Hay negro, blanco, rojo, azul, verde, amarillo y naranja.',
    'And what colour? There’s black, white, red, blue, green, yellow and orange.',
    'وبأي لون؟ هناك الأسود والأبيض والأحمر والأزرق والأخضر والأصفر والبرتقالي.',
  ),
  colourChips: [S('En azul, por favor.', 'In blue, please.', 'بالأزرق من فضلك.'), S('En rojo.', 'In red.', 'بالأحمر.'), S('En negro.', 'In black.', 'بالأسود.'), S('En verde.', 'In green.', 'بالأخضر.')],
  colourIdeal: L('En azul, por favor.', 'In blue, please.', 'بالأزرق من فضلك.'),
  noColour: L('El azul va con todo. ¿Azul o negro?', 'Blue goes with everything. Blue or black?', 'الأزرق يناسب كل شيء. أزرق أم أسود؟'),
  coloursKeys: ['que colores', 'que color', 'otros colores', 'otro color', 'mas colores'],
  manyColours: L('Hay muchos colores. ¿Y qué talla usas?', 'There are lots of colours. And what size do you take?', 'هناك ألوان كثيرة. وما مقاسك؟'),
  oneColour: L('Solo hay este color, pero va con todo.', 'There’s only this colour, but it goes with everything.', 'هناك هذا اللون فقط، لكنه يناسب كل شيء.'),
  offer: L('Muy buena idea. Son {price}. ¿Quieres pasar al probador?', 'A very good idea. That’s {price}. Would you like to go to the fitting room?', 'فكرة جيدة جدًا. السعر {price}. هل تريد الذهاب إلى غرفة القياس؟'),
  offerPlain: L('Muy buena idea. ¿Quieres pasar al probador?', 'A very good idea. Would you like to go to the fitting room?', 'فكرة جيدة جدًا. هل تريد الذهاب إلى غرفة القياس؟'),
  offerChips: [S('¿Puedo probarme esto?', 'Can I try this on?', 'هل يمكنني قياس هذا؟'), S('Es un poco caro.', 'It’s a bit expensive.', 'إنه غالٍ قليلًا.'), PENSARLO],
  tryKeys: ['probar', 'probador', 'si', 'vale', 'claro', 'donde'],
  tryIdeal: L('¿Puedo probarme esto?', 'Can I try this on?', 'هل يمكنني قياس هذا؟'),
  dearKeys: ['caro', 'cara', 'mucho dinero', 'descuento', 'mas barato'],
  dear: L('Ya, pero es de muy buena calidad. Pruébatelo y me dices.', 'I know, but it’s very good quality. Try it on and tell me.', 'أعرف، لكن جودته عالية جدًا. جرّبه ثم أخبرني.'),
  fitting: L('Claro, el probador está al fondo, a la derecha. ¿Qué tal la talla?', 'Of course, the fitting room is at the back, on the right. How’s the size?', 'بالطبع، غرفة القياس في آخر المحل على اليمين. كيف المقاس؟'),
  fitChips: [
    S('Esta talla me queda bien.', 'This size fits me well.', 'هذا المقاس يناسبني.'),
    S('Esta talla me queda grande.', 'This size is too big for me.', 'هذا المقاس كبير عليّ.'),
    S('Esta talla me queda pequeña.', 'This size is too small for me.', 'هذا المقاس صغير عليّ.'),
  ],
  fitIdeal: L('Esta talla me queda bien.', 'This size fits me well.', 'هذا المقاس يناسبني.'),
  notFitKeys: ['no me queda bien', 'no me va bien', 'no me vale', 'no me sirve', 'no es mi talla'],
  notFit: L('Vaya. ¿Te queda grande o pequeña?', 'Oh. Is it too big or too small?', 'أوه. هل هو كبير أم صغير؟'),
  smaller: L('Toma, una talla menos. ¿Mejor así?', 'Here, one size down. Better like this?', 'خذ، مقاس أصغر. هل هكذا أفضل؟'),
  bigger: L('Toma, una talla más. ¿Mejor así?', 'Here, one size up. Better like this?', 'خذ، مقاس أكبر. هل هكذا أفضل؟'),
  betterChips: [S('Sí, ahora me queda bien.', 'Yes, now it fits me well.', 'نعم، الآن يناسبني.'), OTRO_DIA],
  betterKeys: ['si', 'mejor', 'mucho mejor', 'ahora si', 'claro'],
  suits: L('¡Me encanta! Es totalmente tu estilo.', 'I love it! It’s totally your style.', 'رائع! هذا ذوقك تمامًا.'),
  suitsChips: [S('¡Me lo llevo!', 'I’ll take it!', 'سآخذه!'), PENSARLO],
  takeKeys: TAKE_IT,
  buyKeys: [...TAKE_IT, 'si', 'vale', 'perfecto', 'claro'],
  buyIdeal: L('¡Me lo llevo!', 'I’ll take it!', 'سآخذه!'),
  done: L('¡Muchas gracias! Ya tienes algo nuevo para salir. ¡Hasta luego!', 'Thank you very much! Now you have something new for going out. See you!', 'شكرًا جزيلًا! الآن لديك شيء جديد للخروج. إلى اللقاء!'),
  owned: L('¡Pero si ya tienes esto en casa! ¿Miramos otra cosa?', 'But you already have this at home! Shall we look at something else?', 'لكن لديك هذا في البيت! هل ننظر إلى شيء آخر؟'),
  short: L('Vaya, no llega. ¿Miramos algo más barato?', 'Oh, that’s not enough. Shall we look at something cheaper?', 'أوه، هذا لا يكفي. هل ننظر إلى شيء أرخص؟'),
  shortChips: [S('Sí, otra cosa, por favor.', 'Yes, something else, please.', 'نعم، شيئًا آخر من فضلك.'), OTRO_DIA],
  cheaperKeys: ['si', 'otra cosa', 'barato', 'mas barato', 'vale', 'claro'],
  noKeys: ['no', 'no gracias'],
  doneKeys: ['nada mas'],
  laterKeys: ['no', 'no gracias', 'eso es todo', 'otro dia', 'pensarlo', 'me lo pienso', 'hasta luego', 'no me gusta', 'nada'],
  leave: L('¡Claro, sin problema! ¡Hasta otro día!', 'Of course, no problem! See you another day!', 'بالطبع، لا مشكلة! إلى لقاء آخر!'),
});

// ---------------------------------------------------------------------------------------------------------------
// Correos
// ---------------------------------------------------------------------------------------------------------------

export const BEGONA: Character = person({
  id: 'begona',
  name: { ja: 'Begoña Ruiz', reading: 'Begoña Ruiz', en: 'Begoña Ruiz', ar: 'بيغونيا رويث' },
  age: 49,
  job: { en: 'Clerk at the post office, Correos', ar: 'موظفة في مكتب البريد «كورّيوس»' },
  bio: {
    en: 'Has stamped parcels for every corner of the world. Collects the stamps nobody wants and knows a postcode for each of them.',
    ar: 'ختمت طرودًا إلى كل بقاع العالم. تجمع الطوابع التي لا يريدها أحد، وتعرف رمزًا بريديًا لكل واحد منها.',
  },
  personality: { en: 'Precise, patient, curious about the world', ar: 'دقيقة، صبورة، محبّة لمعرفة العالم' },
  interests: ['travel', 'books'],
  voice: 'f',
  pitch: 0.98,
  avatar: { skin: '#ecc9a8', hair: { style: 'short', color: '#4a3a30' }, top: '#1f3d7a', bottom: '#22252e', shoes: '#1f1f1f', accent: '#ffcd00', accessories: ['glasses'] },
  locationId: 'mad_correos',
  scenarioId: 'mad_correos',
});

export const MAD_CORREOS: Scenario = buildPostOffice({
  id: 'mad_correos',
  locationId: 'mad_correos',
  characterId: 'begona',
  setup: {
    en: 'Correos, the post office. Say what you want to send (Quiero enviar un paquete), to which country, and how fast; then pay.',
    ar: 'مكتب البريد «كورّيوس»: الشيء المطلوب إرساله (Quiero enviar un paquete)، ثم البلد، ثم السرعة، ثم الدفع.',
  },
  till: TILL,
  hello: L('Buenos días. ¿Qué desea enviar?', 'Good morning. What would you like to send?', 'صباح الخير. ماذا تريد أن ترسل؟'),
  helloChips: [
    S('Quiero enviar un paquete.', 'I’d like to send a parcel.', 'أريد إرسال طرد.'),
    S('Quiero enviar una postal.', 'I’d like to send a postcard.', 'أريد إرسال بطاقة بريدية.'),
    S('Una carta, por favor.', 'A letter, please.', 'رسالة من فضلك.'),
  ],
  sendIdeal: L('Quiero enviar un paquete.', 'I’d like to send a parcel.', 'أريد إرسال طرد.'),
  where: L('Muy bien. ¿A qué país?', 'Very well. To which country?', 'حسنًا. إلى أي بلد؟'),
  whereChips: [S('A Egipto.', 'To Egypt.', 'إلى مصر.'), S('A Marruecos.', 'To Morocco.', 'إلى المغرب.'), S('A Inglaterra.', 'To England.', 'إلى إنجلترا.')],
  whereIdeal: L('A Egipto.', 'To Egypt.', 'إلى مصر.'),
  countryKeys: wordsOf('country'),
  inside: L('Póngalo aquí, por favor. Pesa un kilo y medio. ¿Qué hay dentro?', 'Put it here, please. It weighs a kilo and a half. What’s inside?', 'ضعه هنا من فضلك. وزنه كيلو ونصف. ماذا بداخله؟'),
  insideChips: [
    S('Un regalo para mi familia.', 'A present for my family.', 'هدية لعائلتي.'),
    S('Ropa y libros.', 'Clothes and books.', 'ملابس وكتب.'),
    S('Comida de aquí.', 'Food from here.', 'طعام من هنا.'),
  ],
  insideIdeal: L('Un regalo para mi familia.', 'A present for my family.', 'هدية لعائلتي.'),
  how: L('De acuerdo. ¿Normal o urgente?', 'All right. Standard or express?', 'حسنًا. عادي أم مستعجل؟'),
  howChips: [S('Normal, por favor.', 'Standard, please.', 'عادي من فضلك.'), S('Urgente, por favor.', 'Express, please.', 'مستعجل من فضلك.'), S('¿Cuánto tarda?', 'How long does it take?', 'كم يستغرق؟')],
  normalKeys: ['normal', 'ordinario', 'el mas barato', 'barato', 'sin prisa', 'no urgente', 'no es urgente', 'no hay prisa', 'no tengo prisa', 'no corre prisa'],
  normalIdeal: L('Normal, por favor.', 'Standard, please.', 'عادي من فضلك.'),
  howLongKeys: ['cuanto tarda', 'cuanto tiempo', 'cuantos dias', 'cuando llega', 'tarda mucho'],
  howLong: L('Normal, unos diez días. Urgente, tres días.', 'Standard, about ten days. Express, three days.', 'العادي حوالي عشرة أيام. والمستعجل ثلاثة أيام.'),
  doneUrgent: L('Aquí tiene el recibo. Llega en tres días. ¡Que tenga un buen día!', 'Here is your receipt. It arrives in three days. Have a nice day!', 'تفضّل الإيصال. يصل خلال ثلاثة أيام. يومًا سعيدًا!'),
  done: L('Aquí tiene el recibo. Llega en unos diez días. ¡Que tenga un buen día!', 'Here is your receipt. It arrives in about ten days. Have a nice day!', 'تفضّل الإيصال. يصل خلال عشرة أيام تقريبًا. يومًا سعيدًا!'),
  short: L('Vaya, no le llega. No se preocupe, vuelva luego.', 'Oh, it’s not quite enough. Don’t worry, come back later.', 'أوه، المبلغ لا يكفي. لا تقلق، عد لاحقًا.'),
});

// ---------------------------------------------------------------------------------------------------------------
// Toni's ice-cream cart
// ---------------------------------------------------------------------------------------------------------------

export const TONI: Character = person({
  id: 'toni',
  name: { ja: 'Toni Ferrer', reading: 'Toni Ferrer', en: 'Toni Ferrer', ar: 'طوني فيرير' },
  age: 44,
  job: { en: 'Sells home-made ice cream on the plaza', ar: 'يبيع المثلجات المصنوعة يدويًا في الساحة' },
  bio: {
    en: 'Came from Alicante with his grandmother’s nougat recipe. Pushes the cart onto the plaza every day, sun or no sun.',
    ar: 'جاء من أليكانتي ومعه وصفة جدته للنوغا. يدفع عربته إلى الساحة كل يوم، بشمس أو بدونها.',
  },
  personality: { en: 'Cheerful, loud, generous with the scoops', ar: 'مرح، عالي الصوت، كريم في الكرات' },
  interests: ['food', 'music'],
  voice: 'm',
  pitch: 1.02,
  avatar: { skin: '#e0b48c', hair: { style: 'short', color: '#2b211b' }, top: '#fdf3e3', bottom: '#4a6fa5', shoes: '#f5f5f5', accent: '#ff8fab', accessories: ['cap', 'apron'] },
  locationId: 'mad_helados',
  scenarioId: 'mad_helados',
});

export const MAD_HELADOS: Scenario = buildStand({
  id: 'mad_helados',
  locationId: 'mad_helados',
  characterId: 'toni',
  title: { en: 'An ice cream on the plaza', ar: 'مثلجات في الساحة' },
  setup: {
    en: 'Toni’s ice-cream cart on the plaza. Order a cone or a tub, choose a flavour (De chocolate), one scoop or two, and pay.',
    ar: 'عربة المثلجات عند طوني في الساحة: بسكويت أو كوب، ثم النكهة (De chocolate)، ثم كرة أو كرتان، ثم الدفع.',
  },
  kindStep: { en: 'Choose a flavour', ar: 'اختيار النكهة' },
  till: TILL,
  itemSlot: 'helado',
  kindSlot: 'sabor',
  hello: L('¡Hola! ¡Helados artesanos! ¿Cucurucho o tarrina?', 'Hi! Home-made ice cream! A cone or a tub?', 'أهلًا! مثلجات مصنوعة يدويًا! بسكويت أم كوب؟'),
  helloChips: [
    S('Un cucurucho, por favor.', 'A cone, please.', 'بسكويتًا من فضلك.'),
    S('Una tarrina, por favor.', 'A tub, please.', 'كوبًا من فضلك.'),
    S('¿Qué sabores hay?', 'What flavours are there?', 'ما النكهات الموجودة؟'),
  ],
  orderIdeal: L('Un cucurucho, por favor.', 'A cone, please.', 'بسكويتًا من فضلك.'),
  kindsKeys: ['que sabor', 'sabores', 'que hay', 'que tienes'],
  vagueKeys: ['helado', 'helados', 'bola'],
  vague: L('¡Marchando! ¿Cucurucho o tarrina?', 'Coming right up! A cone or a tub?', 'حالًا! بسكويت أم كوب؟'),
  kinds: L('Fresa, chocolate, vainilla, limón y turrón. ¿Cucurucho o tarrina?', 'Strawberry, chocolate, vanilla, lemon and nougat. A cone or a tub?', 'فراولة وشوكولاتة وفانيليا وليمون ونوغا. بسكويت أم كوب؟'),
  kindsHere: L('Fresa, chocolate, vainilla, limón y turrón. ¿Cuál quieres?', 'Strawberry, chocolate, vanilla, lemon and nougat. Which one would you like?', 'فراولة وشوكولاتة وفانيليا وليمون ونوغا. أيها تريد؟'),
  kindKeys: wordsOf('sabor'),
  kind: L('¿De qué sabor? ¡El de turrón es de mi abuela!', 'What flavour? The nougat one is my grandmother’s!', 'بأي نكهة؟ النوغا من وصفة جدتي!'),
  kindChips: [
    S('De chocolate.', 'Chocolate.', 'بالشوكولاتة.'),
    S('De turrón, por favor.', 'Nougat, please.', 'بالنوغا من فضلك.'),
    S('De limón.', 'Lemon.', 'بالليمون.'),
    S('De fresa, por favor.', 'Strawberry, please.', 'بالفراولة من فضلك.'),
  ],
  kindIdeal: L('De chocolate.', 'Chocolate.', 'بالشوكولاتة.'),
  more: L('¡Buena elección! ¿Una bola o dos?', 'Good choice! One scoop or two?', 'اختيار جيد! كرة واحدة أم اثنتان؟'),
  moreChips: [S('Una, gracias.', 'One, thanks.', 'واحدة، شكرًا.'), S('Dos, por favor.', 'Two, please.', 'اثنتان من فضلك.')],
  moreIntents: [
    { id: 'two', slot: 'bolas', slotRequired: true, next: 'pay', request: true, ideal: L('Dos, por favor.', 'Two, please.', 'اثنتان من فضلك.') },
    { id: 'one', any: ['una', 'uno', 'sola', '1'], next: 'pay', request: true, ideal: L('Una, gracias.', 'One, thanks.', 'واحدة، شكرًا.') },
  ],
  done: L('¡Aquí tienes! ¡Corre, que se derrite!', 'Here you go! Quick, it’s melting!', 'تفضّل! أسرع، إنه يذوب!'),
  short: L('Vaya, no llega. ¡No pasa nada, otro día!', 'Oh, that’s not enough. No problem, another day!', 'أوه، هذا لا يكفي. لا مشكلة، في يوم آخر!'),
});

export const ES_NEWSHOPS: Scenario[] = [MAD_ROPA, MAD_CORREOS, MAD_HELADOS];
export const ES_NEWSHOP_PEOPLE: Character[] = [SOFIA, BEGONA, TONI];

/** what hangs in La Percha, as owned things: worn at once, kept in the Wardrobe */
export const ES_CLOTHES = townClothes('mad', 'ropa', {
  tee: { name: ['camiseta', 'T-shirt', 'قميص تي شيرت'], price: NEWSHOP_PRICES_ES.tee! },
  jumper: { name: ['jersey', 'Jumper', 'كنزة'], price: NEWSHOP_PRICES_ES.jumper! },
  trainers: { name: ['zapatillas', 'Trainers', 'حذاء رياضي'], price: NEWSHOP_PRICES_ES.trainers! },
  jeans: { name: ['vaqueros', 'Jeans', 'بنطال جينز'], price: NEWSHOP_PRICES_ES.jeans! },
  coat: { name: ['abrigo', 'Coat', 'معطف'], price: NEWSHOP_PRICES_ES.coat! },
  cap: { name: ['gorra', 'Cap', 'قبعة'], price: NEWSHOP_PRICES_ES.cap! },
  scarf: { name: ['bufanda', 'Scarf', 'وشاح'], price: NEWSHOP_PRICES_ES.scarf! },
});
