// UI strings for the links to the website's policy pages (docs/LEGAL.md): on the first screen, in Settings and beside the Goen packs.
// Keys are prefixed 'legal.'; every key has English and Arabic, and the Arabic never guesses the player's gender (GAME_DESIGN §8.5).

export const en = {
  'legal.label': 'Policies',
  'legal.contact': 'Contact',
  'legal.refunds': 'Refunds',
  'legal.terms': 'Terms',
  'legal.privacy': 'Privacy',
};

export const ar: Record<keyof typeof en, string> = {
  'legal.label': 'السياسات',
  'legal.contact': 'التواصل',
  'legal.refunds': 'الاسترداد',
  'legal.terms': 'الشروط',
  'legal.privacy': 'الخصوصية',
};
