// טופס הזמנה: לחיצה על "להזמנה" פותחת טופס, וההזמנה נשלחת ישר לממשק הניהול (admin.html) דרך שרת ההזמנות.
(function () {
  // בלי מחיר (data/prices.json) הטופס הוא בקשה להצעת מחיר, ועם מחיר הזמנה רגילה
  const ORDERS_API = "https://bizpro-orders.accessories-il.workers.dev/orders-api";
  document.body.insertAdjacentHTML("beforeend", `
  <dialog id="orderDialog" class="order-dialog" aria-labelledby="orderTitle"><form id="orderForm" novalidate>
    <button type="button" class="order-x" data-close aria-label="סגירה">&times;</button>
    <h2 id="orderTitle" tabindex="-1" autofocus>פרטי ההזמנה</h2>
    <p id="orderProduct" class="order-product"></p>
    <label>כמות<input id="orderQty" type="number" min="1" max="99" value="1" inputmode="numeric"></label>
    <div class="order-two"><label>שם פרטי *<input id="orderFirst" autocomplete="given-name"></label><label>שם משפחה *<input id="orderLast" autocomplete="family-name"></label></div>
    <div class="order-two"><label>רחוב ומספר בית *<input id="orderAddr" autocomplete="address-line1"></label><label>מספר דירה (אם יש)<input id="orderApt" maxlength="8" autocomplete="address-line2"></label></div>
    <div class="order-two"><label>עיר *<input id="orderCity" autocomplete="address-level2"></label><label>טלפון *<input id="orderPhone" type="tel" autocomplete="tel" dir="ltr"></label></div>
    <label>כתובת אימייל *<input id="orderMail" type="email" autocomplete="email" dir="ltr"></label>
    <label>הערות להזמנה<input id="orderNote" placeholder="לדוגמה, הערות למסירה"></label>
    <label>חשבונית על שם<input id="orderInv"></label>
    <p class="order-pay" id="orderPay"><strong>תשלום טלפוני.</strong> ניצור קשר לביצוע התשלום לכל המאוחר עד יום עסקים.</p>
    <label class="order-check"><input id="orderPromo" type="checkbox"><span>מעוניין לקבל עדכונים על מבצעים</span></label>
    <label class="order-check"><input id="orderTerms" type="checkbox"><span>קראתי ואני מסכים ל<a href="terms.html" target="_blank" rel="noopener">תקנון האתר</a> *</span></label>
    <p id="orderError" class="order-error" role="alert"></p>
    <button type="submit" id="orderSubmit" class="whatsapp-btn">לביצוע הזמנה</button>
    <button type="button" class="link-btn" data-close>ביטול</button>
  </form></dialog>`);

  document.body.insertAdjacentHTML("beforeend", `
  <dialog id="orderDone" class="order-dialog order-dialog--small" aria-labelledby="orderDoneTitle"><form method="dialog">
    <h2 id="orderDoneTitle">ההזמנה התקבלה</h2>
    <p>מספר פנייה: <strong id="orderDoneId"></strong></p>
    <p id="orderDoneText"></p>
    <button class="details-btn">סגירה</button>
  </form></dialog>`);
  const $ = (id) => document.getElementById(id);
  const val = (id) => $(id).value.replace(/\s+/g, " ").trim();
  const TOTAL = /במחיר ₪([\d,.]+) \+ ₪([\d,.]+) משלוח, סה"כ ₪[\d,.]+/;
  // "הרצל 1 דירה 34". גם מי שכתב "דירה 34" בשדה הדירה יקבל את המילה פעם אחת
  const fullAddr = () => {
    const apt = val("orderApt").replace(/^(מספר )?דירה\s*/, "");
    return val("orderAddr") + (apt ? " דירה " + apt : "");
  };
  let base = "";
  let orderKey = "";

  async function sendDirect(phone) {
    const btn = document.querySelector("#orderForm [type=submit]");
    const m = base.match(/להזמין:\s*(.+?)\s*\(מק"ט\s*([^)]+)\)/) || [];
    const tag = (base.match(/Service Tag של המחשב: ([A-Z0-9]{7})/i) || [])[1];
    orderKey = orderKey || Date.now().toString(36) + Math.random().toString(36).slice(2);
    btn.disabled = true;
    btn.textContent = "שולח…";
    try {
      const r = await fetch(ORDERS_API + "/new", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          key: orderKey, prod: m[1] || "", sku: (m[2] || "").replace(/[\u200e\u200f]/g, "").trim(), qty: qty(),
          name: val("orderFirst") + " " + val("orderLast"), addr: fullAddr(), city: val("orderCity"), phone, mail: val("orderMail"),
          inv: val("orderInv"), note: ["אתר המסכים", !priced() && "בקשה להצעת מחיר", val("orderNote"), tag && "Service Tag: " + tag].filter(Boolean).join(" | "),
          promo: $("orderPromo").checked, terms: true,
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (!r.ok) throw new Error(r.status);
      $("orderDoneId").textContent = (await r.json()).id;
      orderKey = "";
      $("orderForm").reset();
      $("orderDialog").close();
      $("orderDoneTitle").textContent = priced() ? "ההזמנה התקבלה" : "הפנייה התקבלה";
      $("orderDoneText").textContent = priced() ? "ניצור קשר לביצוע התשלום לכל המאוחר עד יום עסקים." : "נציג יחזור אליכם עם הצעת מחיר לכל המאוחר עד יום עסקים.";
      $("orderDone").showModal();
    } catch {
      $("orderError").textContent = "לא הצלחנו לקבל את הפנייה כרגע. הפרטים נשמרו בטופס, נסו שוב בעוד כמה דקות.";
    } finally {
      btn.disabled = false;
      btn.textContent = submitText();
    }
  }

  const qty = () => Math.min(99, Math.max(1, parseInt($("orderQty").value, 10) || 1));
  const num = (s) => Number(s.replace(/,/g, ""));
  // ההודעה המקורית של המוצר, עם סה"כ מעודכן לפי הכמות
  const message = () => base.replace(TOTAL, (_, p, s) => `במחיר ₪${p} + ₪${s} משלוח, סה"כ ₪${(num(p) * qty() + num(s)).toLocaleString("he-IL")}`);
  const priced = () => TOTAL.test(base);
  const submitText = () => (priced() ? "לביצוע הזמנה" : "לשליחת הבקשה");
  const showProduct = () => {
    $("orderTitle").textContent = priced() ? "פרטי ההזמנה" : "בקשה להצעת מחיר";
    $("orderPay").innerHTML = priced() ? "<strong>תשלום טלפוני.</strong> ניצור קשר לביצוע התשלום לכל המאוחר עד יום עסקים." : "<strong>בלי התחייבות.</strong> נציג יחזור אליכם עם מחיר לכל המאוחר עד יום עסקים.";
    $("orderSubmit").textContent = submitText();
    $("orderProduct").textContent = message().split("\n")[0].replace(/^.*?להזמין:\s*/, "").replace(/ (?=במחיר ₪)/, "\n"); // שם ומק"ט בשורה אחת, מחיר בשורה שנייה
  };

  document.addEventListener("click", (e) => {
    const link = e.target.closest("a.whatsapp-btn");
    if (link) {
      base = new URL(link.href).searchParams.get("text") || "";
      if (!base) return;
      e.preventDefault();
      $("orderQty").value = 1;
      orderKey = "";
      $("orderError").textContent = "";
      showProduct();
      $("orderDialog").showModal();
    }
    if (e.target.closest("[data-close]")) e.target.closest("dialog").close();
  });
  // לחיצה על הרקע מחוץ לטופס סוגרת אותו; מה שהוקלד נשמר
  $("orderDialog").addEventListener("pointerdown", (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    if (e.target === e.currentTarget && outside) e.currentTarget.close();
  });
  $("orderQty").addEventListener("input", showProduct);

  $("orderForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const phone = val("orderPhone").replace(/\D/g, "").replace(/^972/, "0");
    const bad = [
      [val("orderFirst"), "orderFirst", "חסר שם פרטי"],
      [val("orderLast"), "orderLast", "חסר שם משפחה"],
      [val("orderAddr").length > 2, "orderAddr", "חסרים רחוב ומספר בית"],
      [val("orderCity").length > 1, "orderCity", "חסרה עיר"],
      [/^0\d{8,9}$/.test(phone), "orderPhone", "מספר הטלפון לא תקין"],
      [/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val("orderMail")), "orderMail", "כתובת האימייל לא תקינה"],
      [$("orderTerms").checked, "orderTerms", "צריך לאשר את התקנון"],
    ].find(([ok]) => !ok);
    $("orderError").textContent = bad ? bad[2] : "";
    document.querySelectorAll("#orderForm [aria-invalid]").forEach((x) => { x.removeAttribute("aria-invalid"); x.removeAttribute("aria-describedby"); });
    if (bad) {
      const field = $(bad[1]);
      field.setAttribute("aria-invalid", "true");
      field.setAttribute("aria-describedby", "orderError");
      return field.focus();
    }
    sendDirect(phone);
  });
})();
