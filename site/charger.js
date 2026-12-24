// מדריך בחירת מטען + Service Tag. הלקוח מקליד Service Tag, פותח את דף המחשב באתר Dell,
// והתג מצורף להודעת הוואטסאפ כדי שהנציג יאשר התאמה לפני התשלום.
const SERVICE_TAG_KEY = "dellServiceTag";
let serviceTag = "";
try {
  serviceTag = sessionStorage.getItem(SERVICE_TAG_KEY) || "";
} catch {
  serviceTag = "";
}

function isCharger(p) {
  return p.category === "chargers" && /adapter|power supply|מטען/i.test(p.name) && !/hub/i.test(p.name);
}

// תחנות עגינה ומפצלים: למי מתאימה כל אחת (לפי המפרט באתר Dell)
const DOCKS = {
  "470-BGCG": { who: "נסיעות ועבודה ניידת", host: "USB-C", screens: "עד 2 מסכים, עד 6K", power: "עד 100W למחשבי Dell" },
  "210-BRFQ": { who: "משרד או בית, עד 3 מסכי 4K", host: "USB-C", screens: "עד 4 מסכים, 3 ב-4K או 8K אחד", power: "עד 100W ל-Dell, 96W לאחרים" },
  "210-BTJB": { who: "מחשב Dell שצריך טעינה חזקה יותר", host: "USB-C", screens: "עד 4 מסכים, 4K אחד", power: "עד 130W ל-Dell, 96W לאחרים" },
  "210-BRFM": { who: "מחשב Dell שצריך טעינה חזקה יותר", host: "USB-C", screens: "עד 4 מסכים, 4K אחד", power: "עד 130W ל-Dell, 96W לאחרים" },
  "210-BRFL": { who: "מחשב עם Thunderbolt, עבודה תובענית", host: "Thunderbolt 4", screens: "עד 4 מסכים, 3 ב-4K או 8K אחד", power: "עד 130W ל-Dell, 96W לאחרים" },
  "210-BRFN": { who: "תחנות עבודה ומחשבים חזקים", host: "Thunderbolt 5", screens: "עד 4 מסכי 4K ב-120Hz", power: "עד 300W ל-Dell, 240W לאחרים" },
};

function isDock(p) {
  return p.category === "docking-stations" && Boolean(DOCKS[p.sku]);
}

// מוצרים שהנציג מאשר את התאמתם למחשב לפני התשלום
function needsFitCheck(p) {
  return isCharger(p) || isDock(p);
}

function normalizeServiceTag(v) {
  return String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 7);
}

const SERVICE_TAG_HELP_URL = "https://www.dell.com/support/contents/en-il/category/product-support/self-support-knowledgebase/locate-service-tag";

function dellSupportUrl(tag) {
  return `https://www.dell.com/support/product-details/en-il/servicetag/${encodeURIComponent(tag)}/overview`;
}

// תוספת להודעת הוואטסאפ של מטען
function chargerMessageExtra(p) {
  if (!needsFitCheck(p)) return "";
  const ask = isCharger(p) ? "נבקש לאשר שהמטען מתאים" : "נבקש לאשר שהתחנה מתאימה";
  return serviceTag.length === 7
    ? `
Service Tag של המחשב: ${serviceTag} (${ask})`
    : `
דגם המחשב או Service Tag: ____ (${ask})`;
}

function refreshChargerLinks() {
  document.querySelectorAll("[data-charger-sku]").forEach((a) => {
    const p = state.products.find((x) => x.sku === a.dataset.chargerSku);
    if (p) a.href = buildWhatsappUrl(singleProductMessage(p));
  });
}

function createServiceTagField(idSuffix) {
  const box = document.createElement("div");
  box.className = "st-field";
  const id = `serviceTag-${idSuffix}`;
  box.innerHTML = `<label for="${id}">Service Tag של המחשב <span>(7 תווים, במדבקה בתחתית המחשב)</span></label>
    <div class="st-row">
      <input id="${id}" type="text" autocomplete="off" spellcheck="false" maxlength="7" placeholder="1A2B3C4" dir="ltr" />
      <a class="st-check" target="_blank" rel="noopener">בדיקה באתר Dell ↗</a>
    </div>
    <a class="st-help" href="${SERVICE_TAG_HELP_URL}" target="_blank" rel="noopener">איך מוצאים את ה-Service Tag? ↗</a>
    <p class="st-hint" aria-live="polite"></p>`;
  const input = box.querySelector("input");
  const link = box.querySelector(".st-check");
  const hint = box.querySelector(".st-hint");
  const sync = () => {
    const ok = serviceTag.length === 7;
    input.value = serviceTag;
    // בלי Service Tag תקין: הכפתור מוביל למדריך של Dell לאיתור ה-Service Tag
    link.href = ok ? dellSupportUrl(serviceTag) : SERVICE_TAG_HELP_URL;
    link.title = ok ? "דף המחשב באתר Dell" : "מדריך Dell: איך מוצאים את ה-Service Tag";
    hint.textContent = ok
      ? "בדף של Dell יופיע דגם המחשב. ה-Service Tag יצורף להזמנה בוואטסאפ, ונציג יאשר שהמוצר מתאים למחשב."
      : serviceTag
        ? "Service Tag הוא בן 7 תווים, אותיות באנגלית וספרות."
        : "";
  };
  input.addEventListener("input", () => {
    serviceTag = normalizeServiceTag(input.value);
    try {
      sessionStorage.setItem(SERVICE_TAG_KEY, serviceTag);
    } catch {
      /* אין אחסון */
    }
    document.querySelectorAll(".st-field").forEach((f) => f !== box && f.syncTag && f.syncTag());
    sync();
    hint.textContent = hint.textContent; // שומר על ההודעה בשדה הנוכחי
    refreshChargerLinks();
  });
  box.syncTag = sync;
  sync();
  return box;
}

