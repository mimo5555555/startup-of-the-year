// What a player may say in Amsterdam, and what comes of it: talks in the town's own language, sentences in English and Arabic, and the rules that hold
// at every moment of every conversation (_townrules.ts). The prices are the shops' own; only the sign is always a euro here (_townsay.ts).
import { describe } from 'vitest';
import { townReads, townRules, townTalks } from './_townrules';

describe('Amsterdam: a talk', () => {
  townTalks(
    'nl',
    `
ams_cafe/start
Een stuk appeltaart, graag. → Komt eraan. En wat wilt u drinken? | start | 1×cafe:appeltaart
Een koffie verkeerd. → Komt eraan. Anders nog iets? | extra | 1×cafe:verkeerd + 1×cafe:appeltaart
Dat is alles. → Dat is dan 8,30€. Pinnen of contant? | pay | 1×cafe:verkeerd + 1×cafe:appeltaart
Met pin, graag. → Dank u wel! Fijne dag nog! | end | 1×cafe:verkeerd + 1×cafe:appeltaart

ams_cafe/start
Een cappuccino en een stuk appeltaart, graag. → Komt eraan. Anders nog iets? | extra | 1×cafe:verkeerd + 1×cafe:appeltaart
Hoeveel is het? → Dat is dan 8,30€. Pinnen of contant? | pay | 1×cafe:verkeerd + 1×cafe:appeltaart

ams_cafe/start
Ik begrijp het niet. → Natuurlijk. Ik praat wat langzamer. | start
Langzamer, alsjeblieft. → Natuurlijk. Ik praat wat langzamer. | start
Ik begrijp het niet. Een koffie, graag. → Komt eraan. Wilt u er iets bij? We hebben verse appeltaart. | extra | 1×cafe:koffie

ams_cafe/start
Ja. → Zegt u het maar. | start
Ja, graag. → Zegt u het maar. | start

ams_cafe/extra cafe=koffie
Hoeveel kost de appeltaart? → Dat is 4,50€. | extra | 1×cafe:koffie
Wat zeg je? → Dat is 4,50€. | extra | 1×cafe:koffie
En een thee? → Dat is 2,80€. | extra | 1×cafe:koffie
Die neem ik. → Komt eraan. Wilt u er iets bij? We hebben verse appeltaart. | extra | 1×cafe:thee + 1×cafe:koffie

ams_cafe/extra cafe=koffie
Dat is best duur. → Geen probleem! | extra | 1×cafe:koffie

ams_cafe/extra cafe=koffie
Hoeveel is het? → Dat is dan 3,00€. Pinnen of contant? | pay | 1×cafe:koffie
De rekening, graag. → Dat is dan 3,00€. Pinnen of contant? | pay | 1×cafe:koffie

ams_cafe/extra cafe=koffie
Een thee, graag. → Komt eraan. Wilt u er iets bij? We hebben verse appeltaart. | extra | 1×cafe:thee + 1×cafe:koffie

ams_cafe/extra cafe=koffie
Een koffie, graag. → Komt eraan. Wilt u er iets bij? We hebben verse appeltaart. | extra | 2×cafe:koffie

ams_cafe/extra cafe=koffie
Liever een thee. → Komt eraan. Wilt u er iets bij? We hebben verse appeltaart. | extra | 1×cafe:thee

ams_cafe/extra cafe=koffie
Geen thee, maar een warme chocomel. → Komt eraan. Wilt u er iets bij? We hebben verse appeltaart. | extra | 1×cafe:chocomel
Contant. → Dat is dan 3,50€. Pinnen of contant? | pay | 1×cafe:chocomel

ams_cafe/extra cafe=koffie
Ja, graag. → Met slagroom? | cream | 1×cafe:koffie + 1×cafe:appeltaart

ams_cafe/extra cafe=koffie
Ik begrijp het niet. → Natuurlijk. Ik praat wat langzamer. | extra | 1×cafe:koffie

ams_cafe/extra cafe=koffie
Nee, dank je. → Dat is dan 3,00€. Pinnen of contant? | pay | 1×cafe:koffie

ams_cafe/extra cafe=koffie
Hoeveel kost een bier? → Sorry? Kunt u dat herhalen? | extra | 1×cafe:koffie

ams_cafe/pay cafe=koffie taart=appeltaart
Hoeveel is het? → Dat is dan 7,50€. Pinnen of contant? | pay | 1×cafe:koffie + 1×cafe:appeltaart
Oké. → Zegt u het maar. | pay | 1×cafe:koffie + 1×cafe:appeltaart

ams_cafe/pay cafe=koffie taart=appeltaart
En een thee, graag. → Komt eraan. Anders nog iets? | extra | 1×cafe:thee + 1×cafe:appeltaart + 1×cafe:koffie

ams_kaas/start
Hoeveel kost de jonge kaas? → Dat is 4,50€ per half pond. | start
Een half pond, graag. → Dat is dan 4,50€. Pinnen of contant? | pay | 1×kaas:jong

ams_kaas/start
Een pond oude kaas, graag. → Dat is dan 13,00€. Pinnen of contant? | pay | 2×kaas:oud

ams_kaas/pay kaas=oud gewicht=one
En een half pond jonge kaas, graag. → Dat is dan 11,00€. Pinnen of contant? | pay | 1×kaas:jong + 1×kaas:oud

ams_kleding/offer clothes=tee size=medium clothesColour=blue
Liever maat L. → Goede keuze. Dat is 14,00€. Wil je even passen? | offer | 1×ams_tee

ams_kleding/offer clothes=tee size=medium clothesColour=blue
Liever in het rood. → Goede keuze. Dat is 14,00€. Wil je even passen? | offer | 1×ams_tee

ams_kleding/offer clothes=tee size=medium clothesColour=blue
Liever een spijkerbroek. → Leuk! Welke maat heb je, S, M of L? | size_plain | 1×ams_jeans

ams_kleding/offer clothes=tee size=medium clothesColour=blue
Dat is best duur. → Klopt, maar het is echt goede kwaliteit. Pas het maar even. | offer | 1×ams_tee

ams_drogist/start
Hoofdpijn. → Wat vervelend. Ik raad paracetamol aan. Wilt u die? | advice | 1×drogist:hoofd

ams_reserveren/start
Met vier op vrijdag, graag. → Mooi. En hoe laat? | hour
Om zeven uur. → Dat kan! Op welke naam? | name
Sam. → Een tafel voor vier personen, op vrijdag, om zeven uur. Op naam van Sam. Klopt dat? | confirm

ams_reserveren/start
Ik wil graag een tafel reserveren voor twee op zaterdag om acht uur. → Dat kan! Op welke naam? | name

ams_reserveren/name guests=p4 day=friday hour=h19
Liever voor zes personen. → Dat kan! Op welke naam? | name

ams_bloemen/more bloem=rozen
Liever tulpen. → En welke kleur? Geel is vandaag het mooist! | kind | 1×tulpen:tulpen

ams_kroeg/start
Een cola en een portie bitterballen, graag. → Komt eraan. Anders nog iets? | snack | 1×bruincafe:cola + 1×bruincafe:bitterballen

ams_koningsdag/drink_new
Sap, graag. → Alsjeblieft! En proef de appeltaart van Sanne eens. Lekker? | food

ams_cafe/pay cafe=koffie pinOnly
Contant, graag. → Sorry, we accepteren alleen pin. | pay | 1×cafe:koffie
Oké. → Dank u wel! Fijne dag nog! | end | 1×cafe:koffie

ams_kleding/start
Een blauwe jas in maat M, graag. → Goede keuze. Dat is 52,00€. Wil je even passen? | offer | 1×ams_coat
Ik neem hem. → Dat is dan 52,00€. Pinnen of contant? | pay | 1×ams_coat

ams_kleding/size clothes=tee
In het blauw, maat M, graag. → Goede keuze. Dat is 14,00€. Wil je even passen? | offer | 1×ams_tee

ams_kleding/offer clothes=tee size=medium clothesColour=blue
Een jas, graag. → Leuk! Welke maat heb je, S, M of L? | size_plain | 1×ams_coat

ams_kleding/offer clothes=tee size=medium clothesColour=blue
Jammer. → Sorry? Kun je dat herhalen? | offer | 1×ams_tee

ams_reserveren/people
Met vier, op vrijdag om acht uur. → Dat kan! Op welke naam? | name

ams_drogist/start
Nee. → Natuurlijk, kijk rustig rond. | start
Hoofdpijn. → Wat vervelend. Ik raad paracetamol aan. Wilt u die? | advice | 1×drogist:hoofd

ams_drogist/advice klacht=hoofd
Ik neem ze. → Dat is dan 2,49€. Pinnen of contant? | pay | 1×drogist:hoofd

ams_drogist/advice klacht=hoofd
Ja, graag. → Dat is dan 2,49€. Pinnen of contant? | pay | 1×drogist:hoofd

ams_kroeg/start
Een biertje, graag. → Komt eraan. Wilt u er bitterballen bij? | snack | 1×bruincafe:bier
Ja. → Alstublieft! Proost! | proost | 1×bruincafe:bier + 1×bruincafe:bitterballen
Nee, dank je. → Graag gedaan. | proost | 1×bruincafe:bier + 1×bruincafe:bitterballen

ams_kroeg/start !adult minor
Een biertje, graag. → Bier is alleen voor volwassenen. Wilt u een spa rood? | start
Ja. → Komt eraan. Wilt u er bitterballen bij? | snack | 1×bruincafe:spa

ams_kroeg/later kroeg=bier kroegSnack=bitterballen
Nog een biertje, graag. → Komt eraan! Deze is van het huis. Anders nog iets? | later | 1×bruincafe:bier + 1×bruincafe:bitterballen
De rekening, graag. → Dat is dan 10,00€. Hier kunt u alleen pinnen. | pay | 1×bruincafe:bier + 1×bruincafe:bitterballen

ams_sanne/start
Ik begrijp het niet. → Natuurlijk. Ik praat wat langzamer. | start
Ja. → Zeg het maar! | start

ams_uitnodigen/start
Ja. → Met mij ook goed! Vertel, wat is er nieuw? | start

ams_uitnodigen/start
Nee. → Met mij ook goed! Vertel, wat is er nieuw? | start

ams_kleding/start
Een blauw T-shirt, graag. → Leuk! Welke maat heb je, S, M of L? | size | 1×ams_tee
Maat M. → Goede keuze. Dat is 14,00€. Wil je even passen? | offer | 1×ams_tee
Heb je hem in het rood? → Goede keuze. Dat is 14,00€. Wil je even passen? | offer | 1×ams_tee
Heb je maat L? → Goede keuze. Dat is 14,00€. Wil je even passen? | offer | 1×ams_tee
Ik neem hem. → Dat is dan 14,00€. Pinnen of contant? | pay | 1×ams_tee

ams_kleding/start
Een T-shirt. → Leuk! Welke maat heb je, S, M of L? | size | 1×ams_tee
Welke kleuren zijn er? → Er zijn veel kleuren. En welke maat heb je? | size | 1×ams_tee
In het blauw. → Leuk! Welke maat heb je, S, M of L? | size | 1×ams_tee
Maat M. → Goede keuze. Dat is 14,00€. Wil je even passen? | offer | 1×ams_tee
Welke kleuren zijn er? → En welke kleur? Er is zwart, wit, rood, blauw, groen, geel en oranje. | colour | 1×ams_tee
Rood. → Goede keuze. Dat is 14,00€. Wil je even passen? | offer | 1×ams_tee

ams_kleding/start
Ik zoek een jas. → Leuk! Welke maat heb je, S, M of L? | size_plain | 1×ams_coat
Maat M. → Goede keuze. Dat is 52,00€. Wil je even passen? | offer | 1×ams_coat
Heb je hem in het blauw? → Er is alleen deze kleur, maar die past bij alles. | offer | 1×ams_coat
Ik neem hem. → Dat is dan 52,00€. Pinnen of contant? | pay | 1×ams_coat

ams_kleding/fitting clothes=tee size=medium clothesColour=blue
Heb je een grotere maat? → Hier, één maat groter. Zit dit beter? | bigger | 1×ams_tee
Ja, nu zit het goed. → Wauw! Dit is echt jouw stijl. | suits | 1×ams_tee
Hij zit perfect. → Dat is dan 14,00€. Pinnen of contant? | pay | 1×ams_tee
Contant. → Dank je wel! Nu heb je iets nieuws in de kast. Tot de volgende keer! | end | 1×ams_tee

ams_kleding/fitting clothes=tee size=medium clothesColour=blue
Hij is te groot. → Hier, één maat kleiner. Zit dit beter? | smaller | 1×ams_tee
Heb je maat L? → Goede keuze. Dat is 14,00€. Wil je even passen? | offer | 1×ams_tee
Ik neem hem. → Dat is dan 14,00€. Pinnen of contant? | pay | 1×ams_tee

ams_kleding/suits clothes=tee size=medium clothesColour=blue
Hij is te klein. → Hier, één maat groter. Zit dit beter? | bigger | 1×ams_tee

ams_cafe/start
Een koffie om mee te nemen, graag. → Komt eraan. Wilt u er iets bij? We hebben verse appeltaart. | extra | 1×cafe:koffie
Dat is alles. → Dat is dan 3,00€. Pinnen of contant? | pay | 1×cafe:koffie
Om mee te nemen, graag. → Dat is dan 3,00€. Pinnen of contant? | pay | 1×cafe:koffie
Contant. → Dank u wel! Fijne dag nog! | end | 1×cafe:koffie

ams_post/start
Een pakje met spoed, graag. → Prima. Naar welk land? | where | 1×post:parcel
Naar Egypte. → Legt u het maar hier neer. Het weegt anderhalve kilo. Wat zit erin? | inside | 1×post:parcel
Kleren. → Dat is dan 21,00€. Pinnen of contant? | pay | 1×post:parcel + 1×post:urgent

ams_bloemen/start
Gele tulpen, graag. → Mooie keuze! Is het een cadeautje? | more | 1×tulpen:tulpen

ams_reserveren/start
Een tafel om acht uur, graag. → Zeker! Voor hoeveel personen? | people
Voor vier personen. → Prima. Welke dag? | day
Op vrijdag. → Dat kan! Op welke naam? | name
Sam. → Een tafel voor vier personen, op vrijdag, om acht uur. Op naam van Sam. Klopt dat? | confirm
Ja, dat klopt. → Staat genoteerd! Tot dan allemaal, en ik trakteer op bitterballen! | end

ams_reserveren/people
Om acht uur. → Zeker! Voor hoeveel personen? | people
Voor vier. → Prima. Welke dag? | day
Op vrijdag. → Dat kan! Op welke naam? | name

ams_reserveren/day guests=p4
Voor vijf personen. → Prima. Welke dag? | day
Op vrijdag, en we zijn met zes. → Mooi. En hoe laat? | hour
Om half zeven. → Dat kan! Op welke naam? | name

ams_reserveren/hour guests=p4 day=friday
We zijn met zes. → Mooi. En hoe laat? | hour
Liever zaterdag. → Mooi. En hoe laat? | hour
Om vijf uur, voor zeven personen. → Dat kan! Op welke naam? | name

ams_reserveren/name guests=p4 day=friday hour=h19
Tot morgen! → Doei! | name

ams_reserveren/confirm guests=p4 day=friday hour=h19
Nee, we zijn met zes. → Een tafel voor zes personen, op vrijdag, om zeven uur. Op naam van Sam. Klopt dat? | confirm
Liever om zeven uur. → Een tafel voor zes personen, op vrijdag, om zeven uur. Op naam van Sam. Klopt dat? | confirm
Liever om acht uur. → Een tafel voor zes personen, op vrijdag, om acht uur. Op naam van Sam. Klopt dat? | confirm
Ja, dat klopt. → Staat genoteerd! Tot dan allemaal, en ik trakteer op bitterballen! | end

ams_uitnodigen/start
Ik geef een feestje om acht uur. → Een feest? Leuk! Welke dag is het? | day
Zaterdag. → Acht uur, prima. En waar is het? | place
Op de brug. → Op de brug, gezellig! Zal ik iets meenemen? | bring

ams_cafe/start
Een koffie, dat is alles. → Dat is dan 3,00€. Pinnen of contant? | pay | 1×cafe:koffie
Pinnen. → Dank u wel! Fijne dag nog! | end | 1×cafe:koffie

ams_cafe/start
Een koffie. → Komt eraan. Wilt u er iets bij? We hebben verse appeltaart. | extra | 1×cafe:koffie
Een thee erbij, dat is alles. → Dat is dan 5,80€. Pinnen of contant? | pay | 1×cafe:thee + 1×cafe:koffie
Dat was het. → Dat is dan 5,80€. Pinnen of contant? | pay | 1×cafe:thee + 1×cafe:koffie

ams_cafe/start
Een appeltaart. → Komt eraan. En wat wilt u drinken? | start | 1×cafe:appeltaart
De rekening, graag. → Dat is dan 4,50€. Pinnen of contant? | pay | 1×cafe:appeltaart

ams_cafe/start
Een koffie en de rekening, graag. → Dat is dan 3,00€. Pinnen of contant? | pay | 1×cafe:koffie

ams_kaas/start
Een stuk oude kaas, dat is alles. → Prima keuze! Hoeveel mag het zijn? | weight | 1×kaas:oud
Een pond. → Dat is dan 13,00€. Pinnen of contant? | pay | 2×kaas:oud

ams_kroeg/start
Een spa rood en de rekening, graag. → Alstublieft! Proost! | proost | 1×bruincafe:spa
Proost! → Dat is dan 2,80€. Hier kunt u alleen pinnen. | pay | 1×bruincafe:spa

ams_kroeg/start
Een spa rood. → Komt eraan. Wilt u er bitterballen bij? | snack | 1×bruincafe:spa
Dat was het. → Alstublieft! Proost! | proost | 1×bruincafe:spa
De rekening, graag. → Alstublieft! Proost! | proost | 1×bruincafe:spa
Proost! → Dat is dan 2,80€. Hier kunt u alleen pinnen. | pay | 1×bruincafe:spa

ams_kleding/start
Een blauw T-shirt, dat was het. → Leuk! Welke maat heb je, S, M of L? | size | 1×ams_tee
Maat M. → Goede keuze. Dat is 14,00€. Wil je even passen? | offer | 1×ams_tee
Nee, dank je. → Dat is dan 14,00€. Pinnen of contant? | pay | 1×ams_tee

ams_kleding/start
Wat kosten de jas en de sjaal? → Wat bedoel je precies? | start
De sjaal. → Dat is 9,50€. | start

ams_kleding/suits clothes=tee size=medium clothesColour=blue
Dat was het, bedankt. → Dat is dan 14,00€. Pinnen of contant? | pay | 1×ams_tee
`,
  );
});

