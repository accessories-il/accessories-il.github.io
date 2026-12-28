const WHATSAPP_NUMBER = "972506476817";
const SHIPPING_PRICE = 30; // דמי משלוח שמתווספים להודעת ההזמנה בוואטסאפ

// סימני LRM סביב מק"ט, כדי ש-470-BFBN לא יוצג הפוך בתוך טקסט עברי (גם בוואטסאפ)
function ltr(text) {
  const LRM = String.fromCharCode(0x200e);
  return LRM + text + LRM;
}

const FILTER_FIELDS = [
  { key: "size", label: "גודל מסך", format: (v) => `${v} אינץ'` },
  { key: "resolution", label: "רזולוציה", rank: (v) => (v.match(/(\d+)×(\d+)/) || [0, 0, 0]).slice(1).reduce((a, b) => a * b) },
  { key: "hz", label: "קצב רענון", format: (v) => `${v}Hz` },
  { key: "ports", label: "חיבורים", multi: true },
  { key: "features", label: "תוספות", multi: true },
  { key: "panel", label: "סוג פאנל" },
];

// כל נתון בשורה משלו, תמיד באותו סדר, כדי שקל להשוות בין הכרטיסים
function specLine(p) {
  const parts = [];
  if (p.size) parts.push(`גודל: ${p.size} אינץ'`);
  if (p.resolution) parts.push(`רזולוציה: ${ltr(p.resolution)}`);
  if (p.hz) parts.push(`קצב רענון: ${ltr(p.hz + "Hz")}`);
  if (p.ports?.length) parts.push(`חיבורים: ${p.ports.join(", ")}`);
  if (p.warranty_years) parts.push(`אחריות: ${p.warranty_years === 1 ? "שנה" : `${p.warranty_years} שנים`}`);
  return parts.join("\n");
}

const CATEGORY_CONFIG = {
  business: { label: "לעסק ולמשרד" },
  home: { label: "לבית ולעבודה" },
  ultrasharp: { label: "UltraSharp מקצועי" },
  gaming: { label: "גיימינג" },
  video: { label: "שיחות וידאו" },
};
const CATEGORY_ORDER = Object.keys(CATEGORY_CONFIG);

function isForGraphics(p) {
  const [, w, h] = (p.resolution || "").match(/(\d{4})×(\d{4})/) || [0, 0, 0];
  if (+h < 1440 || p.category === "gaming" || p.category === "video") return false;
  if (p.category === "ultrasharp") return true;
  const x = state.extras[String(p.sku || "").trim().toUpperCase()];
  const text = x ? [x.intro, ...(x.highlights || []), ...(x.specs || []).map((s) => s.value)].join(" | ") : "";
  const pct = (re) => Math.max(0, ...[...text.matchAll(re)].map((m) => +m[1]));
  return pct(/([\d.]+)% DCI-P3/g) >= 93 || (+w >= 3840 && pct(/([\d.]+)% sRGB/g) >= 99);
}

// הכפתורים בשורה העליונה, לפי הסדר. cat = מחלקה אחת מהנתונים; test = שימוש שחוצה מחלקות
const flat = (p) => !(p.features || []).includes("מסך קעור");
const TABS = [
  // דגמים פשוטים (סדרות E, SE, S) בגודל 22–27 אינץ', בלי מסכי גיימינג
  { id: "student", label: "סטודנטים ותלמידים", test: (p) => ["home", "business"].includes(p.category) && /\b(?:SE|S|E)\d{4}/.test(p.name) && p.size >= 21 && p.size <= 27 },
  { id: "business", label: "עבודה במשרד", cat: "business" },
  { id: "gaming", label: "גיימינג", cat: "gaming" },
  { id: "video", label: "שיחות וידאו", cat: "video" },
  { id: "ultrasharp", label: "UltraSharp", cat: "ultrasharp" },
  // QHD ומעלה: סדרת UltraSharp, או צבע רחב (93% DCI-P3 ומעלה), או 4K עם 99% sRGB. בלי גיימינג ושיחות וידאו
  { id: "graphics", label: "גרפיקה ועיבוד תמונות", test: isForGraphics },
  // מסכים שנוח להעמיד זה ליד זה: שטוחים, 24–27 אינץ', עם גובה מתכוונן
  { id: "multi", label: "כמה מסכים יחד", test: (p) => ["home", "business", "ultrasharp"].includes(p.category) && flat(p) && p.size >= 24 && p.size <= 27 && (p.features || []).includes("גובה מתכוונן") },
];

