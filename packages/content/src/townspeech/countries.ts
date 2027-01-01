// Where a learner may come from, and where a parcel may go, in the four languages: the countries of a town's slot `country` first, then the other
// Arab countries and those of the people who learn with English. A country the slot does not list is taken as said, as ever (「Soy de Túnez」);
// this list only knows its name. German wants a preposition and sometimes an article (「aus dem Jemen」, 「in den Jemen」), Russian the case
// (「из Туниса」, 「в Тунис」; `+` stands before the stressed vowel, as in the dictionary), so both are written out.
export interface Country {
  id: string;
  en: string;
  ar: string;
  /** other names for it, in English and in Arabic */
  also?: string[];
  /** what its people call themselves, ways separated by |: 「I am Egyptian」 says where somebody is from */
  people?: { en: string; ar: string };
  es: string;
  nl: string;
  /** the name; the words before it after 「ich komme」 and 「es geht」, when they are not 「aus」 and 「nach」 */
  de: string;
  deArticle?: readonly [from: string, to: string];
  /** after 「из」 and after 「в」 */
  ru: readonly [from: string, to: string];
}

const THE_M = ['aus dem', 'in den'] as const;
const THE_F = ['aus der', 'in die'] as const;
const THE_PL = ['aus den', 'in die'] as const;

const c = (id: string, en: string, ar: string, [men, mar]: readonly [string, string], es: string, nl: string, de: string, ru: readonly [string, string], more: Partial<Pick<Country, 'also' | 'deArticle'>> = {}): Country => ({ id, en, ar, people: { en: men, ar: mar }, es, nl, de, ru, ...more });

