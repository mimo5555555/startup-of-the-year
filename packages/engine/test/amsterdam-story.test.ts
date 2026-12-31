// Amsterdam's Chapters 7 and 8 (packages/content/src/amsterdam/storytalks.ts) through the real engine: Daan invited to King's Day, the
// party with Noor on the bridge, the way to the post office for Tiago, a table at Joop's.
import { describe, expect, it } from 'vitest';
import * as content from '@lw/content';
import { NL } from '../src';
import { everyStory, talk, type StoryTown } from './_townstory';

const town: StoryTown = {
  lang: NL,
  scenario: content.amsterdamScenarioById,
  character: content.amsterdamCharacterById,
  invite: 'ams_uitnodigen',
  party: 'ams_koningsdag',
  directions: 'ams_weg',
  booking: 'ams_reserveren',
  yes: 'Ja.',
  no: 'Nee.',
};

everyStory('Amsterdam', town);

describe('Amsterdam: Daan is invited', () => {
  it('step by step, the music', () => {
    const r = talk(town, 'ams_uitnodigen', [
      ['Goed, en met jou?', 'Met mij ook goed!'],
      ['Kom je naar het feest?', 'Welke dag is het?'],
      ['Zaterdag.', 'Hoe laat?'],
      ['Om 20:00 uur.', 'En waar is het?'],
      ['Hier op de brug.', 'Zal ik iets meenemen?'],
      ['Ja, je speaker!', 'ik neem muziek mee!'],
      ['Gezellig, tot zaterdag!', 'Tot zaterdag, Sam!'],
    ]);
    expect(r).toMatchObject({ steps: ['bring', 'invite', 'plan'], ended: true });
  });
  it('the whole invitation in one sentence; nothing to bring', () => {
    const r = talk(town, 'ams_uitnodigen', [
      ['Kom je zaterdag om acht uur naar het feest op de brug?', 'Zal ik iets meenemen?'],
      ['Nee, dank je.', 'ik doe mijn dansschoenen aan!'],
      ['Oké.', 'Tot zaterdag, Sam!'],
    ]);
    expect(r).toMatchObject({ steps: ['bring', 'invite', 'plan'], ended: true });
  });
  it('a wrong day, a wrong hour (「half negen」 is half past eight) and a wrong place are put right by the poster', () => {
    talk(town, 'ams_uitnodigen', [
      ['Ik nodig je uit voor een feest.', 'Welke dag is het?'],
      ['Vrijdag.', 'daar staat zaterdag'],
      ['Ja, zaterdag.', 'Hoe laat?'],
      ['Om half negen.', 'staat acht uur'],
      ['Ja, dat klopt.', 'En waar is het?'],
      ['In het café van Femke.', 'staat de brug'],
      ['Ja, natuurlijk.', 'Zal ik iets meenemen?'],
      ['Ja, graag.', 'Wat zal ik meenemen'],
      ['Iets te eten.', 'kroketten mee voor iedereen'],
    ]);
  });
});

describe('Amsterdam: King’s Day', () => {
  it('a compliment, a lemonade, the apple pie, a dance, a toast', () => {
    const r = talk(town, 'ams_koningsdag', [
      ['Prachtig, al die lampjes!', 'Is het nieuw?'],
      ['Ja, van De Kast.', 'Wat wil je drinken?'],
      ['Wat is er?', 'Limonade, sap en water.'],
      ['Een limonade, graag.', 'de appeltaart van Sanne'],
      ['Heel lekker!', 'Zullen we dansen?'],
      ['Waarom niet?', 'Wat dans jij goed, Sam!'],
      ['Op de vriendschap!', 'Op de vriendschap! Proost, Sam!'],
    ]);
    expect(r).toMatchObject({ steps: ['drink', 'like', 'thanks', 'toast'], ended: true });
  });
  it('somebody who does not like it much is cheered up', () => {
    talk(town, 'ams_koningsdag', [
      ['Niet echt, het is druk.', 'het begint net'],
      ['Nee, dat heb ik altijd aan.', 'Maar het is perfect voor Koningsdag!'],
      ['Nee, dank je.', 'Waar heb je zin in?'],
      ['Water, graag.', 'de appeltaart van Sanne'],
      ['Een beetje zoet.', 'Sst, Sanne'],
      ['Nee, ik kijk liever.', 'Oké, de volgende keer!'],
      ['Proost!', 'Proost, Sam! Wat een avond!'],
    ]);
  });
});

