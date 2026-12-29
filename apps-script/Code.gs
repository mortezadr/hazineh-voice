// ============================================================
// هزینه‌یار صوتی — اتصال به گوگل شیت (Google Apps Script)
//
// راه‌اندازی (۵ دقیقه):
// ۱. یک گوگل شیت جدید بسازید.
// ۲. از منوی Extensions گزینه Apps Script را بزنید.
// ۳. همهٔ کد پیش‌فرض را پاک کنید و این فایل را بچسبانید.
// ۴. پایین، مقدار TOKEN را به یک رمز دلخواه و سخت‌حدس تغییر دهید
//    (مثلاً یک رشتهٔ طولانی تصادفی) و ذخیره کنید (Ctrl+S).
// ۵. دکمه Deploy ← New deployment ← نوع: Web app
//    Execute as: Me | Who has access: Anyone ← Deploy
//    (بار اول گوگل اجازهٔ دسترسی می‌خواهد؛ تأیید کنید.)
// ۶. آدرس Web App (با .../exec تمام می‌شود) را کپی کنید و همراه
//    همان رمز، در بخش «اتصال به گوگل شیت» برنامه وارد کنید.
//
// به‌روزرسانی نسخهٔ قبلی: کد جدید را بچسبانید (رمز خودتان را نگه
// دارید)، ذخیره کنید، بعد Deploy ← Manage deployments ← ویرایش
// (مداد) ← Version: New version ← Deploy. آدرس ‎/exec‎ همان قبلی
// می‌ماند. با اولین همگام‌سازی، ستون‌های شمسی به ردیف‌های قبلی
// هم خودکار اضافه می‌شوند.
//
// این نسخه علاوه بر ثبت هزینه و درآمد جدید، ویرایش و حذف آن‌ها را
// هم با شیت همگام می‌کند و تاریخ‌های شمسی خراب و «زمان ثبت» قدیمی
// را خودکار تعمیر می‌کند. شیت دقیقاً ۹ ستون دارد و ستون جداگانه‌ای
// برای هزینه/درآمد نیست (در جدول‌های تایپ‌شدهٔ گوگل‌شیت ستون دهم
// قابل نوشتن نبود و همگام‌سازی را قطع می‌کرد)؛ درآمدها با پیشوند
// «درآمد:» در ستون «عنوان» و دسته‌های درآمدی مشخص می‌شوند. اگر
// ستون اضافه‌ای در شیت مانده باشد، اسکریپت آن را نادیده می‌گیرد و
// رویش چیزی نمی‌نویسد. تاریخ شمسی با ارقام فارسی نوشته می‌شود
// (۱۴۰۵/۱۰/۰۸) تا شیت آن را تاریخ میلادی فرض نکند.
//
// بازیابی: اگر برنامه از صفحه اصلی گوشی حذف و دوباره اضافه شود،
// داده‌های روی گوشی پاک می‌شوند ولی شیت سر جاست. دکمه «بازیابی
// از شیت» در برنامه همهٔ ردیف‌های «هزینه‌ها» را برمی‌گرداند.
// هزینه‌های ثابت ماهانه هم با هر همگام‌سازی در برگهٔ جداگانهٔ
// «هزینه‌های ثابت» پشتیبان گرفته می‌شوند تا موقع بازیابی برگردند؛
// تاریخ پایان قسط (اختیاری) هم در ستون «تاریخ پایان قسط» همان برگه
// با ارقام فارسی نگه داشته می‌شود و بعد از آن تاریخ، برنامه قسط را
// خودکار از لیست حذف می‌کند.
// پشتیبان‌ها ادغامی‌اند (نسخه ۲۴): همگام‌سازی هرگز ردیفی را از
// برگه‌های پشتیبان کم نمی‌کند؛ فهرست گوشی با فهرست شیت یکی
// می‌شود و فقط حذفی که کاربر صریح در برنامه انجام داده باشد
// (deletedFixed/deletedCards/deletedCategories) از شیت هم حذف
// می‌شود. پس اگر روی گوشی موردی نباشد، پشتیبان شیت پاک نمی‌شود.
// نام کارت‌های بانکی کاربر (قابل سفارشی‌سازی در برنامه) و کارت
// پیش‌فرض او (با ⭐ در ستون «پیش‌فرض») هم در برگهٔ «کارت‌ها»
// پشتیبان گرفته می‌شود؛ کارت هر هزینه در پسوند
// عنوان است، مثل «بنزین (کارت ملت)». دسته‌بندی‌های سفارشی
// (هزینه و درآمد) هم در برگهٔ «دسته‌بندی‌ها» پشتیبان گرفته می‌شوند.
//
// ⚠️ رمز (TOKEN) یک راز مشترک است: هرکس آدرس و رمز را داشته باشد
// می‌تواند ردیف به شیت اضافه/ویرایش/حذف کند. آن را به اشتراک نگذارید.
// ============================================================

var SCRIPT_VERSION = 24;
var TOKEN = 'CHANGE_ME'; // ← این را به رمز دلخواه خودتان تغییر دهید

var SHEET_NAME = 'هزینه‌ها';
var HEADERS = ['شناسه', 'تاریخ میلادی', 'تاریخ شمسی', 'ماه شمسی', 'نام ماه شمسی',
  'مبلغ (تومان)', 'عنوان', 'دسته', 'زمان ثبت'];
var FIXED_SHEET_NAME = 'هزینه‌های ثابت';
var FIXED_HEADERS = ['شناسه', 'عنوان', 'مبلغ (تومان)', 'دسته', 'روز سررسید',
  'تاریخ پایان قسط'];
var CARDS_SHEET_NAME = 'کارت‌ها';
var CARDS_HEADERS = ['نام کارت', 'پیش‌فرض'];
var CATEGORIES_SHEET_NAME = 'دسته‌بندی‌ها';
var CATEGORIES_HEADERS = ['نوع', 'نام دسته', 'آیکون', 'رنگ'];
var INCOME_CATS_ = ['حقوق', 'هدیه و پاداش', 'سرمایه‌گذاری',
  'اجاره دریافتی', 'کار جانبی', 'سایر درآمد'];

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// نوشتن گروهی امن برای جدول‌های تایپ‌شده: جدول ممکن است بازهٔ
// نوشتن را به پهنای خودش (مثلاً ۹ ستون) کوتاه کند و نوشتن ردیف
// پهن‌تر با خطای «The number of columns in the data does not
// match the number of columns in the range» رد شود. در آن صورت
// همان سلول‌ها تک‌تک با setValue نوشته می‌شوند. همهٔ نوشتن‌ها
// دقیقاً به پهنای جدول ۹ستونه‌اند، پس این fallback عملاً نباید
// لازم شود؛ فقط برای اطمینان نگه داشته شده است.
function safeSetValues_(sheet, startRow, startCol, values) {
  if (!values.length || !values[0].length) return;
  try {
    sheet.getRange(startRow, startCol, values.length, values[0].length)
      .setValues(values);
  } catch (err) {
    var msg = String(err && err.message || err);
    if (!/number of columns|columns in the data|columns in the range/i.test(msg))
      throw err;
    for (var i = 0; i < values.length; i++)
      for (var j = 0; j < values[i].length; j++)
        sheet.getRange(startRow + i, startCol + j).setValue(values[i][j]);
  }
}

