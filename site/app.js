const WHATSAPP_NUMBER = "972506476817";
const HIDDEN_SKUS = new Set(["17194"]); // דפי ספק שאינם מוצר ולכן לא מוצגים ("בחירת תחנת עגינה")
const SHIPPING_PRICE = 30; // דמי משלוח שמתווספים להודעת ההזמנה בוואטסאפ

// סימני LRM סביב מק"ט, כדי ש-470-BFBN לא יוצג הפוך בתוך טקסט עברי (גם בוואטסאפ)
function ltr(text) {
  const LRM = String.fromCharCode(0x200e);
  return LRM + text + LRM;
}

const ACCESSORY_FILTER_FIELDS = [
  { key: "color", label: "צבע" },
  { key: "connectivity", label: "קישוריות" },
];

// כל נתון בשורה משלו והאחריות תמיד ראשונה, כדי שתופיע באותו מקום בכל הכרטיסים
function accessorySpecLine(p) {
  const parts = [];
  if (p.warranty_years) parts.push(`אחריות: ${p.warranty_years === 1 ? "שנה" : `${p.warranty_years} שנים`}`);
  if (p.color) parts.push(`צבע: ${p.color}`);
  if (p.connectivity) parts.push(`קישוריות: ${p.connectivity}`);
  return parts.join("\n");
}

function accessorySpecListForMessage(p) {
  const parts = [];
  if (p.color) parts.push(`צבע ${p.color}`);
  if (p.connectivity) parts.push(p.connectivity);
  if (p.warranty_years) parts.push(`אחריות ${p.warranty_years} שנים`);
  return parts.join(", ");
}

// סדר קבוע להצגת טאבים - מחלקה מוצגת רק אם יש בה מוצרים בפועל בנתונים
const CATEGORY_CONFIG = {
  chargers: { label: "מטענים" },
  speakers: { label: "רמקולים" },
  bags: { label: "תיקים" },
  headphones: { label: "אוזניות" },
  webcams: { label: "מצלמות" },
  mice: { label: "עכברים" },
  keyboards: { label: "מקלדות" },
  "keyboard-mouse-sets": { label: "סט מקלדת ועכבר" },
  "docking-stations": { label: "תחנות עגינה" },
};
for (const key of Object.keys(CATEGORY_CONFIG)) {
  CATEGORY_CONFIG[key].fields = ACCESSORY_FILTER_FIELDS;
  CATEGORY_CONFIG[key].specLine = accessorySpecLine;
  CATEGORY_CONFIG[key].specListForMessage = accessorySpecListForMessage;
}
const CATEGORY_ORDER = [
  "webcams",
  "headphones",
  "chargers",
  "docking-stations",
  "keyboard-mouse-sets",
  "keyboards",
  "mice",
  "speakers",
  "bags",
];

const state = {
  products: [],
  recommendedSkus: new Set(),
  extras: {}, // מידע ותמונות נוספים לפי מק"ט (data/product-extras.json)
  links: {}, // קישורים רשמיים של Dell לפי מק"ט: דף מוצר, תלת-ממד, סרטון (data/product-links.json)
  prices: {}, // מק"ט -> מחיר ללקוח (data/prices.json)
  selectedCategories: new Set(), // ריק = כל הקטגוריות
  activeFilters: {}, // key -> Set of selected values
  searchText: "",
};

function specLine(p) {
  const config = CATEGORY_CONFIG[p.category] || CATEGORY_CONFIG.mice;
  return config.specLine(p);
}

function specListForMessage(p) {
  const config = CATEGORY_CONFIG[p.category] || CATEGORY_CONFIG.mice;
  return config.specListForMessage(p);
}

function buildWhatsappUrl(text) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

// מחיר ללקוח מתוך data/prices.json (מק"ט -> מחיר בש"ח כולל מע"מ). מוצר בלי מחיר
// בקובץ מוצג כ"מחיר בהתאמה אישית".
function priceFor(p) {
  const v = state.prices[String(p.sku || "").trim().toUpperCase()];
  return typeof v === "number" && v > 0 ? v : null;
}

// מוצג באתר: מוצר במלאי, או מוצר במלאי בדרך שיש לו מחיר
function isAvailable(p) {
  return p.inStock || (p.incoming === true && priceFor(p) !== null);
}

function fillStockBadge(badge, p) {
  badge.className = `stock-badge ${p.inStock ? "in" : "incoming"}`;
  badge.textContent = p.inStock ? "במלאי" : "מלאי בדרך";
}

function formatPrice(v) {
  return `₪${v.toLocaleString("he-IL")}`;
}