// טבלת המפרט של הספק באנגלית: שם השורה בעברית, לפי סדר ההצגה. שורה שלא מופיעה כאן לא מוצגת.
const SPEC_LABELS = [
  [["Display Area", "Size Inche"], "גודל תצוגה"], [["Maximum Resolution"], "רזולוציה מרבית"], [["Aspect Ratio"], "יחס תצוגה"], [["Panel Type"], "סוג פאנל"],
  [["Response Time"], "זמן תגובה"], [["Brightness"], "בהירות"], [["Contrast Ratio"], "ניגודיות"], [["Color Support"], "צבעים"], [["Viewing Angle"], "זווית צפייה"], [["Antiglare"], "ציפוי נגד סינוור"],
  [["Connectivity"], "חיבורים"], [["HDMI"], "HDMI"], [["DisplayPort", "Displayport", "Display"], "DisplayPort"], [["USB"], "USB"], [["RJ-45"], "רשת"],
  [["Internal Speakers"], "רמקולים מובנים"], [["Optional Soundbar"], "מקרן קול תואם"], [["מצלמה קדמית"], "מצלמה"], [["מיקרופון מובנה"], "מיקרופון"], [["מסך מגע"], "מסך מגע"],
  [["Height-adjustable"], "גובה מתכוונן"], [["Tilt"], "הטיה"], [["Swivel"], "סיבוב לצדדים"], [["Pivot"], "סיבוב לאורך"], [["VESA Mount"], "תלייה על קיר (VESA)"],
  [["Height with stand"], "גובה עם מעמד"], [["Width"], "רוחב"], [["Depth"], "עומק"], [["Power Consumption"], "צריכת חשמל"], [["Security"], "אבטחה"], [["What's In the Box"], "מה בקופסה"], [["Warranty"], "אחריות"],
];

function hebrewSpecs(p) {
  const rows = [];
  for (const [keys, label] of SPEC_LABELS) {
    const found = (p.fullSpecs || []).find((s) => keys.includes(s.label.replace(/’/g, "'")));
    if (!found) continue;
    let v = found.value.replace(/\s*\n\s*/g, "\n").trim();
    if (/^(yes|כן)$/i.test(v)) v = "כן";
    else if (/^(no|none|לא)$/i.test(v)) {
      if (["DisplayPort", "HDMI", "USB", "רשת", "מקרן קול תואם", "אבטחה"].includes(label)) continue;
      v = "לא";
    }
    if (label === "זווית צפייה" && !/^\D{0,2}1[0-7]\d/.test(v)) continue; // נתון שגוי אצל הספק
    if (label === "אחריות") v = /^(3|שלוש)/.test(v) ? (/on site|באתר/i.test(v) ? "3 שנים באתר הלקוח" : "3 שנים") : v;
    if (label === "אבטחה" && /security lock slot/i.test(v)) v = "חריץ לכבל נעילה";
    rows.push({ label, value: v });
  }
  return rows;
}

const state = {
  products: [],
  recommendedSkus: new Set(),
  extras: {}, // מידע ותמונות נוספים לפי מק"ט (data/product-extras.json)
  links: {}, // קישורים רשמיים של Dell לפי מק"ט: דף מוצר, תלת-ממד, סרטון (data/product-links.json)
  prices: {}, // מק"ט -> מחיר ללקוח (data/prices.json)
  selectedCategories: new Set(), // ריק = כל הקטגוריות
  tab: null, // כפתור עליון עם test (סטודנטים, כמה מסכים)
  activeFilters: {}, // key -> Set of selected values
  searchText: "",
};

function buildWhatsappUrl(text) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

// מחיר ללקוח מתוך data/prices.json (מק"ט -> מחיר בש"ח כולל מע"מ). מוצר בלי מחיר
// בקובץ מוצג כ"מחיר בהתאמה אישית".
function priceFor(p) {
  const v = state.prices[String(p.sku || "").trim().toUpperCase()];
  return typeof v === "number" && v > 0 ? v : null;
}

// מוצג באתר: מסך במלאי, במלאי בדרך, או מספק שלא מפרסם מלאי (onRequest), גם בלי מחיר
function isAvailable(p) {
  return p.inStock || p.incoming === true || p.onRequest === true;
}

function fillStockBadge(badge, p) {
  badge.className = `stock-badge ${p.inStock ? "in" : p.onRequest ? "check" : "incoming"}`;
  badge.textContent = p.inStock ? "במלאי" : p.onRequest ? "זמינות בבדיקה" : "מלאי בדרך";
}

