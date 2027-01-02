// What a player may say in Berlin, and what comes of it: talks in the town's own language, sentences in English and Arabic, and the rules that hold
// at every moment of every conversation (_townrules.ts). The prices are the shops' own; only the sign is always a euro here (_townsay.ts).
import { describe } from 'vitest';
import { townReads, townRules, townTalks } from './_townrules';

describe('Berlin: a talk', () => {
  townTalks(
    'de',
    `
berlin_bakery/start
Einen Kaffee, bitte. → Gerne. Und was möchten Sie essen? | start | 1×bakery:kaffee
Zwei Brötchen, bitte. → Gerne. Sonst noch etwas? | more | 2×bakery:broetchen + 1×bakery:kaffee
Das ist alles. → Für hier oder zum Mitnehmen? | to_go | 2×bakery:broetchen + 1×bakery:kaffee
Zum Mitnehmen, bitte. → Das macht 3,40€. Bar oder mit Karte? | pay | 2×bakery:broetchen + 1×bakery:kaffee
Mit Karte, bitte. → Danke schön! Einen schönen Tag noch! | end | 2×bakery:broetchen + 1×bakery:kaffee

berlin_bakery/start
Zwei Brötchen und einen Kaffee, bitte. → Gerne. Sonst noch etwas? | more | 2×bakery:broetchen + 1×bakery:kaffee
Was kostet das? → Das macht 3,40€. Bar oder mit Karte? | pay | 2×bakery:broetchen + 1×bakery:kaffee

berlin_bakery/start
Ich verstehe nicht. → Gerne. Ich spreche langsamer. | start
Langsamer, bitte. → Gerne. Ich spreche langsamer. | start
Ich verstehe nicht. Ein Brötchen, bitte. → Gerne. Sonst noch etwas? | more | 1×bakery:broetchen

berlin_bakery/start
Ja. → Ja, bitte? | start
Ja, bitte. → Ja, bitte? | start

berlin_bakery/more bakery=broetchen qty=two
Was kostet ein Croissant? → Das kostet 1,50€. | more | 2×bakery:broetchen
Wie bitte? → Das kostet 1,50€. | more | 2×bakery:broetchen
Und der Kakao? → Das kostet 2,80€. | more | 2×bakery:broetchen
Den nehme ich. → Für hier oder zum Mitnehmen? | to_go | 2×bakery:broetchen + 1×bakery:kakao

berlin_bakery/more bakery=broetchen qty=two
Das ist ein bisschen teuer. → Kein Problem! | more | 2×bakery:broetchen

berlin_bakery/more bakery=broetchen qty=two
Was kostet das? → Das macht 0,90€. Bar oder mit Karte? | pay | 2×bakery:broetchen

berlin_bakery/more bakery=broetchen qty=two
Die Rechnung, bitte. → Das macht 0,90€. Bar oder mit Karte? | pay | 2×bakery:broetchen

berlin_bakery/more bakery=broetchen qty=two
Eine Brezel, bitte. → Gerne. Sonst noch etwas? | more | 1×bakery:brezel + 2×bakery:broetchen

berlin_bakery/more bakery=broetchen qty=two
Ein Brötchen, bitte. → Gerne. Sonst noch etwas? | more | 3×bakery:broetchen

berlin_bakery/more bakery=broetchen qty=two
Lieber eine Brezel. → Gerne. Sonst noch etwas? | more | 1×bakery:brezel

berlin_bakery/more bakery=broetchen qty=two
Keine Brezel, ein Croissant. → Gerne. Sonst noch etwas? | more | 1×bakery:croissant
Bar. → Das macht 1,50€. Bar oder mit Karte? | pay | 1×bakery:croissant

berlin_bakery/more bakery=broetchen qty=two
Ja, bitte. → Ja, bitte? | more | 2×bakery:broetchen

berlin_bakery/more bakery=broetchen qty=two
Ich verstehe nicht. → Gerne. Ich spreche langsamer. | more | 2×bakery:broetchen

berlin_bakery/more bakery=broetchen qty=two
Nein, danke. → Das macht 0,90€. Bar oder mit Karte? | pay | 2×bakery:broetchen

berlin_bakery/more bakery=broetchen qty=two
Was kostet ein Bier? → Wie bitte? Noch einmal, bitte. | more | 2×bakery:broetchen

berlin_bakery/pay bakery=broetchen bakeryDrink=kaffee
Was kostet das? → Das macht 2,95€. Bar oder mit Karte? | pay | 1×bakery:broetchen + 1×bakery:kaffee
Okay. → Ja, bitte? | pay | 1×bakery:broetchen + 1×bakery:kaffee

berlin_bakery/pay bakery=broetchen bakeryDrink=kaffee
Und einen Kakao, bitte. → Für hier oder zum Mitnehmen? | to_go | 1×bakery:broetchen + 1×bakery:kakao + 1×bakery:kaffee

berlin_kleidung/offer clothes=tee size=medium clothesColour=blue
Lieber in L. → Gute Wahl. Das kostet 12,00€. Möchtest du es anprobieren? | offer | 1×berlin_tee

berlin_kleidung/offer clothes=tee size=medium clothesColour=blue
Lieber in Rot. → Gute Wahl. Das kostet 12,00€. Möchtest du es anprobieren? | offer | 1×berlin_tee

berlin_kleidung/offer clothes=tee size=medium clothesColour=blue
Lieber eine Jeans. → Schön! Welche Größe hast du, S, M oder L? | size_plain | 1×berlin_jeans

berlin_kleidung/offer clothes=tee size=medium clothesColour=blue
Das ist ein bisschen teuer. → Stimmt, aber die Qualität ist wirklich gut. Probier es einfach mal an. | offer | 1×berlin_tee

berlin_apotheke/start
Kopfschmerzen, bitte. → Oh, das tut mir leid. Ich empfehle Tabletten gegen Kopfschmerzen. Möchten Sie die? | advice | 1×apotheke:kopf

berlin_flohmarkt/start
Was kostet die Lampe? → Ah, die Lampe! Das kostet 20,00€. | price | 1×flohmarkt:lampe
Das ist ein bisschen teuer. → Na gut, für Sie: 20,00€. Aber nur bar! | deal | 1×flohmarkt:lampe

berlin_reservieren/start
Für vier am Freitag, bitte. → Gut. Und um wie viel Uhr? | hour
Um sieben. → Das geht! Auf welchen Namen? | name
Sam. → Ein Tisch für vier Personen, am Freitag, um sieben Uhr. Auf den Namen Sam. Stimmt das? | confirm

berlin_reservieren/start
Ich möchte einen Tisch reservieren, für zwei am Samstag um acht. → Um acht sind wir leider voll. Geht auch halb neun? | full

berlin_reservieren/name guests=p4 day=friday hour=h19
Lieber für sechs Personen. → Das geht! Auf welchen Namen? | name

berlin_eis/more eis=waffel
Lieber im Becher. → Und welche Sorte? Haselnuss ist das Rezept von meinem Opa! | kind | 1×eis:becher

berlin_kneipe/start
Eine Cola und eine Bulette, bitte. → Kommt sofort. Sonst noch etwas? | snack | 1×kneipe:cola + 1×kneipe:bulette

berlin_kiezfest/drink_new
Saft, bitte. → Hier, bitte! Und probier mal den Apfelkuchen von Lena. Schmeckt er? | food

berlin_bakery/pay bakery=broetchen cashOnly
Mit Karte, bitte. → Tut mir leid, wir nehmen nur Bargeld. | pay | 1×bakery:broetchen
Okay. → Danke schön! Einen schönen Tag noch! | end | 1×bakery:broetchen

berlin_ubahn/start
Was kostet eine Kurzstrecke? → Eine Kurzstrecke kostet 2,60 €. Damit fahren Sie drei Stationen mit der U-Bahn. | short_info
Die nehme ich. → Das macht 2,60€. Bar oder mit Karte? | pay | 1×ubahn:kurzstrecke

berlin_kleidung/start
Einen blauen Mantel in M, bitte. → Gute Wahl. Das kostet 55,00€. Möchtest du es anprobieren? | offer | 1×berlin_coat
Den nehme ich. → Das macht 55,00€. Bar oder mit Karte? | pay | 1×berlin_coat

berlin_kleidung/size clothes=tee
In Blau, Größe M, bitte. → Gute Wahl. Das kostet 12,00€. Möchtest du es anprobieren? | offer | 1×berlin_tee

berlin_reservieren/people
Für vier, am Freitag um sieben. → Das geht! Auf welchen Namen? | name

berlin_eis/start
Zwei Kugeln Schokolade in der Waffel, bitte. → Das macht 3,80€. Bar oder mit Karte? | pay | 1×eis:waffel + 1×eis:two

berlin_flohmarkt/deal floh=lampe
Die Jacke, bitte. → Ah, die Jacke! Das kostet 35,00€. | price | 1×flohmarkt:jacke

berlin_apotheke/advice beschwerde=hals
Kopfschmerzen, bitte. → Oh, das tut mir leid. Ich empfehle Tabletten gegen Kopfschmerzen. Möchten Sie die? | advice | 1×apotheke:kopf

berlin_apotheke/advice beschwerde=hals
Ja, bitte. → Das macht 6,95€. Bar oder mit Karte? | pay | 1×apotheke:hals

berlin_kneipe/start
Ein Bier, bitte. → Kommt sofort. Möchten Sie auch eine Bulette dazu? | snack | 1×kneipe:bier
Ja. → Bitte schön! Prost! | prost | 1×kneipe:bier + 1×kneipe:bulette
Nein, danke. → Gern geschehen. | prost | 1×kneipe:bier + 1×kneipe:bulette

berlin_kneipe/start !adult minor
Ein Bier, bitte. → Bier gibt es nur für Erwachsene. Wie wäre es mit einer Spezi? | start
Ja. → Kommt sofort. Möchten Sie auch eine Bulette dazu? | snack | 1×kneipe:spezi

berlin_kneipe/later kneipe=bier kneipeSnack=bulette
Noch ein Bier, bitte. → Kommt sofort! Das geht aufs Haus. Sonst noch etwas? | later | 1×kneipe:bier + 1×kneipe:bulette
Die Rechnung, bitte. → Das macht 7,30€. Bei uns nur bar, bitte. | pay | 1×kneipe:bier + 1×kneipe:bulette

berlin_lena/start
Ich verstehe nicht. → Gerne. Ich spreche langsamer. | start
Ja. → Ja? Was denn? | start

berlin_einladen/start
Ja. → Bei mir auch! Erzähl mal, was gibt es Neues? | start

berlin_einladen/start
Nein. → Bei mir auch! Erzähl mal, was gibt es Neues? | start

berlin_kleidung/start
Ein blaues T-Shirt, bitte. → Schön! Welche Größe hast du, S, M oder L? | size | 1×berlin_tee
Größe M. → Gute Wahl. Das kostet 12,00€. Möchtest du es anprobieren? | offer | 1×berlin_tee
Gibt es das auch in Rot? → Gute Wahl. Das kostet 12,00€. Möchtest du es anprobieren? | offer | 1×berlin_tee
Gibt es das auch in L? → Gute Wahl. Das kostet 12,00€. Möchtest du es anprobieren? | offer | 1×berlin_tee
Das nehme ich. → Das macht 12,00€. Bar oder mit Karte? | pay | 1×berlin_tee

berlin_kleidung/start
Ein T-Shirt, bitte. → Schön! Welche Größe hast du, S, M oder L? | size | 1×berlin_tee
Welche Farben gibt es? → Es gibt viele Farben. Und welche Größe hast du? | size | 1×berlin_tee
In Blau. → Schön! Welche Größe hast du, S, M oder L? | size | 1×berlin_tee
Größe M. → Gute Wahl. Das kostet 12,00€. Möchtest du es anprobieren? | offer | 1×berlin_tee
Welche Farben gibt es? → Und welche Farbe? Es gibt Schwarz, Weiß, Rot, Blau, Grün, Gelb und Orange. | colour | 1×berlin_tee
Rot. → Gute Wahl. Das kostet 12,00€. Möchtest du es anprobieren? | offer | 1×berlin_tee

berlin_kleidung/start
Ich suche einen Mantel. → Schön! Welche Größe hast du, S, M oder L? | size_plain | 1×berlin_coat
In M. → Gute Wahl. Das kostet 55,00€. Möchtest du es anprobieren? | offer | 1×berlin_coat
Gibt es den auch in Blau? → Es gibt nur diese Farbe, aber sie passt zu allem. | offer | 1×berlin_coat
Den nehme ich. → Das macht 55,00€. Bar oder mit Karte? | pay | 1×berlin_coat

berlin_kleidung/fitting clothes=tee size=medium clothesColour=blue
Ich brauche eine größere Größe. → Hier, eine Nummer größer. Ist das besser? | bigger | 1×berlin_tee
Ja, jetzt passt es. → Wow! Das steht dir richtig gut. | suits | 1×berlin_tee
Es passt perfekt. → Das macht 12,00€. Bar oder mit Karte? | pay | 1×berlin_tee
Bar. → Danke schön! Viel Spaß damit, und bis zum nächsten Mal! | end | 1×berlin_tee

berlin_kleidung/fitting clothes=tee size=medium clothesColour=blue
Es ist zu groß. → Hier, eine Nummer kleiner. Ist das besser? | smaller | 1×berlin_tee
Gibt es das auch in L? → Gute Wahl. Das kostet 12,00€. Möchtest du es anprobieren? | offer | 1×berlin_tee
Das nehme ich. → Das macht 12,00€. Bar oder mit Karte? | pay | 1×berlin_tee

berlin_kleidung/suits clothes=tee size=medium clothesColour=blue
Es ist zu klein. → Hier, eine Nummer größer. Ist das besser? | bigger | 1×berlin_tee

berlin_bakery/start
Eine Brezel zum Mitnehmen, bitte. → Gerne. Sonst noch etwas? | more | 1×bakery:brezel
Nein, danke. → Das macht 1,20€. Bar oder mit Karte? | pay | 1×bakery:brezel
Zum Mitnehmen, bitte. → Das macht 1,20€. Bar oder mit Karte? | pay | 1×bakery:brezel
Bar. → Danke schön! Einen schönen Tag noch! | end | 1×bakery:brezel

berlin_bakery/start
Einen Kaffee mit Milch, bitte. → Gerne. Und was möchten Sie essen? | start | 1×bakery:kaffee
Ein Croissant. → Gerne. Sonst noch etwas? | more | 1×bakery:croissant + 1×bakery:kaffee
Nein, danke. → Für hier oder zum Mitnehmen? | to_go | 1×bakery:croissant + 1×bakery:kaffee

berlin_bakery/start
Eine Brezel, bitte. → Gerne. Sonst noch etwas? | more | 1×bakery:brezel
Keine Brezel, ein Croissant. → Gerne. Sonst noch etwas? | more | 1×bakery:croissant
Das ist alles. → Das macht 1,50€. Bar oder mit Karte? | pay | 1×bakery:croissant
Zum Mitnehmen. → Das macht 1,50€. Bar oder mit Karte? | pay | 1×bakery:croissant
Bar. → Danke schön! Einen schönen Tag noch! | end | 1×bakery:croissant

berlin_doener/start
Einen Döner mit allem zum Mitnehmen, bitte. → Das macht 6,50€. Bar oder mit Karte? | pay | 1×doener:doener
Bar. → Danke! Guten Appetit! | end | 1×doener:doener

berlin_post/start
Ein Paket per Express, bitte. → Gut. In welches Land? | where | 1×post:parcel
Nach Ägypten. → Legen Sie es bitte hier hin. Es wiegt anderthalb Kilo. Was ist drin? | inside | 1×post:parcel
Kleidung. → Das macht 22,00€. Bar oder mit Karte? | pay | 1×post:parcel + 1×post:urgent

berlin_eis/start
Schokolade, bitte. → Gern! In der Waffel oder im Becher? | which
Im Becher. → Gute Wahl! Eine Kugel oder zwei? | more | 1×eis:becher

berlin_reservieren/start
Einen Tisch um sieben Uhr, bitte. → Klar! Für wie viele Personen? | people
Für vier Personen. → Alles klar. Für welchen Tag? | day
Am Freitag. → Das geht! Auf welchen Namen? | name
Sam. → Ein Tisch für vier Personen, am Freitag, um sieben Uhr. Auf den Namen Sam. Stimmt das? | confirm
Ja, das stimmt. → Ist notiert! Bis dann alle zusammen, und die Buletten gehen auf mich! | end

berlin_reservieren/people
Um sieben Uhr. → Klar! Für wie viele Personen? | people
Für vier. → Alles klar. Für welchen Tag? | day
Am Freitag. → Das geht! Auf welchen Namen? | name

berlin_reservieren/day guests=p4
Für fünf Personen. → Alles klar. Für welchen Tag? | day
Am Freitag, und wir sind sechs. → Gut. Und um wie viel Uhr? | hour
Um sechs. → Das geht! Auf welchen Namen? | name

berlin_reservieren/hour guests=p4 day=friday
Wir sind sechs. → Gut. Und um wie viel Uhr? | hour
Lieber am Samstag. → Gut. Und um wie viel Uhr? | hour
Um fünf, für sieben Personen. → Das geht! Auf welchen Namen? | name

berlin_reservieren/name guests=p4 day=friday hour=h19
Bis morgen! → Tschüss! | name

berlin_reservieren/confirm guests=p4 day=friday hour=h19
Nein, wir sind sechs. → Ein Tisch für sechs Personen, am Freitag, um sieben Uhr. Auf den Namen Sam. Stimmt das? | confirm
Lieber um sieben. → Ein Tisch für sechs Personen, am Freitag, um sieben Uhr. Auf den Namen Sam. Stimmt das? | confirm
Lieber um neun. → Ein Tisch für sechs Personen, am Freitag, um neun Uhr. Auf den Namen Sam. Stimmt das? | confirm
Ja, das stimmt. → Ist notiert! Bis dann alle zusammen, und die Buletten gehen auf mich! | end

berlin_einladen/start
Ich mache eine Party um sieben. → Ein Fest? Cool! Welcher Tag ist das? | day
Am Samstag. → Sieben Uhr, das passt. Und wo ist das? | place
Im Mauerpark. → Im Mauerpark, super! Soll ich etwas mitbringen? | bring

berlin_bakery/start
Zwei Brötchen, das ist alles. → Das macht 0,90€. Bar oder mit Karte? | pay | 2×bakery:broetchen
Bar. → Danke schön! Einen schönen Tag noch! | end | 2×bakery:broetchen

berlin_bakery/start
Ein Brötchen. → Gerne. Sonst noch etwas? | more | 1×bakery:broetchen
Und einen Kaffee, das war's. → Für hier oder zum Mitnehmen? | to_go | 1×bakery:broetchen + 1×bakery:kaffee
Zum Mitnehmen. → Das macht 2,95€. Bar oder mit Karte? | pay | 1×bakery:broetchen + 1×bakery:kaffee

berlin_bakery/start
Zwei Brötchen, und ich möchte zahlen. → Das macht 0,90€. Bar oder mit Karte? | pay | 2×bakery:broetchen

berlin_bakery/start
Ein Brötchen. → Gerne. Sonst noch etwas? | more | 1×bakery:broetchen
Kann ich mit Karte zahlen? → Das macht 0,45€. Bar oder mit Karte? | pay | 1×bakery:broetchen
Mit Karte. → Danke schön! Einen schönen Tag noch! | end | 1×bakery:broetchen

berlin_kneipe/start
Eine Apfelschorle und die Rechnung, bitte. → Bitte schön! Prost! | prost | 1×kneipe:schorle
Prost! → Das macht 3,20€. Bei uns nur bar, bitte. | pay | 1×kneipe:schorle

berlin_kneipe/start
Eine Apfelschorle. → Kommt sofort. Möchten Sie auch eine Bulette dazu? | snack | 1×kneipe:schorle
Das war's. → Bitte schön! Prost! | prost | 1×kneipe:schorle
Zahlen, bitte. → Bitte schön! Prost! | prost | 1×kneipe:schorle
Prost! → Das macht 3,20€. Bei uns nur bar, bitte. | pay | 1×kneipe:schorle

berlin_doener/start
Einen Döner, das ist alles. → Mit allem? Und scharf? | extras | 1×doener:doener
Mit allem. → Alles klar. Hier essen oder zum Mitnehmen? | to_go | 1×doener:doener
Zum Mitnehmen. → Das macht 6,50€. Bar oder mit Karte? | pay | 1×doener:doener

berlin_kleidung/start
Ein blaues T-Shirt, das war's. → Schön! Welche Größe hast du, S, M oder L? | size | 1×berlin_tee
Größe M. → Gute Wahl. Das kostet 12,00€. Möchtest du es anprobieren? | offer | 1×berlin_tee
Nein, danke. → Das macht 12,00€. Bar oder mit Karte? | pay | 1×berlin_tee

berlin_kleidung/start
Was kosten der Mantel und der Schal? → Was genau meinst du? | start
Der Schal. → Das kostet 8,50€. | start

berlin_kleidung/suits clothes=tee size=medium clothesColour=blue
Das war's, danke. → Das macht 12,00€. Bar oder mit Karte? | pay | 1×berlin_tee

berlin_post/where post=parcel
Das war's. → Gut. In welches Land? | where | 1×post:parcel
`,
  );
});

