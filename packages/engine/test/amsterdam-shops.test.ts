// Amsterdam's clothes shop De Kast, the PostNL counter and Willem's flower stall (packages/content/src/townshops.ts) through the real engine: every chip
// at every node, and typed routes with their exact charges.
import { describe, expect, it } from 'vitest';
import * as content from '@lw/content';
import { NL } from '../src';
import { everyChip, route, type Town } from './_townshops';

const town: Town = {
  lang: NL,
  prices: content.NEWSHOP_PRICES_NL,
  scenario: content.amsterdamScenarioById,
  character: content.amsterdamCharacterById,
  clothes: 'ams_kleding',
  post: 'ams_post',
  stand: 'ams_bloemen',
  standSlots: ['bloem'],
};

everyChip('Amsterdam', town);

describe('Amsterdam: De Kast, PostNL and Willem’s flowers', () => {
  it('a blue jumper in M, tried on, too big, one size down, paid by card: € 27', () => {
    const r = route(town, 'ams_kleding', 5000, [
      ['Hallo, ik zoek een trui.', 'Welke maat heb je'],
      ['M', 'En welke kleur?'],
      ['Een blauwe, graag.', 'Dat is 27.00'],
      ['Waar is de paskamer?', 'achterin'],
      ['Het zit niet goed.', 'Is het te groot of te klein?'],
      ['Het is een beetje te groot.', 'één maat kleiner'],
      ['Ja, perfect.', 'jouw stijl'],
      ['Ik neem het.', 'Pinnen of contant?'],
      ['Pinnen, graag.', 'Dank je wel!'],
    ]);
    expect(r.charges).toEqual([2700]);
    expect(r.steps).toEqual(['fit', 'look', 'pay', 'size', 'try']);
  });
  it('a plain yes, a plain no and 「I don’t know」 are answers', () => {
    const r = route(town, 'ams_kleding', 5000, [
      ['Ja.', 'Wat vind je leuk?'],
      ['Een T-shirt.', 'Welke maat heb je'],
      ['Ik weet het niet.', 'Welke wil je?'],
      ['De medium.', 'En welke kleur?'],
      ['Oranje.', 'Dat is 14.00'],
      ['Ja.', 'achterin'],
      ['Het is te klein.', 'één maat groter'],
      ['Nu is het te groot.', 'één maat kleiner'],
      ['Ja.', 'jouw stijl'],
      ['Ja.', 'Pinnen of contant?'],
      ['Contant.', 'Dank je wel!'],
    ]);
    expect(r.slots).toMatchObject({ clothes: 'tee', size: 'medium', clothesColour: 'orange' });
    expect(route(town, 'ams_kleding', 5000, [['Nee.', 'kijk rustig rond']]).s.ended).toBe(false);
  });
  it('jeans ask no colour, a cap no size; who knows it buys without trying; 「Nee, bedankt」 leaves', () => {
    expect(route(town, 'ams_kleding', 5000, [['Een broek, graag.', 'Welke maat heb je'], ['Klein.', 'Dat is 32.00'], ['Ik neem hem.', 'Pinnen of contant?']]).s.nodeId).toBe('pay');
    expect(route(town, 'ams_kleding', 5000, [['Heb je petten?', 'één maat voor iedereen'], ['Hoeveel kost het?', 'Dat is 11.00']]).steps).toEqual(['look', 'size']);
    expect(route(town, 'ams_kleding', 5000, [['Nee, bedankt.', 'Tot de volgende keer!']]).s.ended).toBe(true);
    expect(route(town, 'ams_kleding', 5000, [['Nee, ik kijk even rond.', 'kijk rustig rond']]).s.ended).toBe(false);
  });
  it('「de maat」 is no size, and a jacket is not a yes', () => {
    expect(route(town, 'ams_kleding', 5000, [['Een spijkerbroek.', 'Welke maat heb je'], ['De maat weet ik niet.', 'Welke wil je?']]).s.nodeId).toBe('size_plain');
    expect(route(town, 'ams_kleding', 5000, [['Een jas, graag.', 'Welke maat heb je']]).s.nodeId).toBe('size_plain');
  });
  it('a coat that costs too much leads back to the shelves; a piece that hangs at home is said so', () => {
    const r = route(town, 'ams_kleding', 1500, [['Ik wil een jas.', 'Welke maat'], ['L.', 'Dat is 52.00'], ['Oké, ik neem hem.', 'Pinnen of contant?'], ['Pinnen.', 'niet genoeg'], ['Ja, iets goedkopers.', 'T-shirts']]);
    expect(r.charges).toEqual([]);
    expect(r.s.nodeId).toBe('shelves');
    expect(route(town, 'ams_kleding', 0, [['Een sjaal.', 'één maat'], ['Ja, mooi.', 'Dat is 9.50'], ['Die wil ik hebben.', 'Pinnen of contant?'], ['Contant.', 'al thuis']], { owned_already: true }).s.ended).toBe(false);
  });
  it('a parcel to Egypt in one sentence skips the country; express adds € 6', () => {
    const r = route(town, 'ams_post', 5000, [
      ['Ik wil een pakket naar Egypte versturen.', 'Wat zit erin?'],
      ['Een cadeau voor mijn moeder.', 'Gewoon of met spoed?'],
      ['Hoe lang duurt het?', 'Met spoed drie dagen.'],
      ['Met spoed, graag.', 'Dat is dan 21.00'],
      ['Pinnen.', 'over drie dagen'],
    ]);
    expect(r.charges).toEqual([2100]);
    expect(r.steps).toEqual(['how', 'pay', 'what', 'where']);
  });
  it('a postcard to a country that is on no list, no hurry: € 1,65; asking to repeat is no country', () => {
    const r = route(town, 'ams_post', 5000, [['Een kaart, alstublieft.', 'Naar welk land?'], ['Kunt u dat herhalen?', 'Naar welk land?'], ['Naar IJsland.', 'Gewoon of met spoed?'], ['Er is geen haast.', 'Dat is dan 1.65'], ['Contant.', 'ongeveer tien dagen']]);
    expect(r.charges).toEqual([165]);
  });
  it('flowers, asked vaguely, then purple tulips as a present: € 7,50; red roses in one sentence; bulbs are no tulips', () => {
    const r = route(town, 'ams_bloemen', 5000, [['Bloemen, graag.', 'Tulpen, rozen of bollen?'], ['Een bos tulpen.', 'welke kleur'], ['Welke kleuren heb je?', 'Welke wil je?'], ['Paars.', 'Is het een cadeautje?'], ['Ja, voor een vriendin.', 'iets moois'], ['Pinnen.', 'Alsjeblieft!']]);
    expect(r.charges).toEqual([750]);
    const one = route(town, 'ams_bloemen', 5000, [['Een bos rode rozen, graag.', 'Is het een cadeautje?'], ['Nee.', 'Dat is dan 12.00'], ['Contant.', 'Alsjeblieft!']]);
    expect(one.charges).toEqual([1200]);
    expect(one.slots).toMatchObject({ bloem: 'rozen', bloemKleur: 'red' });
    expect(one.steps).toEqual(['kind', 'order', 'pay']);
    expect(route(town, 'ams_bloemen', 5000, [['Een zakje tulpenbollen.', 'welke kleur'], ['Geel.', 'Is het een cadeautje?'], ['Nee, voor thuis.', 'Dat is dan 8.00'], ['Pinnen.', 'Alsjeblieft!']]).slots).toMatchObject({ bloem: 'bollen' });
  });

  it('「een maat groter」 brings a bigger one, 「een maat kleiner」 a smaller one', () => {
    const to = (line: string, reply: string) =>
      route(town, 'ams_kleding', 9000, [
        ['Ik zoek sneakers.', 'Welke maat'],
        ['Maat 41, graag.', 'welke kleur'],
        ['Ik weet het niet.', 'Blauw of zwart?'],
        ['Zwart', 'Dat is'],
        ['Mag ik dit passen?', 'de paskamer'],
        [line, reply],
      ]);
    to('Heb je het een maat groter?', 'één maat groter');
    to('Mag ik een grotere maat?', 'één maat groter');
    to('Een maat kleiner, graag.', 'één maat kleiner');
    expect(to('Het zit goed.', 'jouw stijl').charges).toEqual([]);
  });

  it('「Zonder spoed」 is the standard way, not the express one', () => {
    for (const line of ['Zonder spoed, graag.', 'Het heeft geen haast.', 'Niet met spoed.', 'Gewoon.'])
      expect(route(town, 'ams_post', 9000, [['Een kaart, alstublieft.', 'Naar welk land?'], ['Naar Marokko.', 'met spoed?'], [line, 'Pinnen of contant'], ['Pinnen.', '']]).charges, line).toEqual([165]);
  });
});