function formatPrice(v) {
  return `₪${v.toLocaleString("he-IL")}`;
}

function singleProductMessage(p) {
  const price = priceFor(p);
  if (price) {
    return `שלום, אני מעוניין להזמין: ${p.name} (מק"ט ${ltr(p.sku)})${p.inStock ? "" : p.onRequest ? " - לבדיקת זמינות" : " - מלאי בדרך"} במחיר ${formatPrice(price)} + ${formatPrice(SHIPPING_PRICE)} משלוח, סה"כ ${formatPrice(price + SHIPPING_PRICE)}`;
  }
  return `שלום, אני מעוניין להזמין: ${p.name} (מק"ט ${ltr(p.sku)})${p.inStock ? "" : p.onRequest ? " - לבדיקת זמינות" : " - מלאי בדרך"}`;
}

function fillPriceNote(el, p) {
  const price = priceFor(p);
  el.innerHTML = "";
  if (price) {
    el.className = "price-tag";
    const amount = document.createElement("span");
    amount.className = "price-amount";
    amount.textContent = formatPrice(price);
    const vat = document.createElement("span");
    vat.className = "price-vat";
    vat.textContent = `כולל מע"מ + ${formatPrice(SHIPPING_PRICE)} משלוח`;
    el.append(amount, vat);
  } else {
    el.className = "price-note";
    el.textContent = "המחיר יימסר על ידי נציג";
  }
}

function whatsappLabel(p) {
  return priceFor(p) ? "להזמנה" : "לקבלת הצעת מחיר";
}

// ספק שני (C-Data): נכנס רק דגם שאינו מוצג כבר מהספק הראשון, לפי שם הדגם המלא.
// המלאי שלו נרשם ידנית (האתר שלהם דורש כניסה), לכן אחרי 14 יום הוא מוצג כ"זמינות בבדיקה".
const STOCK_VALID_DAYS = 14;
async function addSecondSupplier(products, res) {
  const more = await (res?.ok ? res.json() : Promise.resolve(null)).catch(() => null);
  if (!more) return;
  const modelOf = (p) => (p.name.match(/\b(?:SE|AW|E|P|S|U|G)\d{4}[A-Z]{0,4}\b/) || [p.sku])[0];
  const fresh = Date.now() - new Date(more.checked).getTime() < STOCK_VALID_DAYS * 864e5;
  const shown = new Map(products.filter(isAvailable).map((p) => [modelOf(p), p]));
  for (const p of more.products) {
    if (!isAvailable(p) || shown.has(modelOf(p))) continue;
    products.push(fresh ? p : { ...p, inStock: false, incoming: false, onRequest: true });
  }
  // דגם שבדרך אצל הספק הראשון ונמצא במלאי אצל השני: מוצג במלאי, עם המק"ט של מי שיכול לספק
  for (const [model, sku] of Object.entries(fresh ? more.inStockHere || {} : {})) {
    const p = shown.get(model);
    if (!p || p.inStock) continue;
    p.firstSku = p.sku;
    Object.assign(p, { sku, inStock: true, incoming: false });
  }
}

