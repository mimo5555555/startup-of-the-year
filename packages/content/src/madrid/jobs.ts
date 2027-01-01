// Rafa hires you (Spanish step 5, docs/GAME_DESIGN.md §9.1): the job intro, "a normal conversation with the boss" and the first step of
// the Shift screen. Rafa says tú from the first word, as Madrid does among staff, and tells you to say usted to the customers (「Aquí
// tiene」, 「Le devuelvo…」); then he has you say the two things you say to a customer: 「¡Hola, buenos días!」 and 「¡Muchas gracias! ¡Hasta
// luego!」. No money moves here.
import type { IntentDef, Scenario } from '../types';
import { L, S, asRecord, node, say } from '../tokyo/dsl';

const YES = ['si', 'claro', 'vale', 'venga', 'por supuesto', 'genial', 'me animo', 'de acuerdo'];
/** the polite way out of the offer (any time) */
const later = (): IntentDef => ({ id: 'later', any: ['luego', 'quizas', 'tal vez', 'ahora no', 'no puedo', 'no'], next: 'leave' });
const ACCEPT = L('¡Sí, claro!', 'Yes, of course!', 'نعم، طبعًا!');

export const JOBINTRO_MAD_CHURRERIA: Scenario = {
  id: 'jobintro_mad_churreria',
  locationId: 'mad_churreria',
  characterId: 'rafa',
  level: 'A1',
  title: { en: 'Help out at the churrería', ar: 'مساعدة في محل «التشوروس»' },
  setup: {
    en: 'Rafa needs a hand at the churrería. Say yes, then say the two things you say to a customer: hello, and thanks with a goodbye.',
    ar: 'يحتاج رافا إلى مساعدة في محل «التشوروس»: «نعم»، ثم عبارتان للزبون: مرحبًا، وشكرًا مع تحية الوداع.',
  },
  minutes: 2,
  steps: [
    { id: 'accept', text: { en: 'Say you will help out', ar: 'الموافقة على المساعدة' } },
    { id: 'greet', text: { en: 'Greet a customer: ¡Hola, buenos días!', ar: 'الترحيب بزبون: ¡Hola, buenos días!' } },
    { id: 'thanks', text: { en: 'Thank a customer: ¡Muchas gracias!', ar: 'شكر زبون: ¡Muchas gracias!' } },
  ],
  start: 'start',
  nodes: asRecord([
    node({
      id: 'start',
      emotion: 'happy',
      say: [say(L('¡Hola! Hoy hay muchísima gente. ¿Me echas una mano en la churrería?', 'Hi! It’s packed today. Will you give me a hand in the churrería?', 'أهلًا! هناك ناس كثيرون جدًا اليوم. هل تساعدني في محل «التشوروس»؟'))],
      suggestions: [S('¡Sí, claro!', 'Yes, of course!', 'نعم، طبعًا!'), S('¿Qué tengo que hacer?', 'What do I have to do?', 'ماذا عليّ أن أفعل؟'), S('Quizás luego.', 'Maybe later.', 'ربما لاحقًا.')],
      intents: [
        { id: 'accept', any: YES, none: ['que tengo', 'que hago', 'luego', 'quizas', 'tal vez', 'no'], next: 'accept', step: 'accept', ideal: ACCEPT },
        { id: 'ask_what', any: ['que tengo', 'que hago', 'hacer', 'trabajo', 'como'], next: 'explain' },
        later(),
      ],
    }),
    node({
      id: 'explain',
      say: [
        say(
          L(
            'Los clientes piden churros, porras y chocolate. Tú dices el precio y cobras. ¿Te animas?',
            'The customers order churros, porras and chocolate. You say the price and take the money. Are you up for it?',
            'يطلب الزبائن «التشوروس» و«البوراس» والشوكولاتة. تقول السعر وتحصّل المال. هل أنت مستعد؟',
          ),
        ),
      ],
      suggestions: [S('¡Sí, claro!', 'Yes, of course!', 'نعم، طبعًا!'), S('Quizás luego.', 'Maybe later.', 'ربما لاحقًا.')],
      intents: [{ id: 'accept', any: YES, none: ['luego', 'quizas', 'tal vez', 'no'], next: 'accept', step: 'accept', ideal: ACCEPT }, later()],
    }),
    node({
      id: 'accept',
      emotion: 'happy',
      step: 'accept',
      say: [
        say(
          L(
            '¡Genial! Entre nosotros, de tú. Pero a los clientes, de usted. Ahí viene uno. Di: «¡Hola, buenos días!»',
            'Great! Between us, tú. But with the customers, usted. Here comes one. Say: “¡Hola, buenos días!”',
            'رائع! بيننا نتخاطب بـ tú. أما مع الزبائن فبـ usted. ها هو زبون قادم. قل: «¡Hola, buenos días!»',
          ),
        ),
      ],
      suggestions: [S('¡Hola, buenos días!', 'Hello, good morning!', 'أهلًا، صباح الخير!')],
      intents: [
        { id: 'greet', any: ['hola', 'buenos dias', 'buenas tardes', 'buenas'], next: 'thanks', step: 'greet', ideal: L('¡Hola, buenos días!', 'Hello, good morning!', 'أهلًا، صباح الخير!') },
        { id: 'ready', plainYes: true, stay: true, reply: L('Venga: «¡Hola, buenos días!»', 'Go on: “¡Hola, buenos días!”', 'هيا: «¡Hola, buenos días!»') },
        later(),
      ],
    }),
    node({
      id: 'thanks',
      emotion: 'happy',
      step: 'greet',
      say: [
        say(
          L(
            '¡Muy bien! El cliente paga y se va. Di: «¡Muchas gracias! ¡Hasta luego!»',
            'Very good! The customer pays and leaves. Say: “¡Muchas gracias! ¡Hasta luego!”',
            'أحسنت! الزبون يدفع ويغادر. قل: «¡Muchas gracias! ¡Hasta luego!»',
          ),
        ),
      ],
      suggestions: [S('¡Muchas gracias! ¡Hasta luego!', 'Thank you very much! See you later!', 'شكرًا جزيلًا! إلى اللقاء!')],
      intents: [
        { id: 'thanks', any: ['gracias', 'hasta luego', 'que vaya bien', 'adios'], next: 'done', step: 'thanks', ideal: L('¡Muchas gracias! ¡Hasta luego!', 'Thank you very much! See you later!', 'شكرًا جزيلًا! إلى اللقاء!') },
        { id: 'ready', plainYes: true, stay: true, reply: L('Venga: «¡Muchas gracias! ¡Hasta luego!»', 'Go on: “¡Muchas gracias! ¡Hasta luego!”', 'هيا: «¡Muchas gracias! ¡Hasta luego!»') },
        later(),
      ],
    }),
    node({
      id: 'done',
      end: true,
      emotion: 'happy',
      step: 'thanks',
      say: [say(L('¡Perfecto! Puedes empezar ahora mismo.', 'Perfect! You can start right now.', 'ممتاز! يمكنك أن تبدأ الآن.'))],
      intents: [],
    }),
    node({ id: 'leave', end: true, say: [say(L('¡Vale, no pasa nada! Hasta luego.', 'Okay, no problem! See you later.', 'حسنًا، لا مشكلة! إلى اللقاء.'))], intents: [] }),
  ]),
};
