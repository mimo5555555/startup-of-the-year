// UI strings of the festival (Chapter 7, Release 2 wave C2, the app side): the speech rehearsal in Prepare and the capstone's debrief note. The
// content agent's `story-c2.ts` holds the Real-mode and one-time Guided labels. Every key needs an English and an Arabic string ('fest.').

export const en = {
  'fest.rehearsalSub': 'Listen, then say or type each line. Each line you get right is ticked. Nothing you say is recorded.',
  'fest.check': 'Check',
  'fest.lineOk': 'Well said!',
  'fest.lineAgain': 'Not quite. Listen and try again.',
  'fest.ticks': '{n} of {total} lines ready',
  'fest.goStage': 'Go on stage',
  'fest.guidedNote': 'You have not used Real mode yet, so this one time the speech may use chips. Chip lines count half.',
  'fest.own': 'Your own lines: {n} of {need}',
  'fest.ownDone': 'All {need} lines in your own words!',
  'fest.kingyo': 'Goldfish scooping (kingyo-sukui): a festival game to watch. The food is at the other stalls.',
} as const;

export const ar: Record<keyof typeof en, string> = {
  'fest.rehearsalSub': 'الاستماع أولًا، ثم قول كل جملة أو كتابتها. تُوضع علامة على كل جملة صحيحة. ولا يُسجَّل شيء مما يُقال.',
  'fest.check': 'التحقّق',
  'fest.lineOk': 'أحسنت!',
  'fest.lineAgain': 'ليس تمامًا. يمكن الاستماع والمحاولة مجددًا.',
  'fest.ticks': '{n} من {total} جمل جاهزة',
  'fest.goStage': 'الصعود إلى المنصة',
  'fest.guidedNote': 'لم يُستخدم الوضع الحقيقي بعد، لذا يمكن استخدام الاقتراحات في كلمتك هذه المرة فقط. جمل الاقتراحات تُحتسب بالنصف.',
  'fest.own': 'جملك أنت: {n} من {need}',
  'fest.ownDone': 'الجمل الـ{need} كلها بكلماتك!',
  'fest.kingyo': 'صيد السمك الذهبي (كينغيو-سوكوي): لعبة من ألعاب المهرجان للمشاهدة. الطعام في البسطات الأخرى.',
};