async function loadData() {
  const [productsRes, recommendedRes, pricesRes, extrasRes, linksRes, moreRes] = await Promise.all([
    fetch("data/products.json", { cache: "no-cache" }),
    fetch("data/recommended-skus.json", { cache: "no-cache" }),
    fetch("data/prices.json", { cache: "no-cache" }).catch(() => null),
    fetch("data/product-extras.json", { cache: "no-cache" }).catch(() => null),
    fetch("data/product-links.json", { cache: "no-cache" }).catch(() => null),
    fetch("data/products-cdata.json", { cache: "no-cache" }).catch(() => null),
  ]);
  const products = (await productsRes.json());
  await addSecondSupplier(products, moreRes);
  let recommended = [];
  try {
    recommended = await recommendedRes.json();
  } catch {
    recommended = [];
  }
  let prices = {};
  try {
    if (pricesRes && pricesRes.ok) prices = await pricesRes.json();
  } catch {
    prices = {};
  }
  state.extras = await (extrasRes?.ok ? extrasRes.json() : Promise.resolve({})).catch(() => ({}));
  state.links = await (linksRes?.ok ? linksRes.json() : Promise.resolve({})).catch(() => ({}));
  state.prices = prices;
  for (const p of products) {
    if (!p.firstSku) continue;
    const old = p.firstSku.toUpperCase();
    if (state.extras[old]) state.extras[p.sku.toUpperCase()] = state.extras[old];
    if (state.links[p.firstSku]) state.links[p.sku] = state.links[p.firstSku];
  }
  // רשימת החיבורים שאומתה מול Dell מחליפה את זו של הספק (USB-C = חיבור שמעביר גם תמונה)
  for (const p of products) {
    const ports = state.extras[String(p.sku || "").trim().toUpperCase()]?.ports;
    if (ports) p.ports = ports;
  }
  // סדר המוצרים: לפי CATEGORY_ORDER, ובתוך כל מחלקה קודם במלאי ואז מלאי בדרך, לפי מחיר עולה
  const rank = (p) => {
    const i = CATEGORY_ORDER.indexOf(p.category);
    return i < 0 ? CATEGORY_ORDER.length : i; // מחלקה לא מוכרת - בסוף
  };
  const cost = (p) => priceFor(p) ?? Number.MAX_SAFE_INTEGER;
  // הגדלים המבוקשים קודם; מסכים קטנים (14, 19 אינץ') תמיד בסוף, גם כשהם הכי זולים
  const SIZE_ORDER = [24, 25, 27, 32, 34, 38, 40, 22, 43, 49, 52];
  const sizeRank = (p) => (SIZE_ORDER.includes(p.size) ? SIZE_ORDER.indexOf(p.size) : SIZE_ORDER.length);
  const small = (p) => Number(p.size < 21);
  state.products = products.sort((x, y) => rank(x) - rank(y) || y.inStock - x.inStock || !!x.onRequest - !!y.onRequest || small(x) - small(y) || cost(x) - cost(y) || sizeRank(x) - sizeRank(y) || x.hz - y.hz);
  state.recommendedSkus = new Set(recommended);
}

// מוצרים שאינם במלאי ואינם בדרך לא מוצגים באתר כלל - הלקוח לא אמור לראות ולבקש הצעת
// מחיר על משהו שממילא לא זמין אצל הספק כרגע. אם לא נבחרה אף קטגוריה בסינון,
// מוצגות כל הקטגוריות.
function inTab(p) {
  const tab = state.tab && TABS.find((t) => t.id === state.tab);
  return !tab || tab.test(p);
}

function selectTab(tab) {
  state.tab = tab?.test ? tab.id : null;
  state.selectedCategories = new Set(tab?.cat ? [tab.cat] : []);
}

function visibleProducts() {
  return state.products.filter(
    (p) =>
      isAvailable(p) &&
      inTab(p) &&
      (state.selectedCategories.size === 0 || state.selectedCategories.has(p.category || "business"))
  );
}

function categoryCounts() {
  const counts = {};
  for (const p of state.products) {
    if (!isAvailable(p)) continue;
    const cat = p.category || "business";
    counts[cat] = (counts[cat] || 0) + 1;
  }
  return counts;
}

function uniqueSortedValues(key, multi) {
  const values = new Set();
  for (const p of visibleProducts()) {
    const raw = p[key];
    if (multi) {
      if (Array.isArray(raw)) raw.forEach((v) => v && values.add(v));
      continue;
    }
    if (raw !== null && raw !== undefined && raw !== "") {
      values.add(raw);
    }
  }
  const arr = [...values];
  const field = FILTER_FIELDS.find((f) => f.key === key);
  if (field?.rank) return arr.sort((a, b) => field.rank(a) - field.rank(b));
  if (typeof arr[0] === "number") {
    return arr.sort((a, b) => a - b);
  }
  return arr.sort((a, b) => a.localeCompare(b, "he"));
}

function renderCategoryTabs() {
  const container = document.getElementById("categoryTabs");
  if (!container) return;

  const available = state.products.filter(isAvailable);
  const tabs = TABS.filter((t) => available.some((p) => (t.test ? t.test(p) : (p.category || "business") === t.cat)));

  container.innerHTML = "";
  container.hidden = tabs.length === 0;

  const add = (label, isActive, tab) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "category-tab";
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-pressed", String(isActive));
    btn.textContent = label;
    btn.addEventListener("click", () => {
      selectTab(tab);
      state.activeFilters = {};
      state.searchText = "";
      renderFilters();
      renderProducts();
    });
    container.appendChild(btn);
  };

  add("הכל", !state.tab && state.selectedCategories.size === 0, null);
  for (const t of tabs) {
    add(t.label, t.test ? state.tab === t.id : !state.tab && state.selectedCategories.size === 1 && state.selectedCategories.has(t.cat), t);
  }
}

