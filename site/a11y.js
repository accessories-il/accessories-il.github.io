// תפריט נגישות: כל אפשרות מוסיפה מחלקה ל-<html>, והבחירות נשמרות בדפדפן של המשתמש.
(function () {
  const KEY = "a11ySettings";
  const OPTIONS = [
    { group: "טקסט", id: "text", label: "הגדלת טקסט", steps: 3 },
    { group: "טקסט", id: "spacing", label: "ריווח שורות" },
    { group: "טקסט", id: "align", label: "יישור טקסט לימין" },
    { group: "טקסט", id: "font", label: "גופן קריא" },
    { group: "תצוגה", id: "contrast", label: "ניגודיות גבוהה" },
    { group: "תצוגה", id: "gray", label: "גווני אפור" },
    { group: "תצוגה", id: "noimg", label: "הסתרת תמונות" },
    { group: "תצוגה", id: "still", label: "עצירת אנימציות" },
    { group: "ניווט", id: "links", label: "הדגשת קישורים וכפתורים" },
    { group: "ניווט", id: "mask", label: "מסכת קריאה" },
    { group: "ניווט", id: "focus", label: "מסגרת מיקוד בולטת" },
    { group: "ניווט", id: "cursor", label: "סמן עכבר גדול" },
  ];
  const root = document.documentElement;
  let state = {};
  try {
    state = JSON.parse(localStorage.getItem(KEY) || "{}") || {};
  } catch {
    state = {};
  }
  // רשת ביטחון: כתובת עם ?a11y=reset מחזירה את כל ההגדרות לברירת המחדל
  if (new URLSearchParams(location.search).get("a11y") === "reset") state = {};

  const el = (tag, attrs = {}, text) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (text !== undefined) e.textContent = text;
    return e;
  };

  const wrap = el("div", { id: "a11y-root" });
  const toggle = el("button", { type: "button", class: "a11y-toggle", "aria-label": "אפשרויות נגישות", "aria-expanded": "false", "aria-controls": "a11y-panel" });
  toggle.innerHTML = '<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><circle cx="12" cy="4.2" r="2.2" fill="currentColor"/><path d="M4 8.2l8 1.6 8-1.6M12 9.8v4.6m0 0l-3.6 6.4m3.6-6.4l3.6 6.4" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const panel = el("div", { id: "a11y-panel", class: "a11y-panel", role: "dialog", "aria-label": "נגישות", hidden: "" });
  const head = el("div", { class: "a11y-head" });
  head.append(el("h2", {}, "נגישות"));
  const reset = el("button", { type: "button", class: "a11y-small" }, "↺ איפוס הכול");
  const close = el("button", { type: "button", class: "a11y-small", "aria-label": "סגירת תפריט הנגישות" }, "✕");
  head.append(reset, close);
  panel.append(head);

  const buttons = {};
  let group;
  for (const o of OPTIONS) {
    if (o.group !== group) {
      group = o.group;
      panel.append(el("h3", {}, group));
      panel.append(el("div", { class: "a11y-grid" }));
    }
    if (o.steps) {
      // גודל טקסט: כפתורי הקטנה והגדלה, כך שתמיד אפשר לחזור לגודל הרגיל
      const box = el("div", { class: "a11y-opt a11y-stepper", role: "group", "aria-label": o.label });
      const minus = el("button", { type: "button", class: "a11y-step", "aria-label": "הקטנת טקסט" }, "−");
      const plus = el("button", { type: "button", class: "a11y-step", "aria-label": "הגדלת טקסט" }, "+");
      const label = el("span", { class: "a11y-opt-label", "aria-live": "polite" });
      minus.addEventListener("click", () => {
        state[o.id] = Math.max(0, (state[o.id] || 0) - 1);
        apply();
      });
      plus.addEventListener("click", () => {
        state[o.id] = Math.min(o.steps, (state[o.id] || 0) + 1);
        apply();
      });
      box.append(plus, label, minus);
      buttons[o.id] = { box, label, minus, plus };
      panel.lastChild.append(box);
      continue;
    }
    const b = el("button", { type: "button", class: "a11y-opt", "aria-pressed": "false" });
    b.append(el("span", { class: "a11y-opt-label" }, o.label), el("span", { class: "a11y-opt-state", "aria-hidden": "true" }));
    b.addEventListener("click", () => {
      state[o.id] = state[o.id] ? 0 : 1;
      apply();
    });
    buttons[o.id] = b;
    panel.lastChild.append(b);
  }
  const statement = el("button", { type: "button", class: "a11y-statement-link" }, "הצהרת נגישות");
  panel.append(statement);
  wrap.append(panel, toggle);

  const mask = el("div", { class: "a11y-maskbar", "aria-hidden": "true" });

  const dialog = el("div", { class: "a11y-statement", role: "dialog", "aria-modal": "true", "aria-labelledby": "a11yStatementTitle", hidden: "" });
  dialog.innerHTML = `<div class="a11y-statement-card">
    <button type="button" class="a11y-small a11y-statement-close" aria-label="סגירה">✕</button>
    <h2 id="a11yStatementTitle">הצהרת נגישות</h2>
    <p>אנו רואים חשיבות במתן שירות שוויוני לכל המשתמשים, ופועלים להתאים את האתר לדרישות התקן הישראלי ת"י 5568 ברמה AA.</p>
    <p>באתר תפריט נגישות (הכפתור בפינת המסך) שמאפשר להגדיל טקסט, להגביר ניגודיות, להציג בגווני אפור, להסתיר תמונות, לעצור אנימציות, להדגיש קישורים, להציג מסכת קריאה ומסגרת מיקוד, ולהגדיל את סמן העכבר. ההגדרות נשמרות בדפדפן שלכם.</p>
    <p>האתר תומך בניווט במקלדת (Tab, ‏Enter ו-Esc), כולל קישור לדילוג ישירות למוצרים, ובתמונות המוצרים יש טקסט חלופי. האתר נבדק בכלי בדיקה אוטומטי ובמעבר במקלדת.</p>
    <p>ייתכן שחלקים באתר עדיין אינם נגישים במלואם. נשמח לקבל פניות בנושא ונפעל לטפל בהן.</p>
    <p><strong>פניות בנושא נגישות:</strong> מיטל לייבה, אשת קשר לנגישות</p>
    <p>דוא"ל: <a href="mailto:letters@bizzpro.co.il">letters@bizzpro.co.il</a><br>וואטסאפ: <a href="https://wa.me/972506476817" target="_blank" rel="noopener"><bdi>050-6476817</bdi></a></p>
    <p>כדי שנוכל לטפל מהר, כדאי לציין באיזה דף נתקלתם בבעיה, מה ניסיתם לעשות, ובאיזה דפדפן או תוכנת עזר השתמשתם.</p>
    <p class="a11y-statement-date">עודכן: דצמבר 2026</p>
  </div>`;

  function apply() {
    for (const o of OPTIONS) {
      const v = state[o.id] || 0;
      if (o.steps) {
        for (let i = 1; i <= o.steps; i++) root.classList.toggle(`a11y--${o.id}-${i}`, v === i);
        const s = buttons[o.id];
        s.label.textContent = v ? `טקסט: ${["", "גדול", "גדול יותר", "הכי גדול"][v]}` : "גודל טקסט: רגיל";
        s.minus.disabled = v === 0;
        s.plus.disabled = v === o.steps;
        s.box.classList.toggle("on", v > 0);
        continue;
      }
      root.classList.toggle(`a11y--${o.id}`, !!v);
      buttons[o.id].setAttribute("aria-pressed", String(!!v));
      buttons[o.id].lastChild.textContent = v ? "✓ פעיל" : "";
    }
    mask.hidden = !state.mask;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* אין אחסון - ההגדרות חיות עד סגירת הדף */
    }
  }

  function openPanel(open) {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    if (open) panel.querySelector(".a11y-opt button, button.a11y-opt").focus();
    else toggle.focus();
  }

  function openStatement(open) {
    dialog.hidden = !open;
    if (open) dialog.querySelector(".a11y-statement-close").focus();
    else statement.focus();
  }

  toggle.addEventListener("click", () => openPanel(panel.hidden));
  close.addEventListener("click", () => openPanel(false));
  reset.addEventListener("click", () => {
    state = {};
    apply();
  });
  statement.addEventListener("click", () => openStatement(true));
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog || e.target.closest(".a11y-statement-close")) openStatement(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!dialog.hidden) openStatement(false);
    else if (!panel.hidden) openPanel(false);
  });
  // מסכת קריאה: פס שקוף שעוקב אחרי העכבר. מזיזים רק פעם אחת בכל פריים, עם transform בלבד
  let maskY = window.innerHeight / 2;
  let maskFrame = 0;
  const moveMask = () => {
    maskFrame = 0;
    mask.style.transform = `translateY(${Math.round(maskY - 60)}px)`;
  };
  document.addEventListener("pointermove", (e) => {
    if (!state.mask) return;
    maskY = e.clientY;
    if (!maskFrame) maskFrame = requestAnimationFrame(moveMask);
  }, { passive: true });
  moveMask();

  document.body.append(wrap, mask, dialog);
  apply();
})();
