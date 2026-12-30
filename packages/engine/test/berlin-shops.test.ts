// Berlin's clothes shop Lieblingsstück, the post office and Enzo's ice-cream cart (packages/content/src/townshops.ts) through the real
// engine: every chip at every node, and typed routes with their exact charges.
import { describe, expect, it } from 'vitest';
import * as content from '@lw/content';
import { DE, evaluateSession } from '../src';
import { everyChip, route, type Town } from './_townshops';

const town: Town = {
  lang: DE,
  prices: content.NEWSHOP_PRICES_DE,
  scenario: content.berlinScenarioById,
  character: content.berlinCharacterById,
  clothes: 'berlin_kleidung',
  post: 'berlin_post',
  stand: 'berlin_eis',
  standSlots: ['eis', 'kugeln'],
};

everyChip('Berlin', town);

describe('Berlin: Lieblingsstück, the post office and Enzo’s cart', () => {
  it('a blue jumper in M, tried on, too big, one size down, paid by card: 24 €', () => {
    const r = route(town, 'berlin_kleidung', 5000, [
      ['Hallo, ich suche einen Pullover.', 'Welche Größe hast du'],
      ['M', 'Und welche Farbe?'],
      ['Einen blauen, bitte.', 'Das kostet 24.00'],
      ['Wo ist die Umkleide?', 'hinten rechts'],
      ['Er passt nicht.', 'Ist es zu groß oder zu klein?'],
      ['Er ist ein bisschen zu groß.', 'eine Nummer kleiner'],
      ['Ja, perfekt.', 'steht dir richtig gut'],
      ['Ich nehme ihn.', 'Bar oder mit Karte?'],
      ['Mit Karte, bitte.', 'Danke schön!'],
    ]);
    expect(r.charges).toEqual([2400]);
    expect(r.steps).toEqual(['fit', 'look', 'pay', 'size', 'try']);
  });
  it('「Größe M」 is M, not groß; 「Die Größe passt」 fits; 「Ich weiß es nicht」 is no white', () => {
    const m = route(town, 'berlin_kleidung', 5000, [['Ein T-Shirt, bitte.', 'Welche Größe'], ['Größe M, bitte.', 'welche Farbe'], ['Ich weiß es nicht.', 'Lieber Blau oder Schwarz?'], ['Schwarz.', 'Das kostet 12.00'], ['Ja.', 'hinten rechts'], ['Die Größe passt.', 'steht dir']]);
    expect(m.s.nodeId).toBe('suits');
    const taken = route(town, 'berlin_kleidung', 5000, [['Ein T-Shirt, bitte.', 'Welche Größe'], ['Größe M, bitte.', 'welche Farbe'], ['In Weiß.', 'Das kostet'], ['Das nehme ich.', 'Bar oder mit Karte?'], ['Bar.', 'Danke schön!']]);
    expect(taken.slots).toMatchObject({ clothes: 'tee', size: 'medium', clothesColour: 'white' });
    expect(route(town, 'berlin_kleidung', 5000, [['Ein T-Shirt, bitte.', 'Welche Größe'], ['Ich weiß meine Größe nicht.', 'S ist klein'], ['Groß.', 'welche Farbe'], ['Rot', 'Das kostet'], ['Das nehme ich', 'Karte'], ['Bar', 'Danke']]).slots.size).toBe('large');
  });
  it('a plain yes and a plain no are answers', () => {
    const r = route(town, 'berlin_kleidung', 5000, [
      ['Ja.', 'Was gefällt dir?'],
      ['Eine Jacke.', 'Welche Größe'],
      ['Klein.', 'Das kostet 55.00'],
      ['Das ist aber teuer!', 'die Qualität'],
      ['Ja.', 'hinten rechts'],
      ['Zu klein.', 'eine Nummer größer'],
      ['Ja.', 'steht dir richtig gut'],
      ['Ja.', 'Bar oder mit Karte?'],
      ['Bar.', 'reicht leider nicht'],
      ['Ja.', 'Was gefällt dir?'],
    ]);
    expect(r.charges).toEqual([]);
    expect(route(town, 'berlin_kleidung', 5000, [['Nein.', 'schau dich ruhig um']]).s.ended).toBe(false);
    expect(route(town, 'berlin_kleidung', 5000, [['Nein, danke.', 'Bis zum nächsten Mal!']]).s.ended).toBe(true);
  });
  it('a bigger one is asked for when it is too small, a smaller one when it is too big', () => {
    const to = (line: string, reply: string) =>
      route(town, 'berlin_kleidung', 9000, [
        ['Ich suche Schuhe.', 'Welche Größe'],
        ['Größe 41.', 'welche Farbe'],
        ['Keine Ahnung.', 'Lieber Blau oder Schwarz?'],
        ['Blau', 'Das kostet 39.00'],
        ['Kann ich sie anprobieren?', 'hinten rechts'],
        [line, reply],
      ]);
    to('Hast du die eine Nummer größer?', 'eine Nummer größer');
    to('Haben Sie eine größere Größe?', 'eine Nummer größer');
    to('Eine Nummer kleiner, bitte.', 'eine Nummer kleiner');
    expect(to('Die passen gut.', 'steht dir richtig gut').charges).toEqual([]);
  });
  it('a cap asks no size; a piece that hangs at home is said so', () => {
    expect(route(town, 'berlin_kleidung', 5000, [['Hast du Mützen?', 'eine Größe für alle'], ['Wie viel kostet das?', 'Das kostet 9.00']]).steps).toEqual(['look', 'size']);
    expect(route(town, 'berlin_kleidung', 0, [['Einen Schal.', 'eine Größe für alle'], ['Ja, sehr schön.', 'Das kostet 8.50'], ['Den nehme ich.', 'Bar oder mit Karte?'], ['Bar.', 'schon zu Hause'], ['Nein.', 'Bis zum nächsten Mal!']], { owned_already: true }).charges).toEqual([]);
  });
  it('a parcel to Egypt in one sentence skips the country; express adds 6 €', () => {
    const r = route(town, 'berlin_post', 5000, [
      ['Ich möchte ein Paket nach Ägypten schicken.', 'Was ist drin?'],
      ['Ein Geschenk für meine Mutter.', 'Normal oder per Express?'],
      ['Wie lange dauert das?', 'per Express drei Tage'],
      ['Per Express, bitte.', 'Das macht 22.00'],
      ['Mit Karte.', 'in drei Tagen da'],
    ]);
    expect(r.charges).toEqual([2200]);
    expect(r.steps).toEqual(['how', 'pay', 'what', 'where']);
  });
  it('a postcard to a country that is on no list, no hurry: 1,25 €; asking to repeat is no country', () => {
    const r = route(town, 'berlin_post', 5000, [['Eine Postkarte, bitte.', 'In welches Land?'], ['Können Sie das wiederholen?', 'In welches Land?'], ['In die Schweiz.', 'Normal oder per Express?'], ['Nicht eilig.', 'Das macht 1.25'], ['Bar.', 'in ungefähr zehn Tagen da']]);
    expect(r.charges).toEqual([125]);
  });
  it('an ice cream, asked vaguely, two scoops: 3,80 €; one scoop in one sentence: 2 €', () => {
    const r = route(town, 'berlin_eis', 5000, [['Ja, gerne!', 'In der Waffel oder im Becher?'], ['Im Becher, bitte.', 'welche Sorte'], ['Welche Sorten gibt es?', 'Welche möchtest du?'], ['Haselnuss.', 'Eine Kugel oder zwei?'], ['Zwei Kugeln, bitte.', 'Das macht 3.80'], ['Bar.', 'es schmilzt schon']]);
    expect(r.charges).toEqual([380]);
    const one = route(town, 'berlin_eis', 5000, [['Ein Schokoladeneis in der Waffel, bitte.', 'Eine Kugel oder zwei?'], ['Nur eine.', 'Das macht 2.00'], ['Mit Karte.', 'Bitte schön!']]);
    expect(one.charges).toEqual([200]);
    expect(one.slots).toMatchObject({ eis: 'waffel', eissorte: 'schokolade' });
    expect(one.steps).toEqual(['kind', 'order', 'pay']);
  });
  it('du with Pauline is right; du with Herr Lehmann gets the Sie form', () => {
    const notes = (id: string, line: string, register: 'casual' | 'polite') => evaluateSession(route(town, id, 5000, [[line, '']]).s, { register }).corrections.filter((c) => c.kind === 'register');
    expect(notes('berlin_kleidung', 'Hast du T-Shirts?', 'casual')).toEqual([]);
    expect(notes('berlin_post', 'Kannst du mir ein Paket verschicken?', 'polite')[0]).toMatchObject({ better: 'Können Sie mir ein Paket verschicken?' });
  });
  it('「Nicht per Express」 is the standard way, not the express one', () => {
    for (const line of ['Nicht per Express, bitte.', 'Es ist nicht so eilig.', 'Keine Eile.', 'Normal.'])
      expect(route(town, 'berlin_post', 9000, [['Eine Postkarte, bitte.', 'In welches Land?'], ['Nach Marokko.', 'per Express?'], [line, 'Bar oder mit Karte'], ['Bar.', 'zehn Tagen']]).charges, line).toEqual([125]);
  });
});