function renderCategoryFilter() {
  const container = document.getElementById("categoryFilter");
  if (!container) return;
  container.innerHTML = "";

  const counts = categoryCounts();
  const presentCategories = CATEGORY_ORDER.filter((id) => counts[id] > 0);
  if (presentCategories.length <= 1) {
    container.hidden = true;
    return;
  }
  container.hidden = false;

  const group = document.createElement("div");
  group.className = "filter-group";

  const label = document.createElement("label");
  label.textContent = "שימוש";
  group.appendChild(label);

  const list = document.createElement("div");
  list.className = "checkbox-list";

  for (const catId of presentCategories) {
    const id = `f-category-${catId}`;
    const wrapper = document.createElement("label");
    wrapper.setAttribute("for", id);

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.id = id;
    checkbox.value = catId;
    checkbox.checked = state.selectedCategories.has(catId);
    checkbox.addEventListener("change", () => {
      state.tab = null;
      state.activeFilters = {};
      if (checkbox.checked) {
        state.selectedCategories.add(catId);
      } else {
        state.selectedCategories.delete(catId);
      }
      renderFilters();
      renderProducts();
    });

    const text = document.createElement("span");
    text.textContent = `${CATEGORY_CONFIG[catId]?.label || catId} (${counts[catId]})`;

    wrapper.appendChild(checkbox);
    wrapper.appendChild(text);
    list.appendChild(wrapper);
  }

  group.appendChild(list);
  container.appendChild(group);
}

function renderFilterFields() {
  const container = document.getElementById("filterFields");
  container.innerHTML = "";

  for (const field of FILTER_FIELDS) {
    const values = uniqueSortedValues(field.key, field.multi);
    if (values.length === 0) continue;

    const group = document.createElement("div");
    group.className = "filter-group";

    const label = document.createElement("label");
    label.textContent = field.label;
    group.appendChild(label);

    const list = document.createElement("div");
    list.className = "checkbox-list";

    for (const value of values) {
      const id = `f-${field.key}-${values.indexOf(value)}`;
      const wrapper = document.createElement("label");
      wrapper.setAttribute("for", id);

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.id = id;
      checkbox.value = String(value);
      checkbox.addEventListener("change", () => {
        toggleFilterValue(field.key, value, checkbox.checked);
      });

      const text = document.createElement("span");
      text.textContent = field.format ? field.format(value) : value;

      wrapper.appendChild(checkbox);
      wrapper.appendChild(text);
      list.appendChild(wrapper);
    }

    group.appendChild(list);
    container.appendChild(group);
  }
}

function renderFilters() {
  renderCategoryTabs();
  renderCategoryFilter();
  renderFilterFields();
}

function toggleFilterValue(key, value, checked) {
  if (!state.activeFilters[key]) state.activeFilters[key] = new Set();
  if (checked) {
    state.activeFilters[key].add(value);
  } else {
    state.activeFilters[key].delete(value);
  }
  renderProducts();
}

function matchesFilters(p) {
  if (!isAvailable(p) || !inTab(p)) return false;
  if (state.selectedCategories.size > 0 && !state.selectedCategories.has(p.category || "business")) {
    return false;
  }

  const fieldsByKey = Object.fromEntries(FILTER_FIELDS.map((f) => [f.key, f]));

  for (const [key, valueSet] of Object.entries(state.activeFilters)) {
    if (valueSet.size === 0) continue;
    const field = fieldsByKey[key];
    if (field && field.multi) {
      const productValues = Array.isArray(p[key]) ? p[key] : [];
      if (![...valueSet].some((v) => productValues.includes(v))) return false;
    } else {
      if (!valueSet.has(p[key])) return false;
    }
  }

  if (state.searchText) {
    const haystack = Object.values(p)
      .flatMap((v) => (Array.isArray(v) ? v : [v]))
      .filter((v) => typeof v === "string" || typeof v === "number")
      .join(" ")
      .toLowerCase();
    const q = state.searchText.toLowerCase();
    // מק"ט: מתעלמים ממקפים ורווחים (580ADHZ, 580 adhz = 580-ADHZ)
    const bare = (s) => s.replace(/[\s\-–_.\/]/g, "");
    if (!haystack.includes(q) && !(bare(q) && bare(haystack).includes(bare(q)))) return false;
  }

  return true;
}

