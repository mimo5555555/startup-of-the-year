import { Fragment } from 'react';

/**
 * A number as any of the towns writes it, with what belongs to it: ¥1,200 · 4,12 € · € 30,00 · 3 323 ₽ · +55 · −4,14 € · 60% · 17:30 · 01/39. A space
 * inside it stands only between the thousands of rubles and in a card number: any other space parts two numbers.
 */
const NUMBER = /([+−-]?(?:¥|€ )?(?:\d{1,3}(?: \d{3})+(?:,\d+)?(?= ₽)|\d{4}(?: \d{4}){2,}|\d(?:[\d,.:/–-]*\d)?)(?: [€₽]|%)?)/g;

/**
 * Numbers and amounts stay left-to-right Latin digits inside Arabic text (§4.1): each is a `dir="ltr"` island. One that has a space in it is
 * never split over two lines, in any language. (「3 323 ₽」 came apart in Arabic and read 「323 3」.)
 */
export function Ltr({ text }: { text: string }) {
  return (
    <>
      {text.split(NUMBER).map((part, i) =>
        i % 2 ? (
          <bdi key={i} dir="ltr" className={part.includes(' ') ? 'amount' : undefined}>
            {part}
          </bdi>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}