describe('Amsterdam: the way to the post office', () => {
  it('straight on, then on the left, next to the market, near', () => {
    const r = talk(town, 'ams_weg', [
      ['Natuurlijk! Wat zoek je?', 'Ik zoek het postkantoor'],
      ['Ja, rechtdoor en dan links.', 'En wat is ernaast?'],
      ['Het is naast de markt.', 'Is het ver?'],
      ['Nee, vijf minuten lopen.', 'Fijn, dan ga ik lopen!'],
      ['Ik kom uit Egypte.', 'Uit Egypte? Wat mooi!'],
      ["Bij Joop, in 't Hoekje.", 'Ik ben Tiago'],
    ]);
    expect(r).toMatchObject({ steps: ['chat', 'help', 'landmark', 'tip', 'way'], ended: true });
  });
  it('no time, no idea, the wrong side, the wrong landmark: the map helps', () => {
    talk(town, 'ams_weg', [
      ['Nee, sorry.', 'maar een minuut'],
      ['Oké.', 'Weet je waar dat is?'],
      ['Ja.', 'Hoe loop ik dan?'],
      ['Dat weet ik niet.', 'ik heb een kaart'],
      ['Ja.', 'links of rechts?'],
      ['Rechts.', 'Op mijn kaart is het links'],
      ['Oké, links.', 'En wat is ernaast?'],
      ['Het café van Femke.', 'zie ik een markt'],
      ['Ja.', 'Is het ver?'],
      ['Ja, best wel ver.', 'ik loop graag'],
      ['Ik woon hier.', 'Wat leuk!'],
      ['Dat weet ik niet.', 'waar drink jij koffie?'],
      ['In het café.', 'Dan ga ik daar vandaag nog heen!'],
    ]);
  });
});

describe('Amsterdam: a table at ’t Hoekje', () => {
  it('step by step: five people, Friday, six is full, half past six', () => {
    const r = talk(town, 'ams_reserveren', [
      ['Ik wil een tafel reserveren.', 'Voor hoeveel personen?'],
      ['Vijf.', 'Welke dag?'],
      ['Maandag.', 'Op maandag zijn we dicht'],
      ['Vrijdag.', 'En hoe laat?'],
      ['Om zes uur.', 'Kan het ook om half zeven?'],
      ['Ja.', 'Op welke naam?'],
      ['Sam.', 'Een tafel voor vijf personen, op vrijdag, om half zeven. Op naam van Sam.'],
      ['Ja, dat klopt.', 'Staat genoteerd!'],
    ]);
    expect(r).toMatchObject({ steps: ['name', 'table', 'when'], ended: true });
  });
  it('everything in one sentence: five is people and eight is the hour', () => {
    const r = talk(town, 'ams_reserveren', [
      ['Ik wil graag een tafel voor vijf op zaterdag om acht uur.', 'Op welke naam?'],
      ['Op naam van Omar.', 'Een tafel voor vijf personen, op zaterdag, om acht uur. Op naam van Omar.'],
      ['Perfect.', 'Staat genoteerd!'],
    ]);
    expect(r).toMatchObject({ steps: ['name', 'table', 'when'], ended: true });
    // and the other way round, with the hour first
    talk(town, 'ams_reserveren', [
      ['Een tafel om half acht voor zes personen morgen.', 'Op welke naam?'],
      ['Op mijn naam.', 'Een tafel voor zes personen, morgen, om half acht. Op naam van Sam.'],
    ]);
    // 「voor acht uur」 is an hour, not eight people; the 24-hour clock counts too
    talk(town, 'ams_reserveren', [
      ['Een tafel voor acht uur, graag.', 'Voor hoeveel personen?'],
      ['Met zijn vieren.', 'Welke dag?'],
      ['Donderdag om twintig uur.', 'Op welke naam?'],
      ['Sam.', 'Een tafel voor vier personen, op donderdag, om acht uur. Op naam van Sam.'],
    ]);
  });
  it('the full hour in that sentence; another hour instead of the offer', () => {
    talk(town, 'ams_reserveren', [
      ['Een tafel voor vier personen morgen om zes uur, graag.', 'Kan het ook om half zeven?'],
      ['Nee, liever om negen uur.', 'Op welke naam?'],
      ['Ik heet Lea.', 'Een tafel voor vier personen, morgen, om negen uur. Op naam van Lea.'],
      ['Nee.', 'Wat wil je anders'],
      ['De tijd.', 'Hoe laat dan?'],
      ['Om zes uur.', 'zitten we vol'],
      ['Om acht uur.', 'Een tafel voor vier personen, morgen, om acht uur.'],
      ['Nee, we zijn met zes.', 'Een tafel voor zes personen, morgen, om acht uur.'],
      ['Ja, bedankt.', 'Staat genoteerd!'],
    ]);
  });
});