function createProductCard(p) {
  const card = document.createElement("div");
  card.className = "product-card";

  const top = document.createElement("div");
  top.className = "card-top";

  if (state.recommendedSkus.has(p.sku)) {
    const badge = document.createElement("span");
    badge.className = "recommended-badge";
    badge.textContent = "מומלץ";
    top.appendChild(badge);
  }

  card.appendChild(top);

  const imgWrap = document.createElement("div");
  imgWrap.className = "product-image-wrap clickable";
  imgWrap.setAttribute("role", "button");
  imgWrap.setAttribute("tabindex", "0");
  imgWrap.setAttribute("aria-label", `פרטים נוספים על ${p.name}`);
  const img = document.createElement("img");
  // תמונת הספק; אם היא חסומה - עוד ניסיון, אחר כך תמונת Dell, ובסוף כיתוב במקום סמל שבור
  const dell = (state.extras[String(p.sku || "").trim().toUpperCase()]?.images || [])[0];
  const backups = [p.image + (p.image.includes("?") ? "&" : "?") + "retry=1", dell].filter(Boolean);
  img.onerror = () => {
    const next = backups.shift();
    if (next) {
      img.src = next;
      return;
    }
    const missing = document.createElement("span");
    missing.className = "product-image-missing";
    missing.setAttribute("aria-hidden", "true"); // השם המלא כבר נקרא מהכרטיס
    missing.textContent = "התמונה לא זמינה כרגע";
    img.replaceWith(missing);
  };
  img.loading = "lazy";
  img.src = p.image;
  img.alt = p.name;
  imgWrap.appendChild(img);
  imgWrap.addEventListener("click", () => openProductModal(p));
  imgWrap.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openProductModal(p);
    }
  });
  card.appendChild(imgWrap);

  const name = document.createElement("h3");
  name.className = "product-name";
  const nameBtn = document.createElement("button");
  nameBtn.type = "button";
  nameBtn.textContent = p.name;
  nameBtn.addEventListener("click", () => openProductModal(p));
  name.appendChild(nameBtn);
  card.appendChild(name);

  const sku = document.createElement("p");
  sku.className = "product-sku";
  sku.textContent = `מק"ט: ${ltr(p.sku)}`;
  card.appendChild(sku);

  const spec = document.createElement("p");
  spec.className = "product-spec";
  const line = specLine(p);
  spec.textContent = line || p.rawSpec || "";
  card.appendChild(spec);

  const stockBadge = document.createElement("span");
  fillStockBadge(stockBadge, p);
  card.appendChild(stockBadge);

  const priceNote = document.createElement("p");
  fillPriceNote(priceNote, p);
  card.appendChild(priceNote);

  const footer = document.createElement("div");
  footer.className = "card-footer";
  {
    const more = document.createElement("button");
    more.type = "button";
    more.className = "details-btn";
    const x = state.extras[String(p.sku || "").trim().toUpperCase()];
    more.textContent = !x ? "מפרט מלא" : `מפרט, ${x.images.length === 1 ? "תמונה" : `${x.images.length} תמונות`}${x.video ? " וסרטון" : ""}`;
    more.setAttribute("aria-label", `${more.textContent}: ${p.name}`);
    more.addEventListener("click", () => openProductModal(p));
    footer.appendChild(more);
  }
  const waBtn = document.createElement("a");
  waBtn.className = "whatsapp-btn";
  waBtn.href = buildWhatsappUrl(singleProductMessage(p));
  waBtn.target = "_blank";
  waBtn.rel = "noopener";
  waBtn.textContent = whatsappLabel(p);
  footer.appendChild(waBtn);
  card.appendChild(footer);

  return card;
}

// שרת התמונות דוחה הרבה בקשות בבת אחת, לכן טוענים אחת אחרי השנייה עם ניסיון חוזר.
function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.alt = "";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function loadThumbs(gallery, main, urls, token) {
  if (urls.length < 2) {
    gallery.hidden = true;
    return;
  }
  for (const [i, url] of urls.entries()) {
    const img = (await loadImage(url)) || (await loadImage(url + "&retry=1"));
    if (gallery.loadToken !== token) return; // נפתח מוצר אחר
    if (!img) continue;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "gallery-thumb" + (i === 0 ? " active" : "");
    btn.setAttribute("aria-label", `תמונה ${i + 1} מתוך ${urls.length}`);
    btn.appendChild(img);
    btn.addEventListener("click", () => {
      main.onerror = () => {
        main.onerror = null;
        main.src = url + "&retry=1";
      };
      main.src = img.src;
      gallery.querySelectorAll(".active").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
    });
    gallery.appendChild(btn);
  }
}

