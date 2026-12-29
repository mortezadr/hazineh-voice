"use strict";
const $ = id => document.getElementById(id);
const faNum = n => window.HazinehParser.formatAmountFa(n);
const parseAmount = v => window.HazinehParser.parseAmountInput(v);
// ورودی مبلغ: موقع تایپ جداکنندهٔ هزارگان می‌گیرد (۱٬۲۳۴٬۵۶۷)
function bindAmountInput(el) {
  if (!el || el.dataset.amountBound) return;
  el.dataset.amountBound = "1";
  el.addEventListener("input", () => {
    const v = parseAmount(el.value);
    el.value = v ? faNum(v) : "";
  });
}
/* ---------- دسته‌بندی‌ها (قابل سفارشی‌سازی) ---------- */
const P_ = window.HazinehParser;
const CATS_KEY = "hazineh-categories-v1";
const loadCategories = () => {
  try { const v = JSON.parse(localStorage.getItem(CATS_KEY)) || {};
    return { expense: P_.normalizeCategoryList(v.expense, "expense"),
             income: P_.normalizeCategoryList(v.income, "income") }; }
  catch { return { expense: P_.normalizeCategoryList(null, "expense"),
                   income: P_.normalizeCategoryList(null, "income") }; }
};
let categoriesList = loadCategories();
const saveCategories = () => { try { localStorage.setItem(CATS_KEY, JSON.stringify(categoriesList)); } catch {} };
const CATEGORIES = () => categoriesList.expense.map(m => m.name);
const INCOME_CATEGORIES = () => categoriesList.income.map(m => m.name);
const entryType = e => P_.entryType(e);
const catMeta = (c, type) => {
  const name = P_.normalizeCategory(c);
  const pools = type ? [categoriesList[type]] : [categoriesList.expense, categoriesList.income];
  for (const pool of pools) { const m = pool.find(x => x.name === name); if (m) return m; }
  return { name, icon: "📦", color: "#64748b" };
};
const catIcon = (c, type) => catMeta(c, type).icon || "📦";
const catLabel = (c, type) => catIcon(c, type) + " " + P_.normalizeCategory(c);
const catOptions = (sel, type) => {
  const list = categoriesList[type === "income" ? "income" : "expense"].slice();
  const selName = P_.normalizeCategory(sel);
  if (selName && !list.some(m => m.name === selName))
    list.splice(list.length - 1, 0, { name: selName, icon: "📦", color: "#64748b" });
  return list.map(m => `<option value="${escapeHtml(m.name)}" ${m.name === selName ? "selected" : ""}>${m.icon} ${escapeHtml(m.name)}</option>`).join("");
};
const typeOptions = sel =>
  `<option value="expense" ${sel !== "income" ? "selected" : ""}>💸 هزینه</option>` +
  `<option value="income" ${sel === "income" ? "selected" : ""}>💰 درآمد</option>`;

/* ---------- کارت‌های بانکی (قابل سفارشی‌سازی) ---------- */
const CARDS_KEY = "hazineh-cards-v1";
const loadCards = () => { try { const v = JSON.parse(localStorage.getItem(CARDS_KEY));
  return Array.isArray(v) ? P_.normalizeCards(v) : P_.CARDS.slice(); }
  catch { return P_.CARDS.slice(); } };
