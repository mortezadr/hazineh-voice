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
// ⚠️ رمز (TOKEN) یک راز مشترک است: هرکس آدرس و رمز را داشته باشد
// می‌تواند ردیف به شیت اضافه کند. آن را با کسی به اشتراک نگذارید.
// ============================================================

var TOKEN = 'CHANGE_ME'; // ← این را به رمز دلخواه خودتان تغییر دهید

var SHEET_NAME = 'هزینه‌ها';
var HEADERS = ['شناسه', 'تاریخ', 'مبلغ (تومان)', 'عنوان', 'دسته', 'زمان ثبت'];

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// تست سلامت اتصال: برنامه با GET این را صدا می‌زند.
function doGet() {
  return jsonOut_({ ok: true, service: 'hazineh-voice' });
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

    var lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      var sheet = getSheet_();
      var lastRow = sheet.getLastRow();
      var existing = {};
      if (lastRow > 1) {
        var ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
        for (var i = 0; i < ids.length; i++) existing[String(ids[i][0])] = true;
      }
      var rows = [];
      for (var j = 0; j < expenses.length; j++) {
        var x = expenses[j] || {};
        var id = String(x.id || '');
        if (!id || existing[id]) continue; // تکراری‌ها رد می‌شوند
        existing[id] = true;
        rows.push([
          id,
          String(x.dateISO || ''),
          Number(x.amount) || 0,
          String(x.title || ''),
          String(x.category || ''),
          String(x.createdAt || '')
        ]);
      }
      if (rows.length) {
        sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, HEADERS.length).setValues(rows);
      }
      return jsonOut_({ ok: true, added: rows.length, total: Math.max(0, sheet.getLastRow() - 1) });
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
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}