describe('Amsterdam: said in English or Arabic', () => {
  townReads(
    'nl',
    `
ams_cafe/start
a coffee please → Een koffie, graag.
can I get a cappuccino and a piece of apple pie → ~ Een koffie verkeerd, graag. Een stuk appeltaart, graag.
I'd like a tea with milk → ~ Een thee, graag.
How much is the apple pie? → Wat kost de appeltaart?
what do you have → ~ Wat raadt u aan?
where is the toilet? → —
I don't speak dutch → —
قهوة لو سمحت → Een koffie, graag.
بدي شاي → Een thee, graag.
كم سعر فطيرة التفاح؟ → Wat kost de appeltaart?

ams_cafe/extra priced
And the tea? → Wat kost een thee?
والشاي؟ → Wat kost een thee?
I'll take it. → Ik neem het.

ams_cafe/extra
nothing else, thanks → Dat is alles, bedankt.
The bill, please. → De rekening, graag.

ams_cafe/pay
can I pay by card? → Pinnen, graag.
thank you, have a nice day → Dank u wel! Fijne dag nog!
شكرا جزيلا → Heel erg bedankt!

ams_kaas/start
half a kilo of young cheese please → ~ Ik zoek een jonge kaas. Een pond, graag.
can I taste it? → ~ Mag ik proeven?
جبنة قديمة من فضلك → ~ Een stuk oude kaas, graag.

ams_kaas/weight
one pound → Een pond, graag.
250 grams → ~ Een half pond, graag.
نص كيلو → ~ Een pond, graag.

ams_snackbar/start
fries with mayonnaise please → Een patatje met, graag.
two croquettes please → ~ Een kroket, graag.

ams_gvb/start
a day ticket please → Een dagkaart, graag.
how much does a ticket cost → Wat kost een uurkaart?
تذكرة ليوم واحد → Een dagkaart, graag.

ams_drogist/start
I have a sore throat → Ik heb keelpijn.
my stomach hurts → —
عندي سعال → Ik hoest veel.

ams_kleding/start
do you have a red sweater in large? → ~ Een trui, graag. In het rood, graag. Maat L, graag.
بدور على جاكيت → ~ Ik zoek een jas.

ams_post/start
I want to send a package to Morocco → ~ Ik wil graag een pakket versturen.
أريد إرسال طرد إلى مصر → ~ Ik wil graag een pakket versturen.

ams_bloemen/start
tulips please → Een bos tulpen, graag.
ورد أحمر لو سمحت → Een bos rozen, graag. Rood, graag.

ams_sanne/start
hi I'm Omar → Hallo! Ik heet {Omar}.
what's your name? → —
مرحبا → Hallo!
أنا سارة، تشرفنا → Ik heet {سارة}. Aangenaam!

ams_sanne/hobby
I like football and music → ~ Ik sport graag. Ik luister graag naar muziek.
بحب الموسيقى → ~ Ik luister graag naar muziek.

ams_reserveren/start
I want to reserve a table for 5 people on saturday at half past seven → Ik wil graag een tafel reserveren. Voor vijf personen. Op zaterdag. Om half acht.

ams_reserveren/people
we are six → Voor zes.
نحن أربعة → We zijn met vier.

ams_reserveren/hour
7:30 → ja
at seven thirty → ~ Om half acht.
الساعة سبعة ونص → Om half acht.

ams_reserveren/name
it's for Sam Smith → Op naam van {Sam Smith}.
اسمي أحمد → Ik heet {أحمد}.

smalltalk_sanne/f_weather
it's raining again → —
I don't like rain → —

ams_kleding/fitting
I need a large → ~ Maat L, graag.
I need a bigger size → ~ Het is te klein.
it's too large → Het is te groot.

ams_kleding/offer
what colours do you have? → ~ Welke kleuren zijn er?
do you have it in red? → ~ In het rood.
هل عندك لون آخر؟ → ~ Welke kleuren zijn er?

ams_drogist/start
I've caught a cold → Ik ben verkouden.

ams_snackbar/anything
to go please → Om mee te nemen, graag.

ams_cafe/start
two hot chocolates please → ~ Een chocolademelk, graag.
can I have some apple pies? → Een stuk appeltaart, graag.
كوباية شاي → Een thee, graag.
شايين لو سمحت → ~ Een thee, graag.

ams_kaas/start
cheese please → ~ Ik zoek een jonge kaas.
جبنة قديمة → ~ Een stuk oude kaas, graag.

ams_snackbar/start
french fries please → ~ Een patatje met, graag.
two krokets → ~ Een kroket, graag.

ams_bloemen/start
flowers please → Bloemen, graag.
I want to buy some flowers → Bloemen, graag.
زهور من فضلك → Bloemen, graag.
عايز بوكيه ورد → Een bos rozen, graag.
توليب أحمر → Een bos tulpen, graag. Rood, graag.

ams_kleding/start
عايز تيشيرت أزرق → ~ Ik zoek een T-shirt. In het blauw, graag.
بدور على جاكيت → ~ Ik zoek een jas.
بتفرج بس → Ik kijk even rond.

ams_kleding/size clothes=tee
ميديم → ~ Maat M, graag.
مقاسي لارج → ~ Maat L.

ams_kleding/fitting clothes=tee size=medium clothesColour=blue
ضيق شوية → Het is te klein.
واسع عليا → Het is te groot.
المقاس مظبوط → Het zit goed.
عايز مقاس أكبر → ~ Het is te klein.

ams_kleding/offer clothes=tee size=medium clothesColour=blue
هاخده → Ik neem het.
غالي أوي → Het is een beetje duur.
ممكن أقيسه؟ → Mag ik dit passen?

ams_drogist/start
زوري ملتهب → Ik heb keelpijn.
دماغي وجعاني → Ik heb hoofdpijn.
عندي برد → Ik ben verkouden.

ams_weg/where
take the second street on the left → Links.
walk straight ahead → Rechtdoor.
شمال → Links.

ams_cafe/start
just a coffee please, that's all → Een koffie, graag. Dat is alles, bedankt.
a coffee that's it → Een koffie, graag. Dat is alles, bedankt.
a coffee and the bill, please → Een koffie, graag. De rekening, graag.
قهوة وبس، شكرا → Een koffie, graag. Dat is alles, bedankt.
how much is the cheesecake? → —
how much is the coffee and the apple pie? → Wat kost een koffie? Wat kost de appeltaart?
how much is everything? → Wat kost het?
بكام الكرواسون؟ → —
`,
  );
});

describe('Amsterdam', () => {
  townRules('nl', {
    yes: 'Ja.',
    no: 'Nee.',
    please: 'graag',
    and: (x) => `En ${x}?`,
    take: 'Ik neem het.',
    again: 'Nog een keer, alstublieft.',
    lost: ['Ik begrijp het niet.', 'Sorry, ik begrijp het niet.', 'Langzamer, alstublieft.', 'Kunt u dat herhalen?'],
    understood: ['Ik begrijp het.', 'Ik snap het.'],
    how: ['Hoeveel is het?', 'Wat kost het?'],
    done: ['De rekening, graag.', 'Dat is alles.', 'Verder niets, dank je.', 'Nee, dank u.'],
    cash: 'Contant.',
    card: 'Met pin, graag.',
    asks: /^Wat kost(?:en)? (.*)\?$/,
    same: ['Cheers!', 'Femke’s café.', 'In Femke’s café.'],
    about: ['Wat is een frikandel?'],
  });
});