export const COUNTRIES: readonly Country[] = [
  c('egypt', 'Egypt', 'مصر', ['egyptian', 'مصري|مصرية'], 'Egipto', 'Egypte', 'Ägypten', ['Ег+ипта', 'Ег+ипет']),
  c('morocco', 'Morocco', 'المغرب', ['moroccan', 'مغربي|مغربية'], 'Marruecos', 'Marokko', 'Marokko', ['Мар+окко', 'Мар+окко']),
  c('syria', 'Syria', 'سوريا', ['syrian', 'سوري|سورية'], 'Siria', 'Syrië', 'Syrien', ['С+ирии', 'С+ирию'], { also: ['سورية'] }),
  c('saudi', 'Saudi Arabia', 'السعودية', ['saudi|saudi arabian', 'سعودي|سعودية'], 'Arabia Saudí', 'Saoedi-Arabië', 'Saudi-Arabien', ['Са+удовской Ар+авии', 'Са+удовскую Ар+авию'], { also: ['saudi', 'المملكة العربية السعودية'] }),
  c('turkey', 'Turkey', 'تركيا', ['turkish', 'تركي|تركية'], 'Turquía', 'Turkije', 'Türkei', ['Т+урции', 'Т+урцию'], { also: ['türkiye'], deArticle: THE_F }),
  c('england', 'England', 'إنجلترا', ['english|british', 'إنجليزي|إنجليزية|بريطاني|بريطانية'], 'Inglaterra', 'Engeland', 'England', ['+Англии', '+Англию'], { also: ['uk', 'the uk', 'britain', 'great britain', 'the united kingdom', 'بريطانيا', 'المملكة المتحدة'] }),
  c('usa', 'the United States', 'الولايات المتحدة', ['american', 'أمريكي|أمريكية'], 'Estados Unidos', 'Amerika', 'USA', ['США', 'США'], { also: ['usa', 'america', 'the us', 'the states', 'united states of america', 'أمريكا'], deArticle: THE_PL }),
  c('japan', 'Japan', 'اليابان', ['japanese', 'ياباني|يابانية'], 'Japón', 'Japan', 'Japan', ['Яп+онии', 'Яп+онию']),
  c('jordan', 'Jordan', 'الأردن', ['jordanian', 'أردني|أردنية'], 'Jordania', 'Jordanië', 'Jordanien', ['Иорд+ании', 'Иорд+анию']),
  c('lebanon', 'Lebanon', 'لبنان', ['lebanese', 'لبناني|لبنانية'], 'Líbano', 'Libanon', 'Libanon', ['Лив+ана', 'Лив+ан'], { deArticle: THE_M }),
  c('iraq', 'Iraq', 'العراق', ['iraqi', 'عراقي|عراقية'], 'Irak', 'Irak', 'Irak', ['Ир+ака', 'Ир+ак'], { deArticle: THE_M }),
  c('uae', 'the Emirates', 'الإمارات', ['emirati', 'إماراتي|إماراتية'], 'los Emiratos', 'de Emiraten', 'Emiraten', ['Эмир+атов', 'Эмир+аты'], { also: ['uae', 'the united arab emirates', 'dubai', 'الإمارات العربية المتحدة', 'دبي'], deArticle: THE_PL }),
  c('palestine', 'Palestine', 'فلسطين', ['palestinian', 'فلسطيني|فلسطينية'], 'Palestina', 'Palestina', 'Palästina', ['Палест+ины', 'Палест+ину']),
  c('kuwait', 'Kuwait', 'الكويت', ['kuwaiti', 'كويتي|كويتية'], 'Kuwait', 'Koeweit', 'Kuwait', ['Кув+ейта', 'Кув+ейт']),
  c('qatar', 'Qatar', 'قطر', ['qatari', 'قطري|قطرية'], 'Catar', 'Qatar', 'Katar', ['К+атара', 'К+атар']),
  c('bahrain', 'Bahrain', 'البحرين', ['bahraini', 'بحريني|بحرينية'], 'Baréin', 'Bahrein', 'Bahrain', ['Бахр+ейна', 'Бахр+ейн']),
  c('oman', 'Oman', 'عُمان', ['omani', 'عماني|عمانية'], 'Omán', 'Oman', 'Oman', ['Ом+ана', 'Ом+ан'], { also: ['سلطنة عمان'] }),
  c('yemen', 'Yemen', 'اليمن', ['yemeni', 'يمني|يمنية'], 'Yemen', 'Jemen', 'Jemen', ['Й+емена', 'Й+емен'], { deArticle: THE_M }),
  c('sudan', 'Sudan', 'السودان', ['sudanese', 'سوداني|سودانية'], 'Sudán', 'Soedan', 'Sudan', ['Суд+ана', 'Суд+ан'], { deArticle: THE_M }),
  c('libya', 'Libya', 'ليبيا', ['libyan', 'ليبي|ليبية'], 'Libia', 'Libië', 'Libyen', ['Л+ивии', 'Л+ивию']),
  c('tunisia', 'Tunisia', 'تونس', ['tunisian', 'تونسي|تونسية'], 'Túnez', 'Tunesië', 'Tunesien', ['Тун+иса', 'Тун+ис']),
  c('algeria', 'Algeria', 'الجزائر', ['algerian', 'جزائري|جزائرية'], 'Argelia', 'Algerije', 'Algerien', ['Алж+ира', 'Алж+ир']),
  c('mauritania', 'Mauritania', 'موريتانيا', ['mauritanian', 'موريتاني|موريتانية'], 'Mauritania', 'Mauritanië', 'Mauretanien', ['Маврит+ании', 'Маврит+анию']),
  c('somalia', 'Somalia', 'الصومال', ['somali', 'صومالي|صومالية'], 'Somalia', 'Somalië', 'Somalia', ['Сомал+и', 'Сомал+и']),
  c('iran', 'Iran', 'إيران', ['iranian', 'إيراني|إيرانية'], 'Irán', 'Iran', 'Iran', ['Ир+ана', 'Ир+ан'], { deArticle: THE_M }),
  c('afghanistan', 'Afghanistan', 'أفغانستان', ['afghan', 'أفغاني|أفغانية'], 'Afganistán', 'Afghanistan', 'Afghanistan', ['Афганист+ана', 'Афганист+ан']),
  c('pakistan', 'Pakistan', 'باكستان', ['pakistani', 'باكستاني|باكستانية'], 'Pakistán', 'Pakistan', 'Pakistan', ['Пакист+ана', 'Пакист+ан']),
  c('india', 'India', 'الهند', ['indian', 'هندي|هندية'], 'India', 'India', 'Indien', ['+Индии', '+Индию']),
  c('indonesia', 'Indonesia', 'إندونيسيا', ['indonesian', 'إندونيسي|إندونيسية'], 'Indonesia', 'Indonesië', 'Indonesien', ['Индон+езии', 'Индон+езию']),
  c('malaysia', 'Malaysia', 'ماليزيا', ['malaysian', 'ماليزي|ماليزية'], 'Malasia', 'Maleisië', 'Malaysia', ['Мал+айзии', 'Мал+айзию']),
  c('china', 'China', 'الصين', ['chinese', 'صيني|صينية'], 'China', 'China', 'China', ['Кит+ая', 'Кит+ай']),
  c('korea', 'Korea', 'كوريا', ['korean', 'كوري|كورية'], 'Corea', 'Korea', 'Korea', ['Кор+еи', 'Кор+ею'], { also: ['south korea', 'كوريا الجنوبية'] }),
  c('nigeria', 'Nigeria', 'نيجيريا', ['nigerian', 'نيجيري|نيجيرية'], 'Nigeria', 'Nigeria', 'Nigeria', ['Ниг+ерии', 'Ниг+ерию']),
  c('kenya', 'Kenya', 'كينيا', ['kenyan', 'كيني|كينية'], 'Kenia', 'Kenia', 'Kenia', ['К+ении', 'К+ению']),
  c('ethiopia', 'Ethiopia', 'إثيوبيا', ['ethiopian', 'إثيوبي|إثيوبية'], 'Etiopía', 'Ethiopië', 'Äthiopien', ['Эфи+опии', 'Эфи+опию']),
  c('eritrea', 'Eritrea', 'إريتريا', ['eritrean', 'إريتري|إريترية'], 'Eritrea', 'Eritrea', 'Eritrea', ['Эритр+еи', 'Эритр+ею']),
  c('israel', 'Israel', 'إسرائيل', ['israeli', 'إسرائيلي|إسرائيلية'], 'Israel', 'Israël', 'Israel', ['Изр+аиля', 'Изр+аиль']),
  c('ireland', 'Ireland', 'أيرلندا', ['irish', 'أيرلندي|أيرلندية'], 'Irlanda', 'Ierland', 'Irland', ['Ирл+андии', 'Ирл+андию']),
  c('scotland', 'Scotland', 'اسكتلندا', ['scottish', 'اسكتلندي|اسكتلندية'], 'Escocia', 'Schotland', 'Schottland', ['Шотл+андии', 'Шотл+андию']),
  c('canada', 'Canada', 'كندا', ['canadian', 'كندي|كندية'], 'Canadá', 'Canada', 'Kanada', ['Кан+ады', 'Кан+аду']),
  c('australia', 'Australia', 'أستراليا', ['australian', 'أسترالي|أسترالية'], 'Australia', 'Australië', 'Australien', ['Австр+алии', 'Австр+алию']),
  c('france', 'France', 'فرنسا', ['french', 'فرنسي|فرنسية'], 'Francia', 'Frankrijk', 'Frankreich', ['Фр+анции', 'Фр+анцию']),
  c('spain', 'Spain', 'إسبانيا', ['spanish', 'إسباني|إسبانية'], 'España', 'Spanje', 'Spanien', ['Исп+ании', 'Исп+анию']),
  c('italy', 'Italy', 'إيطاليا', ['italian', 'إيطالي|إيطالية'], 'Italia', 'Italië', 'Italien', ['Ит+алии', 'Ит+алию']),
  c('portugal', 'Portugal', 'البرتغال', ['portuguese', 'برتغالي|برتغالية'], 'Portugal', 'Portugal', 'Portugal', ['Португ+алии', 'Португ+алию']),
  c('germany', 'Germany', 'ألمانيا', ['german', 'ألماني|ألمانية'], 'Alemania', 'Duitsland', 'Deutschland', ['Герм+ании', 'Герм+анию']),
  c('netherlands', 'the Netherlands', 'هولندا', ['dutch', 'هولندي|هولندية'], 'Holanda', 'Nederland', 'Holland', ['Голл+андии', 'Голл+андию'], { also: ['holland'] }),
  c('belgium', 'Belgium', 'بلجيكا', ['belgian', 'بلجيكي|بلجيكية'], 'Bélgica', 'België', 'Belgien', ['Б+ельгии', 'Б+ельгию']),
  c('austria', 'Austria', 'النمسا', ['austrian', 'نمساوي|نمساوية'], 'Austria', 'Oostenrijk', 'Österreich', ['+Австрии', '+Австрию']),
  c('switzerland', 'Switzerland', 'سويسرا', ['swiss', 'سويسري|سويسرية'], 'Suiza', 'Zwitserland', 'Schweiz', ['Швейц+арии', 'Швейц+арию'], { deArticle: THE_F }),
  c('sweden', 'Sweden', 'السويد', ['swedish', 'سويدي|سويدية'], 'Suecia', 'Zweden', 'Schweden', ['Шв+еции', 'Шв+ецию']),
  c('norway', 'Norway', 'النرويج', ['norwegian', 'نرويجي|نرويجية'], 'Noruega', 'Noorwegen', 'Norwegen', ['Норв+егии', 'Норв+егию']),
  c('denmark', 'Denmark', 'الدنمارك', ['danish', 'دنماركي|دنماركية'], 'Dinamarca', 'Denemarken', 'Dänemark', ['Д+ании', 'Д+анию']),
  c('poland', 'Poland', 'بولندا', ['polish', 'بولندي|بولندية'], 'Polonia', 'Polen', 'Polen', ['П+ольши', 'П+ольшу']),
  c('romania', 'Romania', 'رومانيا', ['romanian', 'روماني|رومانية'], 'Rumanía', 'Roemenië', 'Rumänien', ['Рум+ынии', 'Рум+ынию']),
  c('greece', 'Greece', 'اليونان', ['greek', 'يوناني|يونانية'], 'Grecia', 'Griekenland', 'Griechenland', ['Гр+еции', 'Гр+ецию']),
  c('ukraine', 'Ukraine', 'أوكرانيا', ['ukrainian', 'أوكراني|أوكرانية'], 'Ucrania', 'Oekraïne', 'Ukraine', ['Укра+ины', 'Укра+ину'], { deArticle: THE_F }),
  c('russia', 'Russia', 'روسيا', ['russian', 'روسي|روسية'], 'Rusia', 'Rusland', 'Russland', ['Росс+ии', 'Росс+ию']),
  c('brazil', 'Brazil', 'البرازيل', ['brazilian', 'برازيلي|برازيلية'], 'Brasil', 'Brazilië', 'Brasilien', ['Браз+илии', 'Браз+илию']),
  c('mexico', 'Mexico', 'المكسيك', ['mexican', 'مكسيكي|مكسيكية'], 'México', 'Mexico', 'Mexiko', ['М+ексики', 'М+ексику']),
];

/** the dictionary's words for the names it does not have yet: a learner who taps one reads what it is */
export const countryWords = (names: (country: Country) => readonly string[], has: ReadonlySet<string>): Array<{ word: string; en: string; ar: string }> => {
  const seen = new Set(has);
  return COUNTRIES.flatMap((country) =>
    names(country).flatMap((name) => {
      // (the last word of 「los Emiratos」)
      const word = name.split(' ').at(-1)!;
      const key = word.replace(/\+/g, '');
      if (seen.has(key)) return [];
      seen.add(key);
      return [{ word, en: country.en, ar: country.ar }];
    }),
  );
};
