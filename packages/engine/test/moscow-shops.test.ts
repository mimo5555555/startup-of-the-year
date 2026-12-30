// Moscow's clothes shop «Вешалка», the post office and Uncle Gosha's ice-cream cart (packages/content/src/townshops.ts) through the real
// engine: every chip at every node, and typed routes with their exact charges.
import { describe, expect, it } from 'vitest';
import * as content from '@lw/content';
import { RU, evaluateSession } from '../src';
import { everyChip, route, type Town } from './_townshops';

const town: Town = {
  lang: RU,
  prices: content.NEWSHOP_PRICES_RU,
  scenario: content.moscowScenarioById,
  character: content.moscowCharacterById,
  clothes: 'mos_odezhda',
  post: 'mos_pochta',
  stand: 'mos_morozhenoe',
  standSlots: ['morozhenoe', 'shariki'],
};

everyChip('Moscow', town);

describe('Moscow: «Вешалка», the post office and Uncle Gosha’s cart', () => {
  it('a blue jumper in M, tried on, too big, one size down, paid by card: 2490 ₽', () => {
    const r = route(town, 'mos_odezhda', 900000, [
      ['Здравствуйте, я ищу свитер.', 'Какой у вас размер'],
      ['M', 'А какой цвет?'],
      ['Синий, пожалуйста.', 'Это стоит 2490.00'],
      ['А где примерочная?', 'в конце зала, справа'],
      ['Не подходит.', 'велик или мал?'],
      ['Он мне немного великоват.', 'на размер меньше'],
      ['Да, отлично.', 'Вам очень идёт!'],
      ['Я беру его.', 'Картой или наличными?'],
      ['Картой, пожалуйста.', 'Носите с удовольствием!'],
    ]);
    expect(r.charges).toEqual([249000]);
    expect(r.steps).toEqual(['fit', 'look', 'pay', 'size', 'try']);
  });
  it('a size typed in Cyrillic, by word or by number; 「не знаю」 is an answer at the sizes and at the colours', () => {
    const size = (line: string) => route(town, 'mos_odezhda', 900000, [['Футболку, пожалуйста.', 'Какой у вас размер'], [line, 'А какой цвет?'], ['Не знаю.', 'Синий или чёрный?'], ['Чёрный.', 'Это стоит 1190.00'], ['Беру!', 'Картой или наличными?'], ['Наличными.', 'Спасибо за покупку!']]).slots;
    expect(size('М')).toMatchObject({ size: 'medium', clothesColour: 'black' });
    expect(size('Размер L')).toMatchObject({ size: 'large' });
    expect(size('Маленький.')).toMatchObject({ size: 'small' });
    expect(size('Эмка')).toMatchObject({ size: 'medium' });
    expect(size('38')).toMatchObject({ size: 'small' });
    expect(route(town, 'mos_odezhda', 900000, [['Джинсы.', 'Какой у вас размер'], ['Я не знаю свой размер.', 'S маленький'], ['Большой.', 'Это стоит 2890.00']]).s.nodeId).toBe('offer');
  });
  it('a plain yes and a plain no are answers', () => {
    const r = route(town, 'mos_odezhda', 900000, [
      ['Да.', 'Что вам нравится?'],
      ['Куртку.', 'Какой у вас размер'],
      ['S', 'Это стоит 4890.00'],
      ['Ой, это дорого!', 'качество отличное'],
      ['Да.', 'в конце зала, справа'],
      ['Мал.', 'на размер больше'],
      ['Да.', 'Вам очень идёт!'],
      ['Да.', 'Картой или наличными?'],
      ['Наличными.', 'Спасибо за покупку!'],
    ]);
    expect(r.charges).toEqual([489000]);
    expect(route(town, 'mos_odezhda', 900000, [['Нет.', 'смотрите спокойно']]).s.ended).toBe(false);
    expect(route(town, 'mos_odezhda', 900000, [['Нет, спасибо.', 'До встречи!']]).s.ended).toBe(true);
  });
  it('a bigger one is asked for when it is too small, a smaller one when it is too big', () => {
    const to = (line: string, reply: string) =>
      route(town, 'mos_odezhda', 900000, [
        ['Я ищу кроссовки.', 'Какой у вас размер'],
        ['Сорок первый размер. 41.', 'А какой цвет?'],
        ['Белые.', 'Это стоит 3890.00'],
        ['Можно померить?', 'в конце зала'],
        [line, reply],
      ]);
    to('А есть на размер больше?', 'на размер больше');
    to('Можно побольше?', 'на размер больше');
    to('Можно на размер меньше?', 'на размер меньше');
    to('Они мне большие.', 'на размер меньше');
    to('Мне жмёт.', 'на размер больше');
    expect(to('Как раз!', 'Вам очень идёт!').charges).toEqual([]);
  });
  it('a cap asks no size; too little money leads back to the shelves; a piece that hangs at home is said so', () => {
    expect(route(town, 'mos_odezhda', 900000, [['Есть кепки?', 'один размер для всех'], ['Сколько это стоит?', 'Это стоит 990.00']]).steps).toEqual(['look', 'size']);
    const poor = route(town, 'mos_odezhda', 50000, [['Шарф, пожалуйста.', 'один размер'], ['Да, нравится.', 'Это стоит 890.00'], ['Беру.', 'Картой или наличными?'], ['Картой.', 'не хватает'], ['Да.', 'Что вам нравится?']]);
    expect(poor.charges).toEqual([]);
    expect(route(town, 'mos_odezhda', 0, [['Шарф.', 'один размер'], ['Да.', 'Это стоит'], ['Беру.', 'Картой или наличными?'], ['Картой.', 'дома уже есть'], ['Нет.', 'До встречи!']], { owned_already: true }).charges).toEqual([]);
  });
  it('a parcel to Egypt in one sentence skips the country; express adds 600 ₽', () => {
    const r = route(town, 'mos_pochta', 900000, [
      ['Я хочу отправить посылку в Египет.', 'Что внутри?'],
      ['Подарок для мамы.', 'Обычной почтой или срочно?'],
      ['А сколько это займёт?', 'срочно три дня'],
      ['Срочно, пожалуйста.', 'С вас 2050.00'],
      ['Картой.', 'за три дня'],
    ]);
    expect(r.charges).toEqual([205000]);
    expect(r.steps).toEqual(['how', 'pay', 'what', 'where']);
  });
  it('a country in the accusative, one that is on no list, and 「не срочно」: a postcard for 90 ₽', () => {
    expect(route(town, 'mos_pochta', 900000, [['Письмо в Турцию.', 'Обычной почтой или срочно?'], ['Обычной.', 'С вас 150.00'], ['Картой.', 'за десять дней']]).slots.country).toBe('turkey');
    expect(route(town, 'mos_pochta', 900000, [['Посылку в Саудовскую Аравию.', 'Что внутри?'], ['Книги.', 'или срочно?'], ['Обычной.', 'С вас'], ['Картой.', 'чек']]).slots).toMatchObject({ country: 'saudi', contents: 'books' });
    const r = route(town, 'mos_pochta', 900000, [['Открытку, пожалуйста.', 'В какую страну?'], ['Повторите, пожалуйста.', 'В какую страну?'], ['Во Францию.', 'Обычной почтой или срочно?'], ['Не срочно.', 'С вас 90.00'], ['Наличными.', 'за десять дней']]);
    expect(r.charges).toEqual([9000]);
  });
  it('an ice cream, asked vaguely, two scoops: 270 ₽; the flavour first is kept; one scoop in one sentence: 160 ₽', () => {
    const r = route(town, 'mos_morozhenoe', 900000, [['Мороженое, пожалуйста.', 'Рожок или стаканчик?'], ['Рожок.', 'Какое вам?'], ['А какие есть?', 'фисташковое и лимонное'], ['Фисташковое.', 'Один шарик или два?'], ['Два шарика, пожалуйста.', 'С вас 270.00'], ['Картой.', 'а то растает']]);
    expect(r.charges).toEqual([27000]);
    const first = route(town, 'mos_morozhenoe', 900000, [['Какое мороженое у вас есть?', 'Рожок или стаканчик?'], ['Шоколадное!', 'Рожок или стаканчик?'], ['Стаканчик.', 'Один шарик или два?'], ['Один.', 'С вас 160.00'], ['Наличными.', 'держите']]);
    expect(first.charges).toEqual([16000]);
    expect(first.slots).toMatchObject({ morozhenoe: 'stakanchik', vkus: 'shokolad' });
    const one = route(town, 'mos_morozhenoe', 900000, [['Клубничное мороженое в стаканчике, пожалуйста.', 'Один шарик или два?'], ['Один шарик.', 'С вас 160.00'], ['Картой.', 'держите']]);
    expect(one.steps).toEqual(['kind', 'order', 'pay']);
  });
  it('ты with the staff gets the вы form as a note', () => {
    const notes = (line: string) => evaluateSession(route(town, 'mos_pochta', 900000, [[line, '']]).s, { register: 'polite' }).corrections.filter((c) => c.kind === 'register');
    expect(notes('Ты можешь отправить посылку?').length).toBe(1);
    expect(notes('Вы можете отправить посылку?')).toEqual([]);
  });
  it('「Не очень срочно」 is the standard way, not the express one', () => {
    for (const line of ['Не очень срочно.', 'Я не спешу.', 'Обычной почтой.', 'Не срочно, спасибо.'])
      expect(route(town, 'mos_pochta', 900000, [['Открытку, пожалуйста.', 'В какую страну?'], ['В Марокко.', 'или срочно?'], [line, 'Картой или наличными'], ['Картой.', 'десять дней']]).charges, line).toEqual([9000]);
  });
});
