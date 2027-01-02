// What a player may say in Madrid, and what comes of it: talks in the town's own language, sentences in English and Arabic, and the rules that hold
// at every moment of every conversation (_townrules.ts). The prices are the shops' own; only the sign is always a euro here (_townsay.ts).
import { describe } from 'vitest';
import { townReads, townRules, townTalks } from './_townrules';

describe('Madrid: a talk', () => {
  townTalks(
    'es',
    `
mad_bar/start
Una tostada con tomate, por favor. → ¡Marchando! ¿Y para beber? | start | 1×bar:tostada
Un café con leche. → ¡Marchando! ¿Algo más? | food | 1×bar:cafe + 1×bar:tostada
Nada más, gracias. → Son 4,30€. ¿Con tarjeta o en efectivo? | pay | 1×bar:cafe + 1×bar:tostada
Con tarjeta. → ¡Gracias! ¡Que vaya bien! | end | 1×bar:cafe + 1×bar:tostada

mad_bar/start
Un café con leche y una tostada, por favor. → ¡Marchando! ¿Algo más? | food | 1×bar:cafe + 1×bar:tostada
¿Cuánto es? → Son 4,30€. ¿Con tarjeta o en efectivo? | pay | 1×bar:cafe + 1×bar:tostada

mad_bar/start
No entiendo. → Claro. Hablo más despacio. | start
Más despacio, por favor. → Claro. Hablo más despacio. | start
No entiendo. Un café, por favor. → ¡Marchando! ¿Y para comer? Tenemos tostadas y tortilla. | food | 1×bar:cafe

mad_bar/start
Sí. → Dime. | start
Sí, gracias. → Dime. | start

mad_bar/food bar=cafe
¿Cuánto cuesta la tortilla? → Son 3,00€. | food | 1×bar:cafe
¿Cómo? → Son 3,00€. | food | 1×bar:cafe
¿Y la tostada? → Son 2,50€. | food | 1×bar:cafe
Me la llevo. → Son 4,30€. ¿Con tarjeta o en efectivo? | pay | 1×bar:cafe + 1×bar:tostada

mad_bar/food bar=cafe
Es un poco caro. → No pasa nada. | food | 1×bar:cafe

mad_bar/food bar=cafe
¿Cuánto es? → Son 1,80€. ¿Con tarjeta o en efectivo? | pay | 1×bar:cafe
La cuenta, por favor. → Son 1,80€. ¿Con tarjeta o en efectivo? | pay | 1×bar:cafe

mad_bar/food bar=cafe
Un zumo de naranja, por favor. → ¡Marchando! ¿Y para comer? Tenemos tostadas y tortilla. | food | 1×bar:zumo + 1×bar:cafe

mad_bar/food bar=cafe
Un café con leche, por favor. → ¡Marchando! ¿Y para comer? Tenemos tostadas y tortilla. | food | 2×bar:cafe

mad_bar/food bar=cafe
Mejor un cortado. → ¡Marchando! ¿Y para comer? Tenemos tostadas y tortilla. | food | 1×bar:cortado

mad_bar/food bar=cafe
Un cortado no, un café solo. → ¡Marchando! ¿Y para comer? Tenemos tostadas y tortilla. | food | 1×bar:solo
En efectivo. → Son 1,40€. ¿Con tarjeta o en efectivo? | pay | 1×bar:solo

mad_bar/food bar=cafe
Sí, por favor. → Dime. | food | 1×bar:cafe

mad_bar/food bar=cafe
No entiendo. → Claro. Hablo más despacio. | food | 1×bar:cafe

mad_bar/food bar=cafe
No, gracias. → Son 1,80€. ¿Con tarjeta o en efectivo? | pay | 1×bar:cafe

mad_bar/food bar=cafe
¿Cuánto cuesta una cerveza? → ¿Perdón? Otra vez, por favor. | food | 1×bar:cafe

mad_bar/pay bar=cafe barComida=tostada
¿Cuánto es? → Son 4,30€. ¿Con tarjeta o en efectivo? | pay | 1×bar:cafe + 1×bar:tostada
Vale. → Dime. | pay | 1×bar:cafe + 1×bar:tostada

mad_bar/pay bar=cafe barComida=tostada
Y un zumo, por favor. → ¡Marchando! ¿Algo más? | food | 1×bar:zumo + 1×bar:tostada + 1×bar:cafe

mad_panaderia/start
Una barra de pan, por favor. → ¿Algo más? Las magdalenas están recién hechas. | more | 1×panaderia:barra

mad_mercado/start
¿Cuánto cuestan las naranjas? → Son 0,95€ el medio kilo. | start
Un kilo, por favor. → Aquí tiene. ¿Algo más? Tengo un aceite de oliva buenísimo. | extra | 2×mercado:naranjas

mad_mercado/start
Un kilo de naranjas, por favor. → Aquí tiene. ¿Algo más? Tengo un aceite de oliva buenísimo. | extra | 2×mercado:naranjas
Y medio kilo de tomates, por favor. → Aquí tiene. ¿Algo más? Tengo un aceite de oliva buenísimo. | extra | 1×mercado:tomates + 2×mercado:naranjas
Eso es todo. → Son 3,10€. ¿Con tarjeta o en efectivo? | pay | 1×mercado:tomates + 2×mercado:naranjas

mad_mercado/extra fruta=naranjas peso=one
Tomates, por favor. → Muy bien. ¿Cuánto le pongo? | weight | 1×mercado:tomates + 1×mercado:naranjas

mad_ropa/offer clothes=tee size=medium clothesColour=blue
Mejor la L. → Muy buena idea. Son 12,00€. ¿Quieres pasar al probador? | offer | 1×mad_tee

mad_ropa/offer clothes=tee size=medium clothesColour=blue
Mejor en rojo. → Muy buena idea. Son 12,00€. ¿Quieres pasar al probador? | offer | 1×mad_tee

mad_ropa/offer clothes=tee size=medium clothesColour=blue
Mejor unos vaqueros. → ¡Muy bien! ¿Qué talla usas, la S, la M o la L? | size_plain | 1×mad_jeans

mad_ropa/offer clothes=tee size=medium clothesColour=blue
Es un poco caro. → Ya, pero es de muy buena calidad. Pruébatelo y me dices. | offer | 1×mad_tee

mad_ropa/size clothes=tee
En azul, la M, por favor. → Muy buena idea. Son 12,00€. ¿Quieres pasar al probador? | offer | 1×mad_tee

mad_farmacia/start
Un dolor de cabeza, por favor. → Vaya. Le recomiendo paracetamol. ¿Se lo lleva? | advice | 1×farmacia:cabeza

mad_reserva/start
Para cuatro el viernes, por favor. → Perfecto. ¿A qué hora? | hour
A las ocho. → ¡Hecho! ¿A nombre de quién? | name
Sam. → Una mesa para cuatro personas, el viernes, a las ocho. A nombre de Sam. ¿Correcto? | confirm

mad_reserva/start
Quería reservar una mesa para dos personas el sábado a las nueve. → Uy, a las nueve está todo lleno. ¿Te va bien a las ocho y media? | full

mad_reserva/name guests=p4 day=friday hour=h20
Mejor para seis personas. → ¡Hecho! ¿A nombre de quién? | name

mad_helados/more helado=cone
Mejor en tarrina. → ¿De qué sabor? ¡El de turrón es de mi abuela! | kind | 1×helados:tub

mad_taberna/start
Un vino tinto y unas croquetas, por favor. → ¡Marchando! ¿Y para beber? | start | 1×taberna:croquetas

mad_fiesta/drink_new
Zumo, por favor. → ¡Toma! Y prueba la tortilla de Lucía. ¿Qué tal está? | food

mad_bar/pay bar=cafe cashOnly
Con tarjeta, por favor. → Lo siento, solo aceptamos efectivo. | pay | 1×bar:cafe
Vale. → ¡Gracias! ¡Que vaya bien! | end | 1×bar:cafe

mad_metro/start
¿Cuánto cuestan los diez viajes? → El billete sencillo cuesta un euro con cincuenta. El de diez viajes, doce euros con veinte. ¿Cuál quiere? | prices
Me lo llevo. → Son 12,20€. ¿Con tarjeta o en efectivo? | pay | 1×metro:diez

mad_ropa/start
Un abrigo azul, la M, por favor. → Muy buena idea. Son 49,00€. ¿Quieres pasar al probador? | offer | 1×mad_coat
Me lo llevo. → Son 49,00€. ¿Con tarjeta o en efectivo? | pay | 1×mad_coat

mad_ropa/size clothes=tee
En azul, la M, por favor. → Muy buena idea. Son 12,00€. ¿Quieres pasar al probador? | offer | 1×mad_tee

mad_reserva/people
Para cuatro, el viernes a las ocho. → ¡Hecho! ¿A nombre de quién? | name

mad_helados/start
Dos bolas de chocolate en cucurucho, por favor. → Son 3,50€. ¿Con tarjeta o en efectivo? | pay | 1×helados:cone + 1×helados:two

mad_farmacia/advice sintoma=garganta
Un dolor de cabeza, por favor. → Vaya. Le recomiendo paracetamol. ¿Se lo lleva? | advice | 1×farmacia:cabeza

mad_farmacia/advice sintoma=garganta
Sí, por favor. → Son 6,50€. ¿Con tarjeta o en efectivo? | pay | 1×farmacia:garganta

mad_mercado/pay fruta=naranjas peso=one
Tomates, por favor. → Muy bien. ¿Cuánto le pongo? | weight | 1×mercado:tomates + 1×mercado:naranjas
Un kilo. → Aquí tiene. ¿Algo más? Tengo un aceite de oliva buenísimo. | extra | 2×mercado:tomates + 1×mercado:naranjas

mad_taberna/start
Una caña, por favor. → Aquí tienes, con su tapa: unas aceitunas. ¿Quieres una ración? | tapa | 1×taberna:cana
Sí. → Dime. | tapa | 1×taberna:cana
Unas croquetas. → ¡Que aproveche! ¡Salud! | salud | 1×taberna:cana + 1×taberna:croquetas

mad_taberna/start !adult minor
Una caña, por favor. → Lo siento, la cerveza es solo para mayores de edad. ¿Te pongo un mosto? | start
Sí. → Aquí tienes, con su tapa: unas aceitunas. ¿Quieres una ración? | tapa | 1×taberna:mosto

mad_taberna/later taberna=cana racion=croquetas
Otra caña, por favor. → ¡Marchando! A esta invita la casa. ¿Algo más? | later | 1×taberna:cana + 1×taberna:croquetas
La cuenta, por favor. → Son 9,70€. ¿Con tarjeta o en efectivo? | pay | 1×taberna:cana + 1×taberna:croquetas

mad_lucia/start
No entiendo. → Claro. Hablo más despacio. | start
Sí. → Dime. | start

mad_invitar/start
Sí. → ¡Yo muy bien! Venga, cuéntame algo. | start

mad_invitar/start
No. → ¡Yo muy bien! Venga, cuéntame algo. | start

mad_ropa/start
Una camiseta azul, por favor. → ¡Muy bien! ¿Qué talla usas, la S, la M o la L? | size | 1×mad_tee
La M. → Muy buena idea. Son 12,00€. ¿Quieres pasar al probador? | offer | 1×mad_tee
¿La tienes en rojo? → Muy buena idea. Son 12,00€. ¿Quieres pasar al probador? | offer | 1×mad_tee
¿La tienes en L? → Muy buena idea. Son 12,00€. ¿Quieres pasar al probador? | offer | 1×mad_tee
Me la llevo. → Son 12,00€. ¿Con tarjeta o en efectivo? | pay | 1×mad_tee

mad_ropa/start
Una camiseta. → ¡Muy bien! ¿Qué talla usas, la S, la M o la L? | size | 1×mad_tee
¿Qué colores hay? → Hay muchos colores. ¿Y qué talla usas? | size | 1×mad_tee
En azul, por favor. → ¡Muy bien! ¿Qué talla usas, la S, la M o la L? | size | 1×mad_tee
La M. → Muy buena idea. Son 12,00€. ¿Quieres pasar al probador? | offer | 1×mad_tee
¿Qué colores hay? → ¿Y de qué color? Hay negro, blanco, rojo, azul, verde, amarillo y naranja. | colour | 1×mad_tee
Roja. → Muy buena idea. Son 12,00€. ¿Quieres pasar al probador? | offer | 1×mad_tee

mad_ropa/start
Busco un abrigo. → ¡Muy bien! ¿Qué talla usas, la S, la M o la L? | size_plain | 1×mad_coat
La M. → Muy buena idea. Son 49,00€. ¿Quieres pasar al probador? | offer | 1×mad_coat
¿Lo tienes en azul? → Solo hay este color, pero va con todo. | offer | 1×mad_coat
Me lo llevo. → Son 49,00€. ¿Con tarjeta o en efectivo? | pay | 1×mad_coat

mad_ropa/fitting clothes=tee size=medium clothesColour=blue
Necesito una talla más grande. → Toma, una talla más. ¿Mejor así? | bigger | 1×mad_tee
Sí, ahora me queda bien. → ¡Me encanta! Es totalmente tu estilo. | suits | 1×mad_tee
Está perfecta. → Son 12,00€. ¿Con tarjeta o en efectivo? | pay | 1×mad_tee
En efectivo. → ¡Muchas gracias! Ya tienes algo nuevo para salir. ¡Hasta luego! | end | 1×mad_tee

mad_ropa/fitting clothes=tee size=medium clothesColour=blue
Es demasiado grande. → Toma, una talla menos. ¿Mejor así? | smaller | 1×mad_tee
¿Tienes la L? → Muy buena idea. Son 12,00€. ¿Quieres pasar al probador? | offer | 1×mad_tee
Me la llevo. → Son 12,00€. ¿Con tarjeta o en efectivo? | pay | 1×mad_tee

mad_ropa/suits clothes=tee size=medium clothesColour=blue
Me queda un poco pequeña. → Toma, una talla más. ¿Mejor así? | bigger | 1×mad_tee

mad_bar/start
Un café, por favor. → ¡Marchando! ¿Y para comer? Tenemos tostadas y tortilla. | food | 1×bar:cafe
Para llevar, por favor. → ¡Marchando! ¿Y para comer? Tenemos tostadas y tortilla. | food | 1×bar:cafe
Nada más. → Son 1,80€. ¿Con tarjeta o en efectivo? | pay | 1×bar:cafe
Para llevar. → Son 1,80€. ¿Con tarjeta o en efectivo? | pay | 1×bar:cafe
En efectivo. → ¡Gracias! ¡Que vaya bien! | end | 1×bar:cafe

mad_correos/start
Un paquete urgente, por favor. → Muy bien. ¿A qué país? | where | 1×correos:parcel
A Egipto. → Póngalo aquí, por favor. Pesa un kilo y medio. ¿Qué hay dentro? | inside | 1×correos:parcel
Ropa. → Son 20,50€. ¿Con tarjeta o en efectivo? | pay | 1×correos:parcel + 1×correos:urgent

mad_helados/start
Chocolate, por favor. → ¡Marchando! ¿Cucurucho o tarrina? | which
Un cucurucho. → ¡Buena elección! ¿Una bola o dos? | more | 1×helados:cone

mad_reserva/start
Quería reservar una mesa a las ocho. → ¡Claro! ¿Para cuántas personas? | people
Para cuatro personas. → Muy bien. ¿Qué día? | day
El viernes. → ¡Hecho! ¿A nombre de quién? | name
Sam. → Una mesa para cuatro personas, el viernes, a las ocho. A nombre de Sam. ¿Correcto? | confirm
Sí, correcto. → ¡Hecho! ¡Os espero a todos, y las bravas las pongo yo! | end

mad_reserva/start
Quería reservar una mesa. → ¡Claro! ¿Para cuántas personas? | people
A las ocho, el viernes. → ¡Claro! ¿Para cuántas personas? | people
Para cuatro. → ¡Hecho! ¿A nombre de quién? | name

mad_reserva/people
A las ocho. → ¡Claro! ¿Para cuántas personas? | people
Para cuatro. → Muy bien. ¿Qué día? | day
El viernes. → ¡Hecho! ¿A nombre de quién? | name

mad_reserva/people
Una mesa para cuatro el sábado a las siete. → ¡Hecho! ¿A nombre de quién? | name

mad_reserva/day guests=p4
Para cinco personas. → Muy bien. ¿Qué día? | day
El viernes, y somos seis. → Perfecto. ¿A qué hora? | hour
A las seis. → ¡Hecho! ¿A nombre de quién? | name

mad_reserva/hour guests=p4 day=friday
Somos seis. → Perfecto. ¿A qué hora? | hour
Mejor el sábado. → Perfecto. ¿A qué hora? | hour
A las cinco, para siete. → ¡Hecho! ¿A nombre de quién? | name

mad_reserva/confirm guests=p4 day=friday hour=h19
No, somos seis. → Una mesa para seis personas, el viernes, a las siete. A nombre de Sam. ¿Correcto? | confirm
Mejor a las siete. → Una mesa para seis personas, el viernes, a las siete. A nombre de Sam. ¿Correcto? | confirm
Mejor a las ocho. → Una mesa para seis personas, el viernes, a las ocho. A nombre de Sam. ¿Correcto? | confirm
Sí, correcto. → ¡Hecho! ¡Os espero a todos, y las bravas las pongo yo! | end

mad_invitar/start
Hago una fiesta a las ocho. → ¿Una fiesta? ¡Qué guay! ¿Qué día es? | day
El sábado. → A las ocho, genial. ¿Y dónde es? | place
Aquí, en la plaza. → ¡Aquí al lado, qué bien! ¿Llevo algo? | bring

mad_bar/start
Un café con leche, nada más. → Son 1,80€. ¿Con tarjeta o en efectivo? | pay | 1×bar:cafe
Con tarjeta. → ¡Gracias! ¡Que vaya bien! | end | 1×bar:cafe

mad_bar/start
Un café con leche. → ¡Marchando! ¿Y para comer? Tenemos tostadas y tortilla. | food | 1×bar:cafe
Un zumo de naranja, nada más. → Son 4,60€. ¿Con tarjeta o en efectivo? | pay | 1×bar:zumo + 1×bar:cafe
Eso es todo. → Son 4,60€. ¿Con tarjeta o en efectivo? | pay | 1×bar:zumo + 1×bar:cafe

mad_bar/start
Una tostada. → ¡Marchando! ¿Y para beber? | start | 1×bar:tostada
La cuenta, por favor. → Son 2,50€. ¿Con tarjeta o en efectivo? | pay | 1×bar:tostada
En efectivo. → ¡Gracias! ¡Que vaya bien! | end | 1×bar:tostada

mad_bar/start
Un café con leche y la cuenta, por favor. → Son 1,80€. ¿Con tarjeta o en efectivo? | pay | 1×bar:cafe

mad_bar/start
¿Cuánto cuestan el café y la tostada? → Son 4,30€. | start
Vale. → ¡Marchando! ¿Algo más? | food | 1×bar:cafe + 1×bar:tostada
Eso es todo. → Son 4,30€. ¿Con tarjeta o en efectivo? | pay | 1×bar:cafe + 1×bar:tostada

mad_mercado/start
Medio kilo de fresas, eso es todo. → Son 1,75€. ¿Con tarjeta o en efectivo? | pay | 1×mercado:fresas

mad_taberna/start
Un mosto y la cuenta, por favor. → ¡Que aproveche! ¡Salud! | salud | 1×taberna:mosto
¡Salud! → Son 2,00€. ¿Con tarjeta o en efectivo? | pay | 1×taberna:mosto

mad_taberna/start
Un mosto. → Aquí tienes, con su tapa: unas aceitunas. ¿Quieres una ración? | tapa | 1×taberna:mosto
Nada más, gracias. → ¡Que aproveche! ¡Salud! | salud | 1×taberna:mosto
La cuenta, por favor. → ¡Que aproveche! ¡Salud! | salud | 1×taberna:mosto
¡Salud! → Son 2,00€. ¿Con tarjeta o en efectivo? | pay | 1×taberna:mosto

mad_ropa/start
Una camiseta azul, nada más. → ¡Muy bien! ¿Qué talla usas, la S, la M o la L? | size | 1×mad_tee
La M. → Muy buena idea. Son 12,00€. ¿Quieres pasar al probador? | offer | 1×mad_tee
No, gracias. → Son 12,00€. ¿Con tarjeta o en efectivo? | pay | 1×mad_tee

mad_ropa/start
¿Cuánto cuestan el abrigo y la bufanda? → ¿Cuál? | start
La bufanda. → Son 9,00€. | start

mad_ropa/suits clothes=tee size=medium clothesColour=blue
Nada más, gracias. → Son 12,00€. ¿Con tarjeta o en efectivo? | pay | 1×mad_tee

mad_mercado/taste
No, gracias. → Muy bien. Entonces, ¿fresas o naranjas? | taste
Fresas, por favor. → Muy bien. ¿Cuánto le pongo? | weight | 1×mercado:fresas
`,
  );
});

