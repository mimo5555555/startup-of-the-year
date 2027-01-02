// "Say it your way" in the European towns (packages/engine/src/sayit.ts), in the REAL UI: whole visits to a café where nothing but English, or Arabic
// with --ar, is typed into the answer field. Each time the card shows what was typed, the line in the town's language and what it means, and says
// "Closest I know:" when it is not quite the same; sent, the line is understood by the character. A thing ordered on top, a question about a price (which
// buys nothing), "that's all" and the way to pay; what cannot be put into the town's language leaves the answers in sight. At the end exactly what was
// ordered has been paid. One run per language, side by side, on a PC (1366x768) or a phone (--phone: 390x664, touch: Safari between its bars).
// Usage: BASE=http://127.0.0.1:5173/ node tools/e2e/game/own-words.mjs [es|nl|de|ru ...] [--ar] [--phone]
import assert from 'node:assert/strict';
import { openTown } from './_town.mjs';

const args = process.argv.slice(2);
const AR = args.includes('--ar');
const PHONE = args.includes('--phone');
const picked = args.filter((a) => /^(es|nl|de|ru)$/.test(a));

/** who keeps the café and their row; then what is typed, the line it becomes (「~」: the closest one; null: none), and what the character says to it */
const VISITS = {
  es: {
    who: 'lola',
    en: [
      ['hello', '¡Hola!', '¡Hola!'],
      ['a coffee with milk and a toast with tomato please', 'Un café con leche, por favor. Una tostada con tomate, por favor.', '¿Algo más?'],
      ['how much is the omelette?', '¿Cuánto cuesta el pincho de tortilla?', 'Son 3,00 €.'],
      ['My brother bought a new car yesterday', null],
      ['and an orange juice too please', 'Un zumo de naranja, por favor.', '¿Algo más?'],
      ["that's all, the bill please", 'Nada más, gracias. La cuenta, por favor.', 'Son 7,10 €.'],
      ['cash please', 'En efectivo.', '¡Gracias!'],
    ],
    ar: [
      ['صباح الخير، عايز قهوة بلبن', 'Buenos días. Un café con leche, por favor.', '¿Y para comer?'],
      ['بكام التورتيا؟', '¿Cuánto cuesta el pincho de tortilla?', 'Son 3,00 €.'],
      ['اشترى أخي سيارة جديدة أمس', null],
      ['هاخدها', 'Me lo llevo.', 'Son 4,80 €.'],
      ['كاش', 'En efectivo.', '¡Gracias!'],
    ],
    pays: { en: 710, ar: 480 },
  },
  nl: {
    who: 'femke',
    en: [
      ['a coffee and a piece of apple pie please', 'Een koffie, graag. Een stuk appeltaart, graag.', 'Anders nog iets?'],
      ['how much is the cheesecake?', null],
      ['and a tea please', 'Een thee, graag.', 'Anders nog iets?'],
      ["no thanks, that's all", 'Dat is alles, bedankt.', 'Dat is dan € 10,30.'],
      ['by card please', 'Pinnen, graag.', 'Dank u wel!'],
    ],
    ar: [
      ['قهوة لو سمحت', 'Een koffie, graag.', 'We hebben verse appeltaart.'],
      ['بكام فطيرة التفاح؟', 'Wat kost de appeltaart?', 'Dat is € 4,50.'],
      ['هاخدها', 'Ik neem het.', 'Met slagroom?'],
      ['كفاية كده', 'Dat is alles, bedankt.', 'Dat is dan € 7,50.'],
      ['بالكارت', 'Pinnen, graag.', 'Dank u wel!'],
    ],
    pays: { en: 1030, ar: 750 },
  },
  de: {
    who: 'jana',
    en: [
      ['two rolls please', 'Zwei Brötchen, bitte.', 'Sonst noch etwas?'],
      ['how much is the pretzel?', 'Was kostet eine Brezel?', 'Das kostet 1,20 €.'],
      ["I'll take it", 'Das nehme ich.', 'Sonst noch etwas?'],
      ["and a coffee please, that's all", 'Einen Kaffee, bitte. Das ist alles, danke.', 'Für hier oder zum Mitnehmen?'],
      ['to go please', 'Zum Mitnehmen, bitte.', 'Das macht 4,60 €.'],
      ['by card please', 'Mit Karte, bitte.', 'Danke schön!'],
    ],
    ar: [
      ['رغيف من فضلك', '~Ein Brötchen, bitte.', 'Sonst noch etwas?'],
      ['بكام البريتزل؟', 'Was kostet eine Brezel?', 'Das kostet 1,20 €.'],
      ['هاخدها', 'Das nehme ich.', 'Sonst noch etwas?'],
      ['كفاية كده', 'Nein, danke. Das ist alles.', 'Das macht 1,65 €.'],
      ['كاش', 'Bar, bitte.', 'Danke schön!'],
    ],
    pays: { en: 460, ar: 165 },
  },
  ru: {
    who: 'dasha',
    en: [
      ['a cappuccino please', 'Капучино, пожалуйста.', 'Что-нибудь ещё?'],
      ['how much are the syrniki?', 'Сколько стоят сырники?', 'Это стоит 320 ₽.'],
      ["I'll take them", 'Я беру.', 'С вас 570 ₽.'],
      ['by card please', 'Картой, пожалуйста.', 'Спасибо!'],
    ],
    ar: [
      ['كابتشينو بس كده', 'Капучино, пожалуйста. Это всё, спасибо.', 'С вас 250 ₽.'],
      ['بالكارت', 'Картой, пожалуйста.', 'Спасибо!'],
    ],
    pays: { en: 57000, ar: 25000 },
  },
};
const LABEL = AR ? { same: /^(?!أقرب)/, closest: /^أقرب عبارة أعرفها/ } : { same: /^In (?:Spanish|Dutch|German|Russian)$/, closest: /^Closest I know:$/ };
/** the words without the spaces between them (every word stands in a box of its own) and without the stress marks of Russian */
const bare = (s) => s.normalize('NFD').replace(/\u0301/g, '').normalize('NFC').replace(/\s+/g, '');

