// Berlin's Chapters 7 and 8 (packages/content/src/berlin/storytalks.ts) through the real engine: Kofi invited to the Kiezfest, the party
// with Jonas in Mauerpark, the way to the post office for Camila, a table at Uwe's.
import { describe, expect, it } from 'vitest';
import * as content from '@lw/content';
import { DE } from '../src';
import { everyStory, talk, type StoryTown } from './_townstory';

const town: StoryTown = {
  lang: DE,
  scenario: content.berlinScenarioById,
  character: content.berlinCharacterById,
  invite: 'berlin_einladen',
  party: 'berlin_kiezfest',
  directions: 'berlin_weg',
  booking: 'berlin_reservieren',
  yes: 'Ja.',
  no: 'Nein.',
};

everyStory('Berlin', town);

describe('Berlin: Kofi is invited', () => {
  it('step by step, the drums', () => {
    const r = talk(town, 'berlin_einladen', [
      ['Gut, und dir?', 'Bei mir auch!'],
      ['Kommst du zur Party?', 'Welcher Tag ist das?'],
      ['Samstag.', 'Um wie viel Uhr?'],
      ['Um 19 Uhr.', 'Und wo ist das?'],
      ['Im Park.', 'Soll ich etwas mitbringen?'],
      ['Ja, Musik!', 'ich bringe meine Trommeln mit!'],
      ['Cool, bis Samstag!', 'Bis Samstag, Sam!'],
    ]);
    expect(r).toMatchObject({ steps: ['bring', 'invite', 'plan'], ended: true });
  });
  it('the whole invitation in one sentence; nothing to bring', () => {
    const r = talk(town, 'berlin_einladen', [
      ['Kommst du am Samstag um sieben zum Kiezfest im Mauerpark?', 'Soll ich etwas mitbringen?'],
      ['Nein, danke.', 'ich bringe gute Laune mit!'],
      ['Okay.', 'Bis Samstag, Sam!'],
    ]);
    expect(r).toMatchObject({ steps: ['bring', 'invite', 'plan'], ended: true });
  });
  it('a wrong day, a wrong hour (「halb acht」 is half past seven) and a wrong place are put right by the poster', () => {
    talk(town, 'berlin_einladen', [
      ['Ich lade dich zu einer Party ein.', 'Welcher Tag ist das?'],
      ['Am Freitag.', 'Da steht Samstag'],
      ['Ja, am Samstag.', 'Um wie viel Uhr?'],
      ['Um halb acht.', 'steht sieben Uhr'],
      ['Ja, stimmt.', 'Und wo ist das?'],
      ['In der Kneipe.', 'steht Mauerpark'],
      ['Ja, klar.', 'Soll ich etwas mitbringen?'],
      ['Ja, gern.', 'Was soll ich mitbringen'],
      ['Etwas zu essen.', 'Brezeln für alle'],
    ]);
  });
});

describe('Berlin: the Kiezfest', () => {
  it('a compliment, a lemonade, the apple cake, a dance, a toast', () => {
    const r = talk(town, 'berlin_kiezfest', [
      ['Ja, wunderschön!', 'Ist das neu?'],
      ['Ja, von Lieblingsstück.', 'Was möchtest du trinken?'],
      ['Was gibt es?', 'Limo, Saft und Wasser.'],
      ['Eine Limo, bitte.', 'den Apfelkuchen von Lena'],
      ['Sehr lecker!', 'Wollen wir tanzen?'],
      ['Warum nicht?', 'Du tanzt ja super, Sam!'],
      ['Auf die Freundschaft!', 'Auf die Freundschaft! Prost, Sam!'],
    ]);
    expect(r).toMatchObject({ steps: ['drink', 'like', 'thanks', 'toast'], ended: true });
  });
  it('somebody who does not like it much is cheered up', () => {
    talk(town, 'berlin_kiezfest', [
      ['Nicht so, es ist laut.', 'es geht gerade erst los'],
      ['Nein, das ist schon alt.', 'es sieht super aus!'],
      ['Nein, danke.', 'Was darf es sein?'],
      ['Wasser, bitte.', 'den Apfelkuchen von Lena'],
      ['Ein bisschen süß.', 'Psst, Lena'],
      ['Nein, ich schaue lieber zu.', 'Okay, nächstes Mal!'],
      ['Prost!', 'Prost, Sam! Was für ein Abend!'],
    ]);
  });
});

