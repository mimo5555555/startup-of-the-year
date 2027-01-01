// The slots of Madrid's Spanish conversations. Keys are compared the Spanish way (@lw/core esMatchForms): any letter case, accents and ñ or
// not (café = cafe, plátanos = platanos), from the start of a word (「un」 is in 「una」, never in 「algún」). On a tie the longer key wins:
// 「café solo」 is not 「café」, 「medio kilo」 is not 「kilo」.
import type { SlotOption } from '../types';
import { daySlot, guestSlot, hourSlot } from '../townstory';
import { ES_LEXICON } from './lexicon';

/** A slot option whose Spanish is dictionary words; the gloss is the last word's unless given; its own words are a key. */
const opt = (id: string, es: string, keys: string[], en: string[], ar: string[], gloss?: { en: string; ar: string }): SlotOption => {
  const last = es.split(' ').at(-1)!;
  const e = ES_LEXICON.get(last);
  if (!e) throw new Error(`Slot option ${id}: ${last} is not in the Spanish dictionary`);
  return { id, ja: es, gloss: gloss ?? { en: e.en.replace(/ \(.*\)$/, ''), ar: e.ar.replace(/ \(.*\)$/, '') }, keys: { ja: [es, ...keys], en, ar } };
};

const NUMBERS = { 2: 'dos', 3: 'tres', 4: 'cuatro', 5: 'cinco', 6: 'seis', 7: 'siete', 8: 'ocho', 9: 'nueve', 10: 'diez' };