function createChargerGuide() {
  const guide = document.createElement("section");
  guide.className = "charger-guide";
  guide.setAttribute("aria-labelledby", "chargerGuideTitle");
  guide.innerHTML = `<h2 id="chargerGuideTitle">איך בוחרים מטען מתאים?</h2>
    <div class="cg-cols">
      <div>
        <h3>1. סוג החיבור</h3>
        <ul>
          <li><strong>USB-C (Type C):</strong> חיבור שטוח ואובלי</li>
          <li><strong>4.5mm:</strong> פין עגול דק, בדרך כלל עם קצה כחול</li>
          <li><strong>7.4mm:</strong> פין עגול עבה</li>
        </ul>
      </div>
      <div>
        <h3>2. הספק (W)</h3>
        <p>שווה למטען הקיים או גבוה ממנו. ההספק כתוב על המדבקה של המטען, למשל 65W, או <bdi dir="ltr">19.5V ⎓ 3.34A</bdi> (שזה 65W).</p>
      </div>
      <div class="cg-tag">
        <h3>3. לא בטוחים? בדקו לפי Service Tag</h3>
      </div>
    </div>`;
  guide.querySelector(".cg-tag").append(createServiceTagField("guide"));
  return guide;
}

// בחירת תחנה לפי מצב: משפט אחד לכל מצב, והתחנה שמתאימה לו
const DOCK_PICKS = [
  { need: "עובדים בדרכים ורוצים משהו קטן", why: "עד 2 מסכים", skus: ["470-BGCG"] },
  { need: "עמדה במשרד או בבית, עם עד 3 מסכים", why: "גם 3 מסכי 4K", skus: ["210-BRFQ"] },
  { need: "המטען של המחשב חזק מ-100W (למשל 130W)", why: "טוענות עד 130W, מסך 4K אחד", skus: ["210-BTJB", "210-BRFM"] },
  { need: "במחשב יש חיבור Thunderbolt ⚡", why: "גם 3 מסכי 4K", skus: ["210-BRFL"] },
  { need: "צריכים 4 מסכים, או שהמטען של המחשב חזק מ-130W", why: "4 מסכי 4K, טעינה עד 300W", skus: ["210-BRFN"] },
];

// אוזניות: ההבדל בין הדגמים (לפי המפרט באתר Dell)
const HEADSET_PICKS = [
  { need: "חוטיות פשוטות לשיחות, למחשב עם USB רגיל", why: "חיבור USB-A, מיקרופון מסנן רעשים", skus: ["520-BBLV"] },
  { need: "חוטיות, למחשב עם חיבור USB-C", why: "קלות ומתקפלות, מיקרופון חכם", skus: ["520-BBDH"] },
  { need: "חוטיות עם ביטול רעשים", why: "משתיקות את הרעש מסביב, למשרד רועש", skus: ["520-BBGQ"] },
  { need: "אלחוטיות, בלי כבלים", why: "Bluetooth, עד 41 שעות האזנה", skus: ["520-BBDG"] },
  { need: "אלחוטיות עם ביטול רעשים, המתקדמות ביותר", why: "עד 78 שעות האזנה, נורית 'עסוק'", skus: ["520-BBGM"] },
];

// מצלמות: ההבדל בין הדגמים (לפי המפרט באתר Dell; WB5023 אומתה לפי המק"ט 722-BBBU)
const WEBCAM_PICKS = [
  { need: "מצלמה טובה לשיחות יומיומיות", why: "2K, פוקוס אוטומטי, חיבור USB-A", skus: ["722-BBBV"] },
  { need: "מסגור אוטומטי שעוקב אחריכם, במחשב עם USB-A", why: "2K עם מסגור אוטומטי", skus: ["722-BBBU"] },
  { need: "מסגור אוטומטי שעוקב אחריכם, במחשב עם USB-C", why: "2K עם מסגור אוטומטי", skus: ["722-BBCT"] },
  { need: "האיכות הגבוהה ביותר", why: "4K, זווית רחבה, זום ×4, חיבור USB-C", skus: ["722-BBCV"] },
];