// ردیف‌ها فقط در ستون‌های خود جدول نوشته می‌شوند: بازه‌های
// پیوستهٔ ستون‌های شناخته‌شده (layout.segments) جدا جدا نوشته
// می‌شوند و ستون اضافه‌ای که در شیت مانده باشد (مثلاً ستونی که
// کاربر دستی اضافه کرده) هرگز نوشته نمی‌شود؛ پس هیچ‌وقت دادهٔ
// پهن‌تر از جدول به بازهٔ جدول فرستاده نمی‌شود.
function writeRows_(sheet, startRow, rows, layout) {
  if (!rows.length) return;
  layout.segments.forEach(function (seg) {
    safeSetValues_(sheet, startRow, seg.start + 1,
      rows.map(function (r) { return r.slice(seg.start, seg.end + 1); }));
  });
}

// پیشوند درآمد در «عنوان»: ستون جداگانه‌ای برای هزینه/درآمد
// نیست، پس درآمد در همان ۹ ستون جدول با پیشوند «درآمد:» در
// عنوان مشخص می‌شود (بدون تکرار) و برای هزینه پیشوند حذف می‌شود.
var INCOME_PREFIX_ = 'درآمد: ';
function titleForType_(title, typeText) {
  var t = String(title || '').trim();
  var has = t.indexOf(INCOME_PREFIX_) === 0;
  if (typeText === 'درآمد') return has ? t : INCOME_PREFIX_ + t;
  return has ? t.slice(INCOME_PREFIX_.length).trim() : t;
}

// تست سلامت اتصال: برنامه با GET این را صدا می‌زند.
function doGet() {
  return jsonOut_({ ok: true, service: 'hazineh-voice', version: SCRIPT_VERSION });
}

// دریافت هزینه‌ها: بدنه JSON است ولی با Content-Type متنی فرستاده
// می‌شود تا مرورگر preflight نفرستد (محدودیت Apps Script).
function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!body.token || body.token !== TOKEN) {
      return jsonOut_({ ok: false, error: 'رمز اشتباه است (token mismatch)' });
    }
    var expenses = Array.isArray(body.expenses) ? body.expenses : [];
    var updates = Array.isArray(body.updates) ? body.updates : [];
    var deletes = Array.isArray(body.deletes) ? body.deletes : [];

    var lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      var sheet = getSheet_();
      var layout = ensureLayout_(sheet); // ستون‌های گمشده + تعمیر ردیف‌های قبلی
      // بازیابی از شیت: همهٔ ردیف‌ها + هزینه‌های ثابت برگردانده
      // می‌شوند تا بعد از حذف و اضافه‌کردن دوبارهٔ برنامه روی گوشی،
      // داده‌ها برگردند. فقط خواندن است و چیزی در شیت عوض نمی‌شود.
      if (body.action === 'restore') {
        return jsonOut_(restoreData_(sheet, layout));
      }
      var col = layout.col, width = layout.width;
      // نقشه شناسه ← شماره ردیف (ستون شناسه با اسم سرستون پیدا می‌شود)
      function idRowMap_() {
        var map = {}, lr = sheet.getLastRow();
        if (lr > 1) {
          var ids = sheet.getRange(2, col['شناسه'] + 1, lr - 1, 1).getValues();
          for (var i = 0; i < ids.length; i++) map[String(ids[i][0])] = i + 2;
        }
        return map;
      }
      // ردیف با ترتیب واقعی ستون‌های همین شیت ساخته می‌شود (نه ترتیب
      // ثابت)؛ ستون‌های اضافهٔ کاربر در ویرایش دست‌نخورده می‌مانند.
      function rowFor_(x, keepCreatedAt, existingRow) {
        var sh = shamsiFor_(x); // از برنامه می‌آید؛ اگر نبود، اینجا حساب می‌شود
        var vals = {
          'شناسه': String(x.id || ''),
          'تاریخ میلادی': String(x.dateISO || ''),
          'تاریخ شمسی': sh.dateShamsi,
          'ماه شمسی': sh.monthShamsi,
          'نام ماه شمسی': sh.monthNameShamsi,
          'مبلغ (تومان)': Number(x.amount) || 0,
          'عنوان': titleForType_(x.title, typeText_(x.type)),
          'دسته': String(x.category || ''),
          // در ویرایش، «زمان ثبت» اصلی ردیف حفظ می‌شود.
          'زمان ثبت': keepCreatedAt || cleanCreatedAt_(x.createdAtLocal) ||
            cleanCreatedAt_(x.createdAt) || ''
        };
        var row = [];
        for (var i = 0; i < width; i++)
          row.push(existingRow && existingRow[i] !== undefined ? existingRow[i] : '');
        HEADERS.forEach(function (h) { row[col[h]] = vals[h]; });
        return row;
      }

      // ۱) هزینه‌های جدید (تکراری‌ها رد می‌شوند)
      var existing = idRowMap_();
      var rows = [];
      for (var j = 0; j < expenses.length; j++) {
        var x = expenses[j] || {};
        var id = String(x.id || '');
        if (!id || existing[id]) continue;
        existing[id] = -1;
        rows.push(rowFor_(x, '', null));
      }
      if (rows.length) {
        var startRow = sheet.getLastRow() + 1;
        // تاریخ شمسی با ارقام فارسی نوشته می‌شود تا شیت آن را تاریخ
        // میلادی فرض نکند و به عدد (مثل -180513) تبدیل نکند.
        writeRows_(sheet, startRow, rows, layout);
      }

      // ۲) ویرایش‌ها: ردیف با شناسه پیدا و بازنویسی می‌شود؛
      // اگر پیدا نشد، مثل هزینه جدید اضافه می‌شود.
      var updated = 0;
      if (updates.length) {
        var mapU = idRowMap_();
        for (var u = 0; u < updates.length; u++) {
          var ux = updates[u] || {};
          var uid = String(ux.id || '');
          if (!uid) continue;
          var uRow = mapU[uid];
          if (uRow) {
            var cur = sheet.getRange(uRow, 1, 1, width).getValues()[0];
            var keep = cur[col['زمان ثبت']];
            writeRows_(sheet, uRow,
              [rowFor_(ux, cleanCreatedAt_(keep) || String(keep || ''), cur)],
              layout);
          } else {
            var aRow = sheet.getLastRow() + 1;
            writeRows_(sheet, aRow, [rowFor_(ux, '', null)], layout);
            mapU[uid] = aRow;
          }
          updated++;
        }
      }

      // ۳) حذف‌ها: از پایین به بالا تا شماره ردیف‌ها جابه‌جا نشوند.
      // شناسه‌ای که در شیت نیست، بی‌خطا رد می‌شود.
      var deleted = 0;
      if (deletes.length) {
        var mapD = idRowMap_();
        var delRows = [];
        deletes.forEach(function (d) {
          var r = mapD[String(d)];
          if (r && delRows.indexOf(r) === -1) delRows.push(r);
        });
        delRows.sort(function (a, b) { return b - a; });
        delRows.forEach(function (r) { sheet.deleteRow(r); deleted++; });
      }

      // پشتیبان هزینه‌های ثابت: با هر همگام‌سازی در برگهٔ جداگانه
      // ذخیره می‌شوند. best-effort است؛ اگر نشد، همگام‌سازی اصلی
      // هزینه‌ها نباید قطع شود.
      var fixedBackedUp = null;
      if (Array.isArray(body.fixedExpenses)) {
        try { fixedBackedUp = backupFixed_(body.fixedExpenses, body.deletedFixed); }
        catch (e) { fixedBackedUp = null; }
      }
      // پشتیبان نام کارت‌ها؛ best-effort مثل هزینه‌های ثابت.
      var cardsBackedUp = null;
      if (Array.isArray(body.cards)) {
        try { cardsBackedUp = backupCards_(body.cards, body.defaultCard, body.deletedCards); }
        catch (e) { cardsBackedUp = null; }
      }
      // پشتیبان دسته‌بندی‌های سفارشی؛ best-effort مثل کارت‌ها.
      var categoriesBackedUp = null;
      if (body.categories && typeof body.categories === 'object') {
        try { categoriesBackedUp = backupCategories_(body.categories, body.deletedCategories); }
        catch (e) { categoriesBackedUp = null; }
      }

      return jsonOut_({
        ok: true, version: SCRIPT_VERSION, added: rows.length, updated: updated, deleted: deleted,
        migrated: layout.migrated, repaired: layout.repaired,
        columnsAdded: layout.columnsAdded || [],
        fixedBackedUp: fixedBackedUp,
        cardsBackedUp: cardsBackedUp,
        categoriesBackedUp: categoriesBackedUp,
        total: Math.max(0, sheet.getLastRow() - 1)
      });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message || err) });
  }
}

