// Madrid's Chapters 7 and 8 (packages/content/src/madrid/storytalks.ts) through the real engine: Javi invited to the fiesta, the party with
// Nadia, the way to Correos for Giulia, a table at Manolo's.
import { describe, expect, it } from 'vitest';
import * as content from '@lw/content';
import { ES } from '../src';
import { everyStory, talk, type StoryTown } from './_townstory';

const town: StoryTown = {
  lang: ES,
  scenario: content.madridScenarioById,
  character: content.madridCharacterById,
  invite: 'mad_invitar',
  party: 'mad_fiesta',
  directions: 'mad_direccion',
  booking: 'mad_reserva',
  yes: 'Sí.',
  no: 'No.',
};

everyStory('Madrid', town);

describe('Madrid: Javi is invited', () => {
  it('step by step, the guitar', () => {
    const r = talk(town, 'mad_invitar', [
      ['Bien, ¿y tú?', '¡Yo muy bien!'],
      ['¿Quieres venir a la fiesta?', '¿Qué día es?'],
      ['El sábado.', '¿A qué hora?'],
      ['A las ocho de la tarde.', '¿Y dónde es?'],
      ['En la plaza.', '¿Llevo algo?'],
      ['Sí, tu guitarra.', '¡Y llevo la guitarra!'],
      ['¡Genial, hasta el sábado!', '¡Hasta el sábado, Sam!'],
    ]);
    expect(r).toMatchObject({ steps: ['bring', 'invite', 'plan'], ended: true });
  });
  it('the whole invitation in one sentence; nothing to bring', () => {
    const r = talk(town, 'mad_invitar', [
      ['¿Vienes a la fiesta el sábado a las ocho en la plaza?', '¿Llevo algo?'],
      ['No hace falta, gracias.', '¡Tengo muchas ganas de bailar!'],
      ['Vale.', '¡Hasta el sábado, Sam!'],
    ]);
    expect(r).toMatchObject({ steps: ['bring', 'invite', 'plan'], ended: true });
  });
  it('a wrong day, a wrong hour and a wrong place are put right by the poster; a yes agrees with it', () => {
    talk(town, 'mad_invitar', [
      ['Te invito a una fiesta.', '¿Qué día es?'],
      ['El viernes.', 'pone sábado'],
      ['Sí, el sábado.', '¿A qué hora?'],
      ['A las ocho y media.', 'pone a las ocho'],
      ['Vale, es verdad.', '¿Y dónde es?'],
      ['En el bar de Lola.', 'pone la plaza'],
      ['Sí, claro.', '¿Llevo algo?'],
      ['Sí, por favor.', '¿Qué llevo'],
      ['Algo de comer.', 'porras para todos'],
    ]);
  });
});

describe('Madrid: the fiesta', () => {
  it('a compliment, a lemonade, the tortilla, a dance, a toast', () => {
    const r = talk(town, 'mad_fiesta', [
      ['¡Me encanta la música!', '¿Es nueva?'],
      ['Sí, es de La Percha.', '¿Qué quieres beber?'],
      ['¿Qué hay?', 'Limonada, zumo y agua.'],
      ['Una limonada, por favor.', 'la tortilla de Lucía'],
      ['¡Está buenísima!', '¿Bailamos?'],
      ['¿Por qué no?', '¡Qué bien bailas, Sam!'],
      ['¡Por los amigos!', '¡Por los amigos! ¡Salud, Sam!'],
    ]);
    expect(r).toMatchObject({ steps: ['drink', 'like', 'thanks', 'toast'], ended: true });
  });
  it('somebody who does not like it much is cheered up', () => {
    talk(town, 'mad_fiesta', [
      ['No mucho, hay ruido.', 'acaba de empezar'],
      ['No, es la de siempre.', '¡Pues te queda genial!'],
      ['No, gracias.', '¿Qué te pongo?'],
      ['Claro, agua.', 'la tortilla de Lucía'],
      ['Está un poco salada.', '¡Shhh'],
      ['No, yo solo miro.', '¡Vale, la próxima vez!'],
      ['¡Salud!', '¡Salud, Sam! ¡Qué noche!'],
    ]);
  });
});

