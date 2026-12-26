// קטלוג מסכי Dell מ-cms.co.il לאתר המסכים (site/monitors). מריצים: npm run scrape:monitors
// כמו סקרייפר האביזרים, חייב לרוץ ממחשב רגיל. התמונות נשמרות באתר עצמו, כדי שייטענו מכל רשת.
import * as cheerio from "cheerio";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SITE = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "site", "monitors");
const OUT = path.join(SITE, "data", "products.json");
const IMAGES = path.join(SITE, "images", "products");
const LIST_URL = "https://cms.co.il/product-category/screens/brand-dell/";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pause = () => sleep(process.env.SCRAPE_NO_DELAY ? 0 : 1000 + Math.random() * 700);

async function get(url) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": "CatalogBot/1.0" }, signal: AbortSignal.timeout(30000) });
      if (r.ok) return r;
      throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status });
    } catch (e) {
      if (i >= 1 || e.status === 404) throw e;
      await sleep(3000);
    }
  }
}

const RESOLUTIONS = {
  "1280x1024": "SXGA", "1920x1080": "Full HD", "1920x1200": "WUXGA", "2560x1080": "Ultrawide FHD", "2560x1440": "QHD",
  "3440x1440": "Ultrawide QHD", "3840x1600": "Ultrawide QHD+", "3840x2160": "4K", "5120x1440": "Dual QHD", "5120x2160": "5K2K", "6144x2560": "6K",
};

// שדות הסינון נגזרים משורת המפרט הקצרה, משם המוצר ומטבלת המפרט
function derive(p, cls) {
  const raw = p.rawSpec, spec = (l) => p.fullSpecs.find((s) => s.label.toLowerCase() === l)?.value || "";
  const yes = (l) => /^yes/i.test(spec(l));
  const r = raw.match(/(\d{4})\s*x\s*(\d{4})/i), key = r ? `${r[1]}x${r[2]}` : "";
  const hz = [...raw.matchAll(/(\d{2,3})\s*hz/gi)].map((m) => +m[1]);
  const all = raw + " | " + p.name;
  const inch = Math.round(parseFloat(spec("size inche"))); // הגודל המדויק מטבלת המפרט; השורה הקצרה לפעמים מעוגלת לא נכון
  p.size = inch >= 10 && inch <= 60 ? inch : +(raw.match(/^(\d{2})/) || [])[1] || null;
  p.resolution = key ? `${RESOLUTIONS[key] || ""} (${key.replace("x", "×")})`.trim() : null;
  p.hz = hz.length ? Math.max(...hz) : null;
  p.warranty_years = +(raw.match(/(\d)\s*year/i) || [])[1] || null;
  p.ports = [["HDMI", /hdmi/i], ["DisplayPort", /display\s*port/i], ["USB-C", /usb-c/i], ["Thunderbolt", /thunderbolt/i], ["VGA", /\bvga\b/i], ["רשת", /rj-?45/i]]
    .filter(([n, re]) => re.test(n === "Thunderbolt" ? all + spec("connectivity") : all)).map(([n]) => n);
  p.panel = /oled/i.test(p.name + spec("panel type")) ? "OLED" : spec("panel type") || null;
  const camera = /webcam|conferencing/i.test(p.name) || !!spec("מצלמה קדמית");
  p.features = [
    [yes("height-adjustable"), "גובה מתכוונן"], [yes("pivot"), "סיבוב לאורך"], [yes("internal speakers"), "רמקולים מובנים"],
    [camera, "מצלמה מובנית"], [/\bhub\b/i.test(p.name), "תחנת עגינה מובנית"], [/curved/i.test(p.name), "מסך קעור"], [/touch/i.test(all), "מסך מגע"], [/portable/i.test(p.name), "מסך נייד"],
  ].filter(([on]) => on).map(([, n]) => n);
  p.category = /alienware/i.test(p.name) || p.hz >= 240 ? "gaming" : camera ? "video" : /product_cat--?-?u\b/.test(cls) || /ultrasharp/i.test(p.name) ? "ultrasharp" : /product_cat--?-?s-se/.test(cls) ? "home" : "business";
}