describe('Madrid: said in English or Arabic', () => {
  townReads(
    'es',
    `
mad_bar/start
a coffee please → ~ Un café con leche, por favor.
Hello, a coffee please → ~ ¡Hola! Un café con leche, por favor.
I'd like a black coffee → Un café solo, por favor.
Can I have an orange juice? → Un zumo de naranja, por favor.
a coffee and toast with tomato please → ~ Un café con leche, por favor. Una tostada con tomate, por favor.
Good morning Lola, a coffee with milk please → Buenos días. Un café con leche, por favor.
what do you recommend? → ¿Qué me recomiendas?
How much is the toast? → ¿Cuánto cuesta la tostada con tomate?
I love the summer → ~ Sí, me encanta el verano.
My brother bought a new car yesterday → —
I hate coffee → —
do you have tea? → —
قهوة من فضلك → ~ Un café con leche, por favor.
ممكن عصير برتقال؟ → Un zumo de naranja, por favor.
صباح الخير، قهوة وخبز محمص من فضلك → ~ Buenos días. Un café con leche, por favor. Una tostada con tomate, por favor.
بكم التوست بالطماطم؟ → ¿Cuánto cuesta la tostada con tomate?

mad_bar/food priced
And the tortilla? → ¿Cuánto cuesta el pincho de tortilla?
And a juice, please → ~ Un zumo de naranja, por favor.
OK, I'll have one. → ~ Me lo llevo.
That's too much. → Es un poco caro.
والتورتيا؟ → ¿Cuánto cuesta el pincho de tortilla?
سآخذها. → Me lo llevo.

mad_bar/food
And the tortilla? → Un pincho de tortilla, por favor.
The bill, please. → La cuenta, por favor.

mad_bar/pay
by card please → Con tarjeta, por favor.
I'll pay in cash → En efectivo.
how much is it? → ¿Cuánto es?
بالفيزا → Con tarjeta, por favor.
كاش → En efectivo.

mad_mercado/start
How much is a kilo of oranges? → ~ ¿Cuánto cuestan las naranjas?
half a kilo of tomatoes please → Tomates, por favor. Medio kilo, por favor.

mad_lucia/start
Hi Lucía, I'm Sam → ¡Hola! Me llamo {Sam}.
I'm Sam, nice to meet you → Soy {Sam}. ¡Mucho gusto!
I'm Sam from Egypt → Me llamo {Sam}. Soy de Egipto.
Hi Lucía! → ¡Hola!
Thank you Lucía! → Gracias.
مرحبا → ¡Hola!
أهلا لوسيا، أنا نور → ¡Hola! Me llamo {نور}.
أنا سارة، تشرفنا → Me llamo {سارة}. ¡Mucho gusto!
أنا مصري → ~ Soy de Egipto.

mad_lucia/from
I'm Egyptian → ~ Soy de Egipto.
I am from Lebanon and you? → Soy de Líbano. ¿Y tú?
I am from the United States → Soy de Estados Unidos.
أنا تونسية → ~ Soy de Túnez.
من المغرب → Soy de Marruecos.

mad_lucia/hobby
I love to cook → Me gusta cocinar.
football → ~ Me gusta jugar al fútbol.
أحب الطبخ → Me gusta cocinar.
احب السفر → Me gusta viajar.

mad_reserva/start
I'd like to book a table for four on Friday at eight → Quería reservar una mesa. Para cuatro personas. El viernes. A las ocho.
أريد حجز طاولة لأربعة أشخاص يوم الجمعة الساعة الثامنة → Quería reservar una mesa. Para cuatro personas. El viernes. A las ocho.

mad_correos/where
Egypt → A Egipto.
لمصر → A Egipto.

mad_farmacia/start
my head hurts → Me duele la cabeza.
I have a fever → —
راسي يوجعني → Me duele la cabeza.

mad_ropa/start
a blue coat in medium please → ~ Busco un abrigo. En azul, por favor. La M, por favor.
just looking → Solo estoy mirando.

mad_ropa/fitting
I need a smaller size → ~ Esta talla me queda grande.
it fits → ~ Esta talla me queda bien.

mad_ropa/fitting
I need a large → ~ La L, por favor.
do you have it in L? → ~ La L.
I need a bigger size → ~ Esta talla me queda pequeña.
it's too large → Esta talla me queda grande.

mad_ropa/offer
what colours do you have? → ~ ¿Qué colores hay?
do you have it in red? → ~ En rojo.
ما الألوان الموجودة؟ → ¿Qué colores hay?
بالأحمر من فضلك → En rojo, por favor.

mad_farmacia/start
I caught a cold → Tengo un resfriado.

mad_bar/food
to go please → Para llevar, por favor.
سفري → Para llevar, por favor.

mad_bar/start
two coffees and a toast please → ~ Un café con leche, por favor. Una tostada con tomate, por favor.
can I have some tortillas? → Un pincho de tortilla, por favor.
a glass of water please → Agua, por favor.
what do you have? → ~ ¿Qué me recomiendas?
صباح الخير، عايز قهوة بلبن → Buenos días. Un café con leche, por favor.
قهوتين من فضلك → ~ Un café con leche, por favor.
أريد خبزًا محمصًا بالطماطم → Una tostada con tomate, por favor.
الماء من فضلك → Agua, por favor.
كباية مية لو سمحت → Agua, por favor.
عايز عصير برتقان → Un zumo de naranja, por favor.
عندكم إيه؟ → ~ ¿Qué me recomiendas?

mad_bar/food bar=cafe
آه لو سمحت → Sí, por favor.
لأ كده كفاية → Nada más, gracias.
كام الحساب؟ → ¿Cuánto es?
بكام التورتيا؟ → ¿Cuánto cuesta el pincho de tortilla?
حاضر → Vale.

mad_bar/pay bar=cafe
هدفع كاش → En efectivo.
بالفيزا → Con tarjeta, por favor.

mad_panaderia/start
three croissants → ~ Un cruasán, por favor.
two loaves of bread → ~ Una barra de pan, por favor.
رغيفين من فضلك → ~ Una barra de pan, por favor.

mad_mercado/start
two kilos of oranges → Naranjas, por favor. Dos kilos, por favor.
five oranges → ~ Naranjas, por favor.
اثنين كيلو برتقال → ~ Naranjas, por favor. Dos kilos, por favor.
بندورة من فضلك → Tomates, por favor.

mad_lucia/start
أنا كويس الحمد لله → Bien, gracias.
اسمي سام وأنا من مصر → Me llamo {سام}. Soy de Egipto.

mad_direccion/start
how can I help? → ¿Te ayudo?
what are you looking for? → ¿Qué buscas?
أقدر أساعدك؟ → ¿Te ayudo?
بتدور على إيه؟ → ¿Qué buscas?

mad_direccion/where
turn left → A la izquierda.
go straight on → Todo recto.
go straight and then turn left → Todo recto y luego a la izquierda.
the first street on your right → A la derecha.
على طول → Todo recto.
على طول وبعدين شمال → Todo recto y luego a la izquierda.
أول شارع يمين → A la derecha.

mad_bar/start
just a coffee please, that's all → ~ Un café con leche, por favor. Nada más, gracias.
a coffee and that's it, thanks → ~ Un café con leche, por favor. Nada más, gracias.
a coffee and the bill, please → ~ Un café con leche, por favor. La cuenta, por favor.
قهوة بس كده → ~ Un café con leche, por favor. Nada más, gracias.
قهوة والحساب لو سمحت → ~ Un café con leche, por favor. La cuenta, por favor.
how much is the cheesecake? → —
how much is a croissant? → —
how much are the toast and the omelette? → ¿Cuánto cuesta la tostada con tomate? ¿Cuánto cuesta el pincho de tortilla?
how much is a coffee, an orange juice and a toast? → ¿Cuánto cuesta el café con leche? ¿Cuánto cuesta el zumo de naranja? ¿Cuánto cuesta la tostada con tomate?
بكام القهوة والتورتيا؟ → ¿Cuánto cuesta el café con leche? ¿Cuánto cuesta el pincho de tortilla?
بكام الكرواسون؟ → —

mad_ropa/start
how much is the blue T-shirt? → ~ ¿Cuánto cuesta la camiseta?
how much is the coat and the scarf? → ¿Cuánto cuesta el abrigo? ¿Cuánto cuesta la bufanda?
`,
  );
});

describe('Madrid', () => {
  townRules('es', {
    yes: 'Sí.',
    no: 'No.',
    please: 'por favor',
    and: (x) => `¿Y ${x}?`,
    take: 'Me lo llevo.',
    again: 'Otra vez, por favor.',
    lost: ['No entiendo.', 'Perdón, no entiendo.', 'Más despacio, por favor.', '¿Puede repetir, por favor?'],
    understood: ['Entiendo.', 'Ya entiendo.'],
    how: ['¿Cuánto es?', '¿Cuánto cuesta?'],
    done: ['La cuenta, por favor.', 'Eso es todo.', 'Nada más, gracias.', 'No, gracias.'],
    cash: 'En efectivo.',
    card: 'Con tarjeta, por favor.',
    asks: /^¿Cuánto cuestan? (.*)\?$/,
    same: ['Chocolate.', 'L.', 'S.'],
    about: ['¿Están buenas las fresas?'],
  });
});