describe('Madrid: the way to Correos', () => {
  it('straight on, then on the left, next to La Percha, near', () => {
    const r = talk(town, 'mad_direccion', [
      ['¡Claro! ¿Qué buscas?', 'la oficina de Correos'],
      ['Sí, todo recto y luego a la izquierda.', '¿Y qué hay al lado?'],
      ['Está al lado de La Percha.', '¿Está lejos?'],
      ['No, cinco minutos a pie.', '¡Qué bien, voy a pie!'],
      ['Soy de Egipto.', '¿De Egipto? ¡Qué bonito!'],
      ['En la taberna de Manolo.', 'Me llamo Giulia'],
    ]);
    expect(r).toMatchObject({ steps: ['chat', 'help', 'landmark', 'tip', 'way'], ended: true });
  });
  it('no time, no idea, the wrong side, the wrong landmark: the map helps', () => {
    talk(town, 'mad_direccion', [
      ['No, lo siento.', 'solo un minuto'],
      ['Vale.', '¿Sabes dónde está?'],
      ['Sí.', '¿por dónde voy?'],
      ['No lo sé.', 'tengo un mapa'],
      ['Sí.', 'a la izquierda o a la derecha?'],
      ['A la derecha.', 'En mi mapa está a la izquierda'],
      ['Vale, a la izquierda.', '¿Y qué hay al lado?'],
      ['El bar de Lola.', 'una tienda de ropa'],
      ['Sí.', '¿Está lejos?'],
      ['Sí, bastante.', 'me gusta andar'],
      ['Vivo aquí.', '¡Qué suerte!'],
      ['No sé.', 'dónde desayunas?'],
      ['En el bar.', '¡Pues voy hoy mismo!'],
    ]);
  });
});

describe('Madrid: a table at the taberna', () => {
  it('step by step: five people, Friday, nine is full, half past eight', () => {
    const r = talk(town, 'mad_reserva', [
      ['Quería reservar una mesa.', '¿Para cuántas personas?'],
      ['Cinco.', '¿Qué día?'],
      ['El lunes.', 'Los lunes está cerrado'],
      ['El viernes.', '¿A qué hora?'],
      ['A las nueve.', '¿Te va bien a las ocho y media?'],
      ['Sí.', '¿A nombre de quién?'],
      ['Sam.', 'Una mesa para cinco personas, el viernes, a las ocho y media. A nombre de Sam.'],
      ['Sí, correcto.', '¡Os espero a todos'],
    ]);
    expect(r).toMatchObject({ steps: ['name', 'table', 'when'], ended: true });
  });
  it('everything in one sentence: five is people and eight is the hour', () => {
    const r = talk(town, 'mad_reserva', [
      ['Quiero una mesa para cinco el sábado a las ocho.', '¿A nombre de quién?'],
      ['A nombre de Omar.', 'Una mesa para cinco personas, el sábado, a las ocho. A nombre de Omar.'],
      ['Perfecto.', '¡Os espero a todos'],
    ]);
    expect(r).toMatchObject({ steps: ['name', 'table', 'when'], ended: true });
    // and the other way round, with the hour first
    talk(town, 'mad_reserva', [
      ['Una mesa a las ocho para seis personas mañana.', '¿A nombre de quién?'],
      ['A mi nombre.', 'Una mesa para seis personas, mañana, a las ocho. A nombre de Sam.'],
    ]);
  });
  it('the full hour in that sentence; another hour instead of the offer', () => {
    talk(town, 'mad_reserva', [
      ['Una mesa para cuatro personas mañana a las nueve, por favor.', '¿Te va bien a las ocho y media?'],
      ['No, mejor a las diez.', '¿A nombre de quién?'],
      ['Me llamo Lea.', 'Una mesa para cuatro personas, mañana, a las diez. A nombre de Lea.'],
      ['No.', '¿Qué cambiamos'],
      ['La hora.', '¿a qué hora?'],
      ['A las nueve.', 'todo lleno'],
      ['A las ocho.', 'Una mesa para cuatro personas, mañana, a las ocho.'],
      ['No, somos seis.', 'Una mesa para seis personas, mañana, a las ocho.'],
      ['Sí, gracias.', '¡Os espero a todos'],
    ]);
  });
});
