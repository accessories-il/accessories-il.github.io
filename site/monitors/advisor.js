// עזרה בבחירת מסך: הלקוח כותב מה הוא צריך, והאתר מתאים מסכים לפי המפרט.
// הכול קורה בדפדפן: הטקסט לא נשלח ולא נשמר. כל נימוק נלקח מנתוני המוצר בלבד.
(function (root) {
  "use strict";

  // ---------- מה יש לכל מסך ----------
  function facts(p, x) {
    const text = x ? [x.intro, ...(x.highlights || []), ...(x.specs || []).map((s) => `${s.label}: ${s.value}`)].join(" | ") : "";
    const has = (f) => (p.features || []).includes(f);
    const spec = (l) => (x?.specs || []).find((s) => s.label === l)?.value || "";
    const watt = +((text.match(/טעינת [^|]*?(\d{2,3})W/) || [])[1] || 0);
    const videoUsbC = p.ports.includes("USB-C") || p.ports.includes("Thunderbolt");
    const known = !!x?.model; // נתונים שאומתו מול Dell; אחרת - טבלת הספק
    return {
      size: p.size, hz: p.hz || 60, inStock: !!p.inStock, onRequest: p.onRequest === true, category: p.category, ports: p.ports,
      width: +((p.resolution || "").match(/(\d{4})×/) || [])[1] || 1920,
      height: +((p.resolution || "").match(/×(\d{4})/) || [])[1] || 1080,
      model: (p.name.match(/\b(?:SE|AW|E|P|S|U|G)\d{4}[A-Z]{0,4}\b/) || [""])[0],
      watt: videoUsbC && !/מסך נייד/.test(text) ? watt : 0,
      portable: has("מסך נייד"), touch: has("מסך מגע"), curved: has("מסך קעור") || /קעור/.test(text),
      camera: has("מצלמה מובנית"), speakers: known ? /רמקול/.test(text) : has("רמקולים מובנים"),
      tall: has("גובה מתכוונן"), pivot: has("סיבוב לאורך"), oled: p.panel === "OLED",
      kvm: /KVM/.test(text), eyes: parseInt(spec("דירוג נוחות לעיניים"), 10) || 0,
      srgb: Math.max(0, ...[...text.matchAll(/([\d.]+)% sRGB/g)].map((m) => +m[1])),
      color: Math.max(0, ...[...text.matchAll(/([\d.]+)% DCI-P3/g)].map((m) => +m[1])),
      daisy: x?.daisy === true, // חיבור DisplayPort Out למסך נוסף, לפי Dell
      huddle: /huddle/i.test(p.name),
    };
  }

  // ---------- הבנת הטקסט ----------
  const N = "(?:^|[^א-ת])[ולבהמשכ]{0,3}"; // תחילת מילה, עם אותיות שימוש
  const W = (s) => new RegExp(N + "(?:" + s + ")", "i");
  const NEG = /(?:לא|בלי|ללא|אין צורך ב|לא צריך|לא צריכה|לא חייב)\s*(?:את\s+)?(?:ה|ל|ב)?$/;

  const WORDS = {
    gaming: W("גיימ|גמינג|משחקים|משחקי מחשב|למשחק|משחק|פלייסטיישן|פלייסטישן|סוני 5|אקסבוקס|קונסול|פורטנייט|gaming|gamer|ps ?[45]|playstation|xbox|fortnite|fps"),
    // משחקים מהירים: קצב רענון חשוב יותר. משחקי עלילה וסימולטורים: איכות תמונה חשובה יותר
    esports: W("תחרותי|יריות|פורטנייט|וולורנט|ולורנט|קאונטר|אייפקס|אוברווטש|קול אוף דיוטי|fortnite|valorant|counter|cs ?2|cs:?go|apex|overwatch|call of duty|esports|fps"),
    story: W("עלילה|סימולטור|מירוצי|מרוצי|נהיגה|טיסה|עולם פתוח|rpg|simulator"),
    print: W("דפוס|צבעים מדויקים|דיוק צבע|נאמנות צבע|כיול|הדפסה"),
    cad: W("אדריכל|אוטוקאד|שרטוט|תלת ?מי?מד|סקצ'אפ|רוויט|סולידוורקס|autocad|cad|revit|solidworks|sketchup|blender|בלנדר|3d"),
    office: W("עבוד|עובדים|משרד|אקסל|גיליונ|וורד|מסמכ|חשבונ|הנה\"?ח|מייל|פקיד|עסק|crm|excel|office|word"),
    code: W("תכנות|מתכנת|מפתח תוכנה|מפתחת תוכנה|פיתוח|קוד(?![א-ת])|הייטק|developer|coding"),
    design: W("גרפי|עיצוב|מעצב|פוטושופ|צילומ|צלמ(?!ה)|צלם|עריכ|עיבוד תמונ|עיבוד של תמונ|תמונות|פוטו(?![א-ת])|ריטוש|אדריכל|איור|אילוסטרייטור|פרימייר|פיגמה|אינדיזיין|לייטרום|דה וינצ'י|אפטר אפקטס|photoshop|premiere|figma|indesign|illustrator|lightroom|davinci|after effects|canva|קנבה"),
    multi: W("מסכים מרובים|ריבוי מסכים|מולטי ?מסכים|(?:שני|2|שלושה|3|ארבעה|4|כמה|מספר|זוג) ?מסכים|מסך נוסף|מסך שני|עוד מסך|dual|multi ?monitor|daisy"),
    student: W("סטודנט|תלמיד|לימוד|ללמוד|לומד|תיכון|אוניברסיט|מכללה|בית ספר|student"),
    home: W("בית|ילד|נכד|סרט|סדרות|נטפליקס|גליש|יוטיוב|netflix|youtube"),
    calls: W("זום|טימס|שיחות וידאו|שיחות וידיאו|שיחת וידאו|ועיד|פגישות|וובינר|zoom|teams|מצלמ|webcam"),
    room: W("חדר ישיבות|חדרי ישיבות|ישיבות|חדר דיונים"),
    windows: W("כמה חלונות|הרבה חלונות|שני חלונות|2 חלונות|מסחר|בורסה|טריידינג|גרפים|במקום שני מסכים|במקום 2 מסכים|trading"),
    laptop: W("מחשב נייד|המחשב הנייד|מחשב הנייד|לפטופ|נייד שלי|לנייד|מקבוק|macbook|laptop"),
    console: W("פלייסטיישן|פלייסטישן|סוני 5|אקסבוקס|קונסול|ps ?[45]|playstation|xbox"),
    cable: W("כבל אחד|usb[ -]?c|type[ -]?c|טייפ ?סי|יו אס בי סי|תחנת עגינה|עגינה|thunderbolt|ת'אנדרבולט|ת׳אנדרבולט"),
    portable: W("מסך נייד|מסך קטן ונייד|נסיעות|לנסיע|לקחת איתי|בתיק|portable"),
    touch: W("מסך מגע|טאץ|במגע|עם מגע|touch"),
    curved: W("קעור|מעוקל|curved"),
    wide: W("רחב|אולטרה|אולטרא|ultra ?wide|אולטרהווייד"),
    speakers: W("רמקול|סאונד|שמע"),
    tall: W("גובה|מתכוונן|מתכווננ|ארגונומ|צוואר|כאבי גב|לגב"),
    pivot: W("לאורך|אנכי|סיבוב|מסתובב|pivot"),
    eyes: W("עיניים|עינים|בעיניים|לעין|אור כחול"),
    kvm: W("שני מחשבים|2 מחשבים|כמה מחשבים|kvm"),
    oled: W("oled|אולד"),
    net: W("כבל רשת|רשת קווית|חיבור רשת|rj ?45|ethernet"),
    old: W("vga|מחשב ישן|מחשב ותיק"),
    hdmi: W("hdmi"),
    dp: W("display ?port|דיספליי ?פורט"),
    now: W("במלאי|דחוף|מיידי|מידי|כמה שיותר מהר|זמין עכשיו"),
    cheap: W("זול|לא יקר|תקציב|חסכוני|משתלם|פשוט|בסיסי|cheap"),
    big: W("גדול|ענק"), small: W("קטן|קטנה|מעט מקום|שולחן קטן"),
    sharp: W("חדות|חדה|חד(?![א-ת])|רזולוציה גבוהה|איכות תמונה"),
    other: W("עכבר|מקלדת|אוזניות|מטען|תיק למחשב|מדפסת"),
  };

  function parse(raw) {
    const t = " " + String(raw || "").toLowerCase().replace(/[\u0591-\u05c7\u200e\u200f]/g, "").replace(/[״“”]/g, '"').replace(/[׳’`]/g, "'").replace(/\s+/g, " ") + " ";
    const q = { text: String(raw || "").trim(), use: {}, want: {}, no: {} };
    for (const [k, re] of Object.entries(WORDS)) {
      const m = t.match(re);
      if (!m) continue;
      const at = m.index + m[0].length;
      const head = t.slice(0, m.index + (m[0].match(/^[^א-תa-z0-9]?/i)[0].length)).trimEnd();
      if (NEG.test(head) || NEG.test(t.slice(Math.max(0, m.index - 14), m.index + 1).trimEnd())) { q.no[k] = true; continue; }
      q.want[k] = at;
    }
    // "מסך נייד" הוא מסך; "מחשב נייד" הוא מחשב
    if (q.want.portable && /מחשב נייד|לפטופ/.test(t) && !/מסך נייד|נסיעות|לנסיע|בתיק|לקחת/.test(t)) delete q.want.portable;
    if (q.want.calls && /עריכ[א-ת]* (?:של )?ו?ויד/.test(t) && !/שיחות|זום|טימס|מצלמ|פגישות|zoom|teams/.test(t)) delete q.want.calls;
    if (q.want.esports || q.want.story) q.want.gaming = q.want.gaming || 1;
    if (q.want.print || q.want.cad) q.want.design = q.want.design || 1;
    // "משחקים עם גרפיקה יפה" זה משחקים, לא עבודה גרפית
    if (q.want.gaming && q.want.design && !q.want.print && !q.want.cad && /(?:עם|ב)\s*גרפיקה|גרפיקה (?:יפה|מטורפת|גבוהה|טובה|מדהימה|חזקה|מושלמת)/.test(t) && !/עיצוב|מעצב|גרפיקאי|פוטושופ|עריכ/.test(t)) { delete q.want.design; q.want.story = q.want.story || 1; }
    if (q.want.multi && (/במקום (?:שני|2|כמה|שלושה) מסכים/.test(t) || (/עובדים/.test(t) && !/לכל/.test(t)))) delete q.want.multi;
    for (const k of ["multi", "student", "gaming", "office", "code", "design", "home", "calls", "room", "windows"]) if (q.want[k]) q.use[k] = true;

    const model = t.match(/\b(se|aw|e|p|s|u|g)[ -]?(\d{4}[a-z]{0,4})\b/i);
    if (model) q.model = (model[1] + model[2]).toUpperCase();

    // מספרים: קודם מוציאים תקציב, קצב רענון, רזולוציה ודגם, ומה שנשאר הוא גודל
    let s = t.replace(/\b(?:se|aw|e|p|s|u|g)[ -]?\d{4}[a-z]{0,4}\b/gi, " ");
    const money = s.match(/(\d{1,3}(?:,\d{3})+|\d{3,6})\s*(?:ש"ח|שח|₪|שקל|nis)/) || s.match(/₪\s*(\d[\d,]*)/) || s.match(/(?:תקציב|מחיר)[^\d]{0,14}(\d[\d,]{2,})/);
    if (money) { q.money = +money[1].replace(/,/g, ""); s = s.replace(money[0], " "); }
    if (/\bמחיר|עולה|עלות/.test(s)) q.price = true;
    const hz = s.match(/(\d{2,3})\s*(?:hz|הרץ|הרצ)/);
    if (hz) { q.hz = +hz[1]; s = s.replace(hz[0], " "); }
    if (/(?:^|\D)4\s*k|2160|uhd/.test(s)) q.res = 2160;
    else if (/qhd|(?:^|\D)2\s*k|1440/.test(s)) q.res = 1440;
    else if (/full ?hd|fhd|1080|פול אייץ/.test(s)) q.res = 1080;
    s = s.replace(/\d\s*k\b|2160|1440|1080|3840|2560|1920/g, " ");
    const qty = s.match(/(\d{1,3})\s*(?:מסכים|יחידות|יח')/);
    if (qty && +qty[1] > 1) { q.qty = +qty[1]; s = s.replace(qty[0], " "); }
    const ok = (n) => n >= 13 && n <= 55;
    const range = s.match(/(\d{2})(?:\.\d)?\s*(?:-|–|עד|או)\s*(\d{2})(?!\d)/);
    if (range && ok(+range[1]) && ok(+range[2])) q.size = [Math.min(+range[1], +range[2]), Math.max(+range[1], +range[2])];
    else {
      const one = [...s.matchAll(/(?:^|[^\d.])(\d{2})(?:\.\d)?(?!\d)/g)].map((m) => ({ n: +m[1], at: m.index, end: s.slice(m.index + m[0].length, m.index + m[0].length + 10) })).filter((m) => ok(m.n) && !/(?:^|\s)(?:בן|בת|גיל|לפני|בעוד)\s*$/.test(s.slice(Math.max(0, m.at - 6), m.at + 1)) && !/^\s*(?:שנ|איש|עובד|אחוז|%|ימ|w\b|ואט)/.test(m.end))[0];
      if (one) {
        const before = s.slice(Math.max(0, one.at - 12), one.at + 1);
        q.size = /(?:לפחות|מעל|מינימום)\s*(?:ל|מ)?-?\s*$/.test(before) || /^\s*(?:אינ[א-ת']*|")?\s*(?:ומעלה|לפחות|או יותר)/.test(s.slice(one.at).replace(/^\D*\d{2}(?:\.\d)?/, "")) ? [one.n, 60]
          : /(?:עד|מקסימום|פחות מ)\s*-?\s*$/.test(before) ? [20, one.n] : [one.n, one.n];
      }
    }
    q.understood = !!(q.model || q.size || q.hz || q.res || Object.keys(q.want).some((k) => !["other", "now", "cheap"].includes(k)));
    return q;
  }

  // ---------- דרישות: label למה שהבנו, test לבדיקה, why לנימוק (רק עובדה מהמפרט) ----------
  const inch = (n) => `${n} אינץ'`;
  function criteria(q) {
    const c = [], add = (label, test, why, miss) => c.push({ label, test, why, miss });
    if (q.size) {
      const [a, b] = q.size;
      const near = a === b ? (f) => Math.abs(f.size - a) <= (a < 30 ? 0 : 2) || (a === 23 && f.size === 24) || (a === 21 && f.size === 22) || (a === 28 && f.size === 27) : (f) => f.size >= a && f.size <= b;
      add(a === b ? inch(a) : b === 60 ? `${inch(a)} ומעלה` : a === 20 ? `עד ${inch(b)}` : `${a}–${inch(b)}`, near, () => "", (f) => `הגודל ${inch(f.size)}`);
    }
    if (q.want.touch) add("מסך מגע", (f) => f.touch, () => "מסך מגע", () => "אין מסך מגע");
    if (q.want.portable) add("מסך נייד", (f) => f.portable, () => "מסך נייד", () => "לא מסך נייד");
    if (q.use.room) add("לחדר ישיבות", (f) => f.huddle, () => "מיועד לחדרי ישיבות, עם מצלמה ורמקולים", () => "לא מיועד לחדר ישיבות");
    else if (q.use.calls) add("שיחות וידאו", (f) => f.camera, (f) => `מצלמה מובנית${f.speakers ? " ורמקולים" : ""} לשיחות`, () => "אין מצלמה");
    if (q.want.cable) add("חיבור למחשב נייד בכבל אחד", (f) => f.watt >= 60, (f) => `כבל אחד לתמונה ולטעינה, עד ${f.watt}W`, () => "בלי טעינה בכבל אחד");
    if (q.want.console) add("קונסולה", (f) => f.ports.includes("HDMI") && f.hz >= 120, (f) => `HDMI וקצב רענון ${f.hz}Hz`, () => "אין HDMI עם 120Hz");
    if (q.want.kvm) add("כמה מחשבים", (f) => f.kvm, () => "מקלדת ועכבר אחד לכמה מחשבים (KVM)", () => "אין KVM");
    if (q.want.curved) add("מסך קעור", (f) => f.curved, () => "מסך קעור", () => "לא קעור");
    if (q.want.wide) add("מסך רחב", (f) => f.width / f.height > 2, (f) => `מסך רחב במיוחד (${f.width}×${f.height})`, () => "לא מסך רחב");
    if (q.want.oled) add("OLED", (f) => f.oled, () => "פאנל OLED", () => "לא OLED");
    if (q.want.speakers) add("רמקולים", (f) => f.speakers, () => "רמקולים מובנים", () => "אין רמקולים");
    if (q.no.speakers) add("בלי רמקולים", (f) => !f.speakers, () => "", () => "יש רמקולים");
    if (q.no.curved) add("לא קעור", (f) => !f.curved, () => "", () => "קעור");
    if (q.want.pivot) add("סיבוב לאורך", (f) => f.pivot, () => "אפשר לסובב לאורך", () => "לא מסתובב לאורך");
    if (q.want.tall) add("גובה מתכוונן", (f) => f.tall, () => "גובה מתכוונן", () => "הגובה לא מתכוונן");
    if (q.want.net) add("חיבור רשת", (f) => f.ports.includes("רשת"), () => "חיבור רשת קווית", () => "אין חיבור רשת");
    if (q.want.old) add("חיבור VGA", (f) => f.ports.includes("VGA"), () => "חיבור VGA למחשב ישן", () => "אין VGA");
    if (q.want.hdmi) add("HDMI", (f) => f.ports.includes("HDMI"), () => "חיבור HDMI", () => "אין HDMI");
    if (q.want.dp) add("DisplayPort", (f) => f.ports.includes("DisplayPort"), () => "חיבור DisplayPort", () => "אין DisplayPort");
    if (q.res) add({ 2160: "4K", 1440: "QHD", 1080: "Full HD" }[q.res], (f) => (q.res === 1080 ? f.width === 1920 : q.res === 2160 ? f.width === 3840 : f.height === 1440), () => "", (f) => `הרזולוציה ${f.width}×${f.height}`);
    if (q.hz) add(`${q.hz}Hz`, (f) => f.hz >= q.hz, (f) => `קצב רענון ${f.hz}Hz`, (f) => `קצב הרענון ${f.hz}Hz`);
    if (q.want.eyes) add("נוחות לעיניים", (f) => f.eyes >= 4, (f) => `דירוג נוחות לעיניים: ${f.eyes} כוכבים`, () => "בלי דירוג גבוה לנוחות לעיניים");
    if (q.use.gaming && !q.want.console) add("משחקים", (f) => f.hz >= 144 || f.category === "gaming", (f) => `קצב רענון ${f.hz}Hz${q.want.esports ? ", חשוב במשחקים מהירים" : " למשחקים"}`, (f) => `קצב הרענון ${f.hz}Hz`);
    if (q.want.now) add("זמין עכשיו", (f) => f.inStock, () => "", (f) => f.onRequest ? "זמינות בבדיקה" : "מלאי בדרך");
    return c;
  }

  // העדפות רכות: מה מתאים יותר לשימוש, כשהלקוח לא ביקש במפורש
  function taste(q, f) {
    let s = f.inStock ? 14 : f.onRequest ? -12 : 0;
    const why = [], u = q.use, px = f.width * f.height, say = (n, t) => { s += n; if (t) why.push(t); };
    const qhd = f.height >= 1440, uhd = f.width >= 3840;
    const sharpFor = f.size <= 25 ? f.width >= 1920 : f.size <= 28 ? qhd : uhd || f.width / f.height > 2;
    if (!q.size) {
      if (q.want.small) say(f.size <= 22 ? 24 : f.size === 24 ? 18 : -20);
      else if (q.want.big) say(f.size >= 32 && f.size <= 43 ? 22 : f.size === 27 ? 4 : f.size > 43 ? 6 : -16);
      else say({ 24: 8, 25: 7, 27: 12, 32: 7, 34: 5, 22: 0 }[f.size] ?? -14);
    }
    if (q.want.laptop && !q.want.cable && f.watt >= 60) say(14, `מתחבר למחשב נייד בכבל אחד וגם טוען, עד ${f.watt}W`);
    if (f.portable && !q.want.portable) s -= 80;
    if (f.huddle && !u.room) s -= 60;
    if (f.touch && !q.want.touch) s -= 14;
    if (f.camera && !u.calls && !u.room) s -= 14;
    if (f.size < 21 && !q.size) s -= 40;
    if (f.size > 45 && !q.size && !q.want.big) s -= 30;
    if (!u.gaming && f.category === "gaming" && !(q.hz > 165)) s -= 26;
    if (sharpFor) say(6); else say(f.size >= 27 ? -3 : 0);
    if (q.want.console) { if (uhd) say(18, "רזולוציה 4K, כמו בקונסולות החדשות"); if (f.category === "gaming" || f.category === "home") say(6); }
    else if (u.gaming && q.want.esports) { say(Math.min(f.hz, 500) / 9); if (f.size <= 27) say(8); if (f.category === "gaming") say(8); }
    else if (u.gaming && q.want.story) { if (f.category === "gaming") say(8); if (f.oled) say(14, "פאנל OLED עם שחור עמוק"); if (uhd) say(14, "רזולוציה 4K"); if (f.width / f.height > 2) say(9, "מסך רחב במיוחד"); if (f.size >= 32) say(6); }
    else if (u.gaming) { say(Math.min(f.hz, 360) / 12); if (f.category === "gaming") say(8); if (qhd) say(6); if (f.oled) say(4); }
    if (u.multi) {
      if (f.daisy) say(16, "אפשר לחבר ממנו ישירות מסך נוסף (DisplayPort Out)");
      if (!q.size) say(f.size === 24 ? 8 : f.size === 27 ? 4 : -16);
      if (f.curved || f.width / f.height > 2) s -= 20;
      if (f.tall) say(6, "גובה מתכוונן, ליישור המסכים"); else s -= 6;
      if (f.pivot) say(3);
      if (f.category === "business" || f.category === "ultrasharp") say(5);
    }
    if (u.student) {
      if (!q.size) say(f.size === 24 ? 8 : f.size === 27 ? 3 : f.size === 22 ? 6 : -14);
      if (/^(E|SE)\d/.test(f.model)) say(12, "דגם פשוט, מספיק ללימודים"); else if (/^S\d/.test(f.model)) say(12);
      if (f.speakers) say(4, "רמקולים מובנים"); if (f.tall) say(3, "גובה מתכוונן");
      if (f.oled || f.category === "ultrasharp") s -= 16; if (f.category === "business" && !/^E/.test(f.model)) s -= 4;
    }
    if (u.office) { if (f.category === "business") say(9); if (f.tall) say(6, u.multi ? "" : "גובה מתכוונן"); if (f.eyes >= 4) say(3); }
    if (u.code) { if (qhd) say(12, `רזולוציה ${f.width}×${f.height} ליותר שורות על המסך`); if (f.pivot) say(5, "אפשר לסובב לאורך"); if (f.eyes >= 4) say(3); }
    if (u.design) {
      if (f.color >= 93) say(16, `צבעים לעבודה גרפית: ${f.color}% DCI-P3`);
      else if (f.srgb >= 99) say(6, `צבעים לעבודה גרפית: ${f.srgb}% sRGB`);
      else s -= 45; // כיסוי צבע נמוך לא מתאים לגרפיקה, גם אם זול
      if (uhd) say(q.want.cad ? 22 : 14, q.want.cad ? "רזולוציה 4K, לקווים ולשרטוטים חדים" : "רזולוציה 4K"); else if (qhd) say(6); else say(-6);
      if (f.category === "ultrasharp") say(8);
      if (f.category === "gaming" && !u.gaming) s -= 6;
    }
    if (u.windows) { if (f.width / f.height > 2) say(16, `מסך רחב (${f.width}×${f.height}), נוח לכמה חלונות`); else if (uhd && f.size >= 32) say(12, "מסך 4K גדול, נוח לכמה חלונות"); else if (qhd && f.size >= 27) say(5); else s -= 8; }
    if (u.home) { if (f.category === "home") say(10); if (f.speakers) say(4, "רמקולים מובנים"); }
    if (q.want.sharp) { if (uhd) say(14, "רזולוציה 4K"); else if (qhd) say(8, `רזולוציה ${f.width}×${f.height}`); }
    if (u.student && u.gaming && !q.want.cheap && /^AW/.test(f.model)) s -= 34; // לסטודנט לא מתחילים מהיקרים
    if (q.want.cheap || (q.money && q.money < 1500)) { if (f.size > 27 && !q.size && !q.want.big) s -= 30; if (u.gaming && /^AW/.test(f.model)) s -= 34; if (/^(E|SE)\d/.test(f.model)) say(18, "דגם בסיסי ופשוט"); else if (/^S\d/.test(f.model)) say(6); s -= px / 8e5; if (f.oled || f.category === "ultrasharp") s -= 14; }
    else if (!Object.keys(u).length && f.category === "business") say(3);
    let res = 0; // נימוק אחד בלבד על הרזולוציה
    return { s, why: why.filter((w) => !/רזולוציה/.test(w) || !res++) };
  }

  function recommend(products, extras, q) {
    const list = products.filter((p) => p.inStock || p.incoming === true || p.onRequest === true).map((p) => ({ p, f: facts(p, extras[String(p.sku || "").trim().toUpperCase()]) }));
    if (q.model) {
      const exact = list.filter((i) => i.f.model === q.model), like = exact.length ? exact : list.filter((i) => i.f.model.startsWith(q.model));
      if (like.length) return { picks: like.slice(0, 3).map((i) => ({ p: i.p, why: [], miss: [], stock: i.f.inStock })), crit: [{ label: `דגם ${q.model}` }], exact: true };
    }
    const crit = criteria(q);
    const scored = list.map((i) => {
      const hit = crit.filter((c) => c.test(i.f)), miss = crit.filter((c) => !c.test(i.f)), t = taste(q, i.f);
      const why = [...new Set([...hit.map((c) => c.why(i.f)), ...t.why].filter(Boolean))];
      return { p: i.p, f: i.f, why: why.slice(0, 4), miss: miss.map((c) => c.miss(i.f)), score: t.s - miss.length * 100, stock: i.f.inStock };
    }).sort((a, b) => b.score - a.score);
    const fewest = scored.length ? scored[0].miss.length : 0;
    const pool = scored.filter((i) => i.miss.length === fewest);
    let picks = pool.slice(0, 3);
    if (fewest) { // אין התאמה מלאה: מציגים ויתורים שונים, לא שלושה מסכים עם אותו חיסרון
      const kinds = new Map(); for (const i of pool) { const k = crit.map((c) => +c.test(i.f)).join(""); if (!kinds.has(k)) kinds.set(k, i); }
      picks = [...new Set([...kinds.values(), ...pool])].slice(0, 3);
    } else if (q.use.gaming && !q.want.cheap && !q.use.design && !picks.some((i) => /^SE/.test(i.f.model))) { // גם אפשרות פשוטה יותר
      const simple = pool.find((i) => /^SE/.test(i.f.model) && i.f.inStock);
      if (simple && picks.length === 3) { simple.why = simple.why.filter((w) => !/^דגם /.test(w)).concat("דגם פשוט יותר"); picks[2] = simple; }
    }
    return { picks, crit, exact: fewest === 0 };
  }

  // ---------- חיפוש ישיר לפי מק"ט, דגם או שם ----------
  // מחזיר null כשזו בקשה רגילה, ורשימה (אולי ריקה) כשהלקוח כתב מק"ט או שם של סדרה
  const bare = (s) => String(s || "").toLowerCase().replace(/[\s\-–_.\/"'\u200e\u200f]/g, "");
  function lookup(products, raw) {
    const list = products.filter((p) => p.inStock || p.incoming === true || p.onRequest === true);
    const text = String(raw || "").toLowerCase().replace(/[\u200e\u200f]/g, "").trim();
    const skus = (p) => [p.sku, p.firstSku].filter(Boolean).map(bare);
    // מק"ט מלא, גם בתוך משפט וגם בלי מקפים
    const codes = [...text.matchAll(/\b(?:(?:op|al|in|lt)[ -]?rd ?\d{2}[ -]?\d{4,5}|dlmo[a-z0-9]{4,})\b/g)].map((m) => bare(m[0]));
    if (codes.length) return list.filter((p) => skus(p).some((s) => codes.includes(s)));
    const only = bare(text.replace(/מק"?ט|דגם|מספר/g, ""));
    const same = list.filter((p) => skus(p).includes(only));
    if (same.length) return same;
    // רק הספרות האחרונות של המק"ט
    if (/^\d{5}$/.test(only)) return list.filter((p) => skus(p).some((s) => s.endsWith(only)));
    // שם סדרה: Alienware, UltraSharp 27
    if (/alienware|ultra ?sharp/.test(text)) {
      const words = text.replace(/ultra sharp/g, "ultrasharp").split(/\s+/);
      const hit = list.filter((p) => words.every((w) => p.name.toLowerCase().includes(w)));
      if (hit.length) return hit;
    }
    return null;
  }

  root.MonitorAdvisor = { parse, recommend, facts, criteria, lookup };
  if (typeof document === "undefined") return;

  // ---------- תצוגה ----------
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const form = document.getElementById("advisorForm"), input = document.getElementById("advisorInput"), out = document.getElementById("advisorResult");
  if (!form) return;

  const STEPS = [
    ["למה המסך?", [["עבודה במשרד", "עבודה במשרד"], ["לימודים", "לימודים"], ["לבית", "לבית"], ["משחקים", "גיימינג"], ["גרפיקה ותמונות", "גרפיקה ועיבוד תמונות"], ["שיחות וידאו", "שיחות וידאו"]]],
    ["באיזה גודל?", [["24 אינץ'", "24 אינץ'"], ["27 אינץ'", "27 אינץ'"], ["32 ומעלה", "32 אינץ' ומעלה"], ["לא משנה", ""]]],
    ["לחבר מחשב נייד בכבל אחד?", [["כן", "מחשב נייד בכבל אחד"], ["לא צריך", ""]]],
  ];
  function ask() {
    out.replaceChildren();
    const answers = [];
    const box = el("div", "adv-ask");
    out.append(el("p", "adv-lead", "לא הצלחנו להבין בדיוק מה צריך. שלוש שאלות קצרות ונמליץ:"), box);
    const show = (i) => {
      if (i === STEPS.length) { input.value = answers.filter(Boolean).join(", "); run(); return; }
      box.replaceChildren();
      const h = el("p", "adv-q", `${i + 1}/${STEPS.length} ${STEPS[i][0]}`); h.tabIndex = -1;
      const row = el("div", "adv-chips");
      for (const [label, value] of STEPS[i][1]) { const b = el("button", "adv-chip", label); b.type = "button"; b.addEventListener("click", () => { answers.push(value); show(i + 1); }); row.append(b); }
      box.append(h, row);
      if (i) h.focus();
    };
    show(0);
  }

  function card(pick) {
    const { p } = pick, c = el("article", "adv-card");
    const x = state.extras[String(p.sku || "").trim().toUpperCase()];
    const pic = el("button", "adv-pic"); pic.type = "button"; pic.setAttribute("aria-label", `פרטים נוספים על ${p.name}`);
    const img = el("img"); img.alt = ""; img.src = (x?.images || [])[0] || p.image; img.onerror = () => { img.onerror = null; img.src = p.image; };
    pic.append(img); pic.addEventListener("click", () => openProductModal(p));
    const body = el("div", "adv-body"), name = el("h3", "adv-name", p.name); name.dir = "ltr";
    const line = el("p", "adv-line", [inch(p.size), p.resolution, `${p.hz}Hz`].filter(Boolean).map((v) => `\u2068${v}\u2069`).join(" · "));
    const badge = el("span"); fillStockBadge(badge, p);
    const list = el("ul", "adv-why");
    for (const w of pick.why) list.append(el("li", "", w));
    for (const m of pick.miss) list.append(el("li", "adv-miss", `לא מתאים לבקשה: ${m}`));
    // פחות משלושה נימוקים: משלימים מיתרונות המוצר, בלי לחזור על אותו נושא
    const topics = [/רזולוציה/, /רענון|Hz/, /כבל/, /רמקול/, /מתכוונן|לסובב/, /כוכבים/, /קעור/, /מגע/, /KVM/, /DCI-P3|sRGB/, /VGA/, /רשת/, /OLED/];
    const said = pick.why.join(" ") + " רזולוציה רענון"; // כבר מופיעים בשורת הנתונים
    for (const h of x?.highlights || []) {
      if (list.children.length >= 3) break;
      const clash = topics.filter((t) => t.test(h)).some((t) => t.test(said));
      if (!clash) list.append(el("li", "", h));
    }
    const more = el("button", "details-btn", "מפרט ותמונות"); more.type = "button"; more.setAttribute("aria-label", `מפרט ותמונות: ${p.name}`); more.addEventListener("click", () => openProductModal(p));
    const buy = el("a", "whatsapp-btn", whatsappLabel(p)); buy.href = buildWhatsappUrl(singleProductMessage(p)); buy.target = "_blank"; buy.rel = "noopener";
    const foot = el("div", "adv-foot"); foot.append(more, buy);
    body.append(name, line, badge, list); c.append(pic, body, foot);
    return c;
  }

  function closeButton(label) {
    const b = el("button", "link-btn", label); b.type = "button";
    b.addEventListener("click", () => { out.hidden = true; out.replaceChildren(); input.value = ""; input.focus(); });
    return b;
  }

  function showFound(found) {
    if (!found.length) {
      ask();
      out.firstChild.textContent = "המק\"ט הזה לא נמצא באתר או לא זמין כרגע. שלוש שאלות קצרות ונמליץ על מסך אחר:";
      return;
    }
    const lead = el("p", "adv-lead", found.length === 1 ? "המסך שחיפשתם:" : `נמצאו ${found.length} מסכים:`);
    lead.tabIndex = -1;
    const grid = el("div", "adv-grid");
    found.forEach((p) => grid.append(card({ p, why: [], miss: [] })));
    out.replaceChildren(lead, grid, closeButton("סגירת התוצאות"));
    lead.focus({ preventScroll: true });
    out.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" });
  }

  function run() {
    const q = parse(input.value);
    if (!q.text) { input.focus(); return; }
    out.hidden = false;
    const found = lookup(state.products, input.value);
    if (found) { showFound(found); return; }
    if (!q.understood && q.want.other) { out.replaceChildren(el("p", "adv-lead", "באתר הזה יש רק מסכים. כתבו לנו לאיזה שימוש המסך, ונמליץ.")); return; }
    if (!q.understood && !q.want.cheap && !q.money) { ask(); return; }
    const r = recommend(state.products, state.extras, q);
    if (q.model && !r.picks.some((i) => facts(i.p).model.startsWith(q.model)) && !r.crit.length && !Object.keys(q.use).length) {
      ask();
      out.firstChild.textContent = `הדגם ${q.model} לא נמצא באתר כרגע. שלוש שאלות קצרות ונמליץ על מסך אחר:`;
      return;
    }
    out.replaceChildren();
    const lead = el("p", "adv-lead", r.exact ? (r.picks.length === 1 ? "המסך שמתאים למה שכתבתם:" : `${r.picks.length} מסכים שמתאימים למה שכתבתם:`) : "אין מסך שמתאים לכל מה שכתבתם. אלה הקרובים ביותר:");
    lead.tabIndex = -1; out.append(lead);
    const uses = { multi: "כמה מסכים יחד", student: "לימודים", office: "עבודה", code: "תכנות", design: "גרפיקה ותמונות", home: "בית", windows: "כמה חלונות" };
    const got = [...r.crit.map((c) => c.label), ...Object.keys(uses).filter((k) => q.use[k]).map((k) => uses[k]), ...(q.want.cheap ? ["דגם פשוט"] : [])];
    if (got.length) out.append(el("p", "adv-got", `הבנו: ${got.join(" · ")}`));
    const grid = el("div", "adv-grid"); r.picks.forEach((p) => grid.append(card(p))); out.append(grid);
    const notes = [];
    if (q.money || q.price || q.want.cheap) notes.push("המחירים לא מופיעים באתר, ולכן לא סיננו לפי תקציב. נציג ימסור מחיר אחרי הבקשה.");
    if (q.want.cable || q.want.laptop) notes.push("כבל אחד עובד רק אם חיבור ה-USB-C במחשב הנייד תומך בתמונה ובטעינה.");
    if (q.use.multi) notes.push("לכמה מסכים יחד כדאי לבחור דגם זהה, ולבדוק שהמחשב תומך במספר המסכים. ב-Mac חיבור מסך דרך מסך מוגבל.");
    if (q.qty) notes.push(`צריכים ${q.qty} מסכים? אפשר לרשום את הכמות בטופס.`);
    if (q.use.gaming && !q.want.console) notes.push("כדי ליהנות מקצב רענון גבוה, גם כרטיס המסך במחשב צריך לתמוך בו.");
    if (q.want.print) notes.push("לעבודת דפוס מומלץ לכייל את המסך מדי פעם. ב-U3226Q יש מד צבע מובנה.");
    if (q.want.console) notes.push("קצב הרענון בקונסולה תלוי גם בקונסולה ובמשחק, ויכול להיות נמוך מהמרבי של המסך.");
    for (const n of notes) out.append(el("p", "adv-note", n));
    out.append(closeButton("סגירת ההמלצות"));
    lead.focus({ preventScroll: true });
    out.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" });
  }

  form.addEventListener("submit", (e) => { e.preventDefault(); run(); });
  document.querySelectorAll("#advisor [data-example]").forEach((b) => b.addEventListener("click", () => { input.value = b.dataset.example; run(); }));
})(typeof window === "undefined" ? globalThis : window);