// מקלדות וסטים: לפי שם הדגם (פריסה, חוטי/אלחוטי)
const KEYBOARD_PICKS = [
  { need: "מקלדת חוטית פשוטה, בעברית", why: "חיבור USB", skus: ["580-ADHZ"] },
  { need: "מקלדת חוטית פשוטה, אנגלית בלבד", why: "בלי אותיות עבריות", skus: ["580-ADHK"] },
  { need: "מקלדת חוטית עם 2 שקעי USB ומשענת יד, בעברית", why: "אפשר לחבר אליה עכבר או דיסק און קי", skus: ["580-17684"] },
  { need: "מקלדת לשיחות וידאו, בעברית", why: "מקשים ייעודיים ל-Teams: השתקה, מצלמה", skus: ["580-BBTM"] },
  { need: "סט אלחוטי בסיסי (מקלדת ועכבר)", why: "עברית או אנגלית - לפי הדגם", skus: ["580-AKGD", "580-AKFZ"] },
  { need: "סט אלחוטי בצבע לבן, בעברית", why: "סדרת Pro, סוללה עד 36 חודשים", skus: ["580-AKHJ"] },
  { need: "סט שקט, בעברית", why: "לחיצות שקטות", skus: ["580-BBWB"] },
  { need: "סט דק ומעוצב, בעברית", why: "סדרת Pro 7 Slim", skus: ["580-BDHR"] },
  { need: "סט קומפקטי ונטען, בעברית", why: "בלי סוללות", skus: ["580-BDRP"] },
];

function createKeyboardGuide(products) {
  const g = createPickGuide({
    id: "keyboardGuideTitle",
    title: "איזו מקלדת או סט מתאימים לי?",
    picks: KEYBOARD_PICKS,
    products,
    note: "שימו לב לשפה: בדגמים בעברית יש אותיות עבריות על המקשים. 'אנגלית בלבד' או US - בלי עברית.",
  });
  // שני דגמי KM3322W: מציינים את השפה על הכפתור
  g.querySelectorAll('.dg-pick[data-sku="580-AKGD"] bdi').forEach((b) => (b.textContent += " עברית"));
  g.querySelectorAll('.dg-pick[data-sku="580-AKFZ"] bdi').forEach((b) => (b.textContent += " אנגלית"));
  return g;
}

function createWebcamGuide(products) {
  return createPickGuide({ id: "webcamGuideTitle", title: "מה ההבדל בין המצלמות?", picks: WEBCAM_PICKS, products });
}

function createPickGuide({ id, title, picks, note, products }) {
  const guide = document.createElement("section");
  guide.className = "charger-guide dock-guide";
  guide.setAttribute("aria-labelledby", id);
  const shown = new Map(products.map((p) => [p.sku, p]));
  const items = picks
    .map((pick) => {
      const ps = pick.skus.map((s) => shown.get(s)).filter(Boolean).sort((x, y) => (priceFor(x) ?? Infinity) - (priceFor(y) ?? Infinity));
      if (!ps.length) return null;
      const min = priceFor(ps[0]) ?? Infinity;
      const btns = ps
        .map((p) => {
          const model = (p.name.match(/\b([A-Z]{2}-?\d{2,4}[A-Z]?(?:TB[45])?)\b/) || [p.name])[0].replace("-", "");
          const price = priceFor(p);
          return `<button type="button" class="dg-pick" data-sku="${p.sku}"><bdi>${model}</bdi>${price ? ` · ${formatPrice(price)}` : ""}</button>`;
        })
        .join("");
      return { min, html: `<li><span class="dg-need">${pick.need}</span><span class="dg-arrow" aria-hidden="true">←</span><span class="dg-btns">${btns}</span><span class="dg-why">${pick.why}</span></li>` };
    })
    .filter(Boolean)
    // מחיר עולה, כמו המוצרים עצמם
    .sort((x, y) => x.min - y.min)
    .map((x) => x.html)
    .join("");
  guide.innerHTML = `<h2 id="${id}">${title}</h2><ul class="dg-list">${items}</ul>${note ? `<p class="dg-note">${note}</p>` : ""}`;
  guide.querySelectorAll(".dg-pick").forEach((b) =>
    b.addEventListener("click", () => openProductModal(state.products.find((p) => p.sku === b.dataset.sku)))
  );
  return guide;
}

function createHeadsetGuide(products) {
  return createPickGuide({ id: "headsetGuideTitle", title: "מה ההבדל בין האוזניות?", picks: HEADSET_PICKS, products });
}

function createDockGuide(products) {
  const g = createPickGuide({
    id: "dockGuideTitle",
    title: "איזו תחנה מתאימה לי?",
    picks: DOCK_PICKS,
    products: products.filter(isDock),
    note: "לא בטוחים? רשמו בהודעה את ה-Service Tag של המחשב, ונציג יאשר שהתחנה מתאימה.",
  });
  // מדריך ההתאמה הרשמי של Dell: אילו מחשבים עובדים עם כל תחנה
  const p = document.createElement("p");
  p.className = "dg-note";
  p.innerHTML = 'רוצים לבדוק בעצמכם? <a href="https://www.delltechnologies.com/asset/en-us/products/electronics-and-accessories/technical-support/dell_docking_compatibility_guide.pdf.external" target="_blank" rel="noopener">מדריך ההתאמה הרשמי של Dell (PDF, באנגלית)</a>';
  g.appendChild(p);
  return g;
}