function singleProductMessage(p) {
  const price = priceFor(p);
  if (price) {
    return `שלום, אני מעוניין להזמין: ${p.name} (מק"ט ${ltr(p.sku)})${p.inStock ? "" : " - מלאי בדרך"} במחיר ${formatPrice(price)} + ${formatPrice(SHIPPING_PRICE)} משלוח, סה"כ ${formatPrice(price + SHIPPING_PRICE)}${chargerMessageExtra(p)}`;
  }
  const specs = specListForMessage(p);
  const specsPart = specs ? `, עם המפרט: ${specs}` : "";
  return `שלום, אני מעוניין להזמין: ${p.name} (מק"ט ${ltr(p.sku)})${specsPart}${chargerMessageExtra(p)}`;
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
    el.textContent = "מחיר בהתאמה אישית";
  }
}

function whatsappLabel() {
  return "להזמנה";
}

async function loadData() {
  const [productsRes, recommendedRes, pricesRes, extrasRes, linksRes] = await Promise.all([
    fetch("data/products.json", { cache: "no-cache" }),
    fetch("data/recommended-skus.json", { cache: "no-cache" }),
    fetch("data/prices.json", { cache: "no-cache" }).catch(() => null),
    fetch("data/product-extras.json", { cache: "no-cache" }).catch(() => null),
    fetch("data/product-links.json", { cache: "no-cache" }).catch(() => null),
  ]);
  const products = (await productsRes.json()).filter((p) => !HIDDEN_SKUS.has(String(p.sku)));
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
  try {
    if (extrasRes && extrasRes.ok) state.extras = await extrasRes.json();
  } catch {
    state.extras = {};
  }
  try {
    if (linksRes && linksRes.ok) state.links = await linksRes.json();
  } catch {
    state.links = {};
  }
  state.prices = prices;
  // סדר המוצרים: לפי CATEGORY_ORDER, ובתוך כל מחלקה קודם במלאי ואז מלאי בדרך, לפי מחיר עולה
  const rank = (p) => {
    const i = CATEGORY_ORDER.indexOf(p.category);
    return i < 0 ? CATEGORY_ORDER.length : i; // מחלקה לא מוכרת - בסוף
  };
  const cost = (p) => priceFor(p) ?? Number.MAX_SAFE_INTEGER;
  state.products = products.sort((x, y) => rank(x) - rank(y) || cost(x) - cost(y));
  state.recommendedSkus = new Set(recommended);
}

// מוצרים שאינם במלאי ואינם בדרך לא מוצגים באתר כלל - הלקוח לא אמור לראות ולבקש הצעת
// מחיר על משהו שממילא לא זמין אצל הספק כרגע. אם לא נבחרה אף קטגוריה בסינון,
// מוצגות כל הקטגוריות.
function visibleProducts() {
  return state.products.filter(
    (p) =>
      isAvailable(p) &&
      (state.selectedCategories.size === 0 || state.selectedCategories.has(p.category || "mice"))
  );
}