/* ---------- بازیابی از شیت + پشتیبان هزینه‌های ثابت ---------- */
// همهٔ ردیف‌های برگهٔ «هزینه‌ها» به شکل موردهای برنامه برگردانده
// می‌شوند. درآمد از پیشوند «درآمد:» در عنوان (که حذف می‌شود) یا
// از دستهٔ درآمدی شناخته می‌شود. تاریخ از ستون «تاریخ میلادی»
// خوانده می‌شود؛ سلولش ممکن است متن، شیء Date یا عدد سریال باشد.
function restoreData_(sheet, layout) {
  var col = layout.col, width = layout.width;
  var lastRow = sheet.getLastRow();
  var entries = [], seen = {};
  if (lastRow > 1) {
    var data = sheet.getRange(2, 1, lastRow - 1, width).getValues();
    data.forEach(function (row) {
      var id = String(row[col['شناسه']] || '').trim();
      if (!id || seen[id]) return;
      var rawTitle = String(row[col['عنوان']] || '').trim();
      var category = String(row[col['دسته']] || '').trim();
      var isIncome = rawTitle.indexOf(INCOME_PREFIX_) === 0 ||
        INCOME_CATS_.indexOf(category) !== -1;
      var title = isIncome ? titleForType_(rawTitle, 'هزینه') : rawTitle;
      var amount = Number(enDigits_(String(row[col['مبلغ (تومان)']] || ''))
        .replace(/[^0-9.]/g, '')) || 0;
      var dateISO = dateText_(row[col['تاریخ میلادی']]);
      if (!title || !amount || !/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return;
      seen[id] = true;
      entries.push({
        id: id, dateISO: dateISO, amount: Math.round(amount),
        title: title,
        category: category || (isIncome ? 'سایر درآمد' : 'سایر'),
        type: isIncome ? 'income' : 'expense'
      });
    });
  }
  var fixed = [];
  try { fixed = readFixed_(); } catch (e) { fixed = []; }
  var cards = null, defaultCard = null;
  try { var cardData = readCards_();
    if (cardData) { cards = cardData.cards; defaultCard = cardData.defaultCard; }
  } catch (e) { cards = null; defaultCard = null; }
  var categories = null;
  try { categories = readCategories_(); } catch (e) { categories = null; }
  return { ok: true, version: SCRIPT_VERSION, action: 'restore',
           entries: entries, fixedExpenses: fixed, cards: cards,
           defaultCard: defaultCard,
           categories: categories,
           total: entries.length };
}

// هزینه‌های ثابت در برگهٔ سادهٔ جداگانه («هزینه‌های ثابت») نگه
// داشته می‌شوند و با هر همگام‌سازی با فهرست گوشی ادغام می‌شوند
// (حذف فقط با deletedFixed صریح).
// این برگه جدول تایپ‌شده نیست، پس نوشتن گروهی رویش آزاد است.
// تاریخ پایان قسط: {jy,jm,jd} یا «1406/10/23» -> «۱۴۰۶/۱۰/۲۳»؛
// خالی/نامعتبر -> ''. ارقام فارسی تا شیت تاریخ میلادی فرضش نکند.
function fixedEndCell_(v) {
  if (!v) return '';
  var jy, jm, jd;
  if (typeof v === 'object' && !(v instanceof Date)) {
    jy = Math.round(Number(enDigits_(String(v.jy || ''))) || 0);
    jm = Math.round(Number(enDigits_(String(v.jm || ''))) || 0);
    jd = Math.round(Number(enDigits_(String(v.jd || ''))) || 0);
  } else {
    var m = enDigits_(String(v)).trim()
      .match(/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})$/);
    if (!m) return '';
    jy = +m[1]; jm = +m[2]; jd = +m[3];
  }
  var maxDay = jm <= 6 ? 31 : (jm <= 11 ? 30 : 30);
  if (jy < 1200 || jy > 1600 || jm < 1 || jm > 12 || jd < 1 || jd > maxDay)
    return '';
  return faDigits_(jy + '/' + (jm < 10 ? '0' : '') + jm + '/' +
    (jd < 10 ? '0' : '') + jd);
}
function parseFixedEnd_(cell) {
  var s = fixedEndCell_(cell);
  if (!s) return null;
  var m = enDigits_(s).match(/^(\d{4})\/(\d{2})\/(\d{2})$/);
  return m ? { jy: +m[1], jm: +m[2], jd: +m[3] } : null;
}

