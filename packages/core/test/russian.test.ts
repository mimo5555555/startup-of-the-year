// Russian text (Russian step 1): matching with Latin typing and the letters a learner confuses, keys from the start of a word, the reading
// aid, numbers that agree with what they count, prices in rubles, every number 0-3000 written and read back, names and countries.
import { describe, expect, it } from 'vitest';
import {
  captureRussianCountry,
  captureRussianDestination,
  captureRussianName,
  hasCyrillic,
  latinToCyrillic,
  parseRussianNumberWord,
  parseRussianNumbers,
  rubleText,
  ruContains,
  ruMatchForms,
  ruPlural,
  ruToLatin,
  russianNumber,
} from '../src';

describe('Russian matching', () => {
  it('reads Latin typing as Cyrillic', () => {
    expect(latinToCyrillic('privet')).toBe('привет');
    expect(latinToCyrillic('spasibo')).toBe('спасибо');
    expect(latinToCyrillic('khorosho')).toBe('хорошо');
    expect(latinToCyrillic('shchi')).toBe('щи');
    expect(latinToCyrillic('zhurnal')).toBe('журнал');
    expect(latinToCyrillic('moy')).toBe('мой');
    expect(latinToCyrillic('vy')).toBe('вы');
  });

  it('folds what a learner confuses or leaves out, the same on both sides', () => {
    const f = (s: string) => ruMatchForms(s).folded;
    expect(f('Привет!')).toBe(f('privet'));
    expect(f('Спасибо большое')).toBe(f('spasibo bolshoe'));
    expect(f('Добрый день')).toBe(f('dobriy den'));
    expect(f('Здравствуйте')).toBe(f('zdravstvuyte'));
    expect(f('Хорошо')).toBe(f('horosho'));
    expect(f('всё')).toBe(f('все'));
    expect(f('Молоко́')).toBe(f('молоко'));
    expect(f('Очень')).toBe(f('ochen'));
    expect(ruMatchForms('Ещё чай, пожалуйста!').loose).toBe('еще чай пожалуйста');
    expect(ruMatchForms('12,50 ₽').loose).toBe('12,50');
  });

  it('a key matches from the start of a word; one or two letters are a whole word', () => {
    expect(ruContains('сто рублей', 'рубл')).toBe(true);
    expect(ruContains('серебро', 'ребр')).toBe(false);
    expect(ruContains('не надо', 'не')).toBe(true);
    expect(ruContains('небо', 'не')).toBe(false);
    expect(ruContains('да конечно', 'да')).toBe(true);
    expect(ruContains('давай', 'да')).toBe(false);
  });

  it('tells Cyrillic from other scripts', () => {
    expect(hasCyrillic('Привет')).toBe(true);
    expect(hasCyrillic('privet')).toBe(false);
  });
});

describe('the reading aid', () => {
  it('writes Russian in Latin letters the way a learner’s book does, capitals and stress kept', () => {
    expect(ruToLatin('привет')).toBe('privet');
    expect(ruToLatin('Хорошо')).toBe('Khorosho');
    expect(ruToLatin('щи')).toBe('shchi');
    expect(ruToLatin('день')).toBe("den'");
    expect(ruToLatin('Здравствуйте')).toBe('Zdravstvuyte');
    expect(ruToLatin('ещё')).toBe('eshchyo');
    expect(ruToLatin('Жёлтый')).toBe('Zhyoltyy');
    expect(ruToLatin('молоко́')).toBe('molokó');
    expect(ruToLatin('Сэм, 120 ₽!')).toBe('Sem, 120 ₽!');
  });
});