// גלריה, תיאור ויתרונות למוצרים שיש להם מידע נוסף. למוצר בלי מידע החלון נשאר כרגיל.
// סרטון רשמי של Dell: נטען מהשרת שלהם רק אחרי לחיצה
function fillVideo(video, name) {
  const box = document.getElementById("modalVideo");
  box.innerHTML = "";
  box.hidden = !video;
  if (!video) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "video-poster";
  btn.setAttribute("aria-label", `הפעלת סרטון: ${name}`);
  const img = document.createElement("img");
  img.src = video.poster;
  img.alt = "";
  img.loading = "lazy";
  const label = document.createElement("span");
  label.className = "video-label";
  label.textContent = `▶ לצפייה בסרטון${video.length ? ` (${video.length})` : ""}`;
  btn.append(img, label);
  btn.addEventListener("click", () => {
    const frame = document.createElement("iframe");
    frame.src = `${video.src}&autoplay=true`;
    frame.title = `סרטון: ${name}`;
    frame.allow = "autoplay; fullscreen; encrypted-media";
    frame.allowFullscreen = true;
    box.replaceChildren(frame);
    frame.focus();
  });
  box.append(btn);
}

function fillExtras(p, extras) {
  fillVideo(extras?.video, p.name);
  const gallery = document.getElementById("modalGallery");
  const main = document.getElementById("modalImage");
  gallery.innerHTML = "";
  gallery.hidden = !extras;
  const box = document.getElementById("modalExtras");
  box.hidden = !extras;
  gallery.loadToken = null;
  main.onerror = null;
  if (!extras) return;

  const urls = extras.images && extras.images.length ? extras.images : [p.image]; // אין תמונות Dell - תמונת הספק
  main.onerror = () => {
    main.onerror = null;
    main.src = p.image; // אם תמונת Dell לא זמינה - תמונת הספק
  };
  main.src = urls[0];
  const token = {};
  gallery.loadToken = token;
  loadThumbs(gallery, main, urls, token);

  document.getElementById("modalIntro").textContent = extras.intro || "";
  const list = document.getElementById("modalHighlights");
  list.innerHTML = "";
  for (const text of extras.highlights || []) {
    const li = document.createElement("li");
    li.textContent = text;
    list.appendChild(li);
  }
}

// קישורים לחומרים הרשמיים של Dell (באנגלית). מוצר בלי קישורים - השורה מוסתרת.
const LINK_LABELS = [
  ["datasheet", "דף מוצר רשמי (PDF)"],
  ["guide", "מדריך מוצר (PDF)"],
  ["model3d", "צפו במוצר בתלת-ממד"],
  ["video", "סרטון מוצר"],
];

function fillLinks(p) {
  const box = document.getElementById("modalLinks");
  const links = state.links[String(p.sku || "").trim().toUpperCase()] || {};
  box.innerHTML = "";
  for (const [key, label] of LINK_LABELS) {
    if (!links[key]) continue;
    const a = document.createElement("a");
    a.className = "modal-link modal-link--" + key;
    a.href = links[key];
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = label;
    box.appendChild(a);
  }
  if (box.children.length) {
    const note = document.createElement("span");
    note.className = "modal-links-note";
    note.textContent = "מאתר Dell, באנגלית";
    box.appendChild(note);
  }
  box.hidden = !box.children.length;
}

function openProductModal(p) {
  document.getElementById("modalImage").src = p.image;
  document.getElementById("modalImage").alt = p.name;
  document.getElementById("modalProductName").textContent = p.name;
  document.getElementById("modalSku").textContent = `מק"ט: ${ltr(p.sku)}`;
  document.getElementById("modalSpec").textContent = specLine(p);

  fillStockBadge(document.getElementById("modalStockBadge"), p);

  document.getElementById("modalRecommendedBadge").hidden = !state.recommendedSkus.has(p.sku);

  fillPriceNote(document.getElementById("modalPriceNote"), p);

  const waBtn = document.getElementById("modalWhatsappBtn");
  waBtn.href = buildWhatsappUrl(singleProductMessage(p));
  waBtn.textContent = whatsappLabel(p);
  fillLinks(p);

  const specsTable = document.getElementById("modalSpecsTable");
  specsTable.innerHTML = "";
  const specsTitle = document.querySelector(".modal-specs-title");
  const extras = state.extras[String(p.sku || "").trim().toUpperCase()];
  fillExtras(p, extras);
  let fullSpecs = hebrewSpecs(p);
  if (extras) {
    // נתון שאומת מול Dell מחליף את השורה המקבילה של הספק
    const checked = new Set((extras.specs || []).map((s) => s.label));
    fullSpecs = [...(extras.specs || []), ...fullSpecs.filter((s) => !checked.has(s.label))];
  }
  const showFullSpecs = fullSpecs.length > 0;
  specsTitle.hidden = !showFullSpecs;
  specsTable.hidden = !showFullSpecs;
  for (const { label, value } of fullSpecs) {
    const row = document.createElement("tr");
    const th = document.createElement("th");
    th.textContent = label;
    const td = document.createElement("td");
    td.textContent = value;
    // ערך שמשלב עברית ואנגלית נקרא תמיד מימין לשמאל, גם כשהוא מתחיל באנגלית
    if (/[\u0590-\u05FF]/.test(value)) {
      td.dir = "rtl";
      td.style.unicodeBidi = "isolate";
    }
    row.appendChild(th);
    row.appendChild(td);
    specsTable.appendChild(row);
  }

  document.getElementById("productModal").hidden = false;
  document.querySelector("#productModal .modal-card").scrollTop = 0;
}