describe('Berlin: the way to the post office', () => {
  it('straight on, then on the left, next to Lieblingsstück, near', () => {
    const r = talk(town, 'berlin_weg', [
      ['Klar! Was suchst du?', 'Ich suche die Post'],
      ['Ja, geradeaus und dann links.', 'Und was ist daneben?'],
      ['Neben dem Laden von Pauline.', 'Ist es weit?'],
      ['Nein, fünf Minuten zu Fuß.', 'dann gehe ich zu Fuß!'],
      ['Ich komme aus Ägypten.', 'Aus Ägypten? Wie schön!'],
      ['Bei Uwe, im Zum Eck.', 'Ich heiße Camila'],
    ]);
    expect(r).toMatchObject({ steps: ['chat', 'help', 'landmark', 'tip', 'way'], ended: true });
  });
  it('no time, no idea, the wrong side, the wrong landmark: the map helps', () => {
    talk(town, 'berlin_weg', [
      ['Nein, tut mir leid.', 'nur eine Minute'],
      ['Okay.', 'Weißt du, wo die ist?'],
      ['Ja.', 'Wie komme ich denn da hin?'],
      ['Ich weiß es nicht.', 'ich habe einen Stadtplan'],
      ['Ja.', 'links oder rechts?'],
      ['Rechts.', 'Auf meinem Stadtplan ist es links'],
      ['Okay, links.', 'Und was ist daneben?'],
      ['Die Bäckerei.', 'ein Laden mit Kleidung'],
      ['Ja.', 'Ist es weit?'],
      ['Ja, ziemlich.', 'ich gehe gern zu Fuß'],
      ['Ich wohne hier.', 'Du Glückspilz!'],
      ['Das weiß ich nicht.', 'wo frühstückst du?'],
      ['In der Bäckerei.', 'Da gehe ich heute noch hin!'],
    ]);
  });
});

describe('Berlin: a table at Zum Eck', () => {
  it('step by step: five people, Friday, eight is full, half past eight', () => {
    const r = talk(town, 'berlin_reservieren', [
      ['Ich möchte einen Tisch reservieren.', 'Für wie viele Personen?'],
      ['Fünf.', 'Für welchen Tag?'],
      ['Montag.', 'Am Montag ist zu'],
      ['Freitag.', 'um wie viel Uhr?'],
      ['Um acht.', 'Geht auch halb neun?'],
      ['Ja.', 'Auf welchen Namen?'],
      ['Sam.', 'Ein Tisch für fünf Personen, am Freitag, um halb neun. Auf den Namen Sam.'],
      ['Ja, das stimmt.', 'Ist notiert!'],
    ]);
    expect(r).toMatchObject({ steps: ['name', 'table', 'when'], ended: true });
  });
  it('everything in one sentence: five is people and seven is the hour', () => {
    const r = talk(town, 'berlin_reservieren', [
      ['Ich möchte einen Tisch für fünf am Samstag um sieben Uhr.', 'Auf welchen Namen?'],
      ['Auf den Namen Omar.', 'Ein Tisch für fünf Personen, am Samstag, um sieben Uhr. Auf den Namen Omar.'],
      ['Perfekt.', 'Ist notiert!'],
    ]);
    expect(r).toMatchObject({ steps: ['name', 'table', 'when'], ended: true });
    // and the other way round, with the hour first
    talk(town, 'berlin_reservieren', [
      ['Einen Tisch um halb acht für sechs Personen morgen.', 'Auf welchen Namen?'],
      ['Auf meinen Namen.', 'Ein Tisch für sechs Personen, morgen, um halb acht. Auf den Namen Sam.'],
    ]);
    // 「für neun Uhr」 is an hour, and so is 「für acht Uhr」, not eight people; the 24-hour clock counts too
    talk(town, 'berlin_reservieren', [
      ['Einen Tisch für acht Uhr, bitte.', 'Für wie viele Personen?'],
      ['Wir sind zu viert.', 'Für welchen Tag?'],
      ['Am Donnerstag um neunzehn Uhr dreißig.', 'Auf welchen Namen?'],
      ['Sam.', 'Ein Tisch für vier Personen, am Donnerstag, um halb acht. Auf den Namen Sam.'],
    ]);
  });
  it('the full hour in that sentence; another hour instead of the offer', () => {
    talk(town, 'berlin_reservieren', [
      ['Einen Tisch für vier Personen morgen um acht, bitte.', 'Geht auch halb neun?'],
      ['Nein, lieber um neun.', 'Auf welchen Namen?'],
      ['Ich heiße Lea.', 'Ein Tisch für vier Personen, morgen, um neun Uhr. Auf den Namen Lea.'],
      ['Nein.', 'Was ändern wir'],
      ['Die Uhrzeit.', 'Um wie viel Uhr dann?'],
      ['Um acht.', 'sind wir voll'],
      ['Um sieben.', 'Ein Tisch für vier Personen, morgen, um sieben Uhr.'],
      ['Nein, wir sind zu sechst.', 'Ein Tisch für sechs Personen, morgen, um sieben Uhr.'],
      ['Ja, danke.', 'Ist notiert!'],
    ]);
  });
});
