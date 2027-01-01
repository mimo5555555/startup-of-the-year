// The website's policy pages (docs/LEGAL.md): contact, refunds, terms and privacy, in English and Arabic. Paymob (and card schemes) ask a
// merchant's website for these before payments are switched on. They are rendered here to plain HTML (no script, the device's own fonts)
// at build time and by the dev server (src/legal/site.ts), so they open fast and without the game.
//
// The business's details come from the build's environment, never from the code: BUSINESS_NAME, BUSINESS_ADDRESS, BUSINESS_PHONE and the
// shop's GOEN_SUPPORT_EMAIL. What the privacy policy says leaves the device must match the code: api/call.ts, api/guide.ts, api/goen.ts
// (with api/_lib/paymob.ts and goenstore.ts), api/world.ts (the shared world's relay; voice is peer to peer, apps/mobile/src/net/voice.ts),
// the browser's speech recognition, Google Fonts in index.html, and the hosting.
// The Arabic never guesses the reader's gender: no imperative or second-person verb aimed at the reader (GAME_DESIGN §8.5).
import { LEGAL_PAGES, legalHref, type LegalLang, type LegalPage } from './links';

export { LEGAL_PAGES, legalFile, legalHref, type LegalLang, type LegalPage } from './links';

/** the date shown on every page: change it with the text */
export const UPDATED = { en: '24 December 2026', ar: '24 ديسمبر 2026' } as const;

/** The Goen packs as the pages list them (a test checks they match the server's PAYMOB_PACKS in api/_lib/paymob.ts). */
export const PACK_PRICES = [
  { goen: 120, bonus: 0, egp: 29 },
  { goen: 650, bonus: 50, egp: 145 },
  { goen: 1400, bonus: 200, egp: 290 },
] as const;

// ---------------------------------------------------------------------------------------------------------------
// The business (from the build's environment)
// ---------------------------------------------------------------------------------------------------------------

export interface Business {
  name: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
}