function closeProductModal() {
  document.getElementById("productModal").hidden = true;
  document.getElementById("modalVideo").innerHTML = ""; // עוצר את הסרטון
}

function setupModal() {
  document.getElementById("modalCloseBtn").addEventListener("click", closeProductModal);
  document.getElementById("productModal").addEventListener("click", (e) => {
    if (e.target.id === "productModal") closeProductModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeProductModal();
  });
}

// הסבר קצר בתחתית הרשימה
function createMonitorGuide() {
  const guide = document.createElement("section");
  guide.className = "charger-guide";
  guide.setAttribute("aria-labelledby", "monitorGuideTitle");
  guide.innerHTML = `<h2 id="monitorGuideTitle">איך בוחרים מסך?</h2><ul>
    <li><strong>גודל:</strong> 24 אינץ' מתאים לרוב השולחנות. 27 ומעלה נוח לשני חלונות זה לצד זה.</li>
    <li><strong>רזולוציה:</strong> Full HD מספיקה ל-24 אינץ'. ב-27 כדאי QHD, וב-32 כדאי 4K, כדי שהטקסט יהיה חד.</li>
    <li><strong>קצב רענון:</strong> 60Hz עד 120Hz לעבודה. 144Hz ומעלה למשחקים.</li>
    <li><strong>חיבור:</strong> במחשב נייד עם USB-C, בחלק מהמסכים כבל אחד מעביר תמונה וגם טוען. בדקו שיש במחשב חיבור מתאים.</li></ul>`;
  return guide;
}

function renderProducts() {
  const grid = document.getElementById("productsGrid");
  const emptyState = document.getElementById("emptyState");
  const resultsCount = document.getElementById("resultsCount");

  const filtered = state.products.filter(matchesFilters);
  const totalVisible = visibleProducts().length;

  grid.innerHTML = "";
  filtered.forEach((p) => grid.appendChild(createProductCard(p)));
  if (filtered.length) grid.appendChild(createMonitorGuide());

  resultsCount.textContent = `${filtered.length} מסכים מתוך ${totalVisible}`;
  emptyState.hidden = filtered.length !== 0;
  grid.hidden = filtered.length === 0;
}

function setupClearFilters() {
  document.getElementById("clearFiltersBtn").addEventListener("click", () => {
    state.activeFilters = {};
    selectTab(null);
    state.searchText = "";
    renderFilters();
    renderProducts();
  });
}

function setupMobileFilters() {
  const panel = document.getElementById("filtersPanel");
  const overlay = document.getElementById("filtersOverlay");
  const toggleBtn = document.getElementById("toggleFiltersBtn");

  const open = () => {
    panel.classList.add("open");
    overlay.style.display = "block";
  };
  const close = () => {
    panel.classList.remove("open");
    overlay.style.display = "none";
  };

  toggleBtn.addEventListener("click", open);
  overlay.addEventListener("click", close);
}

async function init() {
  await loadData();
  // קישור ישיר לתחום (למשל מהדיוור): ?cat=gaming
  const cat = new URLSearchParams(location.search).get("cat");
  const tab = TABS.find((t) => t.id === cat);
  if (tab) selectTab(tab);
  else if (cat && CATEGORY_ORDER.includes(cat)) state.selectedCategories = new Set([cat]);
  renderFilters();
  renderProducts();
  setupClearFilters();
  setupMobileFilters();
  setupModal();

  // קישור ישיר למוצר: ‎#OP-RD09-16000
  const sku = decodeURIComponent(location.hash.slice(1)).toUpperCase();
  const linked = sku && state.products.find((p) => isAvailable(p) && String(p.sku).toUpperCase() === sku);
  if (linked) openProductModal(linked);
}

init();