function backupFixed_(list, deletedIds) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(FIXED_SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(FIXED_SHEET_NAME);
  // ادغام (union) با پشتیبان موجود: همگام‌سازی هرگز ردیفی را کم
  // نمی‌کند؛ فقط شناسه‌هایی که کاربر صریح حذف کرده (deletedIds)
  // برداشته می‌شوند. فهرست خالی گوشی برگه را پاک نمی‌کند.
  var deleted = {};
  (Array.isArray(deletedIds) ? deletedIds : []).forEach(function (id) {
    if (id) deleted[String(id)] = true;
  });
  var byId = {}, order = [];
  function put_(f) {
    if (!f || !f.id || !String(f.title || '').trim()) return;
    var id = String(f.id);
    if (deleted[id]) return;
    if (!byId[id]) order.push(id);
    var due = Math.round(Number(f.dueDay) || 0);
    byId[id] = [id, String(f.title).trim(),
      Math.round(Number(f.amount) || 0), String(f.category || 'سایر'),
      (due >= 1 && due <= 31) ? due : '', fixedEndCell_(f.endDate)];
  }
  try { readFixed_().forEach(put_); } catch (e) {}
  (list || []).forEach(put_); // نسخهٔ گوشی برای همان شناسه برنده است
  var rows = [FIXED_HEADERS.slice()];
  order.forEach(function (id) { rows.push(byId[id]); });
  var oldLast = sheet.getLastRow();
  sheet.getRange(1, 1, rows.length, FIXED_HEADERS.length).setValues(rows);
  if (oldLast > rows.length) {
    var blank = [];
    for (var i = rows.length; i < oldLast; i++)
      blank.push(FIXED_HEADERS.map(function () { return ''; }));
    sheet.getRange(rows.length + 1, 1, blank.length, FIXED_HEADERS.length)
      .setValues(blank);
  }
  try { sheet.getRange(1, 1, 1, FIXED_HEADERS.length).setFontWeight('bold'); } catch (e) {}
  try { sheet.setFrozenRows(1); } catch (e) {}
  return rows.length - 1;
}

function readFixed_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(FIXED_SHEET_NAME);
  if (!sheet || sheet.getLastRow() < 2) return [];
  var data = sheet.getRange(1, 1, sheet.getLastRow(), FIXED_HEADERS.length)
    .getValues();
  var header = data[0].map(function (v) { return String(v || '').trim(); });
  var idx = {};
  FIXED_HEADERS.forEach(function (h, i) {
    var at = header.indexOf(h);
    idx[h] = at === -1 ? i : at;
  });
  var out = [], seen = {};
  data.slice(1).forEach(function (row) {
    var id = String(row[idx['شناسه']] || '').trim();
    var title = String(row[idx['عنوان']] || '').trim();
    var amount = Number(enDigits_(String(row[idx['مبلغ (تومان)']] || ''))
      .replace(/[^0-9.]/g, '')) || 0;
    if (!id || seen[id] || !title || !amount) return;
    seen[id] = true;
    var due = Math.round(Number(row[idx['روز سررسید']]) || 0);
    var item = { id: id, title: title, amount: Math.round(amount),
      category: String(row[idx['دسته']] || '').trim() || 'سایر',
      dueDay: (due >= 1 && due <= 31) ? due : null };
    var end = parseFixedEnd_(row[idx['تاریخ پایان قسط']]);
    if (end) item.endDate = end;
    out.push(item);
  });
  return out;
}

// نام کارت‌ها در برگهٔ سادهٔ «کارت‌ها» نگه داشته می‌شوند و با هر
// همگام‌سازی با فهرست گوشی ادغام می‌شوند؛ حذف کارت در برنامه با
// deletedCards صریح از پشتیبان هم حذفش می‌کند.
function cleanCardName_(c) {
  c = String(c == null ? '' : c).replace(/ي/g, 'ی').replace(/ك/g, 'ک')
    .replace(/‌/g, ' ').replace(/\s+/g, ' ').trim();
  if (c === 'فارسکارت' || c === 'کارت فارس') c = 'فارس کارت';
  if (c.indexOf('کارت ') === 0) c = c.slice(5).trim();
  if (!c || c === 'بدون کارت' || c.length > 30 || /[()：:]/.test(c)) return '';
  return c;
}
function backupCards_(list, defaultCard, deletedNames) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(CARDS_SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(CARDS_SHEET_NAME);
  // کارت پیش‌فرض: null یعنی تعیین نشده، "" یعنی «بدون کارت»،
  // نام کارت یعنی همان کارت (با ⭐ در ستون دوم مشخص می‌شود).
  var def = (defaultCard == null) ? null : cleanCardName_(defaultCard);
  // ادغام با پشتیبان موجود؛ حذف فقط با deletedCards صریح.
  var deleted = {};
  (Array.isArray(deletedNames) ? deletedNames : []).forEach(function (n) {
    var c = cleanCardName_(n);
    if (c) deleted[c] = true;
  });
  var existing = null;
  try { existing = readCards_(); } catch (e) { existing = null; }
  if (def === null && existing) def = existing.defaultCard;
  var rows = [CARDS_HEADERS.slice()], seen = {};
  function putCard_(c) {
    var n = cleanCardName_(c);
    if (n && !deleted[n] && !seen[n] && rows.length <= 30) {
      seen[n] = true;
      rows.push([n, (def !== null && def === n) ? '⭐' : '']);
    }
  }
  if (existing) existing.cards.forEach(putCard_);
  (list || []).forEach(putCard_);
  if (def && !seen[def]) def = null;
  // «بدون کارت» پیش‌فرض با ردیف خودش مشخص می‌شود تا موقع بازیابی
  // با «تعیین نشده» اشتباه نشود؛ جزو فهرست کارت‌ها حساب نمی‌شود.
  if (def === '') rows.push(['بدون کارت', '⭐']);
  var oldLast = sheet.getLastRow();
  sheet.getRange(1, 1, rows.length, 2).setValues(rows);
  if (oldLast > rows.length) {
    var blank = [];
    for (var i = rows.length; i < oldLast; i++) blank.push(['', '']);
    sheet.getRange(rows.length + 1, 1, blank.length, 2).setValues(blank);
  }
  try { sheet.getRange(1, 1, 1, 2).setFontWeight('bold'); } catch (e) {}
  try { sheet.setFrozenRows(1); } catch (e) {}
  return rows.length - 1 - (def === '' ? 1 : 0);
}
// null یعنی برگهٔ کارت‌ها هنوز ساخته نشده (اسکریپت تازه نصب شده)؛
// آرایهٔ خالی یعنی کاربر همهٔ کارت‌ها را حذف کرده است.
function readCards_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(CARDS_SHEET_NAME);
  if (!sheet) return null;
  if (sheet.getLastRow() < 2) return { cards: [], defaultCard: null };
  var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
  var out = [], seen = {}, defaultCard = null;
  data.forEach(function (row) {
    var raw = String(row[0] == null ? '' : row[0]).trim();
    var isDefault = String(row[1] == null ? '' : row[1]).indexOf('⭐') !== -1;
    if (raw === 'بدون کارت') { if (isDefault) defaultCard = ''; return; }
    var n = cleanCardName_(raw);
    if (n && !seen[n]) { seen[n] = true; out.push(n); }
    if (n && isDefault) defaultCard = n;
  });
  // پیش‌فرضی که دیگر در فهرست نیست، تعیین‌نشده حساب می‌شود.
  if (defaultCard && out.indexOf(defaultCard) === -1) defaultCard = null;
  return { cards: out, defaultCard: defaultCard };
}