let cardsList = loadCards();
let backupDirty = false; // کارت‌ها/هزینه‌های ثابت عوض شده‌اند و باید پشتیبان بروند
const saveCards = () => { try { localStorage.setItem(CARDS_KEY, JSON.stringify(cardsList)); } catch {} };
// فقط کارت‌های فهرست کاربر معتبرند؛ برای نمایش، نام تمیز کافی است.
const normalizeCard = c => P_.normalizeCard(c, cardsList);
const displayCard = c => P_.cleanCardName(c);
const LAST_CARD_KEY = "hazineh-last-card-v1";
const loadLastCard = () => { try { return normalizeCard(localStorage.getItem(LAST_CARD_KEY)); } catch { return ""; } };
const saveLastCard = c => { try { localStorage.setItem(LAST_CARD_KEY, normalizeCard(c)); } catch {} };
// کارت پیش‌فرض صریح (تنظیمات ← مدیریت کارت‌ها): نبودن کلید یعنی تعیین
// نشده و آخرین کارت استفاده می‌شود؛ مقدار خالی یعنی «بدون کارت».
const DEFAULT_CARD_KEY = "hazineh-default-card-v1";
const loadDefaultCard = () => { try {
  const v = localStorage.getItem(DEFAULT_CARD_KEY);
  return v === null ? null : P_.normalizeDefaultCard(v, cardsList);
} catch { return null; } };
const saveDefaultCard = c => { try {
  const v = P_.normalizeDefaultCard(c, cardsList);
  if (v === null) localStorage.removeItem(DEFAULT_CARD_KEY);
  else localStorage.setItem(DEFAULT_CARD_KEY, v);
} catch {} };
// کارت ازپیش‌انتخاب‌شده فرم‌ها؛ کارت گفته‌شده با صدا همیشه برنده است.
const preselectCard = () => P_.preselectCard(loadDefaultCard(), loadLastCard(), cardsList);
// چیپ‌های انتخاب کارت؛ مقدار انتخاب‌شده در dataset.value نگه داشته می‌شود.
const cardChipsHtml = (sel, cls) =>
  `<div class="card-chips ${cls || ""}" data-value="${escapeHtml(normalizeCard(sel))}" role="group" aria-label="کارت">` +
  `<span class="card-chips-label">💳 کارت:</span>` +
  cardsList.map(c => `<button type="button" class="card-chip${normalizeCard(sel) === c ? " selected" : ""}" data-card="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join("") +
  `<button type="button" class="card-chip${!normalizeCard(sel) ? " selected" : ""}" data-card="">بدون کارت</button></div>`;
function bindCardChips(box) {
  if (!box) return;
  box.querySelectorAll(".card-chip").forEach(b => b.onclick = () => {
    box.dataset.value = b.dataset.card;
    box.querySelectorAll(".card-chip").forEach(x => x.classList.toggle("selected", x === b));
  });
}
const cardChipHtml = e => displayCard(e && e.card)
  ? `<span class="e-card">💳 ${escapeHtml(displayCard(e.card))}</span>` : "";

/* ---------- storage ---------- */
const LS_KEY = "hazineh-expenses-v1";
const loadExpenses = () => { try { return JSON.parse(localStorage.getItem(LS_KEY)) || []; } catch { return []; } };
const saveExpenses = list => localStorage.setItem(LS_KEY, JSON.stringify(list));
let expenses = loadExpenses();
const PENDING_KEY = "hazineh-sheet-pending-v1";
const loadPending = () => { try { return window.HazinehParser.normalizeQueue(JSON.parse(localStorage.getItem(PENDING_KEY))); } catch { return { updates: [], deletes: [] }; } };
const savePending = q => localStorage.setItem(PENDING_KEY, JSON.stringify(window.HazinehParser.normalizeQueue(q)));
const wasSynced = id => loadSyncedIds().has(id);

function addExpense(amount, title, category, type, extra) {
  const entry = Object.assign({ id: Date.now() + Math.random().toString(36).slice(2, 7), amount: Math.round(amount), title, category, type: type === "income" ? "income" : "expense", ts: Date.now() }, extra || {});
  entry.card = normalizeCard(entry.card);
  if (!entry.card) delete entry.card; else saveLastCard(entry.card);
  expenses.push(entry);
  saveExpenses(expenses); renderList();
  autoSyncSheet(); // non-blocking; silent if not configured/offline
}

/* ---------- list / totals ---------- */
const dayFmt = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const persianParts = ts => {
  const p = {};
  for (const part of new Intl.DateTimeFormat("fa-IR-u-ca-persian", { year: "numeric", month: "numeric", day: "numeric" }).formatToParts(ts)) p[part.type] = part.value;
  return p;
};
function renderList() {
  const now = new Date(), np = persianParts(now);
  let monthIncome = 0, monthExpense = 0;
  for (const e of expenses) {
    const p = persianParts(e.ts);
    if (p.year === np.year && p.month === np.month) {
      if (entryType(e) === "income") monthIncome += e.amount; else monthExpense += e.amount;
    }
  }
  const balance = monthIncome - monthExpense;
  const totalHtml = n => `<span class="t-amount">${n}</span><span class="t-unit">تومان</span>`;
  $("month-income").innerHTML = totalHtml(faNum(monthIncome));
  $("month-expense").innerHTML = totalHtml(faNum(monthExpense));
  const balEl = $("month-balance");
  balEl.innerHTML = totalHtml((balance < 0 ? "−" : "") + faNum(Math.abs(balance)));
  balEl.className = balance < 0 ? "neg" : "pos";
  $("empty").hidden = expenses.length > 0;
  const sorted = [...expenses].sort((a, b) => b.ts - a.ts);
  let html = "", lastDay = "";
  for (const e of sorted) {
    const day = dayFmt.format(e.ts);
    if (day !== lastDay) { html += `<div class="day-head">${day}</div>`; lastDay = day; }
    const inc = entryType(e) === "income";
    html += `<div class="expense${inc ? " income" : ""}"><span class="e-title">${escapeHtml(e.title)}</span>` +
      `<span class="e-cat">${escapeHtml(catLabel(e.category))}</span>` +
      `<span class="e-amount">${inc ? "+" : ""}${faNum(e.amount)} <span class="e-unit">تومان</span></span>` +
      `<button class="e-edit" data-edit="${e.id}" title="ویرایش">✎</button>` +
      `<button class="e-del" data-del="${e.id}" title="حذف">🗑️</button></div>` +
      `<div class="edit-slot" id="edit-${e.id}"></div>`;
  }
  $("list").innerHTML = html;
  document.querySelectorAll("[data-del]").forEach(b => b.onclick = () => {
    const e = expenses.find(x => x.id === b.dataset.del);
    if (!e || !confirm(`«${e.title}» حذف بشه؟`)) return;
    savePending(window.HazinehParser.queueAfterDelete(loadPending(), e.id, wasSynced(e.id)));
    expenses = expenses.filter(x => x.id !== e.id); saveExpenses(expenses); renderList();
    autoSyncSheet();
  });
  document.querySelectorAll("[data-edit]").forEach(b => b.onclick = () => showEditForm(b.dataset.edit));
  renderFixed();
  renderReport();
  if (typeof renderRestoreBanner === "function") renderRestoreBanner();
}


/* ---------- edit expense ---------- */
function showEditForm(id) {
  const e = expenses.find(x => x.id === id);
  const slot = $("edit-" + id);
  if (!e || !slot) return;
  if (slot.innerHTML) { slot.innerHTML = ""; return; } // toggle close
  const d = new Date(e.ts);
  const dateVal = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  slot.innerHTML = `
    <div class="preview-card">
      <div class="p-head">✎ ویرایش ${entryType(e) === "income" ? "درآمد" : "هزینه"}</div>
      <div class="preview-row">
        <input class="ed-title" type="text" value="${escapeHtml(e.title)}" aria-label="عنوان">
        <input class="ed-amount amount-input" type="text" inputmode="numeric" autocomplete="off" value="${faNum(e.amount)}" aria-label="مبلغ به تومان">
      </div>
      <div class="preview-row">
        <select class="ed-type" aria-label="نوع">${typeOptions(entryType(e))}</select>
        <select class="ed-category">${catOptions(window.HazinehParser.normalizeCategory(e.category), entryType(e))}</select>
        <input class="ed-date" type="date" value="${dateVal}" aria-label="تاریخ">
      </div>
      ${cardChipsHtml(e.card, "ed-card")}
      <div class="preview-actions">
        <button class="btn primary ed-save">ذخیره ویرایش</button>
        <button class="btn ed-cancel">انصراف</button>
      </div>
    </div>`;
  bindAmountInput(slot.querySelector(".ed-amount"));
  bindCardChips(slot.querySelector(".ed-card"));
  slot.querySelector(".ed-type").onchange = ev => {
    const t = ev.target.value;
    slot.querySelector(".ed-category").innerHTML =
      catOptions(t === "income" ? INCOME_CATEGORIES()[0] : CATEGORIES()[0], t);
  };
  slot.querySelector(".ed-cancel").onclick = () => { slot.innerHTML = ""; };
  slot.querySelector(".ed-save").onclick = () => {
    const title = slot.querySelector(".ed-title").value.trim();
    bindAmountInput(slot.querySelector(".ed-amount"));
    const amount = parseAmount(slot.querySelector(".ed-amount").value);
    if (!title || !amount) return;
    const dv = slot.querySelector(".ed-date").value;
    if (dv) {
      const [y, m, dd] = dv.split("-").map(Number);
      const nd = new Date(e.ts); nd.setFullYear(y, m - 1, dd); e.ts = nd.getTime();
    }
    e.title = title; e.amount = amount;
    e.card = normalizeCard(slot.querySelector(".ed-card").dataset.value);
    if (!e.card) delete e.card; else saveLastCard(e.card);
    e.type = slot.querySelector(".ed-type").value === "income" ? "income" : "expense";
    e.category = slot.querySelector(".ed-category").value;
    savePending(window.HazinehParser.queueAfterEdit(loadPending(), e.id, wasSynced(e.id)));
    saveExpenses(expenses); renderList();
    autoSyncSheet();
  };
}

/* ---------- monthly report (Shamsi) ---------- */
const faPct = n => Number(n.toFixed(1)).toLocaleString("fa-IR") + "٪";
const currentShamsi = () => { const d = new Date();
  return window.HazinehParser.gregorianToJalali(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
let reportMonth = (() => { const j = currentShamsi(); return { jy: j.jy, jm: j.jm }; })();
function cardTotalsLine(totals) {
  const names = cardsList.concat(Object.keys(totals || {}).filter(c => !cardsList.includes(c)))
    .filter(c => totals && totals[c] > 0);
  if (!names.length) return "";
  return `<p class="report-cards-line">💳 ` + names.map(c =>
    `هزینه از کارت ${escapeHtml(c)}: <strong>${faNum(totals[c])} تومان</strong>`).join(" · ") + `</p>`;
}
function renderReport() {
  const box = $("report"); if (!box) return;
  const r = window.HazinehParser.monthlyReport(expenses, reportMonth.jy, reportMonth.jm, new Date());
  $("r-month").textContent = r.monthName;
  const cur = currentShamsi();
  $("r-next").disabled = reportMonth.jy === cur.jy && reportMonth.jm === cur.jm;
  if (!r.count && !r.incomeCount) {
    box.innerHTML = `<p class="empty">در ${r.monthName} هزینه یا درآمدی ثبت نشده.</p>`;
    return;
  }
  let compare;
  if (!r.prev.total) compare = `ماه قبل (${r.prev.monthName}) هزینه‌ای ثبت نشده بود.`;
  else if (r.diff === 0) compare = `دقیقاً به اندازه ${r.prev.monthName} خرج کردی.`;
  else {
    const up = r.diff > 0;
    compare = `نسبت به ${r.prev.monthName}: <span class="${up ? "up" : "down"}">${up ? "▲" : "▼"} ${faNum(Math.abs(r.diff))} تومان (${faPct(Math.abs(r.diffPercent))}) ${up ? "بیشتر" : "کمتر"}</span>`;
  }
  const bars = r.categories.map(c => `
    <div class="cat-row">
      <div class="cat-head"><span>${escapeHtml(catLabel(c.category))}</span>
      <span class="c-amount">${faNum(c.total)} تومان · ${faPct(c.percent)}</span></div>
      <div class="cat-bar"><div class="cat-fill" style="width:${Math.max(c.percent, 2)}%;background:${catMeta(c.category, "expense").color || "#64748b"}"></div></div>
    </div>`).join("");
  const top = r.top.map((e, i) => `<div class="expense"><span class="e-title">${faNum(i + 1)}. ${escapeHtml(e.title)}</span>` +
    `<span class="e-cat">${escapeHtml(catLabel(e.category))}</span>` + cardChipHtml(e) +
    `<span class="e-amount">${faNum(e.amount)} تومان</span></div>`).join("");
  box.innerHTML = `
    <div class="report-cards">
      <div><span class="t-label">💰 درآمد ماه</span><strong class="pos">${faNum(r.incomeTotal)} تومان</strong></div>
      <div><span class="t-label">💸 هزینه ماه</span><strong>${faNum(r.total)} تومان</strong></div>
      <div><span class="t-label">مانده ماه</span><strong class="${r.balance < 0 ? "neg" : "pos"}">${r.balance < 0 ? "−" : ""}${faNum(Math.abs(r.balance))} تومان</strong></div>
      <div><span class="t-label">نرخ پس‌انداز</span><strong>${r.savingsRate == null ? "—" : faPct(r.savingsRate)}</strong></div>
      <div><span class="t-label">تعداد هزینه</span><strong>${faNum(r.count)}</strong></div>
      <div><span class="t-label">میانگین روزانه هزینه</span><strong>${faNum(Math.round(r.dailyAverage))} تومان</strong></div>
      ${r.largest ? `<div><span class="t-label">بزرگ‌ترین هزینه</span><strong>${escapeHtml(r.largest.title)} · ${faNum(r.largest.amount)} تومان</strong></div>` : ""}
    </div>
    <p class="report-compare">${compare}</p>
    ${cardTotalsLine(r.cardTotals)}
    ${r.count ? `<h3>هزینه‌ها به تفکیک دسته</h3>${bars}<h3>۵ هزینه بزرگ ماه</h3>${top}` : `<p class="empty">در ${r.monthName} هزینه‌ای ثبت نشده.</p>`}`;
}
$("r-prev").onclick = () => { reportMonth = window.HazinehParser.shiftShamsiMonth(reportMonth.jy, reportMonth.jm, -1); renderReport(); };
$("r-next").onclick = () => { reportMonth = window.HazinehParser.shiftShamsiMonth(reportMonth.jy, reportMonth.jm, 1); renderReport(); };
const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- manual add + export ---------- */
$("m-type").innerHTML = typeOptions("expense");
$("m-category").innerHTML = catOptions(CATEGORIES()[0], "expense");
$("m-type").onchange = ev => {
  const t = ev.target.value;
  $("m-category").innerHTML = catOptions(t === "income" ? INCOME_CATEGORIES()[0] : CATEGORIES()[0], t);
  $("m-submit").textContent = t === "income" ? "ثبت درآمد" : "ثبت هزینه";
};
bindAmountInput($("m-amount"));
bindAmountInput($("f-amount"));
$("m-card").innerHTML = cardChipsHtml(preselectCard(), "m-card-chips");
bindCardChips($("m-card").querySelector(".card-chips"));
$("manual-form").addEventListener("submit", ev => {
  ev.preventDefault();
  const title = $("m-title").value.trim(), amount = parseAmount($("m-amount").value);
  if (!title || !amount) return;
  addExpense(amount, title, $("m-category").value, $("m-type").value,
    { card: $("m-card").querySelector(".card-chips").dataset.value });
  $("m-title").value = ""; $("m-amount").value = "";
});
$("export").onclick = () => {
  const rows = [["تاریخ", "عنوان", "دسته", "نوع", "کارت", "مبلغ (تومان)"]];
  for (const e of [...expenses].sort((a, b) => a.ts - b.ts))
    rows.push([dayFmt.format(e.ts), e.title, window.HazinehParser.normalizeCategory(e.category),
      entryType(e) === "income" ? "درآمد" : "هزینه", normalizeCard(e.card), e.amount]);
  const csv = "﻿" + rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = "hazineh.csv"; a.click(); URL.revokeObjectURL(a.href);
};

/* ---------- هزینه‌های ثابت ماهانه (اقساط و…) ---------- */
const FIXED_KEY = "hazineh-fixed-v1";
const loadFixed = () => { try { return JSON.parse(localStorage.getItem(FIXED_KEY)) || []; } catch { return []; } };
const saveFixed = list => localStorage.setItem(FIXED_KEY, JSON.stringify(list));
let fixedItems = loadFixed();
let editingFixedId = null;

function renderFixed() {
  const mainBox = $("fixed-main-list"), box = $("fixed-list");
  if (!mainBox && !box) return;
  const P = window.HazinehParser, now = new Date();
  const s = P.fixedSummary(fixedItems, expenses, now);
  const unpaid = Math.max(0, s.count - s.paidCount);
  const badge = $("settings-fixed-badge");
  if (badge) {
    badge.hidden = unpaid === 0;
    badge.textContent = unpaid ? `🔁 ${faNum(unpaid)} هزینه ثابت پرداخت‌نشده` : "";
  }
  const emptyMain = $("fixed-main-empty"); if (emptyMain) emptyMain.hidden = fixedItems.length > 0;
  const emptySet = $("fixed-empty"); if (emptySet) emptySet.hidden = fixedItems.length > 0;
  const summary = $("fixed-main-summary");
  if (summary) summary.innerHTML = fixedItems.length
    ? `این ماه (${s.monthName}): پرداخت‌شده <strong class="pos">${faNum(s.paidTotal)} تومان</strong> · ` +
      `باقی‌مانده <strong>${faNum(s.remaining)} تومان</strong> (${faNum(s.paidCount)} از ${faNum(s.count)})`
    : "";
  const itemHtml = (f, manage) => {
    const due = P.nextFixedDue(f, expenses, now);
    const status = due.paid
      ? `<span class="paid">پرداخت‌شده ✅</span>`
      : due.overdue ? `<span class="overdue">⚠️ سررسید گذشته</span>` : `در انتظار پرداخت`;
    const dueText = due.dateLabel
      ? `${due.paid ? "سررسید بعدی" : "سررسید"}: ${due.dateLabel}`
      : `سررسید: ${due.monthName}`;
    const actions = manage
      ? `<button class="e-edit" data-fedit="${f.id}" title="ویرایش هزینه ثابت">✎</button>` +
        `<button class="e-del" data-fdel="${f.id}" title="حذف هزینه ثابت">🗑️</button>`
      : `<button class="btn small ${due.paid ? "pay paid" : "primary pay"}" data-fpay="${f.id}">${due.paid ? "پرداخت شد ✅" : "پرداخت کردم"}</button>`;
    return `<div class="fixed-item${manage ? "" : " compact"}">
      <div class="fixed-title">${escapeHtml(f.title)}</div>
      <div class="fixed-sub"><span class="e-cat">${escapeHtml(catLabel(f.category))}</span>` + cardChipHtml(f) +
      `<span class="e-amount">${faNum(f.amount)} تومان</span></div>
      <div class="fixed-meta"><span class="fixed-meta-text">${status} · ${dueText}</span>${manage ? "" : actions}</div>` +
      (manage ? `<div class="fixed-actions">${actions}</div>` : "") +
    `</div>`;
  };
  if (mainBox) {
    mainBox.innerHTML = fixedItems.map(f => itemHtml(f, false)).join("");
    mainBox.querySelectorAll("[data-fpay]").forEach(b => b.onclick = () => payFixed(b.dataset.fpay));
  }
  if (box) {
    box.innerHTML = fixedItems.map(f => itemHtml(f, true)).join("");
    box.querySelectorAll("[data-fdel]").forEach(b => b.onclick = () => {
      const f = fixedItems.find(x => x.id === b.dataset.fdel);
      if (!f || !confirm(`هزینه ثابت «${f.title}» از لیست حذف بشه؟\nپرداخت‌های قبلی‌اش در هزینه‌ها می‌مونن.`)) return;
      fixedItems = fixedItems.filter(x => x.id !== f.id);
      if (editingFixedId === f.id) resetFixedForm();
      saveFixed(fixedItems); backupDirty = true; renderFixed(); autoSyncSheet();
    });
    box.querySelectorAll("[data-fedit]").forEach(b => b.onclick = () => {
      const f = fixedItems.find(x => x.id === b.dataset.fedit);
      if (!f) return;
      editingFixedId = f.id;
      $("f-title").value = f.title; $("f-amount").value = faNum(f.amount);
      $("f-category").innerHTML = catOptions(window.HazinehParser.normalizeCategory(f.category), "expense");
      $("f-due").value = f.dueDay || "";
      $("f-card").innerHTML = cardChipsHtml(f.card, "f-card-chips");
      bindCardChips($("f-card").querySelector(".card-chips"));
      $("f-submit").textContent = "ذخیره ویرایش هزینه ثابت";
      $("f-cancel").hidden = false;
      $("fixed-form").scrollIntoView({ behavior: "smooth" });
    });
  }
}
function payFixed(id) {
  const f = fixedItems.find(x => x.id === id);
  if (!f) return;
  const P = window.HazinehParser, now = new Date();
  const j = P.gregorianToJalali(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const paid = P.fixedPaidEntry(expenses, f.id, j.jy, j.jm);
  if (paid && !confirm(`«${f.title}» این ماه قبلاً پرداخت شده. دوباره پرداخت ثبت بشه؟`)) return;
  // پرداخت = یک هزینه عادی امروز؛ مثل بقیه با شیت همگام می‌شود.
  addExpense(f.amount, f.title, f.category, "expense",
    { fixedId: f.id, paidMonth: P.shamsiMonthKey(j.jy, j.jm), card: normalizeCard(f.card) });
}
function resetFixedForm() {
  editingFixedId = null;
  $("f-title").value = ""; $("f-amount").value = ""; $("f-due").value = "";
  $("f-category").innerHTML = catOptions(CATEGORIES().includes("اقساط و وام") ? "اقساط و وام" : CATEGORIES()[0], "expense");
  $("f-card").innerHTML = cardChipsHtml(preselectCard(), "f-card-chips");
  bindCardChips($("f-card").querySelector(".card-chips"));
  $("f-submit").textContent = "افزودن هزینه ثابت";
  $("f-cancel").hidden = true;
}
$("f-category").innerHTML = catOptions(CATEGORIES().includes("اقساط و وام") ? "اقساط و وام" : CATEGORIES()[0], "expense");
$("f-card").innerHTML = cardChipsHtml(preselectCard(), "f-card-chips");
bindCardChips($("f-card").querySelector(".card-chips"));
$("f-cancel").onclick = resetFixedForm;
$("fixed-form").addEventListener("submit", ev => {
  ev.preventDefault();
  const title = $("f-title").value.trim(), amount = parseAmount($("f-amount").value);
  if (!title || !amount) return;
  const dueDay = window.HazinehParser.normalizeDueDay($("f-due").value);
  const card = normalizeCard($("f-card").querySelector(".card-chips").dataset.value);
  if (card) saveLastCard(card);
  if (editingFixedId) {
    const f = fixedItems.find(x => x.id === editingFixedId);
    if (f) { Object.assign(f, { title, amount, category: $("f-category").value, dueDay, card });
      if (!f.card) delete f.card; }
  } else {
    const item = { id: "fx" + Date.now() + Math.random().toString(36).slice(2, 7),
      title, amount, category: $("f-category").value, dueDay };
    if (card) item.card = card;
    fixedItems.push(item);
  }
  saveFixed(fixedItems); backupDirty = true; resetFixedForm(); renderFixed(); autoSyncSheet();
});

/* ---------- مدیریت کارت‌ها (افزودن/تغییر نام/حذف) ---------- */
let editingCardName = null;
const cardsStatus = msg => { const el = $("cards-status"); if (el) el.textContent = msg; };
// کارتِ موردهای موجود که در فهرست نیست (مثلاً بعد از بازیابی) اضافه می‌شود.
function ensureCardsFromData() {
  [...expenses, ...fixedItems].forEach(e => {
    const c = displayCard(e && e.card);
    if (c && !cardsList.includes(c) && cardsList.length < P_.MAX_CARDS) cardsList.push(c);
  });
}
function refreshCardSelectors() {
  const m = $("m-card"), f = $("f-card");
  if (m) { const cur = m.querySelector(".card-chips");
    m.innerHTML = cardChipsHtml(cur ? cur.dataset.value : preselectCard(), "m-card-chips");
    bindCardChips(m.querySelector(".card-chips")); }
  if (f && !editingFixedId) { const cur = f.querySelector(".card-chips");
    f.innerHTML = cardChipsHtml(cur ? cur.dataset.value : preselectCard(), "f-card-chips");
    bindCardChips(f.querySelector(".card-chips")); }
}
function renderCardsSettings() {
  const box = $("cards-list"); if (!box) return;
  const def = loadDefaultCard();
  const starBtn = (value, label) => {
    const on = def !== null && def === value;
    return `<button type="button" class="card-default-btn${on ? " on" : ""}" data-cdefault="${escapeHtml(value)}" aria-pressed="${on}" title="تعیین به‌عنوان کارت پیش‌فرض">${on ? "⭐ پیش‌فرض" : "☆ پیش‌فرض"}</button>`;
  };
  box.innerHTML = (cardsList.length ? cardsList.map(c => `
    <div class="expense"><span class="e-title">💳 ${escapeHtml(c)}</span>
    ${starBtn(c, c)}
    <button class="e-edit" data-cedit="${escapeHtml(c)}" title="تغییر نام کارت">✎</button>
    <button class="e-del" data-cdel="${escapeHtml(c)}" title="حذف کارت">🗑️</button></div>`).join("")
    : `<p class="empty">کارتی نداری؛ پایین یکی اضافه کن.</p>`) +
    `<div class="expense"><span class="e-title">🚫 بدون کارت</span>${starBtn("", "")}</div>`;
  box.querySelectorAll("[data-cdefault]").forEach(b => b.onclick = () => {
    saveDefaultCard(b.dataset.cdefault);
    backupDirty = true;
    renderCardsSettings(); refreshCardSelectors();
    // فرم‌های دستی/ثابت هم فوراً پیش‌فرض جدید را نشان بدهند.
    const m = $("m-card");
    if (m) { m.innerHTML = cardChipsHtml(preselectCard(), "m-card-chips");
      bindCardChips(m.querySelector(".card-chips")); }
    if (!editingFixedId) resetFixedForm();
    cardsStatus(b.dataset.cdefault
      ? `⭐ کارت «${b.dataset.cdefault}» پیش‌فرض شد؛ موقع ثبت هزینه خودکار انتخاب می‌شه.`
      : "⭐ «بدون کارت» پیش‌فرض شد؛ موقع ثبت هزینه کارتی انتخاب نمی‌شه.");
    autoSyncSheet();
  });
  box.querySelectorAll("[data-cedit]").forEach(b => b.onclick = () => {
    editingCardName = b.dataset.cedit;
    $("card-name").value = editingCardName;
    $("card-submit").textContent = "ذخیره نام جدید";
    $("card-cancel").hidden = false;
    $("card-name").focus();
  });
  box.querySelectorAll("[data-cdel]").forEach(b => b.onclick = () => {
    const name = b.dataset.cdel;
    if (!confirm(`کارت «${name}» حذف بشه؟\nهزینه‌ها و هزینه‌های ثابتِ این کارت «بدون کارت» می‌شن.`)) return;
    changeCard(name, "");
  });
}
function resetCardForm() {
  editingCardName = null;
  $("card-name").value = "";
  $("card-submit").textContent = "افزودن کارت";
  $("card-cancel").hidden = true;
}
// تغییر نام (newName) یا حذف (newName خالی) روی همهٔ موردها اعمال و
// برای موردهای همگام‌شده، ویرایش در صف شیت گذاشته می‌شود.
function changeCard(oldName, newName) {
  const P = window.HazinehParser;
  const res = newName ? P.renameCard(cardsList, oldName, newName)
                      : P.removeCard(cardsList, oldName);
  if (res.error) { cardsStatus("⚠️ " + res.error); return false; }
  cardsList = res.cards; saveCards();
  const applied = P.applyCardChange(expenses, oldName, newName);
  expenses = applied.entries; saveExpenses(expenses);
  let q = loadPending();
  applied.changedIds.forEach(id => { q = P.queueAfterEdit(q, id, wasSynced(id)); });
  savePending(q);
  fixedItems = P.applyCardChange(fixedItems, oldName, newName).entries;
  saveFixed(fixedItems);
  if (loadLastCard() === "" && newName) saveLastCard(newName);
  try { if (P.cleanCardName(localStorage.getItem(LAST_CARD_KEY)) === P.cleanCardName(oldName))
    localStorage.setItem(LAST_CARD_KEY, newName || ""); } catch {}
  // کارت پیش‌فرض هم با تغییر نام/حذف به‌روز می‌شود.
  try { const rawDef = localStorage.getItem(DEFAULT_CARD_KEY);
    if (rawDef !== null)
      localStorage.setItem(DEFAULT_CARD_KEY, P.applyDefaultCardChange(rawDef, oldName, newName));
  } catch {}
  backupDirty = true;
  resetCardForm(); renderCardsSettings(); refreshCardSelectors(); renderList();
  cardsStatus(newName ? `✅ نام کارت شد «${newName}» و روی همهٔ موردها اعمال شد.`
                      : `✅ کارت «${oldName}» حذف شد؛ موردهایش بدون کارت شدن.`);
  autoSyncSheet();
  return true;
}
(function initCardsSettings() {
  ensureCardsFromData(); saveCards();
  renderCardsSettings(); refreshCardSelectors();
  $("card-cancel").onclick = resetCardForm;
  $("card-form").addEventListener("submit", ev => {
    ev.preventDefault();
    const name = $("card-name").value.trim();
    if (editingCardName) { changeCard(editingCardName, name); return; }
    const res = window.HazinehParser.addCard(cardsList, name);
    if (res.error) { cardsStatus("⚠️ " + res.error); return; }
    cardsList = res.cards; saveCards(); backupDirty = true;
    resetCardForm(); renderCardsSettings(); refreshCardSelectors();
    cardsStatus(`✅ کارت «${cardsList[cardsList.length - 1]}» اضافه شد؛ با صدا هم می‌تونی بگی «از کارت ${cardsList[cardsList.length - 1]}».`);
    autoSyncSheet();
  });
})();

/* ---------- مدیریت دسته‌بندی‌ها (افزودن/تغییر نام/حذف) ---------- */
let catManageType = "expense";
let editingCategoryName = null;
let selectedCatIcon = "🏷️";
const CAT_ICON_CHOICES = ["🏷️","🛒","🍽️","🚕","⛽","🧾","📱","🏠","🩺","💊","👕","📚",
  "🎬","✈️","🎁","🏦","🛡️","🛋️","🧴","🏋️","👨‍👩‍👧","🔁","💼","📈","💻","🐶","🐱","🎮","⚽","🎵","💄","🧸","🚗","💡","❤️","⭐","📦"];
const categoriesStatus = msg => { const el = $("categories-status"); if (el) el.textContent = msg; };
function ensureCategoriesFromData() {
  const add = (name, type) => {
    const n = P_.cleanCategoryName(P_.normalizeCategory(name));
    const list = categoriesList[type];
    if (n && !list.some(m => m.name === n) && list.length < P_.MAX_CATEGORIES) {
      const fb = list.pop();
      list.push({ name: n, icon: "🏷️", color: "#64748b" }, fb);
    }
  };
  expenses.forEach(e => add(e.category, entryType(e)));
  fixedItems.forEach(f => add(f.category, "expense"));
}
function refreshCategorySelectors() {
  const m = $("m-category"), f = $("f-category");
  if (m) { const t = $("m-type").value;
    m.innerHTML = catOptions(m.value || (t === "income" ? INCOME_CATEGORIES()[0] : CATEGORIES()[0]), t); }
  if (f && !editingFixedId)
    f.innerHTML = catOptions(f.value || (CATEGORIES().includes("اقساط و وام") ? "اقساط و وام" : CATEGORIES()[0]), "expense");
}
function renderCatIconPicker() {
  const box = $("category-icons"); if (!box) return;
  box.innerHTML = CAT_ICON_CHOICES.map(ic =>
    `<button type="button" class="cat-icon-choice${ic === selectedCatIcon ? " selected" : ""}" data-icon="${ic}" aria-label="آیکون ${ic}">${ic}</button>`).join("");
  box.querySelectorAll("[data-icon]").forEach(b => b.onclick = () => {
    selectedCatIcon = b.dataset.icon; renderCatIconPicker();
  });
}
function renderCategoriesSettings() {
  const box = $("categories-list"); if (!box) return;
  document.querySelectorAll("[data-cat-type]").forEach(b =>
    b.classList.toggle("selected", b.dataset.catType === catManageType));
  const fallback = catManageType === "income" ? "سایر درآمد" : "سایر";
  box.innerHTML = categoriesList[catManageType].map(m => `
    <div class="expense"><span class="e-title">${m.icon} ${escapeHtml(m.name)}</span>
    ${m.name === fallback ? `<span class="e-cat">پیش‌فرض</span>` :
      `<button class="e-edit" data-kedit="${escapeHtml(m.name)}" title="تغییر نام دسته">✎</button>
       <button class="e-del" data-kdel="${escapeHtml(m.name)}" title="حذف دسته">🗑️</button>`}
    </div>`).join("");
  box.querySelectorAll("[data-kedit]").forEach(b => b.onclick = () => {
    editingCategoryName = b.dataset.kedit;
    $("category-name").value = editingCategoryName;
    selectedCatIcon = catMeta(editingCategoryName, catManageType).icon;
    renderCatIconPicker();
    $("category-submit").textContent = "ذخیره نام جدید";
    $("category-cancel").hidden = false;
    $("category-name").focus();
  });
  box.querySelectorAll("[data-kdel]").forEach(b => b.onclick = () => {
    const name = b.dataset.kdel;
    if (!confirm(`دستهٔ «${name}» حذف بشه؟\nموردهای این دسته به «${fallback}» منتقل می‌شن.`)) return;
    changeCategory(name, "");
  });
  renderCatIconPicker();
}
function resetCategoryForm() {
  editingCategoryName = null;
  $("category-name").value = "";
  selectedCatIcon = "🏷️";
  $("category-submit").textContent = "افزودن دسته";
  $("category-cancel").hidden = true;
  renderCatIconPicker();
}
// تغییر نام (newName) یا حذف (newName خالی) روی موردها و هزینه‌های
// ثابت اعمال و برای موردهای همگام‌شده در صف ویرایش شیت گذاشته می‌شود.
function changeCategory(oldName, newName) {
  const P = P_, type = catManageType;
  const res = newName
    ? P.renameCategory(categoriesList[type], type, oldName, newName, selectedCatIcon)
    : P.removeCategory(categoriesList[type], type, oldName);
  if (res.error) { categoriesStatus("⚠️ " + res.error); return false; }
  categoriesList[type] = res.categories; saveCategories();
  const applied = P.applyCategoryChange(expenses, type, oldName, newName);
  expenses = applied.entries; saveExpenses(expenses);
  let q = loadPending();
  applied.changedIds.forEach(id => { q = P.queueAfterEdit(q, id, wasSynced(id)); });
  savePending(q);
  if (type === "expense") {
    fixedItems = P.applyCategoryChange(fixedItems, "expense", oldName, newName).entries;
    saveFixed(fixedItems);
  }
  backupDirty = true;
  resetCategoryForm(); renderCategoriesSettings(); refreshCategorySelectors(); renderList();
  categoriesStatus(newName
    ? `✅ نام دسته شد «${newName}» و روی همهٔ موردها اعمال شد.`
    : `✅ دستهٔ «${oldName}» حذف شد؛ موردهایش به «${type === "income" ? "سایر درآمد" : "سایر"}» رفتن.`);
  autoSyncSheet();
  return true;
}
(function initCategoriesSettings() {
  ensureCategoriesFromData(); saveCategories();
  renderCategoriesSettings(); refreshCategorySelectors();
  document.querySelectorAll("[data-cat-type]").forEach(b => b.onclick = () => {
    catManageType = b.dataset.catType;
    resetCategoryForm(); renderCategoriesSettings();
  });
  $("category-cancel").onclick = resetCategoryForm;
  $("category-form").addEventListener("submit", ev => {
    ev.preventDefault();
    const name = $("category-name").value.trim();
    if (editingCategoryName) { changeCategory(editingCategoryName, name); return; }
    const res = P_.addCategory(categoriesList[catManageType], catManageType, name, selectedCatIcon);
    if (res.error) { categoriesStatus("⚠️ " + res.error); return; }
    categoriesList[catManageType] = res.categories; saveCategories(); backupDirty = true;
    const added = name;
    resetCategoryForm(); renderCategoriesSettings(); refreshCategorySelectors();
    categoriesStatus(`✅ دستهٔ «${added}» اضافه شد؛ با صدا هم اگه اسمش رو بگی تشخیص داده می‌شه.`);
    autoSyncSheet();
  });
})();

/* ---------- Google Sheets sync (Apps Script Web App) ---------- */
const SHEET_CFG_KEY = "hazineh-sheet-config-v1";
const SYNCED_KEY = "hazineh-sheet-synced-v1";
const loadSheetCfg = () => { try { return JSON.parse(localStorage.getItem(SHEET_CFG_KEY)) || {}; } catch { return {}; } };
const loadSyncedIds = () => { try { return new Set(JSON.parse(localStorage.getItem(SYNCED_KEY)) || []); } catch { return new Set(); } };
const saveSyncedIds = set => localStorage.setItem(SYNCED_KEY, JSON.stringify([...set]));
const sheetStatus = msg => { const el = $("s-status"); if (el) el.textContent = msg; };
const unsyncedExpenses = () => { const s = loadSyncedIds(); return expenses.filter(e => !s.has(e.id)); };

/* ---------- اطلاع‌رسانی به‌روزرسانی اسکریپت شیت ----------
   برنامه همیشه آخرین نسخهٔ اسکریپت را همراه خودش دارد
   (script-code.js)؛ همان نسخه، نسخهٔ «لازم» است. نسخهٔ اسکریپتی که
   کاربر Deploy کرده از پاسخ GET/همگام‌سازی/تست خوانده می‌شود و اگر
   قدیمی‌تر باشد، بنر بالای صفحه خبر می‌دهد. آفلاین یا نامشخص بودن
   نسخه هیچ هشداری نمی‌سازد و همگام‌سازی با اسکریپت قدیمی هم قطع
   نمی‌شود؛ فقط پشتیبان‌های تازه ممکن است انجام نشوند. */
const REQUIRED_SCRIPT_VERSION =
  window.HazinehParser.normalizeScriptVersion(
    window.HazinehAppsScript && window.HazinehAppsScript.version) || 22;
const SCRIPT_CHECK_KEY = "hazineh-script-version-check-v1";
const SCRIPT_DISMISSED_KEY = "hazineh-script-update-dismissed-v1";
// فاصلهٔ بررسی خودکار به وضعیت بستگی دارد (parser.js): قدیمی/نامشخص
// تقریباً هر بازشدن، به‌روز هر ۶ ساعت. قبلاً همیشه ۶ ساعت بود و اگر
// کاربر با همان آدرس قبلی Deploy تازه می‌کرد، هشدار نسخهٔ قبلی
// (مثلاً ۱۹) ساعت‌ها کهنه می‌ماند.
const loadScriptCheck = () => {
  try { return JSON.parse(localStorage.getItem(SCRIPT_CHECK_KEY)) || {}; }
  catch { return {}; }
};
const loadDismissedScriptVersion = () => {
  try { return window.HazinehParser.normalizeScriptVersion(
    localStorage.getItem(SCRIPT_DISMISSED_KEY)); } catch { return null; }
};
function deployedScriptVersion() {
  const cfg = loadSheetCfg(), chk = loadScriptCheck();
  if (!cfg.url || !cfg.token || chk.url !== cfg.url) return null;
  return window.HazinehParser.normalizeScriptVersion(chk.version);
}
function scriptUpdateState() {
  return window.HazinehParser.scriptUpdateState(
    deployedScriptVersion(), REQUIRED_SCRIPT_VERSION,
    loadDismissedScriptVersion());
}
function renderScriptUpdate() {
  const st = scriptUpdateState();
  const banner = $("script-update-banner");
  if (banner) {
    banner.hidden = !st.showBanner;
    if (st.showBanner) {
      const text = $("script-update-text");
      if (text) text.textContent =
        `اسکریپت متصل نسخه ${faNum(st.deployed)} است و نسخه ${faNum(st.required)} آماده شده؛ ` +
        "برای پشتیبان کامل، کد را از تنظیمات کپی و Deploy جدید کنید. " +
        "تا آن موقع همگام‌سازی معمولی همچنان کار می‌کند.";
    }
  }
  const box = $("script-version-status");
  if (box) {
    const cfg = loadSheetCfg();
    if (!cfg.url || !cfg.token) {
      box.className = "script-version-status unknown";
      box.textContent = `آخرین نسخه اسکریپت: ${faNum(REQUIRED_SCRIPT_VERSION)} · هنوز به گوگل‌شیت وصل نشده‌ای.`;
    } else if (st.status === "current") {
      box.className = "script-version-status current";
      box.textContent = `✅ اسکریپت به‌روز است · نسخه متصل: ${faNum(st.deployed)} · آخرین نسخه: ${faNum(st.required)}`;
    } else if (st.status === "update") {
      box.className = "script-version-status update";
      box.textContent = `⚠️ نیاز به به‌روزرسانی · نسخه متصل: ${faNum(st.deployed)} · آخرین نسخه: ${faNum(st.required)}`;
    } else {
      box.className = "script-version-status unknown";
      box.textContent = `آخرین نسخه اسکریپت: ${faNum(REQUIRED_SCRIPT_VERSION)} · نسخه متصل هنوز مشخص نیست؛ «تست اتصال» یا یک همگام‌سازی آن را مشخص می‌کند.`;
    }
  }
  return st;
}
function clearScriptCheck() {
  try {
    localStorage.removeItem(SCRIPT_CHECK_KEY);
    localStorage.removeItem(SCRIPT_DISMISSED_KEY);
  } catch {}
  return renderScriptUpdate();
}
// پاسخ GET سلامت اسکریپت نباید از کش مرورگر بیاید؛ وگرنه بعد از
// Deploy تازه هم نسخهٔ قبلی خوانده می‌شود.
const scriptHealthUrl = url =>
  url + (url.includes("?") ? "&" : "?") + "_hazineh_check=" + Date.now();
function noteDeployedScriptVersion(version, url) {
  const v = window.HazinehParser.normalizeScriptVersion(version);
  const cfg = loadSheetCfg();
  const targetUrl = url || cfg.url;
  if (!v || !targetUrl) return renderScriptUpdate();
  try {
    localStorage.setItem(SCRIPT_CHECK_KEY, JSON.stringify(
      { url: targetUrl, version: v, checkedAt: Date.now() }));
  } catch {}
  return renderScriptUpdate();
}
let scriptVersionCheckRunning = false;
async function checkScriptVersion(force) {
  renderScriptUpdate();
  const cfg = loadSheetCfg();
  if (!cfg.url || !cfg.token || !navigator.onLine || scriptVersionCheckRunning)
    return scriptUpdateState();
  const chk = loadScriptCheck();
  const throttleMs = window.HazinehParser.scriptCheckThrottleMs(
    deployedScriptVersion(), REQUIRED_SCRIPT_VERSION);
  if (!force && chk.url === cfg.url && chk.checkedAt &&
      Date.now() - chk.checkedAt < throttleMs)
    return scriptUpdateState();
  scriptVersionCheckRunning = true;
  try {
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 8000) : null;
    try {
      const r = await fetch(scriptHealthUrl(cfg.url),
        { method: "GET", mode: "cors", cache: "no-store",
          ...(ctrl ? { signal: ctrl.signal } : {}) });
      const data = await r.json().catch(() => null);
      if (r.ok && data && data.ok && data.service === "hazineh-voice") {
        if (data.version != null)
          noteDeployedScriptVersion(data.version, cfg.url);
        else clearScriptCheck(); // نسخه نامشخص: هشدار کهنه نماند
      }
      // پاسخ نامعتبر/نسخهٔ نامشخص: سکوت؛ هشدار اشتباه نمی‌سازیم.
    } finally { if (timer) clearTimeout(timer); }
  } catch {
    // آفلاین یا خطای شبکه: وضعیت قبلی/نامشخص می‌ماند، بدون هشدار تازه.
  } finally { scriptVersionCheckRunning = false; }
  return scriptUpdateState();
}
function openScriptGuide() {
  const settings = $("settings"), guide = $("script-guide"), card = $("script-card");
  if (settings) settings.open = true;
  if (guide) guide.open = true;
  if (card) setTimeout(() =>
    card.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
}
(function initScriptUpdateBanner() {
  const guideBtn = $("script-update-guide");
  const dismissBtn = $("script-update-dismiss");
  const recheckBtn = $("script-update-recheck");
  if (guideBtn) guideBtn.onclick = openScriptGuide;
  if (recheckBtn) recheckBtn.onclick = async () => {
    recheckBtn.disabled = true;
    const label = recheckBtn.textContent;
    recheckBtn.textContent = "در حال بررسی…";
    try {
      const st = await checkScriptVersion(true);
      if (st.status === "current")
        sheetStatus(`✅ اسکریپت به‌روز است (نسخه اسکریپت: ${faNum(st.deployed)}).`);
      else if (st.status === "update")
        sheetStatus(`⚠️ هنوز نسخه ${faNum(st.deployed)} پاسخ می‌دهد؛ ` +
          "اگر Deploy تازه کرده‌ای، آدرس ‎/exec‎ جدید را در اتصال گوگل‌شیت ذخیره کن و دوباره بررسی کن.");
    } finally {
      recheckBtn.disabled = false;
      recheckBtn.textContent = label;
      renderScriptUpdate();
    }
  };
  if (dismissBtn) dismissBtn.onclick = () => {
    try { localStorage.setItem(SCRIPT_DISMISSED_KEY,
      String(REQUIRED_SCRIPT_VERSION)); } catch {}
    renderScriptUpdate();
  };
  renderScriptUpdate();
})();
const pad2 = n => (n < 10 ? "0" : "") + n;
const toSheetRow = e => {
  const d = new Date(e.ts); // local date: early-morning expenses keep their own day
  return {
    id: e.id,
    dateISO: d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()),
    ...window.HazinehParser.shamsiFields(d), // dateShamsi, monthShamsi, monthNameShamsi
    // کارت ستون جدا در شیت ندارد؛ پسوند عنوان می‌شود: «بنزین (کارت حقوق)»
    amount: e.amount, title: window.HazinehParser.sheetTitle(e.title, e.card),
    category: window.HazinehParser.normalizeCategory(e.category),
    type: entryType(e) === "income" ? "درآمد" : "هزینه",
    // «زمان ثبت» تمیز: تاریخ شمسی + ساعت محلی گوشی، مثل 1405/10/08 08:42
    createdAtLocal: window.HazinehParser.shamsiFields(d).dateShamsi + " " +
      pad2(d.getHours()) + ":" + pad2(d.getMinutes()),
    createdAt: d.toISOString()
  };
};

async function syncToSheet(manual) {
  const cfg = loadSheetCfg();
  if (!cfg.url || !cfg.token) {
    if (manual) sheetStatus("⚠️ اول آدرس و رمز اتصال رو وارد و ذخیره کن.");
    return false;
  }
  const plan = window.HazinehParser.syncPlan(expenses, [...loadSyncedIds()], loadPending());
  const pendingCount = plan.news.length + plan.updates.length + plan.deletes.length;
  if (!pendingCount && !manual && !backupDirty) return true;
  // Manual sync posts even with nothing pending, so the script can
  // migrate/backfill Shamsi columns on older sheets.
  if (!navigator.onLine) {
    if (manual) sheetStatus("⚠️ اینترنت نیست؛ بعداً دوباره همگام‌سازی کن.");
    return false;
  }
  if (manual) sheetStatus("در حال همگام‌سازی…");
  try {
    // text/plain avoids CORS preflight, which Apps Script cannot answer;
    // the script parses the body as JSON itself.
    const r = await fetch(cfg.url, {
      method: "POST", mode: "cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        token: cfg.token,
        expenses: plan.news.map(toSheetRow),
        updates: plan.updates.map(toSheetRow),
        deletes: plan.deletes,
        // پشتیبان هزینه‌های ثابت؛ اسکریپت در برگهٔ جداگانه نگهشان
        // می‌دارد تا موقع بازیابی از شیت برگردند.
        cards: cardsList.slice(),
        defaultCard: loadDefaultCard(),
        categories: { expense: categoriesList.expense, income: categoriesList.income },
        fixedExpenses: fixedItems.map(f => ({ id: f.id,
          title: window.HazinehParser.sheetTitle(f.title, f.card),
          amount: f.amount, category: window.HazinehParser.normalizeCategory(f.category),
          dueDay: f.dueDay || null }))
      })
    });
    const data = await r.json().catch(() => null);
    if (!r.ok || !data || !data.ok)
      throw new Error((data && data.error) || ("HTTP " + r.status));
    if (data.version != null) noteDeployedScriptVersion(data.version, cfg.url);
    const synced = loadSyncedIds();
    plan.news.forEach(e => synced.add(e.id));
    plan.updates.forEach(e => synced.add(e.id));
    plan.deletes.forEach(id => synced.delete(id));
    saveSyncedIds(synced);
    backupDirty = false;
    // فقط تغییراتی که همین حالا فرستاده شدن از صف پاک می‌شن؛
    // اگه وسط همگام‌سازی ویرایش/حذف تازه‌ای شده باشه، توی صف می‌مونه.
    const sentU = new Set(plan.updates.map(e => String(e.id)));
    const sentD = new Set(plan.deletes.map(String));
    const q = loadPending();
    savePending({
      updates: q.updates.filter(id => !sentU.has(id)),
      deletes: q.deletes.filter(id => !sentD.has(id))
    });
    sheetStatus(`✅ همگام شد: ${faNum(data.added || 0)} مورد جدید اضافه شد` +
      (data.updated ? `، ${faNum(data.updated)} مورد ویرایش شد` : "") +
      (data.deleted ? `، ${faNum(data.deleted)} مورد حذف شد` : "") +
      ` (مجموع ردیف‌های شیت: ${faNum(data.total)}).` +
      (data.migrated ? ` تاریخ شمسی ${faNum(data.migrated)} ردیف قبلی هم کامل شد.` : "") +
      (data.repaired ? ` ${faNum(data.repaired)} ردیف خراب هم تعمیر شد.` : ""));
    return true;
  } catch (err) {
    sheetStatus("⚠️ همگام‌سازی نشد: " + err.message + " — هزینه‌ها روی گوشی هستن و بعداً می‌تونی دوباره بفرستی.");
    return false;
  }
}
function autoSyncSheet() {
  const cfg = loadSheetCfg();
  if (cfg.url && cfg.token && navigator.onLine) syncToSheet(false).catch(() => {});
}


/* ---------- بازیابی از شیت (بعد از حذف و اضافه‌کردن دوباره برنامه) ---------- */
function renderRestoreBanner() {
  const banner = $("restore-banner");
  if (!banner) return;
  const cfg = loadSheetCfg();
  // اگر گوشی خالی است ولی اتصال شیت تنظیم شده، احتمالاً برنامه حذف
  // و دوباره اضافه شده و داده‌ها در شیت‌اند؛ بازیابی را پیشنهاد بده.
  banner.hidden = !(expenses.length === 0 && cfg.url && cfg.token);
}
async function restoreFromSheet() {
  const cfg = loadSheetCfg();
  if (!cfg.url || !cfg.token) {
    sheetStatus("⚠️ اول آدرس و رمز اتصال رو وارد و ذخیره کن؛ بعد «بازیابی از شیت» رو بزن.");
    return false;
  }
  if (!navigator.onLine) { sheetStatus("⚠️ اینترنت نیست؛ بعداً دوباره بازیابی کن."); return false; }
  if (expenses.length &&
      !confirm("موردهای شیت با داده‌های روی گوشی ادغام می‌شن؛ چیزی از روی گوشی حذف نمی‌شه. ادامه بدم؟"))
    return false;
  sheetStatus("در حال بازیابی از شیت…");
  try {
    const r = await fetch(cfg.url, {
      method: "POST", mode: "cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ token: cfg.token, action: "restore" })
    });
    const data = await r.json().catch(() => null);
    if (!r.ok || !data || !data.ok)
      throw new Error((data && data.error) || ("HTTP " + r.status));
    if (data.version != null) noteDeployedScriptVersion(data.version, cfg.url);
    if (!Array.isArray(data.entries))
      throw new Error("نسخه اسکریپت قدیمیه و بازیابی نداره؛ کد نسخه ۱۹ رو بچسبون و Deploy جدید بساز.");
    const P = window.HazinehParser;
    const merged = P.mergeRestoredEntries(expenses, data.entries);
    expenses = merged.entries;
    saveExpenses(expenses);
    // موردهای بازیابی‌شده از شیت آمده‌اند؛ همگام حساب می‌شوند تا
    // دوباره به شیت فرستاده نشوند.
    const synced = loadSyncedIds();
    merged.restoredIds.forEach(id => synced.add(id));
    saveSyncedIds(synced);
    const mergedFixed = P.mergeRestoredFixed(fixedItems, data.fixedExpenses || []);
    fixedItems = mergedFixed.items;
    saveFixed(fixedItems);
    // کارت‌ها: فهرست پشتیبان شیت (اسکریپت ۲۰) مبناست؛ کارت ناشناخته‌ای
    // که در پسوند عنوان‌ها هست هم خودکار به فهرست اضافه می‌شود.
    if (Array.isArray(data.cards)) cardsList = P.normalizeCards(data.cards);
    [...(merged.cards || []), ...(mergedFixed.cards || [])].forEach(c => {
      if (!cardsList.includes(c) && cardsList.length < P.MAX_CARDS) cardsList.push(c);
    });
    ensureCardsFromData();
    // کارت پیش‌فرض پشتیبان (اسکریپت ۲۲)؛ null یعنی در شیت تعیین نشده.
    if ("defaultCard" in data && data.defaultCard !== undefined)
      saveDefaultCard(data.defaultCard);
    saveCards(); renderCardsSettings(); refreshCardSelectors();
    // دسته‌ها: پشتیبان شیت (اسکریپت ۲۱) مبناست؛ دستهٔ ناشناختهٔ
    // موردهای بازیابی‌شده هم خودکار به فهرست اضافه می‌شود.
    if (data.categories && typeof data.categories === "object") {
      if (Array.isArray(data.categories.expense))
        categoriesList.expense = P.normalizeCategoryList(data.categories.expense, "expense");
      if (Array.isArray(data.categories.income))
        categoriesList.income = P.normalizeCategoryList(data.categories.income, "income");
    }
    ensureCategoriesFromData();
    saveCategories(); renderCategoriesSettings(); refreshCategorySelectors();
    renderList();
    sheetStatus(`♻️ بازیابی انجام شد: ${faNum(merged.added)} هزینه/درآمد` +
      (mergedFixed.added ? ` و ${faNum(mergedFixed.added)} هزینه ثابت` : "") +
      ` از شیت برگشت.` +
      (merged.skipped ? ` (${faNum(merged.skipped)} مورد از قبل روی گوشی بود یا نامعتبر بود.)` : ""));
    return true;
  } catch (err) {
    sheetStatus("⚠️ بازیابی نشد: " + err.message);
    return false;
  }
}

(function initSheetSettings() {
  const cfg = loadSheetCfg();
  if (cfg.url) $("s-url").value = cfg.url;
  if (cfg.token) $("s-token").value = cfg.token;
  if (cfg.url && cfg.token) {
    const plan = window.HazinehParser.syncPlan(expenses, [...loadSyncedIds()], loadPending());
    const n = plan.news.length + plan.updates.length + plan.deletes.length;
    sheetStatus(n ? `اتصال تنظیم شده؛ ${faNum(n)} تغییر هنوز به شیت نرفته.` : "✅ اتصال تنظیم شده و همه موارد همگام‌ان.");
  }
  $("sheet-form").addEventListener("submit", ev => {
    ev.preventDefault();
    const url = $("s-url").value.trim(), token = $("s-token").value.trim();
    if (!url || !token) { sheetStatus("⚠️ آدرس و رمز هر دو لازمن."); return; }
    localStorage.setItem(SHEET_CFG_KEY, JSON.stringify({ url, token }));
    // هر ذخیره یعنی نسخهٔ متصل باید از نو خوانده شود؛ حتی اگر آدرس
    // همان قبلی باشد (Deploy تازه روی همان ‎/exec‎). اول هشدار کهنه
    // پاک می‌شود، بعد بلافاصله بررسی تازه انجام می‌شود.
    clearScriptCheck();
    sheetStatus("✅ اتصال ذخیره شد؛ در حال بررسی نسخه اسکریپت…");
    renderRestoreBanner();
    checkScriptVersion(true).then(st => {
      if (st.status === "current")
        sheetStatus(`✅ اتصال ذخیره شد و اسکریپت به‌روزه (نسخه اسکریپت: ${faNum(st.deployed)}).`);
      else if (st.status === "update")
        sheetStatus(`✅ اتصال ذخیره شد، ولی اسکریپت هنوز نسخه ${faNum(st.deployed)} پاسخ می‌ده ` +
          `(آخرین نسخه ${faNum(st.required)}).`);
      else
        sheetStatus("✅ اتصال ذخیره شد. حالا «تست اتصال» رو بزن.");
    }).catch(() => {});
  });
  $("s-test").onclick = async () => {
    const url = $("s-url").value.trim() || loadSheetCfg().url;
    if (!url) { sheetStatus("⚠️ اول آدرس Web App رو وارد کن."); return; }
    sheetStatus("در حال تست اتصال…");
    try {
      const r = await fetch(scriptHealthUrl(url),
        { method: "GET", mode: "cors", cache: "no-store" });
      const data = await r.json().catch(() => null);
      if (r.ok && data && data.ok && data.service === "hazineh-voice") {
        // تست موفق روی آدرس تازه یعنی همان آدرس، اتصال فعلی است؛
        // ذخیره‌اش می‌کنیم تا بنر و وضعیت تنظیمات همان لحظه به‌روز
        // شوند، حتی اگر «ذخیره اتصال» زده نشده باشد.
        const cfg = loadSheetCfg();
        const token = $("s-token").value.trim() || cfg.token;
        if (token && (cfg.url !== url || cfg.token !== token)) {
          localStorage.setItem(SHEET_CFG_KEY, JSON.stringify({ url, token }));
          if (cfg.url !== url) clearScriptCheck();
          renderRestoreBanner();
        }
        const st = data.version != null
          ? noteDeployedScriptVersion(data.version, url)
          : clearScriptCheck();
        if (st.status === "current")
          sheetStatus(`✅ اتصال برقراره و اسکریپت به‌روزه (نسخه اسکریپت: ${faNum(st.deployed)}). حالا «همگام‌سازی با شیت» رو بزن.`);
        else if (st.status === "update")
          sheetStatus(`⚠️ اتصال برقراره ولی اسکریپت قدیمیه (نسخه ${faNum(st.deployed)}؛ آخرین نسخه ${faNum(st.required)}). ` +
            "از «⚙️ تنظیمات ← 📜 اسکریپت گوگل شیت» کد رو کپی کن و طبق آموزش Deploy جدید بساز، بعد آدرس جدید رو اینجا وارد کن.");
        else
          sheetStatus("✅ اتصال برقراره، ولی نسخه اسکریپت مشخص نشد؛ برای اطمینان کد آخرین نسخه رو از تنظیمات کپی و Deploy جدید بساز.");
      }
      else
        sheetStatus("⚠️ جواب اسکریپت درست نبود؛ آدرس باید با ‎/exec‎ تموم بشه و دسترسی Web App روی Anyone باشه.");
    } catch (err) {
      sheetStatus("⚠️ اتصال نشد: " + err.message);
    }
  };
  $("s-sync").onclick = () => syncToSheet(true);
  $("s-restore").onclick = () => restoreFromSheet();
  const bannerBtn = $("restore-banner-btn");
  if (bannerBtn) bannerBtn.onclick = () => restoreFromSheet();
  renderRestoreBanner();
  checkScriptVersion(false).catch(() => {});
})();

/* ---------- preview cards (confirm before save) ---------- */
function showPreview(items, transcript) {
  const box = $("preview");
  setTimeout(() => box.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
  if (!items.length) {
    box.innerHTML = `<div class="preview-card"><div class="p-head">🤔 مبلغی توی حرفت پیدا نکردم</div>` +
      `<div>«${escapeHtml(transcript)}»<br>دوباره بگو، مثلاً: «دویست هزار تومن هزینه سیب» یا دستی ثبت کن.</div></div>`;
    return;
  }
  const todayISO = (() => { const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); })();
  const shamsiLabelOf = iso => { const [y, m, dd] = iso.split("-").map(Number);
    const j = window.HazinehParser.gregorianToJalali(y, m, dd);
    return window.HazinehParser.shamsiDateLabel(j.jy, j.jm, j.jd); };
  box.innerHTML = items.map((it, i) => `
    <div class="preview-card" data-i="${i}">
      <div class="p-head">✅ این ${it.type === "income" ? "درآمد" : "هزینه"} رو شنیدم — درسته؟</div>
      <div class="preview-row">
        <input class="p-title" type="text" value="${escapeHtml(it.title)}" aria-label="عنوان">
        <input class="p-amount amount-input" type="text" inputmode="numeric" autocomplete="off" value="${faNum(it.amount)}" aria-label="مبلغ به تومان">
      </div>
      <div class="preview-row">
        <select class="p-type" aria-label="نوع">${typeOptions(it.type)}</select>
        <select class="p-category">${catOptions(it.category, it.type)}</select>
      </div>
      ${cardChipsHtml(it.card || preselectCard(), "p-card")}
      <div class="preview-row p-date-row">
        <span class="p-date-label">📅 تاریخ: <strong>${escapeHtml(it.dateLabel || shamsiLabelOf(todayISO))}</strong></span>
        <input class="p-date" type="date" value="${it.dateISO || todayISO}" aria-label="تاریخ ثبت">
      </div>
      ${it.dateInvalid ? `<div class="p-date-warn">⚠️ تاریخی که گفتی معتبر نبود؛ فعلاً امروز گذاشتم، می‌تونی عوضش کنی.</div>` : ""}
      <div class="preview-actions">
        <button class="btn primary p-save">ثبت کن</button>
        <button class="btn danger p-skip">نمی‌خوام</button>
      </div>
    </div>`).join("");
  box.querySelectorAll(".preview-card").forEach(card => {
    bindAmountInput(card.querySelector(".p-amount"));
    bindCardChips(card.querySelector(".p-card"));
      card.querySelector(".p-type").onchange = ev => {
      const t = ev.target.value;
      card.querySelector(".p-category").innerHTML =
        catOptions(t === "income" ? INCOME_CATEGORIES()[0] : CATEGORIES()[0], t);
      card.querySelector(".p-head").textContent =
        `✅ این ${t === "income" ? "درآمد" : "هزینه"} رو شنیدم — درسته؟`;
    };
    card.querySelector(".p-date").onchange = ev => {
      if (ev.target.value)
        card.querySelector(".p-date-label strong").textContent = shamsiLabelOf(ev.target.value);
    };
    card.querySelector(".p-save").onclick = () => {
      const amount = parseAmount(card.querySelector(".p-amount").value);
      const title = card.querySelector(".p-title").value.trim();
      if (!amount || !title) return;
      const dv = card.querySelector(".p-date").value;
      let extra = { card: card.querySelector(".p-card").dataset.value };
      if (dv && dv !== todayISO) {
        const [y, m, dd] = dv.split("-").map(Number);
        const now = new Date();
        extra.ts = new Date(y, m - 1, dd, now.getHours(), now.getMinutes(), now.getSeconds()).getTime();
      }
      addExpense(amount, title, card.querySelector(".p-category").value, card.querySelector(".p-type").value, extra);
      card.innerHTML = `<div class="p-head">✔️ ثبت شد: ${escapeHtml(title)} — ${faNum(amount)} تومان${normalizeCard(extra.card) ? " — 💳 " + escapeHtml(normalizeCard(extra.card)) : ""}${dv ? " — 📅 " + escapeHtml(shamsiLabelOf(dv)) : ""}</div>`;
    };
    card.querySelector(".p-skip").onclick = () => card.remove();
  });
}

/* ---------- tinyasr WASM worker (adapted from tinyasr web demo, GPL-3.0) ---------- */
const workerSrc = `
let MEM, x = null, vad = null, M = 0, S = 0;
const mem = () => new Uint8Array(MEM.buffer);
function str(p){ if(!p) return null; const m = mem(); let e = p; while(m[e]) e++; return new TextDecoder().decode(m.slice(p, e)); }
function put(b){ const p = x.tinyasr_alloc(b.length); mem().set(b, p); return [p, b.length]; }
function free(a){ x.tinyasr_dealloc(a[0], a[1]); }
function withPcm(a, f){ const p = x.tinyasr_alloc(a.length * 4); new Float32Array(MEM.buffer, p, a.length).set(a); try { return f(p); } finally { x.tinyasr_dealloc(p, a.length * 4); } }
function stopSession(){ if(!S) return; postMessage({type:"events", ev: JSON.parse(str(x.tinyasr_session_finish(S)))}); x.tinyasr_session_free(S); S = 0; }
onmessage = async ev => {
  const m = ev.data;
  try {
    if (m.type === "init") {
      vad = new Uint8Array(m.vad);
      x = new WebAssembly.Instance(new WebAssembly.Module(m.wasm), { env: { now: () => performance.now() / 1000 } }).exports;
      MEM = x.memory;
      postMessage({ type: "ready" });
    } else if (m.type === "model") {
      const a = put(new Uint8Array(m.buf)), v = put(vad), err = x.tinyasr_alloc(256); mem()[err] = 0;
      M = x.tinyasr_load(a[0], a[1], v[0], v[1], err, 256);
      free(a); free(v);
      const e = str(err); x.tinyasr_dealloc(err, 256);
      if (!M) throw new Error(e || "model load failed");
      postMessage({ type: "loaded" });
    } else if (m.type === "start") {
      stopSession();
      const lang = put(new TextEncoder().encode("fa\\0")), err = x.tinyasr_alloc(512); mem()[err] = 0;
      S = x.tinyasr_session_new(M, lang[0], x.tinyasr_clock(), 1, 0, err, 512);
      const e = str(err); free(lang); x.tinyasr_dealloc(err, 512);
      if (!S) throw new Error(e || "session failed");
    } else if (m.type === "audio") {
      if (S) postMessage({ type: "events", ev: JSON.parse(str(withPcm(m.x, p => x.tinyasr_session_push(S, p, m.x.length)))) });
    } else if (m.type === "stop") {
      stopSession(); postMessage({ type: "stopped" });
    }
  } catch (err) { postMessage({ type: "error", text: String(err && err.stack || err) }); }
};`;

let worker = null, modelReady = false, recording = null;
let committed = [], openW = [], tailW = [];
const wordsText = ws => ws.map((w, i) => (i && !w.join ? " " : "") + w.text).join("");
function renderTranscript() {
  const el = $("transcript");
  const c = wordsText(committed), p = wordsText(openW.concat(tailW));
  el.hidden = !c && !p;
  el.innerHTML = escapeHtml(c) + (p ? ` <span class="partial">${escapeHtml(p)}</span>` : "");
}
const finalText = () => (wordsText(committed) + " " + wordsText(openW.concat(tailW))).trim();

async function gunzip(buf) {
  const b = new Uint8Array(buf, 0, Math.min(2, buf.byteLength));
  if (b[0] !== 0x1f || b[1] !== 0x8b) return buf;
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}
/* GitHub Pages build: models AND wasm are NOT in the deployed folder
   (text-only repo). They download once from the tinyasr GitHub repo
   (CORS: *) and are cached explicitly in the Cache API, so later
   loads work offline. */
const MODEL_BASE = "https://raw.githubusercontent.com/dkaraush/tinyasr/main/models/";
const WASM_BASE = "https://raw.githubusercontent.com/dkaraush/tinyasr/main/web/";
const MODEL_CACHE = "hazineh-models-v1";
async function fetchWithProgress(url, label) {
  if ("caches" in window) {
    try {
      const hit = await caches.match(url);
      if (hit) return hit.arrayBuffer();
    } catch { /* cache unavailable: fall through to network */ }
  }
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ": " + r.status);
  const total = +r.headers.get("content-length") || 0;
  let buf;
  if (!r.body || !total) {
    buf = await r.arrayBuffer();
  } else {
    const rd = r.body.getReader(), parts = []; let got = 0;
    $("dl-wrap").hidden = false;
    for (;;) {
      const { done, value } = await rd.read();
      if (done) break;
      parts.push(value); got += value.length;
      $("dl").value = got / total;
      $("dl-text").textContent = `${label}: ${(got / 1e6).toFixed(1)} از ${(total / 1e6).toFixed(1)} مگابایت`;
    }
    buf = await new Blob(parts).arrayBuffer();
  }
  if ("caches" in window) {
    try {
      const cache = await caches.open(MODEL_CACHE);
      await cache.put(url, new Response(buf.slice(0), {
        headers: { "Content-Type": "application/octet-stream", "Content-Length": String(buf.byteLength) }
      }));
    } catch { /* caching is best-effort; app still works online */ }
  }
  return buf;
}

async function bootAsr() {
  const status = $("model-status");
  try {
    status.textContent = "در حال دانلود موتور تبدیل گفتار… (فقط بار اول)";
    const relaxed = await fetchWithProgress(WASM_BASE + "tinyasr-relaxed.wasm", "موتور گفتار").catch(() => null);
    const wasm = relaxed && WebAssembly.validate(relaxed) ? relaxed
      : await fetchWithProgress(WASM_BASE + "tinyasr.wasm", "موتور گفتار");
    const vad = await gunzip(await fetchWithProgress(MODEL_BASE + "silero_vad.onnx.gz", "تشخیص صدا"));
    worker = new Worker(URL.createObjectURL(new Blob([workerSrc], { type: "text/javascript" })));
    worker.onmessage = onWorker;
    worker.postMessage({ type: "init", wasm, vad }, [wasm, vad]);
    status.textContent = "در حال دانلود مدل فارسی… (فقط بار اول، حدود ۳۵ مگابایت)";
    const model = await gunzip(await fetchWithProgress(MODEL_BASE + "fa.tzf.gz", "مدل فارسی"));
    status.textContent = "در حال بارگذاری مدل…";
    worker.postMessage({ type: "model", buf: model }, [model]);
  } catch (err) {
    status.textContent = "⚠️ موتور تبدیل گفتار لود نشد: " + err.message + " — ثبت دستی پایین صفحه کار می‌کنه.";
    $("dl-wrap").hidden = true;
  }
}
function onWorker(ev) {
  const m = ev.data;
  if (m.type === "loaded") {
    modelReady = true;
    $("dl-wrap").hidden = true;
    $("model-status").textContent = "✅ آماده‌ست؛ مدل روی گوشی ذخیره شد و آفلاین هم کار می‌کنه.";
    $("mic").disabled = false;
  } else if (m.type === "events") {
    for (const e of m.ev) {
      if (e.type === "commit") { committed.push(...e.words); openW = []; tailW = []; }
      else if (e.type === "replace") { committed = e.words; openW = []; tailW = []; }
      else if (e.type === "partial") { openW = e.open; tailW = e.tail; }
    }
    renderTranscript();
  } else if (m.type === "stopped") {
    const text = finalText();
    showPreview(window.HazinehParser.parseExpenses(text, new Date(), cardsList, categoriesList), text);
  } else if (m.type === "error") {
    $("model-status").textContent = "⚠️ خطا: " + m.text;
  }
}

/* ---------- microphone (worklet resampling from tinyasr web demo) ---------- */
async function openMic(onChunk) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
  });
  const ctx = new AudioContext();
  const proc = `class P extends AudioWorkletProcessor{constructor(){super();this.r=sampleRate/16000;this.t=0;this.p=0;this.q=0;this.o=[]}
process(i){const c=i[0][0];if(!c)return true;const r=this.r,n=c.length,x=new Float32Array(n);
for(let j=0;j<n;j++){const a=j>0?c[j-1]:this.p,b=c[j],d=j+1<n?c[j+1]:c[j];x[j]=r>=2?(a+b+d)/3:b}
let t=this.t;while(t<n-1){const k=Math.floor(t),f=t-k,a=k<0?this.q:x[k];this.o.push(a+(x[k+1]-a)*f);t+=r}
this.t=t-n;this.p=c[n-1];this.q=x[n-1];
if(this.o.length>=640){const o=Float32Array.from(this.o);this.o=[];this.port.postMessage(o,[o.buffer])}return true}}
registerProcessor("p",P)`;
  await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([proc], { type: "text/javascript" })));
  const src = ctx.createMediaStreamSource(stream), node = new AudioWorkletNode(ctx, "p");
  node.port.onmessage = ev => onChunk(ev.data);
  src.connect(node);
  if (ctx.state === "suspended") await ctx.resume();
  return { stream, ctx };
}

$("mic").onclick = async () => {
  if (!modelReady) return;
  if (recording) {
    const r = recording; recording = null;
    r.stream.getTracks().forEach(t => t.stop()); r.ctx.close();
    worker.postMessage({ type: "stop" });
    $("mic").classList.remove("recording");
    $("mic-label").textContent = "دکمه میکروفون پایین صفحه رو بزن و هزینه یا درآمد رو بگو 👇";
    return;
  }
  try {
    committed = []; openW = []; tailW = []; renderTranscript(); $("preview").innerHTML = "";
    worker.postMessage({ type: "start" });
    recording = await openMic(x => worker.postMessage({ type: "audio", x }, [x.buffer]));
    $("mic").classList.add("recording");
    $("voice-card").scrollIntoView({ behavior: "smooth", block: "start" });
    $("mic-label").textContent = "🎙️ دارم گوش می‌دم… هزینه یا درآمد رو بگو، بعد دکمه رو بزن";
  } catch (err) {
    $("mic-label").textContent = "⚠️ به میکروفون دسترسی نیست: " + err.message;
  }
};

/* ---------- اسکریپت گوگل شیت (تنظیمات ← 📜 کپی کد) ---------- */
// کد از script-code.js می‌آید که از apps-script/Code.gs ساخته شده تا
// همیشه دقیقاً آخرین نسخه باشد؛ بعد از هر تغییر Code.gs دوباره بسازش.
(function initScriptCopy() {
  const data = window.HazinehAppsScript;
  const btn = $("script-copy"), status = $("script-status");
  if (!btn || !data || !data.code) return;
  const verEl = $("script-version");
  if (verEl) verEl.textContent = "نسخه " + faNum(data.version);
  const view = $("script-view"), pre = $("script-code-pre");
  if (view && pre) view.addEventListener("toggle", () => {
    if (view.open && !pre.textContent) pre.textContent = data.code;
  });
  let resetTimer = null;
  const done = okCopy => {
    status.textContent = okCopy
      ? `✅ کد اسکریپت نسخه ${faNum(data.version)} کپی شد؛ توی Apps Script بچسبونش و TOKEN رو عوض کن.`
      : "⚠️ کپی خودکار نشد؛ «مشاهده کد» رو باز کن و کد رو دستی انتخاب و کپی کن.";
    btn.textContent = okCopy ? "✅ کپی شد" : "📋 کپی کد";
    clearTimeout(resetTimer);
    resetTimer = setTimeout(() => { btn.textContent = "📋 کپی کد"; }, 2500);
  };
  btn.onclick = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(data.code);
        done(true);
        return;
      }
      throw new Error("no clipboard api");
    } catch {
      // fallback: textarea موقت + execCommand (سافاری قدیمی و غیره)
      try {
        const ta = document.createElement("textarea");
        ta.value = data.code;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, ta.value.length);
        const okCopy = document.execCommand("copy");
        ta.remove();
        done(!!okCopy);
      } catch { done(false); }
    }
  };
})();

renderList();
bootAsr();
if ("serviceWorker" in navigator && window.isSecureContext) {
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloading) return;
    reloading = true;
    location.reload();
  });
  navigator.serviceWorker.register("sw.js")
    .then(reg => reg.update())
    .catch(() => {});
}
