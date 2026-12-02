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

function normalizeServiceTag(v) {
  return String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 7);
}

const SERVICE_TAG_HELP_URL = "https://www.dell.com/support/contents/en-il/category/product-support/self-support-knowledgebase/locate-service-tag";

function dellSupportUrl(tag) {
  return `https://www.dell.com/support/product-details/en-il/servicetag/${encodeURIComponent(tag)}/overview`;
}

// תוספת להודעת הוואטסאפ של מטען
function chargerMessageExtra(p) {
  if (!isCharger(p)) return "";
  return serviceTag.length === 7
    ? `\nService Tag של המחשב: ${serviceTag} (נבקש לאשר שהמטען מתאים)`
    : "\nדגם המחשב או Service Tag: ____ (נבקש לאשר שהמטען מתאים)";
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
      ? "בדף של Dell יופיע דגם המחשב. ה-Service Tag יצורף להזמנה בוואטסאפ, ונציג יאשר שהמטען מתאים."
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