export const ES_SLOTS: Record<string, SlotOption[]> = {
  // the bar: a plain 「café」 is a café con leche, the breakfast coffee
  bar: [
    opt('cafe', 'café con leche', ['cafe', 'con leche', 'cafes con leche', 'capuchino', 'cappuccino', 'latte'], ['milky coffee', 'coffee with milk', 'latte', 'coffee', 'cappuccino', 'white coffee', 'flat white'], ['قهوة بالحليب', 'قهوة', 'كابتشينو', 'لاتيه'], { en: 'milky coffee', ar: 'قهوة بالحليب' }),
    opt('cortado', 'cortado', ['cortados', 'cafe cortado'], ['cortado', 'small coffee with a dash of milk'], ['كورتادو'], { en: 'cortado (coffee with a dash of milk)', ar: '«كورتادو» (قهوة بقليل من الحليب)' }),
    opt('solo', 'café solo', ['solo', 'cafe solo', 'expreso', 'espresso'], ['black coffee', 'espresso'], ['قهوة سوداء', 'إسبريسو'], { en: 'black coffee', ar: 'قهوة سوداء' }),
    opt('zumo', 'zumo de naranja', ['zumo', 'zumo natural', 'zumos'], ['orange juice', 'juice'], ['عصير برتقال', 'عصير'], { en: 'orange juice', ar: 'عصير برتقال' }),
  ],
  barComida: [
    opt('tostada', 'tostada con tomate', ['tostada', 'tostadas', 'pan con tomate'], ['toast', 'toast with tomato'], ['خبز محمّص', 'خبز بالطماطم', 'توست', 'توست بالطماطم'], { en: 'toast with tomato', ar: 'خبز محمّص بالطماطم' }),
    opt('tortilla', 'pincho de tortilla', ['tortilla', 'pincho', 'tortilla de patatas'], ['tortilla', 'spanish omelette', 'omelette'], ['تورتيا', 'عجة البطاطا'], { en: 'a slice of tortilla (potato omelette)', ar: 'قطعة «تورتيا» (عجة بالبطاطا)' }),
  ],
  pan: [
    opt('barra', 'barra de pan', ['barra', 'barras', 'pan', 'baguette'], ['baguette', 'bread', 'a loaf'], ['رغيف', 'خبز'], { en: 'baguette (barra de pan)', ar: 'رغيف خبز طويل' }),
    opt('napolitana', 'napolitana', ['napolitanas', 'napolitana de chocolate'], ['napolitana', 'chocolate pastry'], ['نابوليتانا', 'معجنات بالشوكولاتة']),
    opt('cruasan', 'cruasán', ['cruasanes', 'croissant', 'croissants'], ['croissant'], ['كرواسون']),
  ],
  dulce: [opt('magdalenas', 'magdalenas', ['magdalena', 'bolsa de magdalenas'], ['magdalenas', 'muffins', 'cupcakes'], ['مادالينا', 'كعك'])],
  fruta: [
    opt('naranjas', 'naranjas', ['naranja'], ['oranges', 'orange'], ['برتقال']),
    opt('tomates', 'tomates', ['tomate'], ['tomatoes', 'tomato'], ['طماطم']),
    opt('fresas', 'fresas', ['fresa'], ['strawberries', 'strawberry'], ['فراولة']),
    opt('platanos', 'plátanos', ['platano', 'banana', 'bananas'], ['bananas', 'banana'], ['موز']),
  ],
  // Andrés's olive oil, a present to take home (the dream 「Un regalo de Madrid」)
  aceite: [opt('aceite', 'lata de aceite', ['aceite', 'aceite de oliva', 'una lata'], ['olive oil', 'a tin of olive oil', 'oil'], ['زيت زيتون', 'علبة زيت'], { en: 'tin of olive oil', ar: 'علبة زيت زيتون' })],
  // the fruit is priced by the half kilo: half a kilo is one, a kilo two, two kilos four
  peso: [
    opt('one', 'medio kilo', ['medio', '500 gramos', 'quinientos gramos'], ['half a kilo', 'half kilo', '500 grams'], ['نصف كيلو', '500 غرام'], { en: 'half a kilo', ar: 'نصف كيلو' }),
    opt('four', 'dos kilos', ['2 kilos'], ['two kilos', '2 kilos'], ['كيلوان', '2 كيلو'], { en: 'two kilos', ar: 'كيلوان' }),
    opt('two', 'kilo', ['un kilo', '1 kilo', 'kilos'], ['a kilo', 'one kilo', 'kilo'], ['كيلو', 'كيلوغرام'], { en: 'a kilo', ar: 'كيلو' }),
  ],
  churros: [
    opt('porras', 'porras', ['porra', 'racion de porras'], ['porras', 'thick churros'], ['بوراس'], { en: 'porras (thick churros)', ar: '«بوراس» («تشوروس» سميكة)' }),
    opt('churros', 'churros', ['churro', 'racion de churros'], ['churros'], ['تشوروس']),
  ],
  churroBebida: [
    opt('chocolate', 'chocolate', ['un chocolate', 'chocolate caliente', 'taza de chocolate'], ['hot chocolate', 'chocolate'], ['شوكولاتة ساخنة', 'شوكولاتة'], { en: 'hot chocolate', ar: 'شوكولاتة ساخنة' }),
    opt('cafe', 'café con leche', ['cafe', 'con leche'], ['coffee', 'milky coffee'], ['قهوة', 'قهوة بالحليب'], { en: 'milky coffee', ar: 'قهوة بالحليب' }),
  ],
  billete: [
    opt('diez', 'diez viajes', ['diez', '10 viajes', 'de diez', 'metrobus', 'bono'], ['ten journeys', 'ten trips', '10 trips', 'ten-journey ticket'], ['عشر رحلات', '10 رحلات'], { en: 'ten journeys (Metrobús)', ar: 'عشر رحلات («مترو بوس»)' }),
    opt('sencillo', 'billete sencillo', ['sencillo', 'billete', 'un viaje', 'uno sencillo'], ['single ticket', 'single', 'one ticket', 'a ticket'], ['تذكرة ذهاب', 'تذكرة'], { en: 'single ticket', ar: 'تذكرة ذهاب' }),
  ],
  // where you are from (a country not listed is taken as said: 「Soy de Islandia」)
  country: [
    opt('egypt', 'Egipto', [], ['egypt'], ['مصر']),
    opt('morocco', 'Marruecos', [], ['morocco'], ['المغرب']),
    opt('syria', 'Siria', [], ['syria'], ['سوريا', 'سورية']),
    opt('saudi', 'Arabia Saudí', ['arabia saudita', 'arabia'], ['saudi arabia', 'saudi'], ['السعودية']),
    opt('turkey', 'Turquía', [], ['turkey', 'türkiye'], ['تركيا']),
    opt('england', 'Inglaterra', ['reino unido', 'gran bretana'], ['england', 'uk', 'britain'], ['إنجلترا', 'بريطانيا']),
    opt('usa', 'Estados Unidos', ['eeuu', 'america', 'los estados unidos'], ['usa', 'america', 'the us'], ['أمريكا', 'الولايات المتحدة'], { en: 'the United States', ar: 'الولايات المتحدة' }),
    opt('japan', 'Japón', [], ['japan'], ['اليابان']),
    opt('germany', 'Alemania', [], ['germany'], ['ألمانيا']),
  ],
  // a hobby, as it reads after 「me gusta」 and in a friend's 「¿Todavía te gusta {hobby}?」: a verb, or a noun with its article
  hobby: [
    opt('cooking', 'cocinar', ['cocino', 'cocina', 'la cocina'], ['cooking', 'cook'], ['الطبخ', 'أطبخ']),
    opt('music', 'la música', ['musica', 'escuchar musica', 'escucho', 'cantar', 'canto', 'guitarra', 'piano'], ['music'], ['الموسيقى', 'موسيقى']),
    opt('sports', 'el deporte', ['deporte', 'deportes', 'futbol', 'correr', 'corro', 'nadar', 'nado', 'bici', 'gimnasio'], ['sport', 'sports', 'football', 'running'], ['الرياضة', 'كرة القدم']),
    opt('games', 'jugar a videojuegos', ['videojuegos', 'videojuego', 'juegos', 'consola', 'la play'], ['games', 'gaming', 'video games'], ['الألعاب', 'ألعاب الفيديو'], { en: 'video games', ar: 'ألعاب الفيديو' }),
    opt('travel', 'viajar', ['viajo', 'viajes'], ['travel', 'travelling'], ['السفر', 'أسافر']),
    opt('movies', 'el cine', ['cine', 'pelis', 'peliculas', 'series'], ['movies', 'films', 'cinema'], ['الأفلام', 'السينما'], { en: 'films, the cinema', ar: 'الأفلام، السينما' }),
    opt('books', 'leer', ['leo', 'libros', 'lectura'], ['reading', 'books'], ['القراءة', 'الكتب']),
    opt('drawing', 'dibujar', ['dibujo', 'pintar', 'pinto', 'arte'], ['drawing', 'painting', 'art'], ['الرسم', 'أرسم']),
  ],
  // a present handed to a friend (give_gift): the street's things as you hand them over (「Tengo una lata de aceite para ti」); the ids are
  // the shops' slot options, so the gift sheet finds the name of what was bought
  giftItem: [opt('aceite', 'una lata de aceite', ['lata de aceite', 'aceite', 'aceite de oliva', 'lata'], ['a tin of olive oil', 'olive oil', 'tin'], ['علبة زيت زيتون', 'زيت زيتون'], { en: 'a tin of olive oil', ar: 'علبة زيت زيتون' })],
  giftFood: [
    opt('cafe', 'un café con leche', ['cafe con leche', 'cafe', 'un cafe'], ['a milky coffee', 'coffee'], ['قهوة بالحليب', 'قهوة'], { en: 'a milky coffee', ar: 'قهوة بالحليب' }),
    opt('cortado', 'un cortado', ['cortado'], ['a cortado'], ['«كورتادو»'], { en: 'a cortado', ar: '«كورتادو»' }),
    opt('solo', 'un café solo', ['cafe solo'], ['a black coffee', 'espresso'], ['قهوة سوداء'], { en: 'a black coffee', ar: 'قهوة سوداء' }),
    opt('zumo', 'un zumo de naranja', ['zumo de naranja', 'zumo'], ['an orange juice', 'juice'], ['عصير برتقال'], { en: 'an orange juice', ar: 'عصير برتقال' }),
    opt('tostada', 'una tostada con tomate', ['tostada con tomate', 'tostada'], ['toast with tomato', 'toast'], ['خبز محمّص بالطماطم'], { en: 'toast with tomato', ar: 'خبز محمّص بالطماطم' }),
    opt('tortilla', 'un pincho de tortilla', ['pincho de tortilla', 'tortilla', 'pincho'], ['a slice of tortilla', 'tortilla'], ['قطعة «تورتيا»'], { en: 'a slice of tortilla', ar: 'قطعة «تورتيا»' }),
    opt('barra', 'una barra de pan', ['barra de pan', 'barra', 'pan'], ['a baguette', 'bread'], ['رغيف خبز'], { en: 'a baguette', ar: 'رغيف خبز' }),
    opt('napolitana', 'una napolitana', ['napolitana de chocolate', 'napolitana'], ['a napolitana', 'chocolate pastry'], ['«نابوليتانا»'], { en: 'a napolitana', ar: '«نابوليتانا»' }),
    opt('cruasan', 'un cruasán', ['cruasan', 'croissant'], ['a croissant'], ['كرواسون'], { en: 'a croissant', ar: 'كرواسون' }),
    opt('magdalenas', 'unas magdalenas', ['magdalenas', 'magdalena'], ['some magdalenas', 'muffins'], ['كعكات «مادالينا»'], { en: 'some magdalenas', ar: 'كعكات «مادالينا»' }),
    opt('naranjas', 'unas naranjas', ['naranjas', 'naranja'], ['some oranges', 'oranges'], ['برتقال'], { en: 'some oranges', ar: 'برتقال' }),
    opt('tomates', 'unos tomates', ['tomates', 'tomate'], ['some tomatoes', 'tomatoes'], ['طماطم'], { en: 'some tomatoes', ar: 'طماطم' }),
    opt('fresas', 'unas fresas', ['fresas', 'fresa'], ['some strawberries', 'strawberries'], ['فراولة'], { en: 'some strawberries', ar: 'فراولة' }),
    opt('platanos', 'unos plátanos', ['platanos', 'platano'], ['some bananas', 'bananas'], ['موز'], { en: 'some bananas', ar: 'موز' }),
    opt('churros', 'unos churros', ['churros', 'churro'], ['some churros', 'churros'], ['«تشوروس»'], { en: 'some churros', ar: '«تشوروس»' }),
    opt('porras', 'unas porras', ['porras', 'porra'], ['some porras', 'porras'], ['«بوراس»'], { en: 'some porras', ar: '«بوراس»' }),
    opt('chocolate', 'un chocolate', ['chocolate'], ['a hot chocolate', 'chocolate'], ['شوكولاتة ساخنة'], { en: 'a hot chocolate', ar: 'شوكولاتة ساخنة' }),
  ],
  // a friend's 「¿Cuál es tu comida favorita?」: the favourite food is remembered (fact favFood) and quoted later (「¿Has comido paella esta
  // semana?」)
  chatfood: [
    opt('paella', 'paella', ['paellas'], ['paella'], ['باييا']),
    opt('tortilla', 'tortilla', ['tortilla de patatas'], ['tortilla', 'spanish omelette', 'omelette'], ['تورتيا', 'عجة']),
    opt('cocido', 'cocido', ['cocido madrileno'], ['cocido', 'stew'], ['«كوسيدو» (يخنة مدريدية)']),
    opt('croquetas', 'croquetas', ['croqueta'], ['croquetas', 'croquettes'], ['كروكيت']),
    opt('pizza', 'pizza', ['pizzas'], ['pizza'], ['بيتزا']),
    opt('pescado', 'pescado', ['pescadito', 'pescaito'], ['fish'], ['سمك']),
    opt('arroz', 'arroz', [], ['rice'], ['أرز']),
    opt('ensalada', 'ensalada', ['ensaladas'], ['salad'], ['سلطة']),
    opt('chocolate', 'chocolate', [], ['chocolate'], ['شوكولاتة']),
    opt('falafel', 'falafel', [], ['falafel'], ['فلافل']),
    opt('cuscus', 'cuscús', ['cuscus', 'couscous'], ['couscous'], ['كسكس']),
  ],
  // the farmacia (places.ts): what hurts; each complaint has its remedy, which is what is sold
  sintoma: [
    opt('garganta', 'garganta', ['me duele la garganta', 'dolor de garganta', 'la garganta'], ['sore throat', 'throat'], ['الحلق', 'التهاب الحلق'], { en: 'sore throat', ar: 'ألم الحلق' }),
    opt('cabeza', 'cabeza', ['dolor de cabeza', 'me duele la cabeza', 'jaqueca'], ['headache', 'head'], ['صداع', 'الرأس'], { en: 'headache', ar: 'صداع' }),
    opt('tos', 'tos', ['toso', 'tengo tos'], ['cough'], ['سعال', 'كحة'], { en: 'cough', ar: 'سعال' }),
    opt('resfriado', 'resfriado', ['resfriada', 'constipado', 'constipada', 'mocos', 'nariz', 'gripe', 'congestion'], ['cold', 'a cold', 'runny nose'], ['زكام', 'نزلة برد'], { en: 'a cold', ar: 'زكام' }),
  ],
  // the taberna (places.ts): a caña only for an adult; a mosto (grape juice) or a soft drink for anyone; a ración to share
  taberna: [
    opt('cana', 'caña', ['cana', 'canas', 'cerveza', 'birra'], ['beer', 'a small beer', 'a beer'], ['بيرة'], { en: 'a small beer (caña)', ar: 'بيرة صغيرة' }),
    opt('mosto', 'mosto', ['un mosto', 'zumo de uva'], ['grape juice'], ['عصير عنب'], { en: 'grape juice (mosto)', ar: 'عصير عنب' }),
    opt('refresco', 'refresco', ['refresco de limon', 'limon', 'coca cola', 'cola', 'fanta'], ['soft drink', 'soda', 'lemon soda'], ['مشروب غازي'], { en: 'soft drink', ar: 'مشروب غازي' }),
  ],
  racion: [
    opt('bravas', 'patatas bravas', ['bravas', 'patatas', 'racion de bravas'], ['patatas bravas', 'bravas', 'spicy potatoes', 'fried potatoes', 'potatoes'], ['بطاطا برافاس', 'برافاس', 'بطاطا حارة', 'بطاطا'], { en: 'patatas bravas (spicy fried potatoes)', ar: '«بطاطا برافاس» (بطاطا مقلية حارّة)' }),
    opt('croquetas', 'ración de croquetas', ['croquetas', 'croqueta', 'racion de croquetas'], ['croquettes', 'croquetas'], ['كروكيت'], { en: 'a plate of croquetas', ar: 'طبق كروكيت' }),
  ],
  // the clothes shop (newshops.ts): the piece, its size (a letter of its own is a size), its colour, how it fits
  clothes: [
    opt('tee', 'camiseta', ['camisetas'], ['t-shirt', 'tee', 'shirt'], ['قميص تي شيرت', 'تي شيرت', 'قميص']),
    opt('jumper', 'jersey', ['jerseis', 'sueter', 'sudadera'], ['jumper', 'sweater', 'pullover'], ['كنزة', 'سترة صوف']),
    opt('trainers', 'zapatillas', ['zapatilla', 'deportivas', 'zapatos', 'tenis'], ['trainers', 'sneakers', 'shoes'], ['حذاء رياضي', 'حذاء']),
    opt('jeans', 'vaqueros', ['vaquero', 'pantalones', 'pantalon', 'tejanos'], ['jeans', 'trousers'], ['بنطال جينز', 'جينز', 'بنطال']),
    opt('coat', 'abrigo', ['abrigos', 'chaqueta', 'chaqueton'], ['coat', 'jacket'], ['معطف', 'جاكيت']),
    opt('cap', 'gorra', ['gorras', 'gorro'], ['cap', 'hat'], ['قبعة']),
    opt('scarf', 'bufanda', ['bufandas', 'panuelo'], ['scarf'], ['وشاح']),
  ],
  // the numbers are shoe sizes, for the trainers
  size: [
    opt('small', 'S', ['la ese', 'pequena', 'la pequena', 'talla pequena', '36', '37', '38'], ['small', 'size s'], ['صغير', 'مقاس S'], { en: 'S (small)', ar: 'S (صغير)' }),
    opt('medium', 'M', ['la eme', 'mediana', 'medio', '39', '40', '41', '42'], ['medium', 'size m'], ['وسط', 'مقاس M'], { en: 'M (medium)', ar: 'M (وسط)' }),
    opt('large', 'L', ['la ele', 'grande', 'la grande', 'talla grande', 'xl', '43', '44', '45', '46'], ['large', 'size l', 'big'], ['كبير', 'مقاس L'], { en: 'L (large)', ar: 'L (كبير)' }),
  ],
  clothesColour: [
    opt('black', 'negro', ['negra', 'negros', 'negras'], ['black'], ['أسود']),
    opt('white', 'blanco', ['blanca', 'blancos', 'blancas'], ['white'], ['أبيض']),
    opt('red', 'rojo', ['roja', 'rojos', 'rojas'], ['red'], ['أحمر']),
    opt('blue', 'azul', ['azules'], ['blue'], ['أزرق']),
    opt('green', 'verde', ['verdes'], ['green'], ['أخضر']),
    opt('yellow', 'amarillo', ['amarilla', 'amarillos', 'amarillas'], ['yellow'], ['أصفر']),
    opt('orange', 'naranja', ['naranjas', 'anaranjado'], ['orange'], ['برتقالي'], { en: 'orange (colour)', ar: 'برتقالي' }),
  ],
  // asking for a bigger one means that this one is too small, and the other way round
  fit: [
    opt('just', 'bien', ['queda bien', 'va bien', 'perfecto', 'perfecta', 'justa', 'es mi talla'], ['fits', 'fits well', 'perfect'], ['يناسبني', 'مناسب']),
    opt('big', 'grande', ['muy grande', 'demasiado grande', 'ancha', 'ancho', 'larga', 'largo', 'mas pequena', 'mas pequeno', 'talla menos', 'menor'], ['too big', 'big', 'loose'], ['كبير', 'واسع']),
    opt('small', 'pequeña', ['pequeno', 'muy pequena', 'aprieta', 'estrecha', 'estrecho', 'corta', 'corto', 'mas grande', 'talla mas', 'mayor'], ['too small', 'small', 'tight'], ['صغير', 'ضيق']),
  ],
  // the post office: what is sent, what is in a parcel, and the express extra (standard is no option: nothing is added to the bill)
  post: [
    opt('parcel', 'paquete', ['paquetes', 'caja', 'un paquete'], ['parcel', 'package', 'box'], ['طرد', 'صندوق']),
    opt('postcard', 'postal', ['postales', 'tarjeta postal'], ['postcard'], ['بطاقة بريدية']),
    opt('letter', 'carta', ['cartas', 'carta certificada'], ['letter'], ['رسالة']),
  ],
  contents: [
    opt('gift', 'regalo', ['regalos', 'un regalo'], ['a present', 'present', 'gift'], ['هدية']),
    opt('clothes', 'ropa', ['camiseta', 'jersey', 'bufanda', 'zapatillas'], ['clothes'], ['ملابس']),
    opt('books', 'libros', ['libro', 'cuaderno'], ['books', 'book'], ['كتب', 'كتاب']),
    opt('food', 'comida', ['turron', 'aceite', 'dulces', 'chocolate'], ['food'], ['طعام']),
    opt('photos', 'fotos', ['foto'], ['photos'], ['صور']),
  ],
  postSpeed: [opt('urgent', 'urgente', ['express', 'exprés', 'rapido', 'lo antes posible'], ['express', 'urgent', 'fast'], ['مستعجل', 'سريع'])],
  // the ice-cream cart: a cone or a tub, the flavour, and the second scoop (one is no option: it is in the price)
  helado: [
    opt('cone', 'cucurucho', ['cucuruchos', 'cono'], ['cone', 'ice cream cone', 'ice cream'], ['بسكويت', 'قمع', 'مثلجات']),
    opt('tub', 'tarrina', ['tarrinas', 'vaso'], ['tub', 'cup'], ['كوب']),
  ],
  sabor: [
    opt('chocolate', 'chocolate', [], ['chocolate'], ['شوكولاتة'], { en: 'chocolate', ar: 'شوكولاتة' }),
    opt('nougat', 'turrón', [], ['nougat', 'turrón'], ['نوغا']),
    opt('lemon', 'limón', [], ['lemon'], ['ليمون']),
    opt('strawberry', 'fresa', ['fresas'], ['strawberry'], ['فراولة']),
    opt('vanilla', 'vainilla', [], ['vanilla'], ['فانيليا']),
  ],
  bolas: [opt('two', 'dos', ['2', 'dos bolas', 'doble'], ['two', 'two scoops', 'double'], ['اثنتان', 'كرتان'])],
  // Chapters 7 and 8 (storytalks.ts). A day as it is said (「el sábado」); an hour with 「a las」 is an hour in any sentence, a bare number only
  // where the hour is asked for; people likewise (「para cinco」, 「cinco personas」)
  day: daySlot(opt, {
    monday: ['el lunes', 'lunes'],
    tuesday: ['el martes', 'martes'],
    wednesday: ['el miércoles', 'miércoles'],
    thursday: ['el jueves', 'jueves'],
    friday: ['el viernes', 'viernes'],
    saturday: ['el sábado', 'sábado'],
    sunday: ['el domingo', 'domingo'],
    today: ['hoy', 'esta noche', 'esta tarde'],
    tomorrow: ['mañana'],
  }),
  hour: hourSlot(
    opt,
    NUMBERS,
    (w, n) => [w, `las ${w}`, `a las ${w}`, `las ${n}`, `las ${n + 12}`, `${n + 12} 00`, `${n + 12}`, `${n}`],
    (w, n) => [`${w} y media`, `las ${w} y media`, `a las ${w} y media`, `${n} 30`, `${n + 12} 30`, `las ${n} 30`, `las ${n + 12} 30`],
  ),
  guests: guestSlot(
    opt,
    NUMBERS,
    (w, n) => [`${w} personas`, `para ${w}`, `somos ${w}`, w, `${n} personas`, `para ${n}`, `somos ${n}`, `${n}`],
    (w, n) => [`las ${w}`, `las ${n}`],
  ),
  // what Javi can bring to the party, what there is to drink, what the glasses are raised to
  bring: [
    opt('music', 'la guitarra', ['guitarra', 'musica', 'tu guitarra'], ['the guitar', 'your guitar', 'music'], ['الغيتار', 'الموسيقى'], { en: 'the guitar', ar: 'الغيتار' }),
    opt('drink', 'algo de beber', ['beber', 'bebida', 'bebidas', 'limonada', 'refrescos', 'zumo', 'agua'], ['something to drink', 'drinks', 'a drink'], ['شيئًا للشرب', 'مشروبات'], { en: 'something to drink', ar: 'شيء للشرب' }),
    opt('food', 'algo de comer', ['comer', 'comida', 'tortilla', 'porras', 'churros', 'tapas', 'patatas'], ['something to eat', 'food'], ['شيئًا للأكل', 'طعامًا'], { en: 'something to eat', ar: 'شيء للأكل' }),
  ],
  partyDrink: [
    opt('lemonade', 'una limonada', ['limonada', 'limon'], ['a lemonade', 'lemonade'], ['ليموناضة'], { en: 'a lemonade', ar: 'ليموناضة' }),
    opt('juice', 'un zumo', ['zumo', 'zumos'], ['a juice', 'juice'], ['عصيرًا', 'عصير'], { en: 'a juice', ar: 'عصير' }),
    opt('water', 'agua', ['un agua', 'agua con gas'], ['water', 'a water'], ['ماء'], { en: 'water', ar: 'ماء' }),
  ],
  toast: [
    opt('friends', 'los amigos', ['amigos', 'amistad', 'nosotros', 'vosotros', 'ti', 'todos'], ['friends', 'to friends'], ['الأصدقاء'], { en: 'friends', ar: 'الأصدقاء' }),
    opt('street', 'el barrio', ['barrio', 'plaza', 'lavapies', 'los vecinos', 'vecinos'], ['the neighbourhood'], ['الحيّ'], { en: 'the neighbourhood', ar: 'الحيّ' }),
    opt('town', 'Madrid', [], ['madrid'], ['مدريد'], { en: 'Madrid', ar: 'مدريد' }),
  ],
  // the way to Correos, and where to eat
  way: [
    opt('straight', 'todo recto', ['recto', 'derecho', 'sigue recto', 'al final'], ['straight on', 'straight ahead'], ['إلى الأمام'], { en: 'straight on', ar: 'إلى الأمام' }),
    opt('left', 'a la izquierda', ['izquierda'], ['on the left', 'left'], ['على اليسار', 'اليسار'], { en: 'on the left', ar: 'على اليسار' }),
    opt('right', 'a la derecha', ['derecha'], ['on the right', 'right'], ['على اليمين', 'اليمين'], { en: 'on the right', ar: 'على اليمين' }),
  ],
  eatery: [
    opt('bar', 'el bar', ['bar', 'lola', 'rincon', 'desayun'], ['the bar', 'lola’s bar'], ['البار'], { en: 'the bar', ar: 'البار' }),
    opt('taberna', 'la taberna', ['taberna', 'manolo', 'farolillo', 'tapas', 'bravas'], ['the taberna', 'manolo’s'], ['الحانة'], { en: 'the taberna', ar: 'الحانة' }),
    opt('churreria', 'la churrería', ['churreria', 'rafa', 'churros', 'porras'], ['the churrería', 'rafa’s'], ['محل «التشوروس»'], { en: 'the churrería', ar: 'محل «التشوروس»' }),
    opt('panaderia', 'la panadería', ['panaderia', 'carmen', 'napolitana', 'pan'], ['the bakery', 'carmen’s'], ['المخبز'], { en: 'the bakery', ar: 'المخبز' }),
    opt('helados', 'los helados', ['helado', 'toni'], ['the ice-cream cart', 'toni’s'], ['المثلجات'], { en: 'the ice cream', ar: 'المثلجات' }),
  ],
  payMethod: [
    opt('card', 'con tarjeta', ['tarjeta', 'con la tarjeta', 'contactless', 'datafono'], ['card', 'by card', 'credit card'], ['بطاقة', 'بالبطاقة']),
    opt('cash', 'en efectivo', ['efectivo', 'en metalico', 'metalico', 'cash'], ['cash', 'in cash'], ['نقدًا', 'كاش']),
  ],
  // `one` comes last: on a tie of key length the first option wins, and 「dos napolitanas y un café」 is two
  qty: [
    opt('two', 'dos', ['2', 'un par'], ['two', '2'], ['اثنان', 'اثنين', '2']),
    opt('three', 'tres', ['3'], ['three', '3'], ['ثلاثة', '3']),
    opt('four', 'cuatro', ['4'], ['four', '4'], ['أربعة', '4']),
    opt('one', 'uno', ['un', 'una', '1'], ['one', 'a', '1'], ['واحد', 'واحدة', '1']),
  ],
};