describe('Berlin: said in English or Arabic', () => {
  townReads(
    'de',
    `
berlin_bakery/start
two rolls please → Zwei Brötchen, bitte.
I'd like a pretzel → Eine Brezel, bitte.
a coffee to go please → Einen Kaffee, bitte. Zum Mitnehmen, bitte.
good morning, a croissant please → Guten Morgen! Ein Croissant, bitte.
How much is a pretzel? → Was kostet eine Brezel?
what's that? → Was ist das?
خبز من فضلك → ~ Ein Brötchen, bitte.
صباح الخير، كرواسون من فضلك → Guten Morgen! Ein Croissant, bitte.
كم سعر الكرواسون؟ → Was kostet ein Croissant?

berlin_bakery/more priced
And the coffee? → Was kostet ein Kaffee?
والقهوة؟ → Was kostet ein Kaffee?

berlin_bakery/more
no → Nein.
that's all, thank you → ~ Nein, danke. Das ist alles.

berlin_bakery/to_go
I'll eat it here → Für hier, bitte.
سفري → Zum Mitnehmen, bitte.

berlin_bakery/pay
cash please → Bar, bitte.
can I pay with card? → Mit Karte, bitte.

berlin_doener/start
a doner please → Einen Döner, bitte.
دونر من فضلك → Einen Döner, bitte.

berlin_flohmarkt/start
how much is the lamp? → Was kostet die Lampe?
بكم الجاكيت؟ → Was kostet die Jacke?

berlin_ubahn/start
a day pass → ~ Eine Tageskarte, bitte.
تذكرة واحدة من فضلك → ~ Einen Fahrschein für Berlin AB, bitte.

berlin_apotheke/start
I have a headache → Ich habe Kopfschmerzen.
I need something for my throat → Ich habe Halsschmerzen.
أحتاج دواء للصداع → ~ Ich habe Kopfschmerzen.

berlin_lena/start
hello, i'm maria → Hallo! Ich heiße {Maria}.
Hi Lena, I'm Sara. Nice to meet you! → Hallo! Ich heiße {Sara}. Freut mich!
أنا سارة، تشرفنا → Ich heiße {سارة}. Freut mich!

berlin_lena/from
I am from the United States → Ich komme aus den USA.
from Turkey → Ich komme aus der Türkei.
I'm from Syria but I live in Berlin → ~ Ich komme aus Syrien.
انا من العراق → Ich komme aus dem Irak.
أنا مصري → ~ Ich komme aus Ägypten.

berlin_lena/hobby
I like reading and traveling → Ich lese gern. Ich reise gern.
swimming → —

berlin_post/where
it's going to Turkey → In die Türkei.
to my family in Egypt → ~ Nach Ägypten.

berlin_post/how
express please → Per Express, bitte.
سريع → Per Express, bitte.

berlin_reservieren/start
I want to book a table for three → Ich möchte einen Tisch reservieren. Für drei Personen.

berlin_reservieren/day
on sunday → Am Sonntag.
غدا → Morgen.

berlin_eis/start
two scoops of chocolate → ~ Schokolade, bitte. Zwei, bitte.
آيس كريم شوكولاتة → ~ Ein Eis in der Waffel, bitte. Schokolade, bitte.

berlin_kleidung/fitting
it's too small for me → Das ist zu klein.
كبير → Das ist zu groß.

berlin_buergeramt/start
Good morning, Mr Krause → Guten Morgen!
My neighbour plays the trumpet at night → —

berlin_kleidung/fitting
do you have it in L? → ~ Größe L, bitte.
I need a bigger size → ~ Das ist zu klein.
it's too large → Das ist zu groß.

berlin_kleidung/offer
what colours do you have? → ~ Welche Farben gibt es?
do you have it in red? → ~ In Rot.
ما الألوان الموجودة؟ → Welche Farben gibt es?

berlin_apotheke/start
I caught a cold → ~ Ich habe Schnupfen.

berlin_bakery/more
to go please → Zum Mitnehmen, bitte.

berlin_bakery/start
two pretzels and three rolls → ~ Eine Brezel, bitte. Ein Brötchen, bitte.
رغيف من فضلك → ~ Ein Brötchen, bitte.

berlin_doener/start
two doners please → ~ Einen Döner, bitte.
can I have some falafels? → Eine Falafel, bitte.

berlin_post/start
I want to send a letter to Egypt → ~ Einen Brief, bitte.
عايز أبعت جواب لمصر → ~ Einen Brief, bitte.
عايز أبعت كارت بوستال → Ich möchte eine Postkarte verschicken.

berlin_post/how post=parcel
مش مستعجل → Normal, bitte.

berlin_reservieren/start
عايز أحجز ترابيزة لأربعة → Ich möchte einen Tisch reservieren. Für vier Personen.

berlin_reservieren/people
إحنا أربعة → Für vier Personen.

berlin_reservieren/day guests=p4
يوم الحد → Am Sonntag.
بكرة → Morgen.

berlin_reservieren/hour guests=p4 day=friday
تمانية ونص → Um halb neun.
على تمانية → Um acht Uhr.

berlin_einladen/start
I'm having a party on Saturday, will you come? → Kommst du zum Kiezfest?
عندي حفلة يوم السبت، هتيجي؟ → Kommst du zum Kiezfest?
عايز أعزمك على حفلة → Kommst du zum Kiezfest?

berlin_eis/start
كورة شوكولاتة → ~ Schokolade, bitte.

berlin_flohmarkt/start
بكام اللمبة؟ → Was kostet die Lampe?
بكام العجلة؟ → Was kostet das Fahrrad?
ده غالي أوي → Das ist ein bisschen teuer.

berlin_weg/where
turn right → Rechts.
خليك على طول → Geradeaus.

berlin_bakery/start
two rolls please, that's all → Zwei Brötchen, bitte. Das ist alles, danke.
a coffee that's it, thanks → Einen Kaffee, bitte. Das ist alles, danke.
a coffee and the bill, please → Einen Kaffee, bitte. Zahlen, bitte!
رغيف بس كده → ~ Ein Brötchen, bitte. Das ist alles, danke.
how much is the cheesecake? → —
how much is the pretzel and the coffee? → Was kostet eine Brezel? Was kostet ein Kaffee?
بكام البريتزل والقهوة؟ → Was kostet eine Brezel? Was kostet ein Kaffee?

berlin_flohmarkt/start
how much is the lamp? → Was kostet die Lampe?
how much is the piano? → —

berlin_bakery/more
and a coffee please, that's all → Einen Kaffee, bitte. Das ist alles, danke.
that's all → Nein, danke. Das ist alles.
no thanks, that's all → Nein, danke. Das ist alles.
قهوة كمان وبس كده → Einen Kaffee, bitte. Das ist alles, danke.
`,
  );
});

describe('Berlin', () => {
  townRules('de', {
    yes: 'Ja.',
    no: 'Nein.',
    please: 'bitte',
    and: (x) => `Und ${x}?`,
    take: 'Das nehme ich.',
    again: 'Noch einmal, bitte.',
    lost: ['Ich verstehe nicht.', 'Entschuldigung, ich verstehe nicht.', 'Langsamer, bitte.', 'Können Sie das wiederholen?'],
    understood: ['Ich verstehe.', 'Ach so.'],
    how: ['Was kostet das?', 'Wie viel macht das?'],
    done: ['Die Rechnung, bitte.', 'Das ist alles.', 'Sonst nichts, danke.', 'Nein, danke.'],
    cash: 'Bar.',
    card: 'Mit Karte, bitte.',
    asks: /^Was kosten?t? (.*)\?$/,
    same: ['A cap.', 'Cheers!', 'Hi!', 'In Mauerpark.', 'In orange.'],
    about: ['Was kostet eine Kurzstrecke?'],
  });
});
