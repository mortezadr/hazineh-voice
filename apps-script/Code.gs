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
// را خودکار تعمیر می‌کند. ستون «نوع» (هزینه/درآمد) خودکار به
// انتهای شیت‌های قبلی اضافه می‌شود (بدون پاک‌کردن یا بازنویسی کل
// شیت، تا در جدول‌های تایپ‌شده هم کار کند) و ردیف‌های قدیمی
// «هزینه» حساب می‌شوند. تاریخ شمسی با ارقام فارسی نوشته می‌شود
// (۱۴۰۵/۱۰/۰۸) تا شیت آن را تاریخ میلادی فرض نکند؛ در جدول‌های
// تایپ‌شدهٔ گوگل‌شیت (typed column) هم همگام‌سازی قطع نمی‌شود.
//
// ⚠️ رمز (TOKEN) یک راز مشترک است: هرکس آدرس و رمز را داشته باشد
// می‌تواند ردیف به شیت اضافه/ویرایش/حذف کند. آن را به اشتراک نگذارید.
// ============================================================

var SCRIPT_VERSION = 16;
var TOKEN = 'CHANGE_ME'; // ← این را به رمز دلخواه خودتان تغییر دهید

var SHEET_NAME = 'هزینه‌ها';
var HEADERS = ['شناسه', 'تاریخ میلادی', 'تاریخ شمسی', 'ماه شمسی', 'نام ماه شمسی',
  'مبلغ (تومان)', 'عنوان', 'دسته', 'نوع', 'زمان ثبت'];

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// نوشتن گروهی امن برای جدول‌های تایپ‌شده: جدول ممکن است بازهٔ
// نوشتن را به پهنای خودش (مثلاً ۹ ستون) کوتاه کند و نوشتن ردیف
// ۱۰ستونه با خطای «The number of columns in the data does not
// match the number of columns in the range» رد شود. در آن صورت
// همان سلول‌ها تک‌تک با setValue نوشته می‌شوند تا ستون انتهایی
// («نوع») هم حتماً نوشته شود. خطاهای دیگر سر جایشان پرتاب می‌شوند.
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
          'عنوان': String(x.title || ''),
          'دسته': String(x.category || ''),
          'نوع': typeText_(x.type),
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
        safeSetValues_(sheet, startRow, 1, rows);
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
            safeSetValues_(sheet, uRow, 1,
              [rowFor_(ux, cleanCreatedAt_(keep) || String(keep || ''), cur)]);
          } else {
            var aRow = sheet.getLastRow() + 1;
            safeSetValues_(sheet, aRow, 1, [rowFor_(ux, '', null)]);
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

      return jsonOut_({
        ok: true, version: SCRIPT_VERSION, added: rows.length, updated: updated, deleted: deleted,
        migrated: layout.migrated, repaired: layout.repaired,
        typeColumnAdded: !!layout.typeColumnAdded,
        columnsAdded: layout.columnsAdded || [],
        total: Math.max(0, sheet.getLastRow() - 1)
      });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message || err) });
  }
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
// - سرستون گمشده (مثل «نوع») در اولین سلول خالی بعد از سرستون‌های
//   موجود، یعنی انتهای جدول، اضافه می‌شود؛ داده‌های قبلی دست
//   نمی‌خورند و ردیف‌های قدیمی «هزینه» می‌شوند.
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
    return { migrated: 0, repaired: 0, typeColumnAdded: false,
             columnsAdded: [], col: col, width: HEADERS.length };
  }

  var lastCol = Math.max(sheet.getLastColumn(), 1);
  // سرستون‌ها دست‌کم تا ستون ۱۲ خوانده می‌شوند: ستون دستیِ «نوع»
  // در انتهای جدول تایپ‌شده ممکن است در getLastColumn نیاید.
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
  var typeColumnAdded = missing.indexOf('نوع') !== -1;

  // سرستون‌های گمشده به انتها اضافه می‌شوند؛ هیچ ستونی جابه‌جا یا
  // درج نمی‌شود تا جدول تایپ‌شده به‌هم نریزد.
  var nextCol = lastHeader + 1;
  if (missing.length) {
    // سرستون گمشده تک‌تک نوشته می‌شود: نوشتن گروهی در سلول کنار
    // جدول تایپ‌شده ممکن است بی‌صدا جذب جدول شود و دیده نشود.
    missing.forEach(function (h, i) {
      sheet.getRange(1, nextCol + 1 + i).setValue(h);
      col[h] = nextCol + i;
    });
    try {
      sheet.getRange(1, nextCol + 1, 1, missing.length).setFontWeight('bold');
    } catch (e) {}
  }
  var width = Math.max(lastCol, nextCol + missing.length, HEADERS.length);

  var dataRange = lastRow > 1 ? sheet.getRange(2, 1, lastRow - 1, width) : null;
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

    // ردیف جابه‌جاشدهٔ نسخهٔ قبلی: «هزینه/درآمد» زیر سرستون
    // «زمان ثبت» نوشته شده و ساعت ثبت در ستون بی‌سرستون بعدی است.
    var createdIdx = col['زمان ثبت'], typeIdx = col['نوع'];
    if (typeColumnAdded && (row[createdIdx] === 'هزینه' || row[createdIdx] === 'درآمد')) {
      var shiftedTime = cleanCreatedAt_(row[typeIdx]);
      setCell_(row, 'نوع', row[createdIdx]);
      setCell_(row, 'زمان ثبت', shiftedTime || '');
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

    // ستون «نوع»: فقط «هزینه» یا «درآمد» معتبر است؛ ردیف‌های
    // قدیمی (خالی) هزینه حساب می‌شوند.
    var typeCell = row[col['نوع']];
    if (typeCell !== 'هزینه' && typeCell !== 'درآمد') {
      if (typeCell !== '' && typeCell != null) fixed = true; else filled = true;
      // ردیف درآمدیِ قبل از ستون «نوع» (مثل حقوق و پاداش) از روی
      // دسته‌اش شناخته می‌شود تا اشتباهی «هزینه» نشود.
      var incomeCats = ['حقوق', 'هدیه و پاداش', 'سرمایه‌گذاری',
        'اجاره دریافتی', 'کار جانبی', 'سایر درآمد'];
      setCell_(row, 'نوع',
        incomeCats.indexOf(String(row[col['دسته']] || '').trim()) !== -1
          ? 'درآمد' : 'هزینه');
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

  // فقط ستون‌های تغییرکرده نوشته می‌شوند، نه کل جدول. ستون‌های
  // بیرون پهنای جدول تایپ‌شده (مثل «نوع» در ستون دهم) تک‌تک
  // نوشته می‌شوند تا نوشتن گروهی جذب جدول نشود.
  Object.keys(changedCols).forEach(function (c) {
    var idx = Number(c);
    if (idx >= 9) {
      data.forEach(function (row, i) {
        sheet.getRange(2 + i, idx + 1).setValue(row[idx]);
      });
    } else {
      safeSetValues_(sheet, 2, idx + 1,
        data.map(function (row) { return [row[idx]]; }));
    }
  });

  return { migrated: migrated, repaired: repaired,
           typeColumnAdded: typeColumnAdded, columnsAdded: missing,
           col: col, width: width };
}

// نوع ردیف: فقط «درآمد» درآمد است؛ بقیه (از جمله ردیف‌های قدیمی
// بدون ستون نوع) هزینه حساب می‌شوند.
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
