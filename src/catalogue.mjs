// Single source of truth for products, stages and availability.
// Every availability statement must match release evidence.

export const stages = {
  research: { label: 'במחקר', step: 0, text: 'בודקים את הצורך ואת דרכי הפתרון לפני שמחליטים אם לבנות יישום.' },
  planning: { label: 'בתכנון', step: 1, text: 'מתכננים את תהליך העבודה ואת המסכים. היישום עצמו עדיין לא נבנה.' },
  development: { label: 'בפיתוח', step: 2, text: 'אפשר לעבוד עם גרסאות הפיתוח. עדיין אין גרסה ציבורית להורדה.' },
  preview: { label: 'גרסת ניסיון', step: 3, text: 'גרסה ציבורית לבדיקה ולהתנסות. המגבלות מפורטות בעמוד היישום.' },
  stable: { label: 'זמין', step: 4, text: 'גרסה יציבה להורדה ולשימוש שוטף.' },
};

export const stageOrder = ['research', 'planning', 'development', 'preview', 'stable'];

export const platformNames = { windows: 'Windows', macos: 'macOS' };

// state: 'available' | 'preview' | 'testing' | 'planned' | 'unavailable'
// Only 'available' and 'preview' may carry files, and only files that were
// published, approved and verified from a signed-out session:
// { filename, version, architecture, format, channel, url, sizeBytes, checksum,
//   notes, minimumOS?, releasedOn?, signing? }
// Use the first file for the recommended build. Keep alternates in the same
// platform's array. signing is verified, public information (e.g. notarized).
export const platformStates = {
  available: 'זמין להורדה',
  preview: 'גרסת ניסיון',
  testing: 'בבדיקה פנימית',
  planned: 'מתוכנן',
  unavailable: 'לא זמין',
};

function isReleaseUrl(value, type) {
  const paths = {
    download: /^\/[\w.-]+\/[\w.-]+\/releases\/download\/[^/]+\/[^/]+$/,
    tag: /^\/[\w.-]+\/[\w.-]+\/releases\/tag\/[^/]+$/,
  };
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname === 'github.com'
      && !url.username && !url.password && !url.port && !url.search && !url.hash
      && paths[type].test(url.pathname);
  } catch {
    return false;
  }
}

export function validateReleases(catalogue) {
  for (const { slug, platforms } of catalogue) {
    for (const [platform, { state, files = [] }] of Object.entries(platforms)) {
      if ((state === 'available' || state === 'preview') !== (files.length > 0)) {
        throw new Error(`${slug}/${platform}: installer availability does not match the release files`);
      }
      for (const file of files) {
        const fields = ['filename', 'version', 'architecture', 'format', 'channel'];
        if (fields.some(key => typeof file[key] !== 'string' || !file[key].trim())
          || !Number.isSafeInteger(file.sizeBytes) || file.sizeBytes <= 0 || !/^[a-f\d]{64}$/i.test(file.checksum)
          || !isReleaseUrl(file.url, 'download') || !isReleaseUrl(file.notes, 'tag')) {
          throw new Error(`${slug}/${platform}: release metadata or destination is incomplete`);
        }
      }
    }
  }
}

const ktivaShots = {
  dashboard: { file: 'ktiva-dashboard', sizes: [1366, 900], ratio: [1366, 768], alt: 'מסך הפתיחה של כתיבה, עם פרויקטים אחרונים ותבניות למסמך חדש' },
  pageDesign: { file: 'ktiva-page-design', sizes: [1366, 900], ratio: [1366, 768], alt: 'הגדרות העיצוב והתצוגה המקדימה של מסמך חדש' },
  workspace: { file: 'ktiva-complete-workspace', sizes: [1440, 900], ratio: [1440, 900], alt: 'חלון כתיבה עם מקור LaTeX במרכז ותצוגת PDF של דף לימוד על חקירת פונקציות משמאל' },
  math: { file: 'ktiva-math', sizes: [760], ratio: [760, 680], alt: 'עורך הנוסחאות של כתיבה, עם חיפוש וכלים לכתיבת נגזרות ואינטגרלים' },
  matrix: { file: 'ktiva-matrix-editor', sizes: [1440, 900], ratio: [1440, 900], alt: 'עריכת מטריצה בעורך הנוסחאות, מעל מסמך פתוח' },
  example: { file: 'ktiva-example', ext: 'jpg', single: true, ratio: [720, 1019], alt: 'דף לימוד בעברית שהופק בכתיבה, עם גרף של פונקציה, נגזרת ודוגמה פתורה לחישוב שטח', document: 'ktiva-example.pdf' },
};