// دسته‌بندی‌های سفارشی در برگهٔ سادهٔ «دسته‌بندی‌ها» نگه داشته
// می‌شوند و با هر همگام‌سازی ادغام می‌شوند؛ حذف فقط صریح است.
function cleanCategoryName_(c) {
  c = String(c == null ? '' : c).replace(/ي/g, 'ی').replace(/ك/g, 'ک')
    .replace(/\s+/g, ' ').trim();
  if (!c || c.length > 30 || /[()：:]/.test(c)) return '';
  return c;
}
function backupCategories_(obj, deletedNames) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(CATEGORIES_SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(CATEGORIES_SHEET_NAME);
  // ادغام با پشتیبان موجود؛ حذف فقط با deletedCategories صریح.
  var deleted = { expense: {}, income: {} };
  if (deletedNames && typeof deletedNames === 'object') {
    ['expense', 'income'].forEach(function (t) {
      (Array.isArray(deletedNames[t]) ? deletedNames[t] : [])
        .forEach(function (n) {
          var c = cleanCategoryName_(n);
          if (c) deleted[t][c] = true;
        });
    });
  }
  var existing = null;
  try { existing = readCategories_(); } catch (e) { existing = null; }
  var rows = [CATEGORIES_HEADERS.slice()];
  [['expense', 'هزینه'], ['income', 'درآمد']].forEach(function (pair) {
    var byName = {}, order = [];
    function putCat_(item) {
      var raw = typeof item === 'string' ? { name: item } : (item || {});
      var n = cleanCategoryName_(raw.name);
      if (!n || deleted[pair[0]][n]) return;
      if (!byName[n]) order.push(n);
      byName[n] = [pair[1], n, String(raw.icon || '🏷️').slice(0, 8),
        /^#[0-9a-fA-F]{6}$/.test(raw.color || '') ? raw.color : '#64748b'];
    }
    if (existing) (existing[pair[0]] || []).forEach(putCat_);
    (Array.isArray(obj[pair[0]]) ? obj[pair[0]] : []).forEach(putCat_);
    order.forEach(function (n) { if (rows.length <= 160) rows.push(byName[n]); });
  });
  var oldLast = sheet.getLastRow();
  sheet.getRange(1, 1, rows.length, CATEGORIES_HEADERS.length).setValues(rows);
  if (oldLast > rows.length) {
    var blank = [];
    for (var i = rows.length; i < oldLast; i++) blank.push(['', '', '', '']);
    sheet.getRange(rows.length + 1, 1, blank.length, CATEGORIES_HEADERS.length)
      .setValues(blank);
  }
  try { sheet.getRange(1, 1, 1, CATEGORIES_HEADERS.length).setFontWeight('bold'); } catch (e) {}
  try { sheet.setFrozenRows(1); } catch (e) {}
  return rows.length - 1;
}
// null یعنی برگهٔ دسته‌بندی‌ها هنوز ساخته نشده است.
function readCategories_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(CATEGORIES_SHEET_NAME);
  if (!sheet) return null;
  var out = { expense: [], income: [] };
  if (sheet.getLastRow() < 2) return out;
  var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, CATEGORIES_HEADERS.length)
    .getValues();
  var seen = { expense: {}, income: {} };
  data.forEach(function (row) {
    var type = String(row[0] || '').trim() === 'درآمد' ? 'income' : 'expense';
    var n = cleanCategoryName_(row[1]);
    if (!n || seen[type][n]) return;
    seen[type][n] = true;
    out[type].push({ name: n, icon: String(row[2] || '🏷️').slice(0, 8),
      color: /^#[0-9a-fA-F]{6}$/.test(row[3] || '') ? row[3] : '#64748b' });
  });
  return out;
}

function getSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADERS);
    try { sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold'); } catch (e) {}
    try { sheet.setFrozenRows(1); } catch (e) {}
  }
  return sheet;
}