function categoryCounts() {
  const counts = {};
  for (const p of state.products) {
    if (!isAvailable(p)) continue;
    const cat = p.category || "mice";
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
  if (typeof arr[0] === "number") {
    return arr.sort((a, b) => a - b);
  }
  return arr.sort((a, b) => a.localeCompare(b, "he"));
}

function renderCategoryTabs() {
  const container = document.getElementById("categoryTabs");
  if (!container) return;

  const counts = categoryCounts();
  const presentCategories = CATEGORY_ORDER.filter((id) => counts[id] > 0);

  container.innerHTML = "";
  if (presentCategories.length <= 1) {
    container.hidden = true;
    return;
  }
  container.hidden = false;

  const isAllActive = state.selectedCategories.size === 0;

  const allBtn = document.createElement("button");
  allBtn.type = "button";
  allBtn.className = "category-tab";
  allBtn.classList.toggle("active", isAllActive);
  allBtn.textContent = "הכל";
  allBtn.addEventListener("click", () => {
    if (isAllActive) return;
    state.selectedCategories = new Set();
    state.activeFilters = {};
    state.searchText = "";
    const searchInput = document.getElementById("searchInput");
    if (searchInput) searchInput.value = "";
    renderFilters();
    renderProducts();
  });
  container.appendChild(allBtn);

  for (const catId of presentCategories) {
    const isActive = state.selectedCategories.size === 1 && state.selectedCategories.has(catId);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "category-tab";
    btn.classList.toggle("active", isActive);
    btn.textContent = CATEGORY_CONFIG[catId]?.label || catId;
    btn.addEventListener("click", () => {
      if (isActive) return;
      state.selectedCategories = new Set([catId]);
      state.activeFilters = {};
      state.searchText = "";
      const searchInput = document.getElementById("searchInput");
      if (searchInput) searchInput.value = "";
      renderFilters();
      renderProducts();
    });
    container.appendChild(btn);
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
  label.textContent = "קטגוריות מוצרים";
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

  for (const field of ACCESSORY_FILTER_FIELDS) {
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
  if (!isAvailable(p)) return false;
  if (state.selectedCategories.size > 0 && !state.selectedCategories.has(p.category || "mice")) {
    return false;
  }

  const fieldsByKey = Object.fromEntries(ACCESSORY_FILTER_FIELDS.map((f) => [f.key, f]));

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
  const extras = state.extras[String(p.sku || "").trim().toUpperCase()];
  if (extras) {
    const more = document.createElement("button");
    more.type = "button";
    more.className = "details-btn";
    more.textContent = extras.images.length > 1 ? `מפרט ו-${extras.images.length} תמונות` : "תיאור ומפרט";
    more.setAttribute("aria-label", `${more.textContent}: ${p.name}`);
    more.addEventListener("click", () => openProductModal(p));
    footer.appendChild(more);
  }
  const waBtn = document.createElement("a");
  waBtn.className = "whatsapp-btn";
  waBtn.href = buildWhatsappUrl(singleProductMessage(p));
  waBtn.target = "_blank";
  waBtn.rel = "noopener";
  waBtn.textContent = whatsappLabel();
  if (needsFitCheck(p)) waBtn.dataset.chargerSku = p.sku;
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
function fillExtras(p, extras) {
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
  if (needsFitCheck(p)) waBtn.dataset.chargerSku = p.sku;
  else delete waBtn.dataset.chargerSku;
  const tagSlot = document.getElementById("modalServiceTag");
  tagSlot.replaceChildren(...(needsFitCheck(p) ? [createServiceTagField("modal")] : []));
  waBtn.textContent = whatsappLabel();
  fillLinks(p);

  const specsTable = document.getElementById("modalSpecsTable");
  specsTable.innerHTML = "";
  const specsTitle = document.querySelector(".modal-specs-title");
  const extras = state.extras[String(p.sku || "").trim().toUpperCase()];
  fillExtras(p, extras);
  let fullSpecs = Array.isArray(p.fullSpecs) ? p.fullSpecs : [];
  if (extras && extras.hideSupplierSpecs) fullSpecs = []; // נתון שגוי אצל הספק
  if (extras) fullSpecs = [...(extras.specs || []), ...fullSpecs];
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

function renderProducts() {
  const grid = document.getElementById("productsGrid");
  const emptyState = document.getElementById("emptyState");
  const resultsCount = document.getElementById("resultsCount");

  const filtered = state.products.filter(matchesFilters);
  const totalVisible = visibleProducts().length;

  grid.innerHTML = "";
  // קודם המוצרים, ומתחת למוצר האחרון בכל מחלקה - ההסבר שלה (אם יש)
  const lastCard = {};
  filtered.forEach((p) => {
    const card = createProductCard(p);
    grid.appendChild(card);
    lastCard[p.category] = card;
  });
  const guides = [
    ["webcams", filtered.some((p) => WEBCAM_PICKS.some((x) => x.skus.includes(p.sku))), () => createWebcamGuide(filtered)],
    ["chargers", filtered.some(isCharger), () => createChargerGuide()],
    ["headphones", filtered.some((p) => HEADSET_PICKS.some((x) => x.skus.includes(p.sku))), () => createHeadsetGuide(filtered)],
    ["docking-stations", filtered.some(isDock), () => createDockGuide(filtered)],
  ];
  for (const [category, show, make] of guides) {
    if (show && lastCard[category]) lastCard[category].after(make());
  }
  // מקלדות וסטים: הסבר אחד, מתחת לאחרון מבין שתי המחלקות
  if (filtered.some((p) => KEYBOARD_PICKS.some((x) => x.skus.includes(p.sku)))) {
    const target = lastCard.keyboards || lastCard["keyboard-mouse-sets"];
    if (target) target.after(createKeyboardGuide(filtered));
  }

  resultsCount.textContent = `${filtered.length} מוצרים מתוך ${totalVisible}`;
  emptyState.hidden = filtered.length !== 0;
  grid.hidden = filtered.length === 0;
}

function setupSearch() {
  const input = document.getElementById("searchInput");
  input.addEventListener("input", () => {
    state.searchText = input.value.trim();
    renderProducts();
  });
}

function setupClearFilters() {
  document.getElementById("clearFiltersBtn").addEventListener("click", () => {
    state.activeFilters = {};
    state.selectedCategories = new Set();
    state.searchText = "";
    document.getElementById("searchInput").value = "";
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
  // קישור ישיר לתחום (למשל מהדיוור): ?cat=webcams
  const cat = new URLSearchParams(location.search).get("cat");
  if (cat && CATEGORY_ORDER.includes(cat)) state.selectedCategories = new Set([cat]);
  renderFilters();
  renderProducts();
  setupSearch();
  setupClearFilters();
  setupMobileFilters();
  setupModal();

  // קישור ישיר למוצר: ‎#570-ABQN
  const sku = decodeURIComponent(location.hash.slice(1)).toUpperCase();
  const linked = sku && state.products.find((p) => isAvailable(p) && String(p.sku).toUpperCase() === sku);
  if (linked) openProductModal(linked);
}

init();
