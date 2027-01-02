// What a player may say in Moscow, and what comes of it: talks in the town's own language, sentences in English and Arabic, and the rules that hold
// at every moment of every conversation (_townrules.ts). The prices are the shops' own; only the sign is always a euro here (_townsay.ts).
import { describe } from 'vitest';
import { townReads, townRules, townTalks } from './_townrules';

describe('Moscow: a talk', () => {
  townTalks(
    'ru',
    `
mos_kofeinya/start
Сырники, пожалуйста. → Хорошо! А что будете пить? | start | 1×kofeinya:syrniki
Капучино. → Отлично! Что-нибудь ещё? | food | 1×kofeinya:kapuchino + 1×kofeinya:syrniki
Это всё. → С вас 570,00€. Картой или наличными? | pay | 1×kofeinya:kapuchino + 1×kofeinya:syrniki
Картой, пожалуйста. → Спасибо! Хорошего дня! | end | 1×kofeinya:kapuchino + 1×kofeinya:syrniki

mos_kofeinya/start
Капучино и сырники, пожалуйста. → Отлично! Что-нибудь ещё? | food | 1×kofeinya:kapuchino + 1×kofeinya:syrniki
Сколько с меня? → С вас 570,00€. Картой или наличными? | pay | 1×kofeinya:kapuchino + 1×kofeinya:syrniki

mos_kofeinya/start
Я не понимаю. → Конечно. Говорю медленнее. | start
Помедленнее, пожалуйста. → Конечно. Говорю медленнее. | start
Я не понимаю. Капучино, пожалуйста. → Что-нибудь ещё? У нас свежие сырники. | food | 1×kofeinya:kapuchino

mos_kofeinya/start
Да. → Слушаю вас. | start
Да, спасибо. → Слушаю вас. | start

mos_kofeinya/food coffee=kapuchino
Сколько стоят сырники? → Это стоит 320,00€. | food | 1×kofeinya:kapuchino
Что? → Это стоит 320,00€. | food | 1×kofeinya:kapuchino
А круассан? → Это стоит 180,00€. | food | 1×kofeinya:kapuchino
Беру. → С вас 430,00€. Картой или наличными? | pay | 1×kofeinya:kapuchino + 1×kofeinya:kruassan

mos_kofeinya/food coffee=kapuchino
Это дороговато. → Ничего страшного! | food | 1×kofeinya:kapuchino

mos_kofeinya/food coffee=kapuchino
Сколько с меня? → С вас 250,00€. Картой или наличными? | pay | 1×kofeinya:kapuchino
Счёт, пожалуйста. → С вас 250,00€. Картой или наличными? | pay | 1×kofeinya:kapuchino

mos_kofeinya/food coffee=kapuchino
Латте, пожалуйста. → Что-нибудь ещё? У нас свежие сырники. | food | 1×kofeinya:latte + 1×kofeinya:kapuchino

mos_kofeinya/food coffee=kapuchino
Капучино, пожалуйста. → Что-нибудь ещё? У нас свежие сырники. | food | 1×kofeinya:kapuchino

mos_kofeinya/food coffee=kapuchino
Лучше латте. → Что-нибудь ещё? У нас свежие сырники. | food | 1×kofeinya:latte

mos_kofeinya/food coffee=kapuchino
Не латте, а чай. → Что-нибудь ещё? У нас свежие сырники. | food | 1×kofeinya:chai
Наличными. → С вас 150,00€. Картой или наличными? | pay | 1×kofeinya:chai

mos_kofeinya/food coffee=kapuchino
Да, пожалуйста. → Слушаю вас. | food | 1×kofeinya:kapuchino

mos_kofeinya/food coffee=kapuchino
Я не понимаю. → Конечно. Говорю медленнее. | food | 1×kofeinya:kapuchino

mos_kofeinya/food coffee=kapuchino
Нет, спасибо. → С вас 250,00€. Картой или наличными? | pay | 1×kofeinya:kapuchino

mos_kofeinya/food coffee=kapuchino
Сколько стоит пиво? → Извините? Повторите, пожалуйста. | food | 1×kofeinya:kapuchino

mos_kofeinya/pay coffee=kapuchino coffeeFood=syrniki
Сколько с меня? → С вас 570,00€. Картой или наличными? | pay | 1×kofeinya:kapuchino + 1×kofeinya:syrniki
Хорошо. → Слушаю вас. | pay | 1×kofeinya:kapuchino + 1×kofeinya:syrniki

mos_kofeinya/pay coffee=kapuchino coffeeFood=syrniki
И чай, пожалуйста. → Отлично! Что-нибудь ещё? | food | 1×kofeinya:chai + 1×kofeinya:syrniki + 1×kofeinya:kapuchino

mos_odezhda/offer clothes=tee size=medium clothesColour=blue
Лучше размер L. → Хороший выбор! Это стоит 1190,00€. Хотите примерить? | offer | 1×mos_tee

mos_odezhda/offer clothes=tee size=medium clothesColour=blue
Лучше красную. → Хороший выбор! Это стоит 1190,00€. Хотите примерить? | offer | 1×mos_tee

mos_odezhda/offer clothes=tee size=medium clothesColour=blue
Лучше джинсы. → Отлично! Какой у вас размер, S, M или L? | size_plain | 1×mos_jeans

mos_odezhda/offer clothes=tee size=medium clothesColour=blue
Это дороговато. → Зато качество отличное. Просто примерьте, это бесплатно. | offer | 1×mos_tee

mos_apteka/start
Болит голова. → Понятно. Советую парацетамол. Будете брать? | advice | 1×apteka:golova

mos_stolik/start
На четверых в пятницу, пожалуйста. → Отлично. А на какое время? | hour
В семь. → Столик есть! На чьё имя? | name
Sam. → Столик на четырёх человек, в пятницу, в семь часов. На имя Sam. Всё верно? | confirm

mos_stolik/start
Я хочу забронировать столик на двоих в субботу в девять. → Столик есть! На чьё имя? | name

mos_stolik/name guests=p4 day=friday hour=h19
Лучше на шесть человек. → Столик есть! На чьё имя? | name

mos_morozhenoe/more morozhenoe=rozhok
Лучше в стаканчике. → Какое вам? Пломбир у меня как в детстве! | kind | 1×morozhenoe:stakanchik

mos_kafebar/start
Морс и гренки, пожалуйста. → Пожалуйста! Что-нибудь ещё? | snack | 1×kafebar:mors + 1×kafebar:grenki

mos_prazdnik/drink_new
Сок, пожалуйста. → Держи! И попробуй шарлотку, Аня сама испекла. Вкусно? | food

mos_kofeinya/pay coffee=kapuchino cashOnly
Картой, пожалуйста. → Извините, только наличные. | pay | 1×kofeinya:kapuchino
Хорошо. → Спасибо! Хорошего дня! | end | 1×kofeinya:kapuchino

mos_metro/start
Сколько стоит карта «Тройка»? → Одна поездка — девяносто рублей. «Тройка» стоит восемьдесят, и с ней ездить дешевле. | prices
Я беру. → С вас 80,00€. Картой или наличными? | pay | 1×metro:karta

mos_odezhda/start
Синее пальто, размер М, пожалуйста. → Хороший выбор! Это стоит 4890,00€. Хотите примерить? | offer | 1×mos_coat
Беру. → С вас 4890,00€. Картой или наличными? | pay | 1×mos_coat

mos_odezhda/size clothes=tee
Синюю, размер М, пожалуйста. → Хороший выбор! Это стоит 1190,00€. Хотите примерить? | offer | 1×mos_tee

mos_stolik/people
На четверых, в пятницу в семь. → Столик есть! На чьё имя? | name

mos_morozhenoe/start
Два шарика шоколадного в рожке, пожалуйста. → С вас 270,00€. Картой или наличными? | pay | 1×morozhenoe:rozhok + 1×morozhenoe:two

mos_apteka/advice simptom=gorlo
Голова, пожалуйста. → Понятно. Советую парацетамол. Будете брать? | advice | 1×apteka:golova

mos_apteka/advice simptom=gorlo
Да, пожалуйста. → С вас 350,00€. Картой или наличными? | pay | 1×apteka:gorlo

mos_stolovaya/smetana soup=borshch
Да, пожалуйста. → А на второе? Пельмени или гречка с котлетой. | second | 1×stolovaya:borshch
Пельмени, пожалуйста. → Компот будете? | drink | 1×stolovaya:borshch + 1×stolovaya:pelmeni
Да. → С вас 490,00€. Картой или наличными? | pay | 1×stolovaya:borshch + 1×stolovaya:pelmeni + 1×stolovaya:kompot

mos_stolovaya/start
Пельмени, пожалуйста. → Хорошо! А на первое? Борщ или куриный суп? | start | 1×stolovaya:pelmeni
Борщ. → Со сметаной? | smetana | 1×stolovaya:borshch + 1×stolovaya:pelmeni

mos_kafebar/start
Пиво, пожалуйста. → Пожалуйста! Что-нибудь к напитку? Есть гренки с чесноком и драники. | snack | 1×kafebar:pivo
Да. → Слушаю вас. | snack | 1×kafebar:pivo
Нет, спасибо. → Приятного вечера! Ну, за что пьём? | toast | 1×kafebar:pivo

mos_kafebar/start !adult minor
Пиво, пожалуйста. → Извините, пиво только с восемнадцати лет. Может, морс? | start
Да. → Пожалуйста! Что-нибудь к напитку? Есть гренки с чесноком и драники. | snack | 1×kafebar:mors

mos_kafebar/later barDrink=pivo zakuska=grenki
Ещё пиво, пожалуйста. → Сейчас! Это за счёт заведения. Что-нибудь ещё? | later | 1×kafebar:pivo + 1×kafebar:grenki
Счёт, пожалуйста. → С вас 640,00€. Картой или наличными? | pay | 1×kafebar:pivo + 1×kafebar:grenki

mos_anya/start
Я не понимаю. → Конечно. Говорю медленнее. | start
Да. → Слушаю тебя. | start

mos_priglashenie/start
Да. → У меня тоже всё хорошо! Рассказывай, что нового? | start

mos_priglashenie/start
Нет. → У меня тоже всё хорошо! Рассказывай, что нового? | start

mos_odezhda/start
Синюю футболку, пожалуйста. → Отлично! Какой у вас размер, S, M или L? | size | 1×mos_tee
Размер М. → Хороший выбор! Это стоит 1190,00€. Хотите примерить? | offer | 1×mos_tee
А красная есть? → Хороший выбор! Это стоит 1190,00€. Хотите примерить? | offer | 1×mos_tee
Есть размер L? → Хороший выбор! Это стоит 1190,00€. Хотите примерить? | offer | 1×mos_tee
Беру. → С вас 1190,00€. Картой или наличными? | pay | 1×mos_tee

mos_odezhda/start
Футболку, пожалуйста. → Отлично! Какой у вас размер, S, M или L? | size | 1×mos_tee
Какие цвета есть? → Есть разные цвета. А какой у вас размер? | size | 1×mos_tee
Синюю. → Отлично! Какой у вас размер, S, M или L? | size | 1×mos_tee
Размер М. → Хороший выбор! Это стоит 1190,00€. Хотите примерить? | offer | 1×mos_tee
Какие цвета есть? → А какой цвет? Есть чёрный, белый, красный, синий, зелёный, жёлтый и оранжевый. | colour | 1×mos_tee
Красный. → Хороший выбор! Это стоит 1190,00€. Хотите примерить? | offer | 1×mos_tee

mos_odezhda/start
Я ищу пальто. → Отлично! Какой у вас размер, S, M или L? | size_plain | 1×mos_coat
Размер М. → Хороший выбор! Это стоит 4890,00€. Хотите примерить? | offer | 1×mos_coat
А в синем цвете есть? → Есть только этот цвет, но он подходит ко всему. | offer | 1×mos_coat
Беру. → С вас 4890,00€. Картой или наличными? | pay | 1×mos_coat

mos_odezhda/fitting clothes=tee size=medium clothesColour=blue
Мне нужен размер побольше. → Вот, на размер больше. Так лучше? | bigger | 1×mos_tee
Да, теперь подходит. → Вам очень идёт! Это прямо ваш стиль. | suits | 1×mos_tee
Отлично сидит. → С вас 1190,00€. Картой или наличными? | pay | 1×mos_tee
Наличными. → Спасибо за покупку! Носите с удовольствием! | end | 1×mos_tee

mos_odezhda/fitting clothes=tee size=medium clothesColour=blue
Мне велико. → Вот, на размер меньше. Так лучше? | smaller | 1×mos_tee
Есть размер L? → Хороший выбор! Это стоит 1190,00€. Хотите примерить? | offer | 1×mos_tee
Беру. → С вас 1190,00€. Картой или наличными? | pay | 1×mos_tee

mos_odezhda/suits clothes=tee size=medium clothesColour=blue
Мне мало. → Вот, на размер больше. Так лучше? | bigger | 1×mos_tee

mos_kofeinya/start
Капучино с собой, пожалуйста. → Что-нибудь ещё? У нас свежие сырники. | food | 1×kofeinya:kapuchino
Это всё. → С вас 250,00€. Картой или наличными? | pay | 1×kofeinya:kapuchino
С собой, пожалуйста. → С вас 250,00€. Картой или наличными? | pay | 1×kofeinya:kapuchino
Наличными. → Спасибо! Хорошего дня! | end | 1×kofeinya:kapuchino

mos_bulochnaya/start
Пирожок, пожалуйста. → С капустой или с вишней? | start
С вишней. → Хорошо. А какой хлеб? | start | 1×bulochnaya:vishnya
Бородинский. → Ещё что-нибудь? | more | 1×bulochnaya:borodinsky + 1×bulochnaya:vishnya

mos_bulochnaya/start
Пирожок с капустой, пожалуйста. → Хорошо. А какой хлеб? | start | 1×bulochnaya:kapusta

mos_pochta/start
Срочную посылку, пожалуйста. → Хорошо. В какую страну? | where | 1×pochta:parcel
В Египет. → Поставьте сюда, пожалуйста. Полтора килограмма. Что внутри? | inside | 1×pochta:parcel
Одежда. → С вас 2050,00€. Картой или наличными? | pay | 1×pochta:parcel + 1×pochta:urgent

mos_morozhenoe/start
Шоколадное, пожалуйста. → Сейчас будет! Рожок или стаканчик? | which
В рожке. → Хороший выбор! Один шарик или два? | more | 1×morozhenoe:rozhok

mos_stolik/start
Столик на семь вечера, пожалуйста. → Конечно! На сколько человек? | people
На четырёх человек. → Хорошо. На какой день? | day
На пятницу. → Столик есть! На чьё имя? | name
Сэм. → Столик на четырёх человек, в пятницу, в семь часов. На имя Сэм. Всё верно? | confirm
Да, всё верно. → Готово, записано! Ждём вас всех, а гренки — за мой счёт! | end

mos_stolik/people
В семь вечера. → Конечно! На сколько человек? | people
На четверых. → Хорошо. На какой день? | day
На пятницу. → Столик есть! На чьё имя? | name

mos_stolik/day guests=p4
На пять человек. → Хорошо. На какой день? | day
В пятницу, и нас шестеро. → Отлично. А на какое время? | hour
В шесть. → Столик есть! На чьё имя? | name

mos_stolik/hour guests=p4 day=friday
Нас шестеро. → Отлично. А на какое время? | hour
Лучше в субботу. → Отлично. А на какое время? | hour
В пять, на семь человек. → Столик есть! На чьё имя? | name

mos_stolik/name guests=p4 day=friday hour=h19
До завтра! → До свидания! | name

mos_stolik/confirm guests=p4 day=friday hour=h19
Нет, нас шестеро. → Столик на шесть человек, в пятницу, в семь часов. На имя Sam. Всё верно? | confirm
Лучше в семь. → Столик на шесть человек, в пятницу, в семь часов. На имя Sam. Всё верно? | confirm
Лучше в девять. → Столик на шесть человек, в пятницу, в девять часов. На имя Sam. Всё верно? | confirm
Да, всё верно. → Готово, записано! Ждём вас всех, а гренки — за мой счёт! | end

mos_priglashenie/start
Приходи на праздник в семь часов. → Праздник? Класс! В какой день? | day
В субботу. → В семь, отлично. А где? | place
На бульваре. → На бульваре, класс! Мне что-нибудь принести? | bring

mos_kofeinya/start
Капучино, это всё. → С вас 250,00€. Картой или наличными? | pay | 1×kofeinya:kapuchino
Картой. → Спасибо! Хорошего дня! | end | 1×kofeinya:kapuchino

mos_kofeinya/start
Капучино. → Что-нибудь ещё? У нас свежие сырники. | food | 1×kofeinya:kapuchino
Сырники, больше ничего. → С вас 570,00€. Картой или наличными? | pay | 1×kofeinya:kapuchino + 1×kofeinya:syrniki

mos_kofeinya/start
Капучино и счёт, пожалуйста. → С вас 250,00€. Картой или наличными? | pay | 1×kofeinya:kapuchino

mos_stolovaya/start
Борщ, это всё. → Со сметаной? | smetana | 1×stolovaya:borshch
Нет. → С вас 180,00€. Картой или наличными? | pay | 1×stolovaya:borshch

mos_stolovaya/start
Борщ. → Со сметаной? | smetana | 1×stolovaya:borshch
Со сметаной, это всё. → С вас 180,00€. Картой или наличными? | pay | 1×stolovaya:borshch

mos_stolovaya/start
Компот, это всё. → С вас 60,00€. Картой или наличными? | pay | 1×stolovaya:kompot

mos_stolovaya/start
Компот. → Хорошо! А на первое? Борщ или куриный суп? | start
Борщ. → Со сметаной? | smetana | 1×stolovaya:borshch
Нет. → А на второе? Пельмени или гречка с котлетой. | second | 1×stolovaya:borshch
Пельмени. → С вас 490,00€. Картой или наличными? | pay | 1×stolovaya:borshch + 1×stolovaya:pelmeni + 1×stolovaya:kompot

mos_bulochnaya/start
Пирожок с капустой, это всё. → С вас 55,00€. Картой или наличными? | pay | 1×bulochnaya:kapusta

mos_kafebar/start
Морс и счёт, пожалуйста. → Приятного вечера! Ну, за что пьём? | toast | 1×kafebar:mors
За дружбу! → С вас 200,00€. Картой или наличными? | pay | 1×kafebar:mors

mos_kafebar/start
Морс. → Пожалуйста! Что-нибудь к напитку? Есть гренки с чесноком и драники. | snack | 1×kafebar:mors
Это всё. → Приятного вечера! Ну, за что пьём? | toast | 1×kafebar:mors
Счёт, пожалуйста. → Приятного вечера! Ну, за что пьём? | toast | 1×kafebar:mors
За дружбу! → С вас 200,00€. Картой или наличными? | pay | 1×kafebar:mors

mos_odezhda/start
Синяя футболка, это всё. → Отлично! Какой у вас размер, S, M или L? | size | 1×mos_tee
M. → Хороший выбор! Это стоит 1190,00€. Хотите примерить? | offer | 1×mos_tee
Нет, спасибо. → С вас 1190,00€. Картой или наличными? | pay | 1×mos_tee

mos_odezhda/start
Сколько стоят пальто и шарф? → Что именно? | start
Шарф. → Это стоит 890,00€. | start

mos_odezhda/suits clothes=tee size=medium clothesColour=blue
Это всё, спасибо. → С вас 1190,00€. Картой или наличными? | pay | 1×mos_tee
`,
  );
});