// قالب شیت را سر جا مرتب می‌کند، بدون پاک‌کردن یا بازنویسی کل شیت
// (در جدول‌های تایپ‌شدهٔ گوگل‌شیت بازنویسی سرستون‌ها انجام نمی‌شود
// و ستون جدید ظاهر نمی‌شد):
// - ستون‌ها با اسم سرستون پیدا می‌شوند، هر ترتیبی که باشند.
// - سرستون گمشده در اولین سلول خالی بعد از سرستون‌های موجود،
//   یعنی انتهای جدول، اضافه می‌شود؛ داده‌های قبلی دست نمی‌خورند.
//   ستون اضافهٔ ناشناخته (مثلاً ستونی که کاربر دستی اضافه کرده)
//   نادیده گرفته می‌شود و هرگز رویش نوشته نمی‌شود.
// - تعمیرها (تاریخ شمسی خراب، «زمان ثبت» قدیمی) فقط در همان ستون
//   و همان ردیف‌ها نوشته می‌شوند.
function ensureLayout_(sheet) {
  var col = {};
  var lastRow = sheet.getLastRow();
  if (lastRow === 0) {
    sheet.appendRow(HEADERS);
    try { sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold'); } catch (e) {}
    try { sheet.setFrozenRows(1); } catch (e) {}
    HEADERS.forEach(function (h, i) { col[h] = i; });
    return { migrated: 0, repaired: 0, columnsAdded: [], col: col,
             width: HEADERS.length,
             segments: [{ start: 0, end: HEADERS.length - 1 }] };
  }

  var lastCol = Math.max(sheet.getLastColumn(), 1);
  // سرستون‌ها دست‌کم تا ستون ۱۲ خوانده می‌شوند تا سرستون‌های
  // جدول حتی اگر در getLastColumn نیایند پیدا شوند. سرستون
  // ناشناخته (ستون اضافهٔ کاربر) در نقشه نمی‌آید و نادیده گرفته
  // می‌شود.
  var header = sheet.getRange(1, 1, 1, Math.max(lastCol, 12)).getValues()[0]
    .map(function (v) { return String(v || '').trim(); });
  var lastHeader = -1;
  header.forEach(function (h, i) { if (h) lastHeader = i; });

  var ALIASES = { 'تاریخ میلادی': ['تاریخ'], 'مبلغ (تومان)': ['مبلغ'] };
  HEADERS.forEach(function (h) {
    var idx = header.indexOf(h);
    if (idx === -1 && ALIASES[h]) {
      for (var i = 0; i < ALIASES[h].length && idx === -1; i++)
        idx = header.indexOf(ALIASES[h][i]);
    }
    if (idx !== -1) col[h] = idx;
  });
  var missing = HEADERS.filter(function (h) { return col[h] === undefined; });

  // سرستون‌های گمشده به انتها اضافه می‌شوند؛ هیچ ستونی جابه‌جا یا
  // درج نمی‌شود تا جدول تایپ‌شده به‌هم نریزد. نوشتن هر سرستون
  // best-effort است تا ردشدن یک نوشتن همگام‌سازی را متوقف نکند.
  var nextCol = lastHeader + 1;
  if (missing.length) {
    missing.forEach(function (h, i) {
      col[h] = nextCol + i;
      try { sheet.getRange(1, nextCol + 1 + i).setValue(h); } catch (e) {}
    });
    try {
      sheet.getRange(1, nextCol + 1, 1, missing.length).setFontWeight('bold');
    } catch (e) {}
  }
  // پهنا و بازه‌های نوشتن فقط از ستون‌های خود جدول (۹ سرستون)
  // به دست می‌آید؛ ستون اضافهٔ ناشناخته در پهنا حساب نمی‌شود و
  // در هیچ بازهٔ نوشتنی نمی‌آید.
  var knownIdx = HEADERS.map(function (h) { return col[h]; })
    .sort(function (a, b) { return a - b; });
  var width = knownIdx[knownIdx.length - 1] + 1;
  var segments = [];
  knownIdx.forEach(function (idx) {
    var last = segments[segments.length - 1];
    if (last && idx === last.end + 1) last.end = idx;
    else segments.push({ start: idx, end: idx });
  });

  // یک ستون اضافه فقط برای خواندن: ساعت ثبتِ ردیف جابه‌جاشدهٔ
  // نسخهٔ قدیمی در سلول بعد از «زمان ثبت» است. رویش نوشته نمی‌شود.
  var dataRange = lastRow > 1 ? sheet.getRange(2, 1, lastRow - 1, width + 1) : null;
  var data = dataRange ? dataRange.getValues() : [];
  // نمایش سلول‌ها هم خوانده می‌شود: ستون تاریخِ جدول تایپ‌شده مقدار
  // را شیء Date برمی‌گرداند ولی نمایشش «۱۴۰۵/۱۰/۰۸» درست است؛ چنین
  // سلولی خراب نیست و نباید هر همگام‌سازی «تعمیر» شمرده شود.
  var display = null;
  if (dataRange && typeof dataRange.getDisplayValues === 'function') {
    try { display = dataRange.getDisplayValues(); } catch (e) { display = null; }
  }
  var changedCols = {};
  function setCell_(row, headerName, value) {
    var c = col[headerName];
    if (row[c] !== value) { row[c] = value; changedCols[c] = true; }
  }

  var migrated = 0, repaired = 0;
  data.forEach(function (row, rowIdx) {
    while (row.length < width) row.push('');
    var isEmpty = row.every(function (v) { return v === '' || v == null; });
    if (isEmpty) return;
    var disp = (display && display[rowIdx]) || [];
    var filled = false, fixed = false;

    // ردیف جابه‌جاشدهٔ نسخهٔ قدیمی: «هزینه/درآمد» زیر سرستون
    // «زمان ثبت» نوشته شده و ساعت ثبت در سلول بعدی است. مقدار
    // هزینه/درآمد فقط برای پیشوند عنوان نگه داشته می‌شود.
    var createdIdx = col['زمان ثبت'];
    var shiftedType = null;
    if (row[createdIdx] === 'هزینه' || row[createdIdx] === 'درآمد') {
      shiftedType = row[createdIdx];
      setCell_(row, 'زمان ثبت', cleanCreatedAt_(row[createdIdx + 1]) || '');
      fixed = true;
    }

    // تاریخ شمسی: خراب یعنی نمایش سلول واقعاً غلط است (مثل عدد
    // -180513) یا ماه شمسی به‌هم ریخته. ولی ستون تاریخِ جدول
    // تایپ‌شده مقدار را شیء Date (یا سریال) برمی‌گرداند در حالی که
    // نمایشش «۱۴۰۵/۱۰/۰۸» درست است؛ آن خراب نیست و نباید هر بار
    // «تعمیر» شمرده و بازنویسی شود (علت «۱۳ ردیف تعمیر شد» تکراری).
    var shamsiRaw = row[col['تاریخ شمسی']];
    var shamsiCell = String(shamsiRaw || '');
    var monthRaw = row[col['ماه شمسی']];
    var monthCell = String(monthRaw || '');
    var expected = shamsiFromCell_(row[col['تاریخ میلادی']]);
    var shamsiOk = /^[0-9\u06F0-\u06F9]{4}\/[0-9\u06F0-\u06F9]{2}\/[0-9\u06F0-\u06F9]{2}$/
      .test(shamsiCell);
    if (!shamsiOk && expected) {
      var dispShamsi = enDigits_(String(disp[col['تاریخ شمسی']] || '')).trim();
      if (dispShamsi === enDigits_(expected.dateShamsi)) shamsiOk = true;
      else if (shamsiRaw && typeof shamsiRaw.getFullYear === 'function' &&
               dateMatchesShamsi_(shamsiRaw, expected, row[col['تاریخ میلادی']]))
        shamsiOk = true;
    }
    var badDate = !shamsiOk;
    var monthOk = /^\d{4}-\d{2}$/.test(monthCell);
    if (!monthOk && expected) {
      var dispMonth = enDigits_(String(disp[col['ماه شمسی']] || '')).trim();
      if (dispMonth === expected.monthShamsi) monthOk = true;
      else if (monthRaw && typeof monthRaw.getFullYear === 'function' &&
               dateMatchesShamsi_(monthRaw, expected, row[col['تاریخ میلادی']]))
        monthOk = true;
    }
    var badMonth = !monthOk;
    if (!badDate && typeof shamsiRaw === 'string' && /[0-9]/.test(shamsiCell) &&
        String(disp[col['تاریخ شمسی']] || '').trim() !==
          (expected ? expected.dateShamsi : '')) {
      // تاریخ شمسی لاتینِ سالم به ارقام فارسی تبدیل شود تا شیت
      // دوباره آن را به عدد سریال تبدیل نکند؛ اگر نمایشش همین حالا
      // فارسی و درست است، دستش نمی‌زنیم.
      setCell_(row, 'تاریخ شمسی', faDigits_(shamsiCell)); fixed = true;
    }
    if (badDate || badMonth || !row[col['نام ماه شمسی']]) {
      var sh = shamsiFromCell_(row[col['تاریخ میلادی']]);
      if (sh) {
        var wasCorrupt = ((shamsiRaw !== '' && shamsiRaw != null) && badDate) ||
          ((monthRaw !== '' && monthRaw != null) && badMonth);
        setCell_(row, 'تاریخ میلادی', dateText_(row[col['تاریخ میلادی']]));
        setCell_(row, 'تاریخ شمسی', sh.dateShamsi);
        setCell_(row, 'ماه شمسی', sh.monthShamsi);
        setCell_(row, 'نام ماه شمسی', sh.monthNameShamsi);
        if (wasCorrupt) fixed = true; else filled = true;
      }
    }

    // درآمد در شیت با پیشوند «درآمد:» در عنوان مشخص می‌شود.
    // ردیف درآمدی قدیمی (مثل حقوق و پاداش) از روی دسته‌اش یا
    // مقدار جابه‌جاشدهٔ نسخهٔ قدیمی شناخته می‌شود.
    var incomeCats = ['حقوق', 'هدیه و پاداش', 'سرمایه‌گذاری',
      'اجاره دریافتی', 'کار جانبی', 'سایر درآمد'];
    var rowType = shiftedType ||
      (incomeCats.indexOf(String(row[col['دسته']] || '').trim()) !== -1
        ? 'درآمد' : 'هزینه');
    if (rowType === 'درآمد') {
      var titled = titleForType_(row[col['عنوان']], 'درآمد');
      if (titled !== String(row[col['عنوان']] || '')) {
        setCell_(row, 'عنوان', titled);
        filled = true;
      }
    }

    // «زمان ثبت» قدیمی به شکل ISO بود (2026-12-29T05:12:23.533Z)؛
    // به «۱۴۰۵/۱۰/۰۸ ۰۸:۴۲» (شمسی + ساعت تهران) تبدیل شود.
    var createdCell = row[col['زمان ثبت']];
    // شیء Date در ستون تایپ‌شده معتبر است و نمایشش درست است؛
    // بازنویسی‌اش هر بار «تعمیر» تکراری می‌سازد. فقط رشته‌های
    // ISO/لاتین قدیمی تمیز می‌شوند.
    if (createdCell && typeof createdCell !== 'object' && !/^[\u06F0-\u06F9]{4}\/[\u06F0-\u06F9]{2}\/[\u06F0-\u06F9]{2} [\u06F0-\u06F9]{2}:[\u06F0-\u06F9]{2}$/
        .test(String(createdCell))) {
      var clean = cleanCreatedAt_(createdCell);
      if (clean) { setCell_(row, 'زمان ثبت', clean); fixed = true; }
    }

    if (filled) migrated++;
    if (fixed) repaired++;
  });

  // فقط ستون‌های تغییرکرده نوشته می‌شوند، نه کل جدول. نوشتن هر
  // ستون جدا و داخل try/catch است تا ردشدن یک ستون بقیه و کل
  // همگام‌سازی را متوقف نکند.
  Object.keys(changedCols).forEach(function (c) {
    var idx = Number(c);
    try {
      safeSetValues_(sheet, 2, idx + 1,
        data.map(function (row) { return [row[idx]]; }));
    } catch (e) {}
  });

  return { migrated: migrated, repaired: repaired,
           columnsAdded: missing, col: col, width: width,
           segments: segments };
}

// هزینه یا درآمد بودن مورد ارسالی از برنامه: فقط «درآمد» درآمد
// است؛ بقیه هزینه حساب می‌شوند. (در شیت ستون جداگانه‌ای نیست؛
// درآمد با پیشوند «درآمد:» در عنوان مشخص می‌شود.)
function typeText_(v) {
  return (v === 'درآمد' || v === 'income') ? 'درآمد' : 'هزینه';
}

// «زمان ثبت» تمیز: تاریخ شمسی + ساعت تهران، مثل «۱۴۰۵/۱۰/۰۸ ۰۸:۴۲».
// ورودی می‌تواند همین فرمت تمیز، رشته ISO (2026-12-29T05:12:23.533Z)
// یا شیء Date باشد. اگر قابل فهم نبود، رشته خالی برمی‌گردد.
function cleanCreatedAt_(value) {
  if (!value) return '';
  var str = String(value).trim();
  if (/^[\u06F0-\u06F9]{4}\/[\u06F0-\u06F9]{2}\/[\u06F0-\u06F9]{2} [\u06F0-\u06F9]{2}:[\u06F0-\u06F9]{2}$/.test(str)) return str;
  if (/^\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}$/.test(str)) return faDigits_(str);
  var d = (value && typeof value.getTime === 'function') ? value : new Date(str);
  if (!d || isNaN(d.getTime())) return '';
  var y, mo, da, hh, mi;
  if (typeof Utilities !== 'undefined' && Utilities.formatDate) {
    var p = Utilities.formatDate(d, 'Asia/Tehran', 'yyyy-MM-dd HH:mm')
      .match(/(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/);
    if (!p) return '';
    y = +p[1]; mo = +p[2]; da = +p[3]; hh = +p[4]; mi = +p[5];
  } else {
    // تهران فعلاً ساعت تابستانی ندارد: UTC+03:30 ثابت
    var t = new Date(d.getTime() + (3 * 60 + 30) * 60000);
    y = t.getUTCFullYear(); mo = t.getUTCMonth() + 1; da = t.getUTCDate();
    hh = t.getUTCHours(); mi = t.getUTCMinutes();
  }
  return shamsiFields_(y, mo, da).dateShamsi + ' ' + faDigits_(pad2_(hh) + ':' + pad2_(mi));
}

// سلول تاریخ ممکن است متن ISO یا شیء Date باشد (شیت خودش تبدیل می‌کند).
function dateParts_(cell) {
  if (cell && typeof cell.getFullYear === 'function' && !isNaN(cell)) {
    return { y: cell.getFullYear(), m: cell.getMonth() + 1, d: cell.getDate() };
  }
  // عدد سریال شیت (روز از ۱۸۹۹-۱۲-۳۰) هم ممکن است برگردد.
  if (typeof cell === 'number' && cell > 20000 && cell < 80000) {
    var sd = new Date(Date.UTC(1899, 11, 30) + Math.floor(cell) * 86400000);
    return { y: sd.getUTCFullYear(), m: sd.getUTCMonth() + 1, d: sd.getUTCDate() };
  }
  var m = String(cell || '').match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  return m ? { y: +m[1], m: +m[2], d: +m[3] } : null;
}
function dateText_(cell) {
  var p = dateParts_(cell);
  if (!p) return String(cell || '');
  return p.y + '-' + pad2_(p.m) + '-' + pad2_(p.d);
}
function shamsiFromCell_(cell) {
  var p = dateParts_(cell);
  return p ? shamsiFields_(p.y, p.m, p.d) : null;
}
function shamsiFor_(x) {
  if (x.dateShamsi && x.monthShamsi && x.monthNameShamsi) {
    return {
      dateShamsi: faDigits_(x.dateShamsi), // ارقام فارسی تا شیت تاریخ فرض نکند
      monthShamsi: String(x.monthShamsi),
      monthNameShamsi: String(x.monthNameShamsi)
    };
  }
  return shamsiFromCell_(x.dateISO) || shamsiFromCell_(x.createdAt) ||
    { dateShamsi: '', monthShamsi: '', monthNameShamsi: '' };
}

/* ---------- تبدیل میلادی به شمسی (الگوریتم jalaali) ---------- */
var JALALI_BREAKS_ = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210,
  1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
var SHAMSI_MONTHS_ = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
function jDiv_(a, b) { return Math.trunc(a / b); }
function jMod_(a, b) { return a - jDiv_(a, b) * b; }
function jalCal_(jy) {
  var bl = JALALI_BREAKS_.length, gy = jy + 621, leapJ = -14,
    jp = JALALI_BREAKS_[0], jm, jump, leap, n, i;
  for (i = 1; i < bl; i += 1) {
    jm = JALALI_BREAKS_[i]; jump = jm - jp;
    if (jy < jm) break;
    leapJ += jDiv_(jump, 33) * 8 + jDiv_(jMod_(jump, 33), 4);
    jp = jm;
  }
  n = jy - jp;
  leapJ += jDiv_(n, 33) * 8 + jDiv_(jMod_(n, 33) + 3, 4);
  if (jMod_(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  var leapG = jDiv_(gy, 4) - jDiv_((jDiv_(gy, 100) + 1) * 3, 4) - 150;
  var march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + jDiv_(jump + 4, 33) * 33;
  leap = jMod_(jMod_(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap: leap, gy: gy, march: march };
}
function g2d_(gy, gm, gd) {
  var d = jDiv_((gy + jDiv_(gm - 8, 6) + 100100) * 1461, 4) +
    jDiv_(153 * jMod_(gm + 9, 12) + 2, 5) + gd - 34840408;
  return d - jDiv_(jDiv_(gy + 100100 + jDiv_(gm - 8, 6), 100) * 3, 4) + 752;
}
function d2g_(jdn) {
  var j = 4 * jdn + 139361631;
  j += jDiv_(jDiv_(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  var i = jDiv_(jMod_(j, 1461), 4) * 5 + 308;
  var gd = jDiv_(jMod_(i, 153), 5) + 1;
  var gm = jMod_(jDiv_(i, 153), 12) + 1;
  var gy = jDiv_(j, 1461) - 100100 + jDiv_(8 - gm, 6);
  return { gy: gy, gm: gm, gd: gd };
}
function gregorianToJalali_(gy, gm, gd) {
  var jdn = g2d_(gy, gm, gd);
  var jy = d2g_(jdn).gy - 621, r = jalCal_(jy);
  var k = jdn - g2d_(r.gy, 3, r.march);
  if (k >= 0) {
    if (k <= 185) return { jy: jy, jm: 1 + jDiv_(k, 31), jd: jMod_(k, 31) + 1 };
    k -= 186;
  } else {
    jy -= 1; k += 179;
    if (r.leap === 1) k += 1;
  }
  return { jy: jy, jm: 7 + jDiv_(k, 30), jd: jMod_(k, 30) + 1 };
}
function pad2_(n) { return (n < 10 ? '0' : '') + n; }
function faDigits_(s) {
  return String(s).replace(/[0-9]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[+d]; });
}
function enDigits_(s) {
  return String(s)
    .replace(/[\u06F0-\u06F9]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); })
    .replace(/[\u0660-\u0669]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); });
}
// شیء Date برگشتی از ستون تایپ‌شده وقتی معتبر است که یا خودش تاریخ
// شمسیِ مورد انتظار باشد (شیت «1405/10/08» را تاریخ میلادی فرض
// کرده) یا تاریخ میلادی ردیف باشد که شمسی‌اش همان مورد انتظار است.
function dateMatchesShamsi_(d, expected, gregCell) {
  if (!d || typeof d.getFullYear !== 'function' || isNaN(d)) return false;
  var exp = enDigits_(expected.dateShamsi).match(/^(\d{4})\/(\d{2})\/(\d{2})$/);
  if (exp && d.getFullYear() === +exp[1] && d.getMonth() + 1 === +exp[2] &&
      d.getDate() === +exp[3]) return true;
  var g = dateParts_(gregCell);
  return !!(g && d.getFullYear() === g.y && d.getMonth() + 1 === g.m &&
            d.getDate() === g.d);
}
function shamsiFields_(gy, gm, gd) {
  var j = gregorianToJalali_(gy, gm, gd);
  return {
    dateShamsi: faDigits_(j.jy + '/' + pad2_(j.jm) + '/' + pad2_(j.jd)),
    monthShamsi: j.jy + '-' + pad2_(j.jm),
    monthNameShamsi: SHAMSI_MONTHS_[j.jm - 1] + ' ' + faDigits_(j.jy)
  };
}