/** a variable's value as people paste it into a dashboard: trimmed, without a leading `NAME=` or surrounding quotes */
function envText(env: Record<string, string | undefined>, name: string, max: number): string | null {
  let v = (env[name] ?? '').trim();
  if (v.startsWith(`${name}=`)) v = v.slice(name.length + 1).trim();
  if (/^(["']).*\1$/.test(v)) v = v.slice(1, -1).trim();
  v = v.replace(/\s+/g, ' ');
  return v && v.length <= max ? v : null;
}

export function businessOf(env: Record<string, string | undefined>): Business {
  const email = envText(env, 'GOEN_SUPPORT_EMAIL', 120);
  const phone = envText(env, 'BUSINESS_PHONE', 40);
  return {
    name: envText(env, 'BUSINESS_NAME', 120),
    address: envText(env, 'BUSINESS_ADDRESS', 300),
    phone: phone && /^\+?[0-9][0-9 ()-]{5,}$/.test(phone) ? phone : null,
    email: email && /^[^\s@<>()[\]"',;]+@[^\s@<>()[\]"',;]+\.[A-Za-z]{2,}$/.test(email) ? email : null,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// The text. A line may hold [label](href) links (internal paths, mailto: and https: only) and {var}s filled after escaping:
// {runBy} ", run by <the business>" when its name is set, {email} a mailto link or a pointer to the contact page.
// ---------------------------------------------------------------------------------------------------------------

interface Section {
  h: string;
  p?: string[];
  ul?: string[];
  /** the pack prices as a list (the refunds page) */
  prices?: true;
  /** the business's details as a list (the contact page) */
  who?: true;
}

interface PageText {
  title: string;
  description: string;
  intro: string[];
  sections: Section[];
}

interface Common {
  brand: string;
  back: string;
  updated: string;
  langName: string;
  nav: Record<LegalPage, string>;
  noContact: string;
  noEmail: string;
  /** the terms' "run by" clause (only with a business name) */
  runBy: string;
  pack: (goen: number, bonus: number, egp: number) => string;
  labels: { address: string; phone: string; email: string };
}

const COMMON: Record<LegalLang, Common> = {
  en: {
    brand: 'Language World',
    back: 'Back to the game',
    updated: 'Last updated: {date}',
    langName: 'English',
    nav: { contact: 'Contact', refunds: 'Refunds', terms: 'Terms', privacy: 'Privacy' },
    noContact: 'Our contact details will be listed here soon.',
    noEmail: 'the address on our [contact page](/contact)',
    runBy: ', run by {name}',
    pack: (goen, bonus, egp) => `${goen.toLocaleString('en')} Goen${bonus ? `, including a ${bonus} Goen bonus` : ''}: EGP ${egp}`,
    labels: { address: 'Address', phone: 'Phone', email: 'E-mail' },
  },
  ar: {
    brand: 'Language World',
    back: 'العودة إلى اللعبة',
    updated: 'آخر تحديث: {date}',
    langName: 'العربية',
    nav: { contact: 'التواصل', refunds: 'الاسترداد', terms: 'الشروط', privacy: 'الخصوصية' },
    noContact: 'ستُضاف بيانات التواصل هنا قريبًا.',
    noEmail: 'العنوان المذكور في [صفحة التواصل](/ar/contact)',
    runBy: '، التي يديرها {name}',
    pack: (goen, bonus, egp) => `${goen.toLocaleString('en')} غوإن${bonus ? `، منها ${bonus} غوإن هدية` : ''}: ${egp} جنيهًا مصريًا`,
    labels: { address: 'العنوان', phone: 'الهاتف', email: 'البريد الإلكتروني' },
  },
};

const EN: Record<LegalPage, PageText> = {
  contact: {
    title: 'Contact us',
    description: 'How to reach the people behind Language World about the game, a purchase or a refund.',
    intro: ['Questions about the game, a purchase or a refund are welcome.'],
    sections: [
      { h: 'Who runs Language World', who: true },
      {
        h: 'About a purchase',
        p: [
          'Please include your recovery code (in Settings, under “Your purchases”) and, if you have it, the date of the payment.',
          'We will never ask for your card number, PIN or password.',
        ],
      },
      { h: 'When we answer', p: ['We read every message and answer as soon as we can, usually within a few working days.'] },
      { h: 'Our policies', ul: ['[Refunds and cancellations](/refunds)', '[Terms of use](/terms)', '[Privacy policy](/privacy)'] },
    ],
  },
  refunds: {
    title: 'Refunds and cancellations',
    description: 'What a Goen pack is, what it costs, and how to get a refund.',
    intro: ['Goen packs are the only thing sold in Language World. Everything else in the game is free.'],
    sections: [
      {
        h: 'What you buy',
        p: [
          'A Goen pack adds Goen, the game’s second currency, to your game straight after the payment. Goen buy new places, seasons, looks and charms in the game. They never buy lessons, yen or progress, and they have no value outside the game.',
        ],
      },
      { h: 'Prices', prices: true, p: ['Prices are in Egyptian pounds and are shown before you pay.'] },
      {
        h: 'Paying',
        p: [
          'You pay on Paymob’s secure page with a bank card or a mobile wallet. Your card or wallet details go to Paymob and your bank, never to us.',
          'Nothing renews: each pack is a single payment, and there are no subscriptions to cancel.',
        ],
      },
      {
        h: 'If something went wrong',
        ul: [
          'If you paid and the Goen did not arrive, open the game again: a payment that went through is added as soon as Paymob confirms it. If it has still not arrived a day later, write to us.',
          'A payment taken twice, or taken although the purchase failed, is refunded in full.',
        ],
      },
      {
        h: 'Asking for a refund',
        ul: [
          'You can ask for a refund of any Goen pack within 14 days of buying it, for any reason. Write to {email} with your recovery code (in Settings, under “Your purchases”) and the date of the payment.',
          'If a child bought a pack without permission, a parent or guardian can ask for a refund the same way.',
        ],
      },
      {
        h: 'How refunds are paid',
        ul: [
          'The money goes back to the card or wallet that paid, through Paymob. When it reaches your account depends on your bank or wallet provider.',
          'When a pack is refunded, its Goen are taken back from your game. If some were already spent, what is left is taken back: your Goen never go below zero, and things already bought stay yours.',
        ],
      },
      { h: 'Questions', p: ['Anything else: see our [contact page](/contact).'] },
    ],
  },
  terms: {
    title: 'Terms of use',
    description: 'The rules for playing Language World and buying Goen packs.',
    intro: ['These terms apply to Language World, the language-learning game on this website{runBy}. By playing, you agree to them.'],
    sections: [
      {
        h: 'The game',
        p: ['Language World is a game for learning languages by speaking. It is free to play. Your progress is saved on your device, in your browser: there is no account to create.'],
      },
      {
        h: 'Who can play',
        p: [
          'Anyone can play. Children should play with the agreement of a parent or guardian. Anyone who is not yet an adult needs the permission of a parent or guardian to buy Goen packs; for younger players the game asks a grown-up question before the payment page.',
        ],
      },
      {
        h: 'Goen and Goen packs',
        ul: [
          'Goen are a virtual currency for use in this game only. They have no cash value, cannot be exchanged for money or anything outside the game, and cannot be transferred or sold to someone else.',
          'A pack’s price is shown before you pay. Prices may change, but never for a pack already bought.',
          'Goen never buy lessons, yen or progress in the game.',
          'Goen packs can be refunded as our [refund policy](/refunds) describes.',
        ],
      },
      {
        h: 'Your recovery code',
        p: [
          'After your first purchase the game shows a recovery code (in Settings, under “Your purchases”). It restores your purchases on another phone or browser. Anyone who has it can restore them, as with a gift card, so keep it private. Without it we may not be able to restore your purchases.',
        ],
      },
      {
        h: 'Characters that use AI',
        p: [
          'When these features are switched on, the video calls and the guide’s answers to typed questions are written by an AI (Claude, made by Anthropic). They are for practice: they can be wrong and are not advice of any kind. Please do not share private details, such as your address, phone number or passwords, in them.',
        ],
      },
      {
        h: 'Fair play',
        p: [
          'Please do not try to get Goen or items without paying, to break or overload the game or its servers, or to use it to harm anyone. We may refuse purchases or restores that abuse the game.',
        ],
      },
      {
        h: 'Changes and availability',
        p: [
          'We keep improving the game, so features may change or be removed. We try to keep it running, but we cannot promise it will always be available or free of errors. If these terms change, the new date shows at the top of this page.',
        ],
      },
      {
        h: 'Responsibility',
        p: [
          'The game is provided as it is. As far as the law allows, we are not responsible for indirect losses. Nothing in these terms takes away the rights consumer protection law gives you.',
        ],
      },
      { h: 'Law', p: ['These terms are governed by the laws of the Arab Republic of Egypt.'] },
      { h: 'Contact', p: ['Questions about these terms: {email}.'] },
    ],
  },
  privacy: {
    title: 'Privacy policy',
    description: 'What Language World keeps on your device, what leaves it and why.',
    intro: [
      'Language World is built to keep what you do on your device. There is no account, no sign-in, no advertising and no tracking. This page lists everything that does leave your device, and why.',
    ],
    sections: [
      {
        h: 'Kept on your device',
        p: [
          'Your profile (the name you choose in the game, an age group, your languages, level and goal), your progress and your settings are saved in your browser’s storage on your device. Apart from what the sections below describe, they are not sent anywhere. Clearing this site’s data in your browser deletes them.',
        ],
      },
      {
        h: 'Speaking practice',
        p: [
          'When you speak to a character, your browser turns your voice into text. Depending on the browser, the recording may be processed by the browser’s maker (for example Google for Chrome, or Apple for Safari) under its own privacy policy. The game receives only the text and keeps it on your device.',
          'The microphone is used only while you speak to a character or test it in the audio check.',
        ],
      },
      {
        h: 'Video calls with AI characters',
        p: [
          'When the calls are switched on, the game sends our server what it needs to write the character’s next line: the conversation so far as text, the name you chose in the game, the interests you picked, whether you are under 18 (so the character keeps the talk suitable), the language and your level. Our server passes it to Anthropic, the company that makes the AI Claude, and sends the answer back. We do not store any of it. Anthropic handles it under its commercial terms, which do not allow it to train its models on this data.',
          'Your camera, if you turn it on during a call, shows only on your own screen. It is never recorded or sent anywhere.',
        ],
      },
      {
        h: 'Questions typed to the guide',
        p: [
          'When the guide’s AI is switched on, a question you type to Koko, the guide, is sent the same way with the earlier lines of that chat, the game’s language, the language you are learning and your current goal. Nothing is stored.',
        ],
      },
      {
        h: 'Playing with a friend (shared world)',
        p: [
          'Nothing here connects until you start a shared world or accept an invitation to one. Then, while you are in it, the game sends our server the name you chose in the game, how your character looks, where it is in the world, and the messages you write there. Our server passes them only to the people in the same private session, keeps them in its memory while the session lasts (the last 30 messages at most, so that someone who joins can read them) and writes none of it to disk. If the site runs on several servers at once, the messages pass between them through Upstash without being stored.',
          'Anyone who has the invitation link or its code can join that session, up to six people, so share it only with people you know. The link also carries the name of the person who sent it.',
          'Voice is off until you switch it on. It goes directly between the devices in the session, encrypted, not through our server: our server only passes the messages that set the connection up. To find a direct path, each device asks a public address service run by Google for its own internet address, and the devices in a voice chat learn each other’s internet address.',
        ],
      },
      {
        h: 'Buying Goen packs',
        p: [
          'You pay on Paymob’s page. Your card or wallet details go to Paymob and your bank, never to us, and Paymob handles them under its own privacy policy. Paymob tells our server whether the payment went through. We do not send Paymob your name, e-mail address or phone number.',
          'To keep your purchases, we store under a random account number: each pack bought (its size, price, date and Paymob’s transaction number), refunds, the bought Goen spent and the items bought with them. Nothing in it says who you are: your recovery code is what links it to you. We keep it while it is needed to restore your purchases, and for as long as accounting and tax rules require.',
        ],
      },
      {
        h: 'Limits and technical logs',
        p: [
          'To stop abuse, our servers count the requests from each internet address over an hour, in memory only. The site is hosted by Vercel, which, like any host, keeps short-lived technical logs (internet address, time, page requested) for security and running the service.',
        ],
      },
      {
        h: 'Fonts',
        p: ['The game loads its fonts from Google Fonts, so Google receives your internet address and browser details when they load. These policy pages use your device’s own fonts.'],
      },
      {
        h: 'Who else receives data',
        ul: [
          'Vercel: hosts the site (United States) and the shared-world server (Germany).',
          'Anthropic: writes the AI replies, when switched on (United States).',
          'Paymob: takes the payments (Egypt).',
          'Upstash: the database that keeps the purchase records, and passes shared-world messages between servers when there are several.',
          'Google: the fonts, speech recognition in Chrome, and the address service for voice in a shared world.',
        ],
        p: ['We do not sell data or share it for advertising.'],
      },
      {
        h: 'Children',
        p: [
          'Children can play. The game asks for an age group, never a date of birth, and collects nothing more from children than from anyone else. Players under 18 meet a grown-up question before any payment, and the AI characters are told when a player is under 18.',
        ],
      },
      {
        h: 'Your choices and rights',
        p: [
          'You can play without the AI features and without buying anything. You can ask us what we hold about your purchases, ask us to correct or delete it, or ask anything about this policy by writing to {email}. Please include your recovery code so we can find the record. Once the record is deleted, your purchases can no longer be restored on another device.',
        ],
      },
      { h: 'Changes', p: ['If this policy changes, the new date shows at the top of this page.'] },
    ],
  },
};

const AR: Record<LegalPage, PageText> = {
  contact: {
    title: 'التواصل معنا',
    description: 'طرق التواصل مع فريق Language World بخصوص اللعبة أو أي عملية شراء أو استرداد.',
    intro: ['نرحّب بالأسئلة عن اللعبة أو عن أي عملية شراء أو استرداد.'],
    sections: [
      { h: 'من يدير Language World', who: true },
      {
        h: 'بخصوص عملية شراء',
        p: ['يُرجى ذكر رمز الاستعادة (في الإعدادات، تحت «مشترياتك») وتاريخ الدفع إن أمكن.', 'لن نطلب أبدًا رقم البطاقة أو الرقم السري أو كلمة المرور.'],
      },
      { h: 'موعد الرد', p: ['نقرأ كل رسالة ونرد في أقرب وقت ممكن، وعادةً خلال بضعة أيام عمل.'] },
      { h: 'سياساتنا', ul: ['[الاسترداد والإلغاء](/ar/refunds)', '[شروط الاستخدام](/ar/terms)', '[سياسة الخصوصية](/ar/privacy)'] },
    ],
  },
  refunds: {
    title: 'الاسترداد والإلغاء',
    description: 'ما هي باقة الغوإن، وكم سعرها، وكيف يُطلب الاسترداد.',
    intro: ['باقات الغوإن هي الشيء الوحيد الذي يُباع في Language World، وكل ما عداها في اللعبة مجاني.'],
    sections: [
      {
        h: 'ما الذي يُشترى',
        p: [
          'تضيف باقة الغوإن عملة الغوإن، وهي العملة الثانية في اللعبة، إلى اللعبة فور الدفع. ويُشترى بالغوإن أماكن ومواسم ومظاهر وتمائم جديدة داخل اللعبة، ولا يُشترى به أبدًا دروس أو ين أو تقدّم، ولا قيمة له خارج اللعبة.',
        ],
      },
      { h: 'الأسعار', prices: true, p: ['الأسعار بالجنيه المصري، وتُعرض قبل الدفع.'] },
      {
        h: 'الدفع',
        p: [
          'يتم الدفع في صفحة Paymob الآمنة ببطاقة بنكية أو بمحفظة إلكترونية. وتذهب بيانات البطاقة أو المحفظة إلى Paymob والبنك فقط، ولا تصل إلينا أبدًا.',
          'لا يتجدد أي شيء تلقائيًا: كل باقة دفعة واحدة، ولا توجد اشتراكات يلزم إلغاؤها.',
        ],
      },
      {
        h: 'إذا حدث خطأ',
        ul: [
          'إذا تم الدفع ولم يصل الغوإن، يكفي فتح اللعبة من جديد: يُضاف أي دفع ناجح بمجرد أن يؤكده Paymob. وإذا لم يصل بعد مرور يوم، يُرجى مراسلتنا.',
          'الدفع المكرر، أو المبلغ المخصوم رغم فشل عملية الشراء، يُسترد بالكامل.',
        ],
      },
      {
        h: 'طلب الاسترداد',
        ul: [
          'يمكن طلب استرداد أي باقة غوإن خلال 14 يومًا من شرائها، لأي سبب. ويكفي إرسال رسالة إلى {email} مع رمز الاستعادة (في الإعدادات، تحت «مشترياتك») وتاريخ الدفع.',
          'إذا اشترى طفل باقة دون إذن، يمكن لأحد الوالدين أو للوصي طلب الاسترداد بالطريقة نفسها.',
        ],
      },
      {
        h: 'كيف يُرد المبلغ',
        ul: [
          'يُرد المبلغ إلى البطاقة أو المحفظة نفسها عن طريق Paymob، ويتوقف موعد وصوله إلى الحساب على البنك أو مزود المحفظة.',
          'عند استرداد باقة، يُسحب الغوإن الخاص بها من اللعبة. وإذا أُنفق جزء منه، يُسحب ما تبقى فقط: فرصيد الغوإن لا ينزل أبدًا تحت الصفر، وما سبق شراؤه يبقى في اللعبة.',
        ],
      },
      { h: 'أسئلة أخرى', p: ['لأي سؤال آخر: [صفحة التواصل](/ar/contact).'] },
    ],
  },
  terms: {
    title: 'شروط الاستخدام',
    description: 'قواعد اللعب في Language World وشراء باقات الغوإن.',
    intro: ['تنطبق هذه الشروط على Language World، لعبة تعلّم اللغات على هذا الموقع{runBy}. واللعب يعني الموافقة عليها.'],
    sections: [
      { h: 'اللعبة', p: ['Language World لعبة لتعلّم اللغات بالكلام، واللعب فيها مجاني. ويُحفظ التقدّم على الجهاز نفسه، في المتصفح، فلا حاجة إلى إنشاء حساب.'] },
      {
        h: 'من يمكنه اللعب',
        p: [
          'اللعبة متاحة للجميع. ويُستحسن أن يلعب الأطفال بموافقة أحد الوالدين أو الوصي. ويحتاج من لم يبلغ سن الرشد إلى إذن أحد الوالدين أو الوصي لشراء باقات الغوإن، ولذلك تطرح اللعبة على اللاعبين الأصغر سنًا سؤالًا لشخص بالغ قبل صفحة الدفع.',
        ],
      },
      {
        h: 'الغوإن وباقات الغوإن',
        ul: [
          'الغوإن عملة افتراضية للاستخدام داخل هذه اللعبة فقط. ليست له قيمة نقدية، ولا يمكن استبداله بمال أو بأي شيء خارج اللعبة، ولا نقله أو بيعه لشخص آخر.',
          'يُعرض سعر الباقة قبل الدفع. وقد تتغير الأسعار، لكن ليس لباقة سبق شراؤها.',
          'لا يُشترى بالغوإن أبدًا دروس أو ين أو تقدّم في اللعبة.',
          'يمكن استرداد باقات الغوإن كما توضح [سياسة الاسترداد](/ar/refunds).',
        ],
      },
      {
        h: 'رمز الاستعادة',
        p: [
          'بعد أول عملية شراء تعرض اللعبة رمز استعادة (في الإعدادات، تحت «مشترياتك»). به تُستعاد المشتريات على هاتف أو متصفح آخر. ويمكن لأي شخص يملكه استعادتها، مثل بطاقة الهدايا، لذا من المهم الاحتفاظ به في مكان خاص. ومن دونه قد يتعذر علينا استعادة المشتريات.',
        ],
      },
      {
        h: 'الشخصيات التي تستخدم الذكاء الاصطناعي',
        p: [
          'عندما تكون هذه الميزات مفعّلة، تُكتب مكالمات الفيديو وإجابات المرشد عن الأسئلة المكتوبة بالذكاء الاصطناعي (Claude من شركة Anthropic). وهي للتدريب فقط: قد تخطئ، وليست نصيحة من أي نوع. ويُرجى عدم مشاركة بيانات خاصة فيها، مثل العنوان أو رقم الهاتف أو كلمات المرور.',
        ],
      },
      {
        h: 'اللعب النظيف',
        p: [
          'يُرجى عدم محاولة الحصول على الغوإن أو الأغراض دون دفع، أو تعطيل اللعبة أو خوادمها أو إثقالها، أو استخدامها لإيذاء أي شخص. ويحق لنا رفض عمليات الشراء أو الاستعادة التي تسيء استخدام اللعبة.',
        ],
      },
      {
        h: 'التغييرات والتوفر',
        p: [
          'نواصل تحسين اللعبة، لذا قد تتغير بعض الميزات أو تُزال. ونحرص على أن تعمل اللعبة دائمًا، لكن لا يمكننا ضمان توفرها في كل وقت أو خلوها من الأخطاء. وإذا تغيرت هذه الشروط، يظهر التاريخ الجديد في أعلى هذه الصفحة.',
        ],
      },
      {
        h: 'المسؤولية',
        p: ['تُقدَّم اللعبة كما هي. وفي الحدود التي يسمح بها القانون، لا نتحمل المسؤولية عن الخسائر غير المباشرة. ولا ينتقص أي شيء في هذه الشروط من الحقوق التي يكفلها قانون حماية المستهلك.'],
      },
      { h: 'القانون المطبق', p: ['تخضع هذه الشروط لقوانين جمهورية مصر العربية.'] },
      { h: 'التواصل', p: ['للأسئلة عن هذه الشروط: {email}.'] },
    ],
  },
  privacy: {
    title: 'سياسة الخصوصية',
    description: 'ما تحفظه Language World على الجهاز، وما يخرج منه، ولماذا.',
    intro: ['صُممت Language World لتُبقي ما يحدث في اللعبة على الجهاز نفسه: لا حساب، ولا تسجيل دخول، ولا إعلانات، ولا تتبّع. وتوضح هذه الصفحة كل ما يخرج من الجهاز، ولماذا.'],
    sections: [
      {
        h: 'ما يبقى على الجهاز',
        p: [
          'يُحفظ الملف الشخصي (الاسم المختار في اللعبة، والفئة العمرية، واللغات، والمستوى، والهدف) والتقدّم والإعدادات في مساحة تخزين المتصفح على الجهاز. وباستثناء ما توضحه الأقسام التالية، لا يُرسل أي منها إلى أي مكان. ومسح بيانات هذا الموقع من المتصفح يحذفها.',
        ],
      },
      {
        h: 'التدريب على الكلام',
        p: [
          'عند الكلام مع إحدى الشخصيات، يحوّل المتصفح الصوت إلى نص. وحسب المتصفح، قد تعالج الشركة المصنعة له التسجيل (مثل Google في Chrome أو Apple في Safari) وفق سياسة الخصوصية الخاصة بها. ولا تتلقى اللعبة إلا النص، وتحتفظ به على الجهاز.',
          'لا يُستخدم الميكروفون إلا أثناء الكلام مع إحدى الشخصيات أو أثناء فحص الصوت.',
        ],
      },
      {
        h: 'مكالمات الفيديو مع شخصيات الذكاء الاصطناعي',
        p: [
          'عندما تكون المكالمات مفعّلة، ترسل اللعبة إلى خادمنا ما يلزم لكتابة الجملة التالية للشخصية: المحادثة حتى تلك اللحظة نصًا، والاسم المختار في اللعبة، والاهتمامات المختارة، وما إذا كان اللاعب دون 18 عامًا (لتبقى المحادثة مناسبة)، واللغة والمستوى. وينقلها خادمنا إلى Anthropic، الشركة المطورة للذكاء الاصطناعي Claude، ثم يعيد الرد. ولا نخزن أيًا منها. وتعالجها Anthropic وفق شروطها التجارية التي لا تسمح لها بتدريب نماذجها على هذه البيانات.',
          'الكاميرا، إذا شُغّلت أثناء المكالمة، تظهر صورتها على الشاشة نفسها فقط، ولا تُسجَّل ولا تُرسل إلى أي مكان.',
        ],
      },
      {
        h: 'الأسئلة المكتوبة للمرشد',
        p: [
          'عندما يكون الذكاء الاصطناعي للمرشد مفعّلًا، يُرسل السؤال المكتوب لكوكو، المرشد، بالطريقة نفسها مع الأسطر السابقة من تلك المحادثة، ولغة التطبيق، واللغة التي يجري تعلّمها، والهدف الحالي. ولا يُخزَّن شيء.',
        ],
      },
      {
        h: 'اللعب مع صديق (العالم المشترك)',
        p: [
          'لا يتصل شيء هنا إلا عند بدء عالم مشترك أو قبول دعوة إليه. وبعد ذلك، وطوال البقاء فيه، ترسل اللعبة إلى خادمنا الاسم المختار في اللعبة، وشكل الشخصية، ومكانها في العالم، والرسائل المكتوبة فيه. ولا ينقلها خادمنا إلا إلى أعضاء الجلسة الخاصة نفسها، ويحفظها في ذاكرته طوال الجلسة فقط (آخر 30 رسالة على الأكثر، ليقرأها من ينضم لاحقًا)، ولا يكتب شيئًا منها على القرص. وإذا عمل الموقع على أكثر من خادم في الوقت نفسه، تمر الرسائل بينها عبر Upstash دون أن تُخزَّن.',
          'يستطيع أي شخص لديه رابط الدعوة أو رمزها الانضمام إلى تلك الجلسة، حتى ستة أشخاص، لذا فالأفضل ألا يُشارَك الرابط إلا مع أشخاص معروفين. ويحمل الرابط أيضًا الاسم الذي يظهر في الدعوة.',
          'الصوت مطفأ حتى يُشغَّل. وينتقل مباشرة بين أجهزة الجلسة، مشفّرًا، لا عبر خادمنا: فخادمنا لا ينقل إلا رسائل إعداد الاتصال. ولإيجاد طريق مباشر، يسأل كل جهاز خدمة عناوين عامة تديرها Google عن عنوان الإنترنت الخاص به، ومن طبيعة هذا الاتصال المباشر اطّلاع كل جهاز في المحادثة الصوتية على عناوين الإنترنت للأجهزة الأخرى.',
        ],
      },
      {
        h: 'شراء باقات الغوإن',
        p: [
          'يتم الدفع في صفحة Paymob. وتذهب بيانات البطاقة أو المحفظة إلى Paymob والبنك، ولا تصل إلينا أبدًا، ويعالجها Paymob وفق سياسة الخصوصية الخاصة به. ويُبلغ Paymob خادمنا بنجاح الدفع أو فشله. ولا نرسل إلى Paymob أي اسم أو بريد إلكتروني أو رقم هاتف.',
          'وللحفاظ على المشتريات، نخزن تحت رقم حساب عشوائي: كل باقة مشتراة (حجمها وسعرها وتاريخها ورقم عملية Paymob)، وعمليات الاسترداد، والغوإن المشترى الذي أُنفق، والأغراض المشتراة به. ولا شيء في ذلك يكشف الهوية: رمز الاستعادة وحده هو ما يربطه بصاحبه. ونحتفظ به ما دام لازمًا لاستعادة المشتريات، وللمدة التي تفرضها قواعد المحاسبة والضرائب.',
        ],
      },
      {
        h: 'الحدود والسجلات التقنية',
        p: [
          'لمنع إساءة الاستخدام، تحسب خوادمنا الطلبات الواردة من كل عنوان إنترنت خلال ساعة، في الذاكرة فقط. ويستضيف الموقعَ Vercel، الذي يحتفظ، مثل أي مزود استضافة، بسجلات تقنية قصيرة الأجل (عنوان الإنترنت والوقت والصفحة المطلوبة) لأغراض الأمان وتشغيل الخدمة.',
        ],
      },
      { h: 'الخطوط', p: ['تحمّل اللعبة خطوطها من Google Fonts، فتتلقى Google عنوان الإنترنت وبيانات المتصفح عند تحميلها. أما صفحات السياسات هذه فتستخدم خطوط الجهاز نفسه.'] },
      {
        h: 'من يتلقى البيانات أيضًا',
        ul: [
          'Vercel: استضافة الموقع (الولايات المتحدة) وخادم العالم المشترك (ألمانيا).',
          'Anthropic: كتابة ردود الذكاء الاصطناعي، عند تفعيلها (الولايات المتحدة).',
          'Paymob: تحصيل المدفوعات (مصر).',
          'Upstash: قاعدة البيانات التي تحفظ سجلات المشتريات، وتنقل رسائل العالم المشترك بين الخوادم عند تعددها.',
          'Google: الخطوط، والتعرف على الكلام في Chrome، وخدمة العناوين للصوت في العالم المشترك.',
        ],
        p: ['لا نبيع البيانات، ولا نشاركها لأغراض الإعلانات.'],
      },
      {
        h: 'الأطفال',
        p: [
          'يمكن للأطفال اللعب. وتسأل اللعبة عن الفئة العمرية فقط، ولا تسأل أبدًا عن تاريخ الميلاد، ولا تجمع من الأطفال أكثر مما تجمعه من غيرهم. ويظهر للاعبين دون 18 عامًا سؤال لشخص بالغ قبل أي دفع، وتُبلَّغ شخصيات الذكاء الاصطناعي عندما يكون اللاعب دون 18 عامًا.',
        ],
      },
      {
        h: 'الخيارات والحقوق',
        p: [
          'يمكن اللعب دون ميزات الذكاء الاصطناعي ودون أي شراء. ويمكن سؤالنا عما نحتفظ به عن المشتريات، أو طلب تصحيحه أو حذفه، أو طرح أي سؤال عن هذه السياسة، بمراسلة {email}، مع ذكر رمز الاستعادة لنجد السجل. وبعد حذف السجل، لا يمكن استعادة المشتريات على جهاز آخر.',
        ],
      },
      { h: 'التغييرات', p: ['إذا تغيرت هذه السياسة، يظهر التاريخ الجديد في أعلى هذه الصفحة.'] },
    ],
  },
};

const TEXT: Record<LegalLang, Record<LegalPage, PageText>> = { en: EN, ar: AR };

/** every piece of text a language's pages show (for the tests: no gendered Arabic, nothing left unfilled) */
export function legalTexts(lang: LegalLang): string[] {
  const c = COMMON[lang];
  const out = [c.brand, c.back, c.updated, c.noContact, c.noEmail, c.runBy, ...Object.values(c.nav), ...Object.values(c.labels), ...PACK_PRICES.map((p) => c.pack(p.goen, p.bonus, p.egp))];
  for (const page of LEGAL_PAGES) {
    const t = TEXT[lang][page];
    out.push(t.title, t.description, ...t.intro);
    for (const s of t.sections) out.push(s.h, ...(s.p ?? []), ...(s.ul ?? []));
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------------------------------------------

const esc = (s: string): string => s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);
const SAFE_HREF = /^(\/[a-z/]*|mailto:[^\s<>"']+|tel:\+?[0-9]+|https:\/\/[^\s<>"']+)$/;

/** a line: escaped, [label](href) made a link (anything else in brackets stays text), then {vars} filled with ready HTML */
export function lineHtml(line: string, vars: Record<string, string>): string {
  let out = '';
  let i = 0;
  for (const m of line.matchAll(/\[([^\]\n]+)\]\(([^)\s]+)\)/g)) {
    out += esc(line.slice(i, m.index));
    out += SAFE_HREF.test(m[2]!) ? `<a href="${esc(m[2]!)}"><bdi>${esc(m[1]!)}</bdi></a>` : esc(m[0]);
    i = m.index! + m[0].length;
  }
  out += esc(line.slice(i));
  return out.replace(/\{(\w+)\}/g, (all, k: string) => vars[k] ?? all);
}

const mail = (email: string) => `<a href="mailto:${esc(email)}"><bdi dir="ltr">${esc(email)}</bdi></a>`;
const tel = (phone: string) => `<a href="tel:${esc(phone.replace(/[^+0-9]/g, ''))}"><bdi dir="ltr">${esc(phone)}</bdi></a>`;

function whoHtml(lang: LegalLang, b: Business): string {
  const c = COMMON[lang];
  const rows: string[] = [`<li><strong>${esc(b.name ?? c.brand)}</strong></li>`];
  if (b.address) rows.push(`<li>${esc(c.labels.address)}: ${esc(b.address)}</li>`);
  if (b.phone) rows.push(`<li>${esc(c.labels.phone)}: ${tel(b.phone)}</li>`);
  if (b.email) rows.push(`<li>${esc(c.labels.email)}: ${mail(b.email)}</li>`);
  const list = `<ul class="who">${rows.join('')}</ul>`;
  return b.address || b.phone || b.email ? list : `${list}<p>${esc(c.noContact)}</p>`;
}

const CSS = `
:root{--bg:#fbf6f1;--card:#fff;--fg:#2a2447;--fg2:#655f80;--line:#e7dcd2;--accent:#b32d56;color-scheme:light dark}
@media (prefers-color-scheme:dark){:root{--bg:#17142b;--card:#262142;--fg:#f4f1ff;--fg2:#b9b3d6;--line:#3a3460;--accent:#ff8fb0}}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.65 system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans","Noto Sans Arabic",Tahoma,sans-serif;overflow-wrap:anywhere}
a{color:var(--accent)}
.wrap{max-width:46rem;margin:0 auto;padding:0 16px}
header{border-bottom:1px solid var(--line);background:var(--card)}
.top{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:56px;flex-wrap:wrap}
.brand{font-weight:800;color:var(--fg);text-decoration:none}
.switch{font-weight:600}
nav ul{list-style:none;margin:0;padding:0 0 10px;display:flex;flex-wrap:wrap;gap:4px 16px}
nav a{display:inline-block;padding:6px 0;text-decoration:none;font-weight:600}
nav a[aria-current=page]{color:var(--fg);text-decoration:underline;text-underline-offset:4px}
main{padding:8px 0 32px}
h1{font-size:1.6rem;line-height:1.3;margin:20px 0 4px}
h2{font-size:1.15rem;margin:28px 0 6px}
.updated{color:var(--fg2);font-size:.9rem;margin:0 0 16px}
p,li{max-width:42rem}
ul{padding-inline-start:1.25rem}
ul.who{list-style:none;padding:12px 16px;background:var(--card);border:1px solid var(--line);border-radius:12px}
footer{border-top:1px solid var(--line);color:var(--fg2);font-size:.9rem;padding:16px 0 32px}
footer p{margin:4px 0}
`;

/** One policy page as a complete HTML document. */
export function renderLegalPage(page: LegalPage, lang: LegalLang, b: Business): string {
  const c = COMMON[lang];
  const t = TEXT[lang][page];
  const other: LegalLang = lang === 'ar' ? 'en' : 'ar';
  const vars = {
    runBy: b.name ? esc(c.runBy).replace('{name}', `<bdi>${esc(b.name)}</bdi>`) : '',
    email: b.email ? mail(b.email) : lineHtml(c.noEmail, {}),
  };
  const section = (s: Section): string => {
    let h = `<h2>${esc(s.h)}</h2>`;
    if (s.who) h += whoHtml(lang, b);
    if (s.prices) h += `<ul>${PACK_PRICES.map((p) => `<li>${esc(c.pack(p.goen, p.bonus, p.egp))}</li>`).join('')}</ul>`;
    if (s.ul) h += `<ul>${s.ul.map((l) => `<li>${lineHtml(l, vars)}</li>`).join('')}</ul>`;
    for (const l of s.p ?? []) h += `<p>${lineHtml(l, vars)}</p>`;
    return `<section>${h}</section>`;
  };
  const nav = LEGAL_PAGES.map((p) => `<li><a href="${legalHref(p, lang)}"${p === page ? ' aria-current="page"' : ''}>${esc(c.nav[p])}</a></li>`).join('');
  const contact = [b.email ? mail(b.email) : '', b.phone ? tel(b.phone) : ''].filter(Boolean).join(' · ');
  return `<!doctype html>
<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(`${t.title} · ${c.brand}`)}</title>
<meta name="description" content="${esc(t.description)}">
<meta name="theme-color" content="#2b2347">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="alternate" hreflang="${lang}" href="${legalHref(page, lang)}">
<link rel="alternate" hreflang="${other}" href="${legalHref(page, other)}">
<style>${CSS.trim()}</style>
</head>
<body>
<header><div class="wrap">
<div class="top"><a class="brand" href="/">${esc(c.brand)}</a><a class="switch" href="${legalHref(page, other)}" lang="${other}" hreflang="${other}">${esc(COMMON[other].langName)}</a></div>
<nav aria-label="${esc(c.brand)}"><ul>${nav}</ul></nav>
</div></header>
<main class="wrap">
<h1>${esc(t.title)}</h1>
<p class="updated">${esc(c.updated.replace('{date}', UPDATED[lang]))}</p>
${t.intro.map((l) => `<p>${lineHtml(l, vars)}</p>`).join('\n')}
${t.sections.map(section).join('\n')}
<p><a href="/">${esc(c.back)}</a></p>
</main>
<footer><div class="wrap">
<p><bdi>${esc(b.name ?? c.brand)}</bdi>${contact ? ` · ${contact}` : ''}</p>
<p>${LEGAL_PAGES.map((p) => `<a href="${legalHref(p, lang)}">${esc(c.nav[p])}</a>`).join(' · ')}</p>
</div></footer>
</body>
</html>
`;
}