describe('Moscow: said in English or Arabic', () => {
  townReads(
    'ru',
    `
mos_kofeinya/start
a cappuccino please → Капучино, пожалуйста.
good morning! one coffee please → ~ Доброе утро! Американо, пожалуйста.
black tea with lemon → ~ Чёрный чай, пожалуйста.
How much is the cappuccino? → Сколько стоит капучино?
كابتشينو من فضلك → Капучино, пожалуйста.
بكم الشاي؟ → Сколько стоит чай?

mos_kofeinya/food priced
And the syrniki? → Сколько стоят сырники?
والكرواسون؟ → Сколько стоит круассан?

mos_kofeinya/food
nothing else → Это всё, спасибо.
الحساب من فضلك → Счёт, пожалуйста.

mos_kofeinya/pay
by card → Картой, пожалуйста.
cash → Наличными.
how much? → Сколько это стоит?

mos_stolovaya/start
borscht please → Борщ, пожалуйста.
حساء من فضلك → ~ Куриный суп, пожалуйста.

mos_metro/start
a Troika card please → Карту «Тройка», пожалуйста.
how much is a ticket → Сколько стоит одна поездка?

mos_tsvety/start
five roses please → Пять роз, пожалуйста.

mos_apteka/start
I caught a cold → ~ У меня насморк.
my throat hurts → У меня болит горло.
I have a fever → —
عندي سعال → У меня кашель.

mos_anya/start
My name is Layla → Меня зовут {Layla}.
Hi Anya! → Привет!
اسمي خالد → Меня зовут {خالد}.
مرحبا → Привет!

mos_anya/from
I'm from England → Я из Англии.
I'm British → ~ Я из Англии.
أنا من الأردن → Я из Иордании.

mos_anya/hobby
I like music → Я люблю музыку.
أحب الطبخ → Я люблю готовить.

mos_pochta/where
to Tunisia → В Тунис.
France → Во Францию.
إلى الجزائر → В Алжир.

mos_morozhenoe/start
chocolate ice cream please → ~ Шоколадное, пожалуйста. Рожок, пожалуйста.
Hello, Uncle Gosha! A cone please → Здравствуйте! Рожок, пожалуйста.

mos_odezhda/start
I need a warm sweater → ~ Свитер, пожалуйста.

mos_odezhda/colour
blue → Синий, пожалуйста.
الأسود → Чёрный.

mos_stolik/start
a table for four please → Я хочу забронировать столик. На четырёх человек.

mos_prazdnik/toast
to friendship → За дружбу!
في صحتكم → За здоровье!

smalltalk_misha/f_food
I love sushi → Я люблю суши.
The bus to the airport was late → —

mos_odezhda/fitting
I need a large → ~ Размер L, пожалуйста.
I need a bigger size → ~ Этот размер мне мал.
it's too large → Этот размер мне велик.

mos_odezhda/offer
what colors do you have? → ~ Какие цвета есть?
do you have it in red? → ~ Красный.
ما الألوان الموجودة؟ → Какие цвета есть?

mos_apteka/start
I caught a cold → ~ У меня насморк.

mos_kofeinya/food
to go please → С собой, пожалуйста.
سفري من فضلك → С собой, пожалуйста.

mos_kofeinya/start
two lattes please → ~ Мне латте, пожалуйста.
can I have some syrniki? → Сырники, пожалуйста.

mos_bulochnaya/start
black bread please → ~ Бородинский, пожалуйста.
خبز أسود → ~ Бородинский, пожалуйста.
two pies with cherry → ~ Пирожок с вишней, пожалуйста.

mos_metro/start
two tickets please → ~ Одну поездку, пожалуйста.
تذكرتين لو سمحت → ~ Одну поездку, пожалуйста.
عايز كارت ترويكا → Карту «Тройка», пожалуйста.

mos_stolovaya/start
two kompots please → ~ Компот, пожалуйста.
شوربة فراخ → Куриный суп, пожалуйста.

mos_tsvety/start
flowers please → Цветы, пожалуйста.
زهور من فضلك → Цветы, пожалуйста.

mos_doroga/start
can I help you? → Вам помочь?
رايح فين؟ → Что вы ищете?

mos_doroga/where
turn left → Слева.
على الشمال → Слева.

mos_kofeinya/start
just a cappuccino please, that's all → Капучино, пожалуйста. Это всё, спасибо.
a cappuccino and the bill, please → Капучино, пожалуйста. Счёт, пожалуйста.
كابتشينو بس كده → Капучино, пожалуйста. Это всё, спасибо.
how much is the cheesecake? → —
how much is the cappuccino and the syrniki? → Сколько стоит капучино? Сколько стоят сырники?
بكام البيتزا؟ → —
`,
  );
});

describe('Moscow', () => {
  townRules('ru', {
    yes: 'Да.',
    no: 'Нет.',
    please: 'пожалуйста',
    and: (x) => `А ${x}?`,
    take: 'Я беру.',
    again: 'Повторите, пожалуйста.',
    lost: ['Я не понимаю.', 'Извините, я не понимаю.', 'Помедленнее, пожалуйста.', 'Повторите, пожалуйста.'],
    understood: ['Понимаю.', 'Ясно.'],
    how: ['Сколько это стоит?', 'Сколько с меня?'],
    done: ['Счёт, пожалуйста.', 'Это всё.', 'Больше ничего, спасибо.', 'Нет, спасибо.'],
    cash: 'Наличными.',
    card: 'Картой, пожалуйста.',
    asks: /^Сколько сто[ия]т (.*)\?$/,
    same: ['«Veshalka».'],
    about: [],
  });
});