const platformNotAnnounced = {
  state: 'unavailable',
  note: 'עוד לא פורסמה תוכנית תמיכה למערכת ההפעלה הזו.',
  details: [['גרסה', 'טרם פורסמה'], ['מתקין', 'אין'], ['דרישות מערכת', 'טרם נקבעו']],
};
const unannouncedPlatforms = { windows: platformNotAnnounced, macos: platformNotAnnounced };

export const products = [
  {
    slug: 'ktiva',
    index: '01',
    name: 'כתיבה',
    alias: 'KTIVA',
    category: 'כתיבה ומתמטיקה',
    stage: 'development',
    color: '#1f47f2',
    title: ['כותבים בעברית,', 'עם נוסחאות', ' וגרפים.'],
    lead: 'בכתיבה מכינים סיכומים, חומרי לימוד ועבודות בעברית עם נוסחאות וגרפים. עורכים ב־LaTeX ורואים את ה־PDF לצד הטקסט, במחשב שלכם.',
    card: 'עורך LaTeX למסמכים בעברית, עם כלי נוסחאות ותצוגת PDF לצד המקור.',
    audience: {
      who: 'למי שמכינים סיכומים, חומרי הוראה או עבודות אקדמיות בעברית ומשלבים בהם מתמטיקה.',
      problem: 'כתיבה מימין לשמאל ושילוב נוסחאות דורשים לא פעם הגדרות ידניות ותיקוני עימוד.',
      outcome: 'קובץ PDF שאפשר להגיש או להדפיס, לצד קובצי המקור שאפשר לפתוח ולערוך שוב.',
    },
    hero: ktivaShots.workspace,
    mediaKind: 'screenshot',
    story: [
      { title: 'מתחילים מתבנית', text: 'בוחרים תבנית למסמך חדש או חוזרים לפרויקט קיים. כל פרויקט נשמר בתיקייה במחשב.', media: ktivaShots.dashboard },
      { title: 'קובעים איך ייראה הדף', text: 'בוחרים גופנים, שוליים ומבנה עמוד ומקבלים תצוגה מקדימה לפני תחילת הכתיבה.', media: ktivaShots.pageDesign },
      { title: 'עורכים ורואים את התוצאה', text: 'המקור ותצוגת ה־PDF מופיעים זה לצד זה. מריצים הידור כדי לבדוק איך השינויים נראים על הדף.', media: ktivaShots.workspace },
      { title: 'מוסיפים נוסחה', text: 'בוחרים כלי לפי הצורך, למשל שבר או אינטגרל. אפשר לחפש את הכלים בעברית ובאנגלית.', media: ktivaShots.math },
      { title: 'מייצאים PDF', text: 'בדף הלימוד לדוגמה יש גרף, נגזרת וחישוב שטח בעזרת אינטגרל. מייצאים את התוצאה ל־PDF ושומרים את המקור לעריכה נוספת.', media: ktivaShots.example },
    ],
    platforms: {
      windows: { state: 'testing', note: 'יש מתקין לבדיקה פנימית. מתקין לציבור עדיין לא פורסם.', details: [['גרסה', 'טרם פורסמה'], ['מתקין', 'בבדיקה פנימית'], ['דרישות מערכת', 'יפורסמו עם הגרסה הציבורית']] },
      macos: { state: 'unavailable', note: 'טרם פורסמה חבילת התקנה ל־macOS.', details: [['גרסה', 'טרם פורסמה'], ['מתקין', 'אין'], ['דרישות מערכת', 'טרם נקבעו']] },
    },
  },
  {
    slug: 'tevuna',
    index: '02',
    name: 'תבונה',
    alias: 'TEVUNA',
    category: 'הוראה והערכה',
    stage: 'planning',
    color: '#07804f',
    title: ['מבחנים ודפי עבודה,', 'מהשאלות', ' שכבר כתבתם.'],
    lead: 'תבונה מתוכננת לעזור למורים ולמורות לשמור שאלות, למצוא אותן שוב ולהרכיב מבחנים להדפסה, עם מפתח תשובות נפרד לכל נוסח.',
    card: 'כלי מתוכנן למאגר שאלות, להרכבת מבחנים ולהפקת מפתחות תשובות.',
    audience: {
      who: 'למורים ולמורות שמכינים מבחנים ודפי עבודה ורוצים להשתמש שוב בשאלות שכבר כתבו.',
      problem: 'שאלות נשמרות בקבצים שונים, וכל תיקון צריך להופיע גם בנוסחי המבחן וגם במפתחות התשובות.',
      outcome: 'התוצאה המתוכננת היא מבחן בגודל A4 ומפתח תשובות תואם לכל נוסח.',
    },
    mediaKind: 'sketch',
    story: [
      { title: 'מוצאים שאלה מהמאגר', text: 'המאגר המתוכנן ישמור שאלות ממבחנים קודמים ויאפשר לחפש אותן לפי מילים מהשאלה.', sketch: 'tevuna-bank' },
      { title: 'עורכים על גבי הדף', text: 'התכנון הוא לאפשר עריכה חזותית של השאלה ותצוגה של העימוד לפני ההדפסה.', sketch: 'tevuna-edit' },
      { title: 'בודקים מה מושפע מתיקון', text: 'כששאלה תתוקן, היישום אמור להראות באילו מבחנים ובאילו מפתחות היא מופיעה.', sketch: 'tevuna-impact' },
      { title: 'מכינים את קובצי ההדפסה', text: 'לכל נוסח יופקו שני קובצי PDF נפרדים: מבחן לתלמידים ומפתח תשובות למורה.', sketch: 'tevuna-print' },
    ],
    platforms: {
      windows: { state: 'planned', note: 'הגרסה הראשונה מתוכננת ל־Windows ולעבודה גם בלי אינטרנט.', details: [['גרסה', 'טרם נבנתה'], ['מתקין', 'אין'], ['דרישות מערכת', 'טרם נקבעו']] },
      macos: { state: 'unavailable', note: 'לא נקבעה גרסה ל־macOS.', details: [['גרסה', 'טרם נקבעה'], ['מתקין', 'אין'], ['דרישות מערכת', 'טרם נקבעו']] },
    },
  },
  {
    slug: 'asufa',
    index: '03',
    name: 'אסופה',
    alias: 'ASUFA',
    category: 'כלכלת הבית',
    stage: 'research',
    color: '#e9761b',
    title: ['מה שולם,', 'ומה עוד', ' ירד מהחשבון?'],
    lead: 'אסופה היא מחקר על דרך פשוטה לסכם הוצאות ותשלומים קרובים מתוך הקבצים שכבר הורדתם מהבנק ומחברת האשראי.',
    card: 'מחקר על סיכום הוצאות ותשלומים בתקציב הביתי.',
    audience: {
      who: 'למי שמנהלים תקציב ביתי, לבד או בזוג.',
      problem: 'המידע מפוזר בין הבנק לכרטיסי האשראי, וקל לפספס חיובים עתידיים על קניות בתשלומים.',
      outcome: 'המחקר בוחן סיכום מקומי של מה שכבר שולם, מה עוד צפוי לרדת ואיזה מידע חסר.',
    },
    mediaKind: 'sketch',
    story: [
      { title: 'מרכזים את קובצי החשבון', text: 'המחקר בוחן איך לקרוא קובצי בנק ואשראי שהורדו מראש, כשהנתונים נשארים במחשב.', sketch: 'asufa-files' },
      { title: 'מפרידים בין קנייה לחיוב', text: 'בקנייה בתשלומים, מועד הקנייה ומועדי החיוב שונים. בודקים איך להראות בבירור מה שולם ומה נותר.', sketch: 'asufa-installments' },
      { title: 'רואים גם מה חסר', text: 'הסיכום שנבחן מציג הוצאות ותשלומים קרובים, ומסמן אילו נתונים עדיין חסרים.', sketch: 'asufa-summary' },
    ],
    platforms: {
      windows: { state: 'unavailable', note: 'המחקר מתמקד בעבודה ב־Windows. טרם הוחלט אם יפותח יישום להפצה.', details: [['גרסה', 'אין'], ['מתקין', 'אין'], ['דרישות מערכת', 'טרם נקבעו']] },
      macos: { state: 'unavailable', note: 'לא נקבעה גרסה ל־macOS.', details: [['גרסה', 'אין'], ['מתקין', 'אין'], ['דרישות מערכת', 'טרם נקבעו']] },
    },
  },
  {
    slug: 'meida',
    index: '04',
    name: 'מידע',
    alias: 'MEIDA',
    category: 'עיבוד נתונים ואוטומציה',
    stage: 'planning',
    color: '#7806aa',
    title: ['מנתונים גולמיים', 'למידע שימושי', '.'],
    lead: 'מידע היא סביבת עבודה מתוכננת לעיבוד קובצי Excel ו־CSV. תוכלו לנקות ולאחד טבלאות, להשוות בין קבצים ולשמור את שלבי העבודה כדי להפעיל אותם שוב על הנתונים הבאים, בלי לכתוב קוד.',
    card: 'כלי מתוכנן לניקוי קובצי Excel ו־CSV, להשוואת נתונים ולאוטומציה של משימות שחוזרות על עצמן.',
    audience: {
      who: 'לחוקרות ולחוקרים, לסטודנטים, לעצמאים, לאנליסטים ולצוותי מינהל ועסקים קטנים שעובדים עם טבלאות.',
      problem: 'כשאותם דוחות מגיעים שוב בקבצים נפרדים, צריך לחבר אותם, לתקן ערכים ולוודא שהנתונים תואמים. עבודה ידנית מקשה לחזור על אותם צעדים באופן עקבי.',
      outcome: 'התכנון הוא להפיק טבלה בדוקה בקובץ רגיל ולשמור בנפרד את שלבי העיבוד, לשימוש חוזר בקבצים דומים.',
    },
    mediaKind: 'icon',
    story: [
      { title: 'מייבאים ומשווים קבצים', text: 'אפשר יהיה לייבא כמה קובצי Excel ו־CSV, לאחד טבלאות ולהשוות רשומות בין מקורות. היישום יצביע על כפילויות, ערכים חסרים ונתונים סותרים.' },
      { title: 'שומרים את שלבי העיבוד', text: 'אפשר יהיה לבנות תהליך חזותי בלי תכנות: לסנן ולמיין שורות, לתקן ערכים, לשנות את מבנה הטבלה ולשמור את השלבים להפעלה חוזרת.' },
      { title: 'בודקים ומייצאים', text: 'בתצוגה המקדימה אפשר יהיה לבדוק מה השתנה ולוודא שהתוצאה תקינה לפני הייצוא לפורמטים מקובלים. העיבוד מיועד להתבצע במחשב שלכם.' },
    ],
    platforms: unannouncedPlatforms,
  },
  {
    slug: 'amira',
    index: '05',
    name: 'אמירה',
    alias: 'AMIRA',
    category: 'הכתבה קולית בעברית',
    stage: 'planning',
    iconVariant: 'red',
    color: '#C92338',
    title: ['פשוט לדבר,', 'במקום להקליד', '.'],
    lead: 'אמירה נועדה להפוך דיבור בעברית לטקסט בזמן אמת. אחרי הפעלה בקיצור מקלדת, תוכלו לדבר ולראות את המילים מופיעות ישירות במסמך, במייל או בהודעה שבהם אתם כותבים.',
    card: 'הכתבה מתוכננת בעברית בזמן אמת, ישירות בשדה הטקסט הפעיל.',
    audience: {
      who: 'למי שכותבים בעברית מדי יום, ובהם סטודנטים, חוקרים, אנשי מקצוע ואנשים שהקלדה ממושכת מקשה עליהם.',
      problem: 'גם כשהמשפט כבר בראש, הכתיבה במקלדת יכולה לעכב. מעבר לכלי נפרד והדבקה בכל פעם מפריעים לקצב העבודה.',
      outcome: 'המטרה היא להכתיב טקסט שנכנס ישירות ליישום הפעיל, עם פיסוק ותיקונים שאפשר לבדוק ולערוך במקום.',
    },
    roadmapNote: 'אמירה נמצאת בעדיפות גבוהה להמשך הפיתוח. מייסד ArkLoom התחייב לפתח אותה גם לשימושו האישי. היא עדיין בתכנון.',
    mediaKind: 'icon',
    story: [
      { title: 'מפעילים הכתבה מכל יישום', text: 'קיצור מקלדת שתבחרו יפעיל את ההכתבה. אמירה תזהה דיבור בעברית ותכניס את הטקסט לשדה הפעיל, בלי לעבור לחלון אחר.' },
      { title: 'שומרים על קצב הדיבור', text: 'פיסוק אוטומטי ותיקונים לפי ההקשר נועדו לשפר את הקריאות. מילון אישי יעזור לזהות שמות ומונחים מקצועיים, כולל מונחים באנגלית שמשתלבים במשפט בעברית.' },
      { title: 'הקול נשאר במחשב', text: 'עיבוד הדיבור מתוכנן להתבצע במחשב, בלי צורך בחשבון, במנוי או בשירות ענן.' },
    ],
    platforms: unannouncedPlatforms,
  },
  {
    slug: 'tamlil',
    index: '06',
    name: 'תמליל',
    alias: 'TAMLIL',
    category: 'תמלול הקלטות בעברית',
    stage: 'planning',
    iconVariant: 'gold',
    color: '#E8C318',
    title: ['מהקלטה ארוכה', 'לתמליל עברי שלם', '.'],
    lead: 'תמליל נועדה להפוך קובצי אודיו בעברית למסמכים כתובים שקוראים ועורכים בנוחות. היא מיועדת להקלטות קיימות, כולל הרצאות, ראיונות ופגישות ארוכות.',
    card: 'כלי מתוכנן לתמלול הקלטות בעברית, גם ארוכות, למסמך רציף שאפשר לערוך.',
    audience: {
      who: 'לסטודנטים, מרצים, חוקרים, עיתונאים, אנשי חינוך ואנשים שעובדים עם הקלטות בעברית.',
      problem: 'בהקלטות ארוכות קשה למצוא קטע מסוים או לחזור על ניסוח מדויק. תמלול במקטעים עלול לשבש את ההקשר או לחזור על משפט בגבול בין מקטעים.',
      outcome: 'המטרה היא לקבל תמליל עברי רציף, מפוסק ומחולק לפסקאות, ששומר על מה שנאמר בהקלטה ואפשר לייצא למסמך.',
    },
    mediaKind: 'icon',
    story: [
      { title: 'בוחרים הקלטה בעברית', text: 'הגרסה הראשונה מיועדת להקלטות בעברית בלבד, כמו הרצאות, ראיונות ופגישות. אורך ההקלטה שאפשר יהיה לעבד תלוי במשאבי המחשב, בלי מגבלת אורך שרירותית של היישום.' },
      { title: 'מחברים את המקטעים לתמליל רציף', text: 'תמליל תחלק הקלטות ארוכות למקטעים ותשמור על ההקשר ביניהם. החיבור נועד למנוע כפילויות והשמטות בגבולות. התכנון כולל חיווי התקדמות ומאפשר להמשיך אחרי הפסקה.' },
      { title: 'מתקנים ומייצאים בלי לשנות את הנאמר', text: 'מודל מקומי נועד לתקן טעויות תמלול לפי ההקשר ולשפר את הפיסוק והחלוקה לפסקאות. התמליל המיוצא ישקף את הנאמר במלואו, בלי להוסיף תוכן, לסכם או לשנות משמעות.' },
    ],
    platforms: unannouncedPlatforms,
  },
];

export const principles = [
  { icon: 'he', title: 'עברית תחילה', text: 'מתכננים מראש כתיבה מימין לשמאל, שילוב אנגלית ומספרים, וטקסט עברי שאפשר לחפש ולהעתיק.' },
  { icon: 'folder', title: 'הקבצים שלכם, במחשב שלכם', text: 'העבודה נשמרת בקבצים רגילים, שאפשר לגבות ולהמשיך לעבוד איתם גם בתוכנות אחרות.' },
  { icon: 'offline', title: 'עבודה בלי אינטרנט', text: 'היישומים מיועדים לעבוד במחשב גם בלי חיבור לרשת, חשבון או מנוי.' },
  { icon: 'free', title: 'חינם לכולם', text: 'כל יכולות היישומים, כולל ייצוא, יהיו זמינות בחינם לכולם.' },
  { icon: 'code', title: 'קוד פתוח', text: 'הקוד יתפרסם כדי שכל מי שרוצה יוכל לבדוק איך היישום עובד, להציע תיקונים ולפתח אותו הלאה.' },
  { icon: 'calm', title: 'ממשק ממוקד', text: 'המסך מתמקד במשימה שלפניכם. עזרה זמינה כשצריך, בלי פרסומות או הדרכות כפויות.' },
];
