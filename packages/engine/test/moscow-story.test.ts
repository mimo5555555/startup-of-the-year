// Moscow's Chapters 7 and 8 (packages/content/src/moscow/storytalks.ts) through the real engine: Misha invited to the party on the
// boulevard, the party with Leila, the way to the post office for Arman, a table at Kostya's.
import { describe, expect, it } from 'vitest';
import * as content from '@lw/content';
import { RU } from '../src';
import { everyStory, talk, type StoryTown } from './_townstory';

const town: StoryTown = {
  lang: RU,
  scenario: content.moscowScenarioById,
  character: content.moscowCharacterById,
  invite: 'mos_priglashenie',
  party: 'mos_prazdnik',
  directions: 'mos_doroga',
  booking: 'mos_stolik',
  yes: 'Да.',
  no: 'Нет.',
};

everyStory('Moscow', town);

describe('Moscow: Misha is invited', () => {
  it('step by step, the speaker', () => {
    const r = talk(town, 'mos_priglashenie', [
      ['Хорошо, а у тебя?', 'У меня тоже всё хорошо!'],
      ['Придёшь на праздник?', 'В какой день?'],
      ['В субботу.', 'Во сколько?'],
      ['В 19 часов.', 'А где?'],
      ['На бульваре.', 'Мне что-нибудь принести?'],
      ['Да, музыку!', 'И колонка с меня!'],
      ['Класс, до субботы!', 'До субботы, Sam!'],
    ]);
    expect(r).toMatchObject({ steps: ['bring', 'invite', 'plan'], ended: true });
  });
  it('the whole invitation in one sentence; nothing to bring', () => {
    const r = talk(town, 'mos_priglashenie', [
      ['Приходи на праздник в субботу в семь на бульваре!', 'Мне что-нибудь принести?'],
      ['Нет, спасибо.', 'И хорошее настроение с меня!'],
      ['Договорились.', 'До субботы, Sam!'],
    ]);
    expect(r).toMatchObject({ steps: ['bring', 'invite', 'plan'], ended: true });
  });
  it('a wrong day, a wrong hour (「полвосьмого」 is half past seven) and a wrong place are put right by the poster', () => {
    talk(town, 'mos_priglashenie', [
      ['Приглашаю тебя на праздник.', 'В какой день?'],
      ['В пятницу.', 'там суббота'],
      ['Да, в субботу.', 'Во сколько?'],
      ['В полвосьмого.', 'на афише — семь часов'],
      ['Да, точно.', 'А где?'],
      ['Во дворе.', 'На афише написано: бульвар'],
      ['Да, конечно.', 'Мне что-нибудь принести?'],
      ['Да, пожалуйста.', 'Что принести'],
      ['Что-нибудь поесть.', 'И пирожки для всех с меня!'],
    ]);
  });
});

describe('Moscow: the party on the boulevard', () => {
  it('a compliment, a lemonade, the apple pie, a dance, a toast', () => {
    const r = talk(town, 'mos_prazdnik', [
      ['Да, очень красиво!', 'Это новое?'],
      ['Да, от Вики.', 'Что будешь пить?'],
      ['А что есть?', 'Лимонад, сок и вода.'],
      ['Лимонад, пожалуйста.', 'попробуй шарлотку'],
      ['Очень вкусно!', 'Потанцуем?'],
      ['Почему бы и нет?', 'Как здорово ты танцуешь, Sam!'],
      ['За дружбу!', 'За дружбу! Ура, Sam!'],
    ]);
    expect(r).toMatchObject({ steps: ['drink', 'like', 'thanks', 'toast'], ended: true });
  });
  it('somebody who does not like it much is cheered up', () => {
    talk(town, 'mos_prazdnik', [
      ['Не очень, тут шумно.', 'всё только начинается!'],
      ['Нет, это старое.', 'Всё равно очень красиво!'],
      ['Нет, спасибо.', 'Что тебе налить?'],
      ['Воду, пожалуйста.', 'попробуй шарлотку'],
      ['Немного сладко.', 'Тсс, Аня'],
      ['Нет, я лучше посмотрю.', 'Ладно, в следующий раз!'],
      ['Ура!', 'Ура, Sam! Какой вечер!'],
    ]);
  });
});

