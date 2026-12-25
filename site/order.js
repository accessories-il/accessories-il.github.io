// טופס הזמנה: לחיצה על "להזמנה" פותחת טופס, והשליחה פותחת הודעת וואטסאפ מוכנה עם כל הפרטים.
// את ההודעה מדביקים בממשק ניהול ההזמנות. שמות השדות כאן חייבים להתאים למה שהממשק מזהה.
(function () {
  const ADMIN_URL = "https://claude.ai/artifact/K8iqXZtsABRN3PFTp3WVga"; // נפתח רק למי שמחובר לחשבון של בעל האתר
  const ADMIN_CODE = "1234"; // מסך כניסה בלבד, לא אבטחה: הקוד גלוי בקובץ. ההגנה היא החיבור לחשבון
  const LINES = [
    ["orderFirst", "שם פרטי"], ["orderLast", "שם משפחה"], ["orderAddr", "רחוב"], ["orderCity", "עיר"],
    ["orderPhone", "טלפון"], ["orderMail", "אימייל"], ["orderInv", "חשבונית על שם"], ["orderNote", "הערות"],
  ];
  document.body.insertAdjacentHTML("beforeend", `
  <dialog id="orderDialog" class="order-dialog" aria-labelledby="orderTitle"><form id="orderForm" novalidate>
    <h2 id="orderTitle">פרטי ההזמנה</h2>
    <p id="orderProduct" class="order-product"></p>
    <label>כמות<input id="orderQty" type="number" min="1" max="99" value="1" inputmode="numeric"></label>
    <div class="order-two"><label>שם פרטי *<input id="orderFirst" autocomplete="given-name"></label><label>שם משפחה *<input id="orderLast" autocomplete="family-name"></label></div>
    <div class="order-two"><label>רחוב ומספר בית *<input id="orderAddr" autocomplete="street-address"></label><label>עיר *<input id="orderCity" autocomplete="address-level2"></label></div>
    <label>טלפון *<input id="orderPhone" type="tel" autocomplete="tel" dir="ltr"></label>
    <label>כתובת אימייל *<input id="orderMail" type="email" autocomplete="email" dir="ltr"></label>
    <label>הערות להזמנה<input id="orderNote" placeholder="לדוגמה, הערות למסירה"></label>
    <label>חשבונית על שם<input id="orderInv"></label>
    <p class="order-pay"><strong>תשלום טלפוני.</strong> ניצור קשר לביצוע התשלום לכל המאוחר עד יום עסקים.</p>
    <label class="order-check"><input id="orderPromo" type="checkbox"><span>מעוניין לקבל עדכונים על מבצעים</span></label>
    <label class="order-check"><input id="orderTerms" type="checkbox"><span>קראתי ואני מסכים ל<a href="terms.html" target="_blank" rel="noopener">תקנון האתר</a> *</span></label>
    <p id="orderError" class="order-error" role="alert"></p>
    <button type="submit" class="whatsapp-btn">המשך לשליחה בוואטסאפ</button>
    <p class="order-hint">תיפתח הודעה מוכנה. ההזמנה נשלחת רק אחרי לחיצה על "שלח" בוואטסאפ.</p>
    <button type="button" class="link-btn" data-close>ביטול</button>
  </form></dialog>
  <dialog id="adminDialog" class="order-dialog order-dialog--small" aria-labelledby="adminTitle"><form id="adminForm" novalidate>
    <h2 id="adminTitle">כניסת מנהל</h2>
    <label>סיסמה<input id="adminCode" type="password" inputmode="numeric" autocomplete="off"></label>
    <p id="adminError" class="order-error" role="alert"></p>
    <button type="submit" class="details-btn">כניסה</button>
    <button type="button" class="link-btn" data-close>ביטול</button>
  </form></dialog>`);

  const $ = (id) => document.getElementById(id);
  const val = (id) => $(id).value.replace(/\s+/g, " ").trim();
  const TOTAL = /במחיר ₪([\d,.]+) \+ ₪([\d,.]+) משלוח, סה"כ ₪[\d,.]+/;
  let base = "";

  const qty = () => Math.min(99, Math.max(1, parseInt($("orderQty").value, 10) || 1));
  const num = (s) => Number(s.replace(/,/g, ""));
  // ההודעה המקורית של המוצר, עם סה"כ מעודכן לפי הכמות
  const message = () => base.replace(TOTAL, (_, p, s) => `במחיר ₪${p} + ₪${s} משלוח, סה"כ ₪${(num(p) * qty() + num(s)).toLocaleString("he-IL")}`);
  const showProduct = () => {
    $("orderProduct").textContent = message().split("\n")[0].replace(/^.*?להזמין:\s*/, "").replace(/ (?=במחיר ₪)/, "\n"); // שם ומק"ט בשורה אחת, מחיר בשורה שנייה
  };

  document.addEventListener("click", (e) => {
    const link = e.target.closest("a.whatsapp-btn");
    if (link) {
      base = new URL(link.href).searchParams.get("text") || "";
      if (!base) return;
      e.preventDefault();
      $("orderQty").value = 1;
      $("orderError").textContent = "";
      showProduct();
      $("orderDialog").showModal();
    }
    if (e.target.closest("[data-close]")) e.target.closest("dialog").close();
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
    if (bad) return $(bad[1]).focus();
    const lines = LINES.map(([id, label]) => [label, id === "orderPhone" ? phone : val(id)]).filter(([, v]) => v);
    lines.unshift(["כמות", qty()]);
    lines.push(["עדכונים על מבצעים", $("orderPromo").checked ? "כן" : "לא"], ["אישור תקנון", "כן"]);
    const text = message() + "\n\n" + lines.map(([l, v]) => `${l}: ${v}`).join("\n");
    window.open(buildWhatsappUrl(text), "_blank", "noopener");
    $("orderDialog").close();
  });

  $("adminLink").addEventListener("click", () => {
    $("adminForm").reset();
    $("adminError").textContent = "";
    $("adminDialog").showModal();
  });
  $("adminForm").addEventListener("submit", (e) => {
    e.preventDefault();
    if (val("adminCode") !== ADMIN_CODE) {
      $("adminError").textContent = "סיסמה שגויה";
      return $("adminCode").select();
    }
    window.open(ADMIN_URL, "_blank", "noopener");
    $("adminDialog").close();
  });
})();