async function visit(L) {
  const T = VISITS[L];
  const t = await openTown('own-words', L, { ar: AR, phone: PHONE, now: '2027-01-04T10:20:00Z' });
  const { page } = t;
  if (PHONE) await page.setViewportSize({ width: 390, height: 664 });
  await t.onboard();
  const before = await t.game();
  await t.meet(T.who);
  await t.talk(`${T.who}_shop`);
  await page.waitForSelector('.prep, .convo', { timeout: 25000 });
  if (await page.locator('.prep').count()) await page.locator('.prep-foot .prep-link').click();
  await page.waitForFunction(() => document.querySelectorAll('.sg').length > 0 && !document.querySelector('.bubble.typing'), null, { timeout: 40000 });
  /** in sight and not covered */
  const reach = (selector) =>
    page.evaluate((s) => {
      const e = [...document.querySelectorAll(s)].at(-1);
      const b = e.getBoundingClientRect();
      const at = document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2);
      return b.top >= 0 && b.bottom <= innerHeight + 0.5 && !!at && (e === at || e.contains(at));
    }, selector);

  let meant = 0;
  for (const [i, [said, line, answer]] of T[AR ? 'ar' : 'en'].entries()) {
    const n = await page.locator('.msg.char').count();
    await page.fill('#say', said);
    await page.locator('.send').click();
    await page.waitForSelector('.assist', { timeout: 15000 });
    await t.sleep(350); // (the list scrolls to the card)
    const card = await page.evaluate(() => {
      const c = document.querySelector('.assist');
      return {
        said: c.querySelector('.assist-said span').textContent,
        label: c.querySelector('.assist-label')?.textContent ?? '',
        line: [...c.querySelectorAll('.ja .jp')].map((e) => e.textContent).join(''),
        means: c.querySelector('.assist-means')?.textContent ?? '',
        none: !!c.querySelector('.nomatch'),
      };
    });
    assert.equal(card.said, said, 'the card keeps what was typed');
    if (line === null) {
      assert.deepEqual([card.none, card.line], [true, ''], `「${said}」 has no line: 「${card.line}」`);
      await page.locator('.sg').first().scrollIntoViewIfNeeded();
      assert.ok(await reach('.assist-actions .btn.soft'), `「${said}」: Cancel can be reached`);
      assert.ok((await page.locator('.sg').count()) > 0, `「${said}」: the answers stay`);
      await t.shot(`${i + 1}-no-line`);
      await page.locator('.assist-actions .btn.soft').click();
      await page.waitForSelector('.assist', { state: 'detached' });
      t.step(`「${said}」 → no line, and the answers stay`);
      continue;
    }
    const near = line.startsWith('~');
    if (i < 2 || near) await t.shot(`${i + 1}-card`);
    assert.equal(bare(card.line), bare(line.replace('~', '')), `「${said}」 in the town's language`);
    assert.match(card.label, near ? LABEL.closest : LABEL.same, `「${said}」: what the card says of its line`);
    // (「hello」 is 「¡Hola!」: nothing to explain)
    if (card.means.trim()) meant++;
    else assert.ok(!near, `「${said}」: the card says what the closest line means`);
    assert.ok(await reach('.assist-actions .btn.primary'), `「${said}」: Send can be reached`);
    await page.locator('.assist-actions .btn.primary').click();
    await page.waitForFunction((k) => (document.querySelectorAll('.msg.char').length > k || !!document.querySelector('.done-card')) && !document.querySelector('.bubble.typing'), n, { timeout: 40000 });
    const reply = await page.evaluate(() => {
      const e = [...document.querySelectorAll('.msg.char')].at(-1);
      return { fb: e.classList.contains('fb'), line: [...e.querySelectorAll('.ja .jp')].map((x) => x.textContent).join('') };
    });
    assert.equal(reply.fb, false, `「${line}」 is understood (answer: ${reply.line})`);
    assert.ok(bare(reply.line).includes(bare(answer)), `「${said}」: 「${reply.line}」 says 「${answer}」`);
    t.step(`「${said}」 → ${line} → … ${answer}`);
    await t.check(`after 「${said}」`);
  }
  assert.ok(meant > 0, 'the cards say what the lines mean');
  await t.feedback();
  await t.shot('feedback');
  await t.check('the feedback');
  const after = await t.game();
  const pays = T.pays[AR ? 'ar' : 'en'];
  assert.equal(after.totals.spent - before.totals.spent, pays, 'what was ordered is paid, and nothing more');
  t.step(`paid ${pays / 100}`);
  await t.browser.close();
}

const langs = picked.length ? picked : ['es', 'nl', 'de', 'ru'];
const done = await Promise.allSettled(langs.map(visit));
for (const [i, r] of done.entries()) if (r.status === 'rejected') console.error(`✗ ${langs[i]}: ${r.reason?.stack ?? r.reason}`);
if (done.some((r) => r.status === 'rejected')) process.exit(1);
console.log(`OK own-words (${langs.join(', ')}${AR ? ', Arabic' : ''}${PHONE ? ', phone' : ''})`);
