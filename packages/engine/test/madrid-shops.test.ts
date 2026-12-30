// Madrid's clothes shop La Percha, Correos and Toni's ice-cream cart (packages/content/src/townshops.ts) through the real engine: every chip
// at every node, and typed routes with their exact charges.
import { describe, expect, it } from 'vitest';
import * as content from '@lw/content';
import { ES } from '../src';
import { everyChip, route, type Town } from './_townshops';

const town: Town = {
  lang: ES,
  prices: content.NEWSHOP_PRICES_ES,
  scenario: content.madridScenarioById,
  character: content.madridCharacterById,
  clothes: 'mad_ropa',
  post: 'mad_correos',
  stand: 'mad_helados',
  standSlots: ['helado', 'bolas'],
};

everyChip('Madrid', town);

describe('Madrid: La Percha, Correos and Toni’s cart', () => {
  it('a blue jumper in M, tried on, too big, one size down, paid by card: 25 €', () => {
    const r = route(town, 'mad_ropa', 5000, [
      ['Hola, busco un jersey.', '¿Qué talla usas'],
      ['M', '¿Y de qué color?'],
      ['Azul', 'Son 25.00'],
      ['¿Dónde está el probador?', 'al fondo'],
      ['No me queda bien.', '¿Te queda grande o pequeña?'],
      ['Me queda un poco grande.', 'una talla menos'],
      ['Sí, perfecto.', '¡Me encanta!'],
      ['Me lo llevo.', '¿Con tarjeta o en efectivo?'],
      ['Con tarjeta.', '¡Muchas gracias!'],
    ]);
    expect(r.charges).toEqual([2500]);
    expect(r.steps).toEqual(['fit', 'look', 'pay', 'size', 'try']);
  });
  it('a plain yes, a plain no and 「I don’t know」 are answers: yes to 「anything special?」, to 「better like this?」, a size not known', () => {
    const r = route(town, 'mad_ropa', 5000, [
      ['Sí.', '¿Qué te gusta?'],
      ['Una camiseta.', '¿Qué talla usas'],
      ['No sé mi talla.', '¿Cuál quieres?'],
      ['La mediana.', '¿Y de qué color?'],
      ['Naranja.', 'Son 12.00'],
      ['Sí.', 'al fondo'],
      ['Me queda pequeña.', 'una talla más'],
      ['Ahora me queda grande.', 'una talla menos'],
      ['Sí.', '¡Me encanta!'],
      ['Sí.', '¿Con tarjeta o en efectivo?'],
      ['En efectivo.', '¡Muchas gracias!'],
    ]);
    expect(r.slots).toMatchObject({ clothes: 'tee', size: 'medium', clothesColour: 'orange' });
  });
  it('jeans ask no colour, a cap no size; who knows it buys without trying; 「No, gracias」 leaves', () => {
    expect(route(town, 'mad_ropa', 5000, [['Unos pantalones, por favor.', '¿Qué talla usas'], ['La pequeña.', 'Son 29.00'], ['Me los llevo.', '¿Con tarjeta']]).s.nodeId).toBe('pay');
    expect(route(town, 'mad_ropa', 5000, [['¿Tienes gorras?', 'talla única'], ['¿Cuánto cuesta?', 'Son 10.00']]).steps).toEqual(['look', 'size']);
    expect(route(town, 'mad_ropa', 5000, [['No, gracias.', '¡Hasta otro día!']]).s.ended).toBe(true);
    expect(route(town, 'mad_ropa', 5000, [['No, solo estoy mirando.', 'Si necesitas algo']]).s.ended).toBe(false);
  });
  it('a coat that costs too much leads back to the shelves; a piece that hangs at home is said so', () => {
    const r = route(town, 'mad_ropa', 1500, [['Quiero un abrigo.', '¿Qué talla'], ['La L.', 'Son 49.00'], ['Vale, me lo llevo.', '¿Con tarjeta'], ['Con tarjeta.', 'no llega'], ['Sí, algo más barato.', 'camisetas']]);
    expect(r.charges).toEqual([]);
    expect(r.s.nodeId).toBe('shelves');
    expect(route(town, 'mad_ropa', 0, [['Una bufanda.', 'talla única'], ['Me gusta.', 'Son 9.00'], ['La quiero.', '¿Con tarjeta'], ['En efectivo.', 'ya tienes esto']], { owned_already: true }).s.ended).toBe(false);
  });
  it('a parcel to Egypt in one sentence skips the country; express adds 6 €', () => {
    const r = route(town, 'mad_correos', 5000, [
      ['Quiero enviar un paquete a Egipto.', '¿Qué hay dentro?'],
      ['Un regalo para mi madre.', '¿Normal o urgente?'],
      ['¿Cuánto tarda?', 'Urgente, tres días.'],
      ['Urgente, por favor.', 'Son 20.50'],
      ['Con tarjeta.', 'Llega en tres días.'],
    ]);
    expect(r.charges).toEqual([2050]);
    expect(r.steps).toEqual(['how', 'pay', 'what', 'where']);
  });
  it('a postcard to a country that is on no list, standard: 1,75 €; asking to repeat is no country', () => {
    const r = route(town, 'mad_correos', 5000, [['Una postal, por favor.', '¿A qué país?'], ['¿Puede repetir?', '¿A qué país?'], ['A Islandia.', '¿Normal o urgente?'], ['Normal.', 'Son 1.75'], ['En efectivo.', 'unos diez días']]);
    expect(r.charges).toEqual([175]);
  });
  it('an ice cream, asked vaguely, then a tub of lemon with two scoops: 3,80 €; a full order in one sentence', () => {
    const r = route(town, 'mad_helados', 5000, [['Un helado, por favor.', '¿Cucurucho o tarrina?'], ['Una tarrina.', '¿De qué sabor?'], ['¿Qué sabores hay?', '¿Cuál quieres?'], ['Limón.', '¿Una bola o dos?'], ['Dos.', 'Son 3.80'], ['Aquí tienes.', '¡Corre']]);
    expect(r.charges).toEqual([380]);
    const one = route(town, 'mad_helados', 5000, [['Un cucurucho de chocolate, por favor.', '¿Una bola o dos?'], ['Una.', 'Son 2.50'], ['Con tarjeta.', '¡Aquí tienes!']]);
    expect(one.charges).toEqual([250]);
    expect(one.steps).toEqual(['kind', 'order', 'pay']);
  });

  it('「una talla más grande」 brings a bigger one, 「una talla menos」 a smaller one', () => {
    const to = (line: string, reply: string) =>
      route(town, 'mad_ropa', 9000, [
        ['Busco unas zapatillas.', '¿Qué talla usas'],
        ['La 41, por favor.', '¿Y de qué color?'],
        ['No sé.', '¿Azul o negro?'],
        ['Negro', 'Son'],
        ['¿Puedo probármelo?', 'al fondo'],
        [line, reply],
      ]);
    to('¿Tienes una talla más grande?', 'una talla más.');
    to('¿Hay una talla más?', 'una talla más.');
    to('Una talla más pequeña, por favor.', 'una talla menos.');
    to('¿Tienes una talla menos?', 'una talla menos.');
    expect(to('Me quedan bien.', '¡Me encanta!').charges).toEqual([]);
  });

  it('「No es urgente」 is the standard way, not the express one', () => {
    for (const line of ['No es urgente.', 'Sin prisa.', 'No tengo prisa, gracias.', 'Normal.'])
      expect(route(town, 'mad_correos', 9000, [['Una postal, por favor.', 'A qué país'], ['A Marruecos.', 'urgente?'], [line, 'Son 1.75'], ['Con tarjeta.', 'unos diez días']]).charges, line).toEqual([175]);
  });
});