describe('Moscow: the way to the post office', () => {
  it('straight on, then on the left, next to «Вешалка», near', () => {
    const r = talk(town, 'mos_doroga', [
      ['Конечно! Что вы ищете?', 'Я ищу почту'],
      ['Да, прямо и потом налево.', 'А что рядом?'],
      ['Рядом с магазином одежды.', 'Это далеко?'],
      ['Нет, пять минут пешком.', 'тогда пойду пешком!'],
      ['Я из Египта.', 'Из Египта? Как здорово!'],
      ['В «Огоньке» у Кости.', 'Меня зовут Арман'],
    ]);
    expect(r).toMatchObject({ steps: ['chat', 'help', 'landmark', 'tip', 'way'], ended: true });
  });
  it('no time, no idea, the wrong side, the wrong landmark: the map helps', () => {
    talk(town, 'mos_doroga', [
      ['Нет, извините.', 'всего одна минута'],
      ['Хорошо.', 'Вы знаете, где она?'],
      ['Да.', 'А как туда пройти?'],
      ['Не знаю.', 'у меня есть карта'],
      ['Да.', 'слева или справа?'],
      ['Справа.', 'на карте она слева'],
      ['Хорошо, слева.', 'А что рядом?'],
      ['Столовая.', 'там магазин одежды'],
      ['Да.', 'Это далеко?'],
      ['Да, далеко.', 'я люблю гулять'],
      ['Я здесь живу.', 'где здесь вкусно кормят?'],
      ['Не знаю.', 'А где вы завтракаете?'],
      ['В кофейне.', 'Сегодня же туда пойду!'],
    ]);
  });
});

describe('Moscow: a table at «Огонёк»', () => {
  it('step by step: five people, Friday, eight is full, half past eight', () => {
    const r = talk(town, 'mos_stolik', [
      ['Я хочу забронировать столик.', 'На сколько человек?'],
      ['Пять.', 'На какой день?'],
      ['В понедельник.', 'По понедельникам мы закрыты'],
      ['В пятницу.', 'А на какое время?'],
      ['В восемь.', 'А в половине девятого?'],
      ['Да.', 'На чьё имя?'],
      ['Sam.', 'Столик на пять человек, в пятницу, в половине девятого. На имя Sam.'],
      ['Да, верно.', 'Готово, записано!'],
    ]);
    expect(r).toMatchObject({ steps: ['name', 'table', 'when'], ended: true });
  });
  it('everything in one sentence: five is people and seven is the hour', () => {
    const r = talk(town, 'mos_stolik', [
      ['Я хочу столик на пятерых в субботу в семь часов.', 'На чьё имя?'],
      ['На имя Омар.', 'Столик на пять человек, в субботу, в семь часов. На имя Омар.'],
      ['Отлично.', 'Готово, записано!'],
    ]);
    expect(r).toMatchObject({ steps: ['name', 'table', 'when'], ended: true });
    // and the other way round, with the hour first
    talk(town, 'mos_stolik', [
      ['Столик в половине восьмого на шесть человек завтра.', 'На чьё имя?'],
      ['На моё имя.', 'Столик на шесть человек, завтра, в половине восьмого. На имя Sam.'],
    ]);
    // 「на восемь часов」 is an hour, not eight people; the 24-hour clock counts too
    talk(town, 'mos_stolik', [
      ['Столик на восемь часов, пожалуйста.', 'На сколько человек?'],
      ['Нас четверо.', 'На какой день?'],
      ['В четверг в девятнадцать тридцать.', 'На чьё имя?'],
      ['Sam.', 'Столик на четырёх человек, в четверг, в половине восьмого. На имя Sam.'],
    ]);
  });
  it('the full hour in that sentence; another hour instead of the offer', () => {
    talk(town, 'mos_stolik', [
      ['Столик на четырёх человек завтра в восемь, пожалуйста.', 'А в половине девятого?'],
      ['Нет, лучше в девять.', 'На чьё имя?'],
      ['Меня зовут Лея.', 'Столик на четырёх человек, завтра, в девять часов. На имя Лея.'],
      ['Нет.', 'Что поменяем'],
      ['Время.', 'А во сколько тогда?'],
      ['В восемь.', 'всё занято'],
      ['В семь.', 'Столик на четырёх человек, завтра, в семь часов.'],
      ['Нет, нас шестеро.', 'Столик на шесть человек, завтра, в семь часов.'],
      ['Да, спасибо.', 'Готово, записано!'],
    ]);
  });
});