describe('Russian numbers and prices', () => {
  it('writes numbers as Russian does, agreeing with what they count', () => {
    expect(russianNumber(0)).toBe('ноль');
    expect(russianNumber(1)).toBe('один');
    expect(russianNumber(1, 'f')).toBe('одна');
    expect(russianNumber(2, 'f')).toBe('две');
    expect(russianNumber(21)).toBe('двадцать один');
    expect(russianNumber(40)).toBe('сорок');
    expect(russianNumber(115)).toBe('сто пятнадцать');
    expect(russianNumber(250)).toBe('двести пятьдесят');
    expect(russianNumber(1000)).toBe('тысяча');
    expect(russianNumber(1200)).toBe('тысяча двести');
    expect(russianNumber(2000)).toBe('две тысячи');
    expect(russianNumber(5000)).toBe('пять тысяч');
    expect(russianNumber(21000)).toBe('двадцать одна тысяча');
    expect(russianNumber(12345)).toBe('двенадцать тысяч триста сорок пять');
  });

  it('the noun after a number: рубль, рубля, рублей', () => {
    const f = ['рубль', 'рубля', 'рублей'] as const;
    expect([1, 2, 4, 5, 11, 12, 14, 20, 21, 22, 25, 101, 111].map((n) => ruPlural(n, f))).toEqual([
      'рубль', 'рубля', 'рубля', 'рублей', 'рублей', 'рублей', 'рублей', 'рублей', 'рубль', 'рубля', 'рублей', 'рубль', 'рублей',
    ]);
  });

  it('every number 0-3000 in words reads back as itself, also typed in Latin letters', () => {
    for (let n = 0; n <= 3000; n++) {
      expect(parseRussianNumbers(russianNumber(n)).numbers, `${n}`).toEqual([n]);
      expect(parseRussianNumbers(russianNumber(n, 'f')).numbers, `${n} f`).toEqual([n]);
    }
    expect(parseRussianNumbers('dvesti pyatdesyat').numbers).toEqual([250]);
    expect(parseRussianNumberWord('две')).toBe(2);
    expect(parseRussianNumberWord('tysyacha')).toBe(1000);
  });

  it('a price is one number however it is said or written', () => {
    expect(parseRussianNumbers('сто двадцать рублей').numbers).toEqual([120]);
    expect(parseRussianNumbers('Это стоит 120 ₽').numbers).toEqual([120]);
    expect(parseRussianNumbers('120р').numbers).toEqual([120]);
    expect(parseRussianNumbers('1 200 рублей').numbers).toEqual([1200]);
    expect(parseRussianNumbers('тысяча двести').numbers).toEqual([1200]);
    expect(parseRussianNumbers('сто двадцать рублей пятьдесят копеек').numbers).toEqual([120.5]);
    expect(parseRussianNumbers('пятьдесят копеек').numbers).toEqual([0.5]);
    expect(parseRussianNumbers('12,50').numbers).toEqual([12.5]);
    // a small number after the rubles without its word is a number of its own
    expect(parseRussianNumbers('двести рублей, два кофе').numbers).toEqual([200, 2]);
    expect(parseRussianNumbers('Два капучино и одну булочку').numbers).toEqual([2]);
  });

  it('writes and says a price the way Moscow does', () => {
    expect(rubleText(12000)).toMatchObject({ written: '120 ₽', words: 'сто двадцать рублей', en: '120 rubles' });
    expect(rubleText(120000)).toMatchObject({ written: '1 200 ₽', words: 'тысяча двести рублей' });
    expect(rubleText(2150)).toMatchObject({ written: '21,50 ₽', words: 'двадцать один рубль пятьдесят копеек' });
    expect(rubleText(100)).toMatchObject({ written: '1 ₽', words: 'один рубль', en: '1 ruble' });
    expect(rubleText(50)).toMatchObject({ words: 'пятьдесят копеек' });
    expect(rubleText(200)).toMatchObject({ words: 'два рубля' });
    for (const k of [100, 250, 4500, 12000, 35000, 120000, 99900]) expect(parseRussianNumbers(rubleText(k).words).numbers, `${k}`).toEqual([k / 100]);
    for (const k of [100, 4500, 12000, 120000]) expect(parseRussianNumbers(rubleText(k).written).numbers, `${k}`).toEqual([k / 100]);
  });
});

describe('a name, a country', () => {
  it('takes a name from the usual ways of giving it', () => {
    expect(captureRussianName('Меня зовут Сэм.')).toBe('Сэм');
    expect(captureRussianName('Привет! Меня зовут Sam.')).toBe('Sam');
    expect(captureRussianName('Я Лейла.')).toBe('Лейла');
    expect(captureRussianName('Моё имя Амира')).toBe('Амира');
    expect(captureRussianName('menya zovut Omar')).toBe('Omar');
    expect(captureRussianName('Сэм.')).toBe('Сэм');
    expect(captureRussianName('На имя Сэм, пожалуйста.')).toBe('Сэм');
    expect(captureRussianName('На моё имя.')).toBeNull();
    expect(captureRussianName('Отлично.')).toBeNull();
  });
  it('never takes a country, a job or a verb for a name', () => {
    expect(captureRussianName('Я из Египта.')).toBeNull();
    expect(captureRussianName('Я студент.')).toBeNull();
    expect(captureRussianName('Я тоже.')).toBeNull();
    expect(captureRussianName('Я люблю кофе.')).toBeNull();
    expect(captureRussianName('Я новенький.')).toBeNull();
    expect(captureRussianName('Я новенькая.')).toBeNull();
  });
  it('never takes a plain yes for a name', () => {
    for (const yes of ['Понятно.', 'Точно.', 'Конечно!', 'Хорошо.', 'Да.']) expect(captureRussianName(yes), yes).toBeNull();
  });
  it('takes the country after 「из」, as said', () => {
    expect(captureRussianCountry('Я из Египта.')).toBe('Египта');
    expect(captureRussianCountry('Я приехал из Марокко.')).toBe('Марокко');
    expect(captureRussianCountry('ya iz Egipta')).toBe('Egipta');
    expect(captureRussianCountry('Я из Москвы.')).toBeNull();
    expect(captureRussianCountry('Я из Египта и живу здесь.')).toBe('Египта');
  });

  it('takes the country a parcel goes to: after в, на, or on its own; never 「домой」 or a person', () => {
    expect(captureRussianDestination('Во Францию.')).toBe('Францию');
    expect(captureRussianDestination('Это на Кипр, пожалуйста.')).toBe('Кипр');
    expect(captureRussianDestination('в исландию')).toBe('Исландию');
    expect(captureRussianDestination('Канада')).toBe('Канада');
    expect(captureRussianDestination('Домой.')).toBeNull();
    expect(captureRussianDestination('Это для друга.')).toBeNull();
    expect(captureRussianDestination('Сколько идёт посылка?')).toBeNull();
  });
});