async function list() {
  const found = new Map();
  let pages = 1;
  for (let n = 1; n <= pages; n++) {
    if (n > 1) await pause();
    const $ = cheerio.load(await (await get(n === 1 ? LIST_URL : `${LIST_URL}page/${n}/`)).text());
    if (n === 1) {
      try { pages = parseInt(JSON.parse($(".shop-data-filters").attr("data-shop-filters")).max_page, 10) || 1; } catch { /* עמוד יחיד */ }
      if (pages === 1) $("a.page-numbers").each((_, a) => { pages = Math.max(pages, parseInt($(a).text(), 10) || 1); });
    }
    $(".electron-loop-product").each((_, el) => {
      const e = $(el), a = e.find("h6.product-name a").first(), img = e.find(".thumb-wrapper img").first(), cls = e.attr("class") || "";
      const sku = e.find(".electron-sku").first().text().trim(), name = a.text().replace(/\s+/g, " ").trim(), inStock = /\binstock\b/.test(cls);
      if (!sku || !name) return;
      found.set(sku, { cls, p: { sku, name, url: a.attr("href"), source: img.attr("data-lazy-src") || img.attr("src") || "", inStock, incoming: !inStock && e.find(".incoming-stock").length > 0, rawSpec: e.find(".product-attributes").first().text().replace(/\s+/g, " ").trim(), fullSpecs: [] } });
    });
  }
  console.log(`נמצאו ${found.size} מסכים ב-${pages} עמודים`);
  return [...found.values()];
}

async function saveImage(p, before) {
  if (before?.source === p.source && before.image?.startsWith("images/")) {
    if (await fs.access(path.join(SITE, before.image)).then(() => true, () => false)) return before.image;
  }
  const ext = { "image/avif": "avif", "image/webp": "webp", "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif" };
  const r = await get(p.source), type = ext[(r.headers.get("content-type") || "").split(";")[0]], data = Buffer.from(await r.arrayBuffer());
  if (!type || data.length < 500 || data.length > 3e6) throw new Error("לא תמונה תקינה");
  const file = `${p.sku.replace(/[^\w-]/g, "_")}.${type}`;
  await fs.writeFile(path.join(IMAGES, file), data);
  return `images/products/${file}`;
}

async function main() {
  const old = await fs.readFile(OUT, "utf-8").then(JSON.parse, () => []);
  const byOld = new Map(old.map((p) => [p.sku, p]));
  const items = await list();
  if (items.length < 10 || (old.length && items.length < old.length * 0.8)) throw new Error(`נאספו רק ${items.length} מסכים (קודם ${old.length}) - לא מעדכנים`);
  await fs.mkdir(IMAGES, { recursive: true });
  await fs.mkdir(path.dirname(OUT), { recursive: true });
  let failed = 0;
  for (const { p, cls } of items) {
    const before = byOld.get(p.sku);
    if (p.inStock || p.incoming) {
      await pause();
      try {
        const $ = cheerio.load(await (await get(p.url)).text());
        $(".woocommerce-product-attributes tr").each((_, row) => {
          const label = $(row).find(".woocommerce-product-attributes-item__label").text().trim(), value = $(row).find(".woocommerce-product-attributes-item__value").text().replace(/[ \t]+/g, " ").trim();
          if (label && value) p.fullSpecs.push({ label, value });
        });
      } catch (e) { failed++; console.error(`  מפרט נכשל: ${p.sku} ${e.message}`); }
      if (!p.fullSpecs.length && before) p.fullSpecs = before.fullSpecs || [];
      try { p.image = await saveImage(p, before); } catch (e) { p.image = before?.image || p.source; console.error(`  תמונה נכשלה: ${p.sku} ${e.message}`); }
    } else {
      p.fullSpecs = before?.fullSpecs || [];
      p.image = before?.image || p.source;
    }
    derive(p, cls);
  }
  const used = new Set(items.map(({ p }) => path.basename(p.image)));
  for (const f of await fs.readdir(IMAGES)) if (!used.has(f)) await fs.unlink(path.join(IMAGES, f));
  await fs.writeFile(OUT, JSON.stringify(items.map((x) => x.p), null, 1) + "\n", "utf-8");
  console.log(`RESULT saved ${items.length} monitors, available ${items.filter(({ p }) => p.inStock || p.incoming).length}, spec failures ${failed}`);
}

main().catch((e) => { console.error("ERROR monitors:", e.message); process.exitCode = 1; });
