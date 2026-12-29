// Persian expense/income parser: turns a spoken sentence into
// [{amount, title, category, type}] where type is "expense" or "income".
// Works in browser (window.HazinehParser) and Node (module.exports) for tests.
(function (root) {
  "use strict";

  var ONES = { "صفر":0,"یک":1,"یه":1,"دو":2,"سه":3,"چهار":4,"پنج":5,"شش":6,"شیش":6,"هفت":7,"هشت":8,"نه":9,
    "ده":10,"یازده":11,"دوازده":12,"سیزده":13,"چهارده":14,"پانزده":15,"پونزده":15,"شانزده":16,"شونزده":16,
    "هفده":17,"هیفده":17,"هجده":18,"هیجده":18,"نوزده":19,"نونزده":19 };
  var TENS = { "بیست":20,"سی":30,"چهل":40,"پنجاه":50,"شصت":60,"هفتاد":70,"هشتاد":80,"نود":90 };
  var HUNDREDS = { "صد":100,"یکصد":100,"دویست":200,"سیصد":300,"چهارصد":400,"پانصد":500,"پونصد":500,
    "ششصد":600,"شیشصد":600,"هفتصد":700,"هشتصد":800,"نهصد":900 };
  var SCALES = { "هزار":1e3,"میلیون":1e6,"میلیارد":1e9,"بیلیون":1e9 };
  var STOP = { "هزینه":1,"برای":1,"بابت":1,"تومان":1,"تومن":1,"تومانی":1,"خریدم":1,"خریدیم":1,"زدم":1,"دادم":1,
    "پرداخت":1,"کردم":1,"گرفتم":1,"شد":1,"میشه":1,"می‌شود":1,"امروز":1,"دیروز":1,"لطفا":1,"لطفاً":1,
    "درآمد":1,"داشتم":1,"واریز":1,"واریزی":1,"حسابم":1,
    "تاریخ":1,"تاریخش":1,"رو":1,"ثبت":1,"کن":1,"ماه":1,"به":1 };
  // Detailed category set (Money Manager / Wallet / Spendee style).
  // Order in CAT_KEYS matters: specific categories before generic ones.
  var CATEGORY_META = [
    { name: "خوراکی و سوپرمارکت", icon: "🛒", color: "#0f766e" },
    { name: "رستوران و کافه", icon: "🍽️", color: "#ea580c" },
    { name: "حمل‌ونقل", icon: "🚕", color: "#2563eb" },
    { name: "سوخت و خودرو", icon: "⛽", color: "#b45309" },
    { name: "قبض‌ها", icon: "🧾", color: "#d97706" },
    { name: "اینترنت و موبایل", icon: "📱", color: "#0891b2" },
    { name: "مسکن و اجاره", icon: "🏠", color: "#7c3aed" },
    { name: "سلامت و درمان", icon: "🩺", color: "#dc2626" },
    { name: "داروخانه", icon: "💊", color: "#e11d48" },
    { name: "پوشاک", icon: "👕", color: "#db2777" },
    { name: "آموزش", icon: "📚", color: "#4f46e5" },
    { name: "تفریح و سرگرمی", icon: "🎬", color: "#c026d3" },
    { name: "سفر", icon: "✈️", color: "#0284c7" },
    { name: "هدیه", icon: "🎁", color: "#f43f5e" },
    { name: "اقساط و وام", icon: "🏦", color: "#475569" },
    { name: "بیمه", icon: "🛡️", color: "#0d9488" },
    { name: "لوازم خانه", icon: "🛋️", color: "#9333ea" },
    { name: "آرایشی و بهداشتی", icon: "🧴", color: "#ec4899" },
    { name: "ورزش", icon: "🏋️", color: "#16a34a" },
    { name: "فرزند و خانواده", icon: "👨‍👩‍👧", color: "#f59e0b" },
    { name: "اشتراک‌ها", icon: "🔁", color: "#6366f1" },
    { name: "سایر", icon: "📦", color: "#64748b" }
  ];
  var CATEGORIES = CATEGORY_META.map(function (c) { return c.name; });
  // Old (v<=7) category names -> new equivalents, for display/report only;
  // stored expenses are never rewritten.
  var OLD_CATEGORY_MAP = {
    "خوراکی": "خوراکی و سوپرمارکت",
    "قبض و خدمات": "قبض‌ها",
    "خرید خانه": "لوازم خانه",
    "سلامت": "سلامت و درمان",
    "تفریح": "تفریح و سرگرمی"
  };
  function normalizeCategory(c) {
    if (!c) return "سایر";
    return OLD_CATEGORY_MAP[c] || c;
  }

  /* ---------- دسته‌بندی‌های قابل سفارشی‌سازی ---------- */
  var MAX_CATEGORIES = 40;
  var CAT_PALETTE = ["#0f766e","#ea580c","#2563eb","#b45309","#d97706","#0891b2",
    "#7c3aed","#dc2626","#db2777","#4f46e5","#c026d3","#0284c7","#16a34a","#9333ea"];
  function cleanCategoryName(c) {
    c = String(c == null ? "" : c).replace(/ي/g, "ی").replace(/ك/g, "ک")
      .replace(/\s+/g, " ").trim();
    if (!c || c.length > 30 || /[()：:]/.test(c)) return "";
    return c;
  }
  function categoryFallback(type) { return type === "income" ? "سایر درآمد" : "سایر"; }
  function defaultCategoryMeta(type) {
    return (type === "income" ? INCOME_CATEGORY_META : CATEGORY_META)
      .map(function (m) { return { name: m.name, icon: m.icon, color: m.color }; });
  }
  // فهرست دسته‌ها: [{name,icon,color}]؛ ورودی نامعتبر -> پیش‌فرض‌ها.
  // «سایر»/«سایر درآمد» همیشه هست و آخر فهرست می‌نشیند.
  function normalizeCategoryList(list, type) {
    var fallback = categoryFallback(type);
    if (!Array.isArray(list)) return defaultCategoryMeta(type);
    var defaults = {};
    defaultCategoryMeta(type).forEach(function (m) { defaults[m.name] = m; });
    var out = [], seen = {};
    list.forEach(function (item) {
      var raw = typeof item === "string" ? { name: item } : (item || {});
      var name = cleanCategoryName(normalizeCategory(raw.name));
      if (!name || seen[name] || out.length >= MAX_CATEGORIES) return;
      seen[name] = true;
      var d = defaults[name] || {};
      out.push({ name: name,
        icon: String(raw.icon || d.icon || "🏷️").slice(0, 8),
        color: /^#[0-9a-fA-F]{6}$/.test(raw.color || "") ? raw.color
          : (d.color || CAT_PALETTE[out.length % CAT_PALETTE.length]) });
    });
    if (!seen[fallback]) {
      var fd = defaults[fallback];
      out.push({ name: fallback, icon: fd.icon, color: fd.color });
    }
    out.sort(function (a, b) {
      return (a.name === fallback) - (b.name === fallback);
    });
    return out;
  }
  function categoryNames(list, type) {
    return normalizeCategoryList(list, type).map(function (m) { return m.name; });
  }
  function addCategory(list, type, name, icon) {
    var cats = normalizeCategoryList(list, type), n = cleanCategoryName(name);
    if (!n) return { categories: cats, error: "نام دسته معتبر نیست." };
    if (cats.some(function (m) { return m.name === n; }))
      return { categories: cats, error: "این دسته از قبل هست." };
    if (cats.length >= MAX_CATEGORIES)
      return { categories: cats, error: "حداکثر " + MAX_CATEGORIES + " دسته می‌شود داشت." };
    var item = { name: n, icon: String(icon || "🏷️").slice(0, 8),
      color: CAT_PALETTE[cats.length % CAT_PALETTE.length] };
    var fb = cats.pop(); // سایر همیشه آخر
    return { categories: cats.concat([item, fb]), error: "" };
  }
  function renameCategory(list, type, oldName, newName, icon) {
    var cats = normalizeCategoryList(list, type);
    var o = cleanCategoryName(normalizeCategory(oldName)), n = cleanCategoryName(newName);
    var idx = cats.findIndex(function (m) { return m.name === o; });
    if (idx === -1) return { categories: cats, error: "این دسته پیدا نشد." };
    if (o === categoryFallback(type))
      return { categories: cats, error: "دستهٔ «" + o + "» را نمی‌شود تغییر نام داد." };
    if (!n) return { categories: cats, error: "نام دسته معتبر نیست." };
    if (n !== o && cats.some(function (m) { return m.name === n; }))
      return { categories: cats, error: "این دسته از قبل هست." };
    cats[idx] = { name: n, icon: String(icon || cats[idx].icon).slice(0, 8),
      color: cats[idx].color };
    return { categories: cats, error: "" };
  }
  function removeCategory(list, type, name) {
    var cats = normalizeCategoryList(list, type);
    var n = cleanCategoryName(normalizeCategory(name));
    if (n === categoryFallback(type))
      return { categories: cats, error: "دستهٔ «" + n + "» را نمی‌شود حذف کرد." };
    return { categories: cats.filter(function (m) { return m.name !== n; }), error: "" };
  }
  // تغییر نام/حذف دسته روی موردهای همان نوع (هزینه ثابت = هزینه).
  // حذف: موردها به «سایر»/«سایر درآمد» می‌روند.
  function applyCategoryChange(entries, type, oldName, newName) {
    var o = cleanCategoryName(normalizeCategory(oldName));
    var n = cleanCategoryName(newName) || categoryFallback(type), changed = [];
    var out = (entries || []).map(function (e) {
      if (!e || entryType(e) !== type) return e;
      if (cleanCategoryName(normalizeCategory(e.category)) !== o) return e;
      var copy = Object.assign({}, e, { category: n });
      if (copy.id != null) changed.push(String(copy.id));
      return copy;
    });
    return { entries: out, changedIds: changed };
  }
  // نام دستهٔ سفارشی در متن: طولانی‌ترین تطابق توکنی برنده است.
  function matchCategoryName(text, list, type) {
    var tt = tokenize(text), best = null;
    normalizeCategoryList(list, type).forEach(function (m) {
      if (m.name === categoryFallback(type)) return;
      var kt = tokenize(m.name);
      for (var i = 0; i + kt.length <= tt.length; i++) {
        var ok = true;
        for (var j = 0; j < kt.length; j++)
          if (tt[i + j] !== kt[j]) { ok = false; break; }
        if (ok && (!best || kt.length > best.len)) best = { name: m.name, len: kt.length };
      }
    });
    return best ? best.name : null;
  }
  var INCOME_CATEGORY_META = [
    { name: "حقوق", icon: "💼", color: "#0f766e" },
    { name: "هدیه و پاداش", icon: "🎁", color: "#f43f5e" },
    { name: "سرمایه‌گذاری", icon: "📈", color: "#2563eb" },
    { name: "اجاره دریافتی", icon: "🏠", color: "#7c3aed" },
    { name: "کار جانبی", icon: "💻", color: "#d97706" },
    { name: "سایر درآمد", icon: "📦", color: "#64748b" }
  ];
  var INCOME_CATEGORIES = INCOME_CATEGORY_META.map(function (c) { return c.name; });
  function entryType(e) { return e && e.type === "income" ? "income" : "expense"; }
  // Income triggers: «گرفتم» alone is NOT one («سیب گرفتم» = bought apples);
  // it needs an income noun (حقوق/پاداش/…) next to it.
  var INCOME_KEYS = [
    ["اجاره دریافتی", ["اجاره دریافتی", "اجاره گرفتم", "اجاره واریز", "کرایه گرفتم"]],
    ["حقوق", ["حقوق", "کارانه", "اضافه کاری", "اضافه‌کاری", "دستمزد"]],
    ["هدیه و پاداش", ["پاداش", "هدیه گرفتم", "عیدی گرفتم", "جایزه"]],
    ["سرمایه‌گذاری", ["سود سهام", "سود سرمایه", "سرمایه گذاری", "سرمایه‌گذاری", "بورس", "سهام", "سود بانکی", "سود سپرده"]],
    ["کار جانبی", ["کار جانبی", "فریلنسری", "فروختم", "فروش", "پروژه گرفتم", "درآمد پروژه", "حق التدریس", "حق‌التدریس"]]
  ];
  var INCOME_TRIGGERS = ["درآمد", "واریز", "واریزی", "دریافتی", "حقوق", "پاداش",
    "کارانه", "دستمزد", "فروختم", "سود سهام", "سود بانکی", "اجاره گرفتم", "اجاره دریافتی"];
  function matchKeys(text, table) {
    var tt = tokenize(text);
    for (var c = 0; c < table.length; c++) {
      var keys = table[c][1];
      for (var k = 0; k < keys.length; k++) {
        var kt = tokenize(keys[k]);
        for (var i = 0; i + kt.length <= tt.length; i++) {
          var ok = true;
          for (var j = 0; j < kt.length; j++) {
            if (tt[i + j] !== kt[j] && !(kt[j].length >= 4 && tt[i + j].indexOf(kt[j]) === 0)) { ok = false; break; }
          }
          if (ok) return table[c][0];
        }
      }
    }
    return null;
  }
  function guessIncomeCategory(text, categories) {
    // دستهٔ سفارشیِ نام‌برده‌شده بر تشخیص کلیدواژه‌ای مقدم است.
    var custom = categories ? matchCategoryName(text, categories, "income") : null;
    var defaults = INCOME_CATEGORIES;
    if (custom && defaults.indexOf(custom) === -1) return custom;
    return matchKeys(text, INCOME_KEYS) || custom || "سایر درآمد";
  }
  function isIncomeContext(text) {
    return !!matchKeys(text, [["income", INCOME_TRIGGERS]]);
  }
  var CAT_KEYS = [
    ["اقساط و وام", ["قسط","اقساط","وام","بدهی","چک"]],
    ["بیمه", ["بیمه","بیمه عمر","بیمه خودرو","بیمه ماشین","بیمه تکمیلی"]],
    ["مسکن و اجاره", ["اجاره","رهن","شارژ ساختمان","ودیعه","مشاور املاک","کمیسیون املاک"]],
    ["قبض‌ها", ["قبض","قبض برق","قبض آب","قبض گاز","قبض تلفن","عوارض شهرداری","مالیات"]],
    ["داروخانه", ["داروخانه","دارو","ویتامین","قرص","شربت","پماد","سرم"]],
    ["سلامت و درمان", ["دکتر","پزشک","بیمارستان","درمانگاه","آزمایش","دندان","دندانپزشک","عینک","فیزیوتراپی","عمل جراحی","ویزیت","کلینیک","روانشناس","مشاوره"]],
    ["فرزند و خانواده", ["پوشک","شیرخشک","اسباب بازی","اسباب‌بازی","لباس بچه","کفش بچه","مهدکودک","مهد کودک","فرزند","بچه","کودک"]],
    ["سوخت و خودرو", ["بنزین","گازوئیل","گازوییل","سوخت","تعمیر ماشین","تعمیر خودرو","لاستیک","روغن موتور","سرویس ماشین","معاینه فنی","خلافی","پارکینگ","عوارض آزادراه","کارواش","باتری ماشین","جلوبندی","صافکاری","نقاشی ماشین"]],
    ["سفر", ["هتل","مسافرت","سفر","تور","بلیط هواپیما","بلیت هواپیما","بلیط قطار","بلیت قطار","اقامت","ویزا","پاسپورت"]],
    ["حمل‌ونقل", ["اسنپ","تپسی","تاکسی","مترو","اتوبوس","کرایه","قطار","هواپیما","بلیط","بلیت","حمل و نقل","حمل‌ونقل","آژانس","پیک","اسنپ باکس"]],
    ["اشتراک‌ها", ["اشتراک","نتفلیکس","فیلیمو","نماوا","اسپاتیفای","یوتیوب","آپارات","اشتراک ماهانه"]],
    ["اینترنت و موبایل", ["اینترنت","شارژ موبایل","شارژ","موبایل","سیم کارت","سیم‌کارت","تلفن همراه","بسته اینترنت","وای فای","وای‌فای","مودم"]],
    ["رستوران و کافه", ["رستوران","کافه","قهوه","پیتزا","ساندویچ","کباب","فست فود","فست‌فود","برگر","ناهار بیرون","شام بیرون","صبحانه بیرون","اسنپ فود","غذا بیرون","چایخانه","آبمیوه فروشی"]],
    ["آموزش", ["کتاب","کلاس","شهریه","دوره آموزشی","آموزش","زبان","کنکور","مدرسه","دانشگاه","مدرک","آزمون","کارگاه آموزشی","وبینار"]],
    ["ورزش", ["باشگاه","بدنسازی","استخر","یوگا","ورزش","فوتبال","تنیس","دوچرخه","مکمل ورزشی","پروتئین","کوهنوردی"]],
    ["تفریح و سرگرمی", ["سینما","تئاتر","کنسرت","بازی","شهربازی","تفریح","گردش","بلیط سینما","گیم","پلی استیشن"]],
    ["هدیه", ["هدیه","کادو","گل","دسته گل","تولد","عیدی","شیرینی تولد"]],
    ["آرایشی و بهداشتی", ["آرایشگاه","آرایشی","کرم","شامپو","عطر","ادکلن","صابون","مسواک","خمیر دندان","بهداشتی","لوازم آرایش","رنگ مو","اصلاح"]],
    ["پوشاک", ["لباس","کفش","پیراهن","شلوار","مانتو","روسری","کیف","کت","پالتو","جوراب","تیشرت","دامن","چادر","کمربند"]],
    ["لوازم خانه", ["لوازم خانه","وسایل خانه","مبل","یخچال","لباسشویی","ظرف","فرش","پرده","چراغ","ابزار","رنگ ساختمان","کابینت","شیرآلات","شیر آب","لوله کش","لوله‌کش","برق کار","برق‌کار","تمیزکاری","شوینده","دستمال","جارو","ماشین ظرفشویی","کولر","بخاری","تعمیر خانه","درب خانه","پنجره"]],
    ["خوراکی و سوپرمارکت", ["سوپرمارکت","سوپر","خوراکی","سیب","پنیر","نان","شیر","میوه","سبزی","گوشت","مرغ","برنج","غذا","چای","ماست","تخم مرغ","روغن","قند","شکر","خرما","آجیل","شیرینی","کیک","ماهی","حبوبات","ماکارونی","نوشابه","آبمیوه","بستنی","مربا","عسل","گردو","پسته","بادام","زیتون","کنسرو","ادویه","نمک","آرد","سیب زمینی","پیاز","گوجه","خیار","لیمو","پرتقال","موز","انگور","هندوانه","خربزه"]]
  ];

  function normalize(s) {
    return String(s || "")
      .replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/ة/g, "ه")
      .replace(/[۰-۹]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); })
      .replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); })
      .replace(/‌/g, " ")
      .replace(/[.,!?؟؛;:«»"()]/g, " ")
      .replace(/،/g, " ، ");
  }
  // تشخیص صدا گاهی «و» را به عدد می‌چسباند: «صدوپنجاه»، «میلیونو».
  // فقط وقتی هر دو طرف واژهٔ عددی‌اند جدا می‌شود تا کلمه‌های عادی نشکنند.
  function expandNumberToken(t) {
    if (isNumberWord(t) || isDigitToken(t)) return [t];
    if (t.length > 1 && t[t.length - 1] === "و" && isNumberWord(t.slice(0, -1)))
      return [t.slice(0, -1), "و"];
    for (var i = 1; i < t.length - 1; i++) {
      if (t[i] !== "و") continue;
      var left = t.slice(0, i), right = t.slice(i + 1);
      if ((isNumberWord(left) || isDigitToken(left)) &&
          (isNumberWord(right) || isDigitToken(right) ||
           expandNumberToken(right).length > 1))
        return [left, "و"].concat(expandNumberToken(right));
    }
    return [t];
  }
  function tokenize(s) {
    var out = [];
    normalize(s).split(/\s+/).filter(Boolean).forEach(function (t) {
      expandNumberToken(t).forEach(function (x) { out.push(x); });
    });
    return out;
  }
  function isDigitToken(t) { return /^\d[\d,٬]*$/.test(t); }
  function digitValue(t) { return parseInt(t.replace(/[,٬]/g, ""), 10); }
  function isNumberWord(t) {
    return t in ONES || t in TENS || t in HUNDREDS || t in SCALES || t === "نیم";
  }

  // Try to parse a number starting at tokens[i]. Returns {value, end} or null.
  function parseNumberAt(tokens, i) {
    var total = 0, group = 0, seen = false, j = i, lastScale = Infinity;
    while (j < tokens.length) {
      var t = tokens[j];
      if (t === "و") {
        // «و» ادامهٔ همان مبلغ است اگر بعدش عدد بیاید — واژه‌ای یا رقمی
        // («هشت میلیون و صد و پنجاه هزار»، «هشت میلیون و ۱۵۰ هزار»).
        // فقط عنوان/بابت بین دو مبلغ آن‌ها را جدا می‌کند.
        var nxt = tokens[j + 1];
        if (seen && nxt !== undefined &&
            (isNumberWord(nxt) || isDigitToken(nxt)) &&
            !(nxt in SCALES && group === 0 && total > 0 && SCALES[nxt] >= lastScale)) { j++; continue; }
        break;
      }
      if (isDigitToken(t)) {
        // رقمِ بعد از «و» ادامهٔ گروه است («صد و ۵۰ هزار»)؛ رقمِ چسبیده
        // به عدد قبلی بدون «و» مبلغ تازه‌ای است.
        if (seen && group > 0 && tokens[j - 1] !== "و") break;
        group += digitValue(t); seen = true; j++; continue;
      }
      if (t === "نیم") {
        // «دو میلیون و نیم» = نصف آخرین مقیاس
        if (seen && group === 0 && total > 0 && lastScale !== Infinity &&
            tokens[j - 1] === "و") {
          total += 0.5 * lastScale; j++; continue;
        }
        // نیم میلیون / دو و نیم میلیون
        if (j + 1 < tokens.length && tokens[j + 1] in SCALES) {
          total += (group + 0.5) * SCALES[tokens[j + 1]];
          lastScale = SCALES[tokens[j + 1]]; group = 0;
          seen = true; j += 2; continue;
        }
        break;
      }
      if (t in ONES) { group += ONES[t]; seen = true; j++; continue; }
      if (t in TENS) { group += TENS[t]; seen = true; j++; continue; }
      if (t in HUNDREDS) { group += HUNDREDS[t]; seen = true; j++; continue; }
      if (t in SCALES) {
        var sc = SCALES[t];
        if (sc >= lastScale && total > 0) break; // a new, bigger-or-equal scale = new amount
        total += (group || 1) * sc;
        lastScale = sc; group = 0; seen = true; j++; continue;
      }
      break;
    }
    if (!seen) return null;
    var value = total + group;
    if (!value || value <= 0) return null;
    return { value: Math.round(value), end: j };
  }

  function cleanTitle(tokens) {
    var out = tokens.filter(function (t) { return t !== "،" && !(t in STOP); });
    while (out.length && out[0] === "و") out.shift();
    while (out.length && out[out.length - 1] === "و") out.pop();
    return out.join(" ").trim();
  }

  function guessCategory(title, categories) {
    // Token-sequence match (not raw substring: «رستوران» must not hit «تور»);
    // a title token may carry a suffix («بنزینم») for keywords of 4+ chars.
    var custom = categories ? matchCategoryName(title, categories, "expense") : null;
    if (custom && CATEGORIES.indexOf(custom) === -1) return custom;
    return matchKeys(title, CAT_KEYS) || custom || "سایر";
  }

  /* ---------- کارت بانکی (قابل سفارشی‌سازی) ---------- */
  var CARDS = ["حقوق", "فارس کارت"]; // پیش‌فرض؛ کاربر می‌تواند عوضشان کند
  var MAX_CARDS = 10;
  // نام کارت تمیز می‌شود: نیم‌فاصله و فاصله‌های اضافه حذف، پیشوند
  // «کارت» برداشته می‌شود (پسوند شیت خودش «(کارت …)» است) و
  // شکل‌های شناخته‌شده به شکل استاندارد برمی‌گردند. نام نامعتبر -> ""
  function cleanCardName(c) {
    c = String(c == null ? "" : c).replace(/ي/g, "ی").replace(/ك/g, "ک")
      .replace(/‌/g, " ").replace(/\s+/g, " ").trim();
    if (c === "فارسکارت" || c === "کارت فارس") c = "فارس کارت";
    if (c.indexOf("کارت ") === 0) c = c.slice(5).trim();
    if (!c || c === "بدون کارت" || c.length > 30 || /[()：:]/.test(c)) return "";
    return c;
  }
  // فهرست کارت‌ها معتبر و بدون تکراری؛ ورودی نامعتبر -> پیش‌فرض‌ها.
  // فهرست خالیِ صریح ([]) یعنی کاربر همهٔ کارت‌ها را حذف کرده.
  function normalizeCards(list) {
    if (!Array.isArray(list)) return CARDS.slice();
    var out = [];
    list.forEach(function (c) {
      var n = cleanCardName(c);
      if (n && out.indexOf(n) === -1 && out.length < MAX_CARDS) out.push(n);
    });
    return out;
  }
  // با فهرست: فقط کارت‌های همان فهرست؛ بدون فهرست: رفتار قدیمی
  // (فقط دو کارت پیش‌فرض) تا تست‌ها و داده‌های قبلی نشکنند.
  function normalizeCard(c, cards) {
    var n = cleanCardName(c);
    if (!n) return "";
    var list = Array.isArray(cards) ? normalizeCards(cards) : CARDS;
    return list.indexOf(n) !== -1 ? n : "";
  }
  // افزودن/تغییر نام/حذف کارت روی فهرست؛ نتیجه {cards, error}
  function addCard(list, name) {
    var cards = normalizeCards(list), n = cleanCardName(name);
    if (!n) return { cards: cards, error: "نام کارت معتبر نیست." };
    if (cards.indexOf(n) !== -1) return { cards: cards, error: "این کارت از قبل هست." };
    if (cards.length >= MAX_CARDS) return { cards: cards, error: "حداکثر " + MAX_CARDS + " کارت می‌شود داشت." };
    return { cards: cards.concat([n]), error: "" };
  }
  function renameCard(list, oldName, newName) {
    var cards = normalizeCards(list), o = cleanCardName(oldName), n = cleanCardName(newName);
    if (cards.indexOf(o) === -1) return { cards: cards, error: "این کارت پیدا نشد." };
    if (!n) return { cards: cards, error: "نام کارت معتبر نیست." };
    if (n !== o && cards.indexOf(n) !== -1) return { cards: cards, error: "این کارت از قبل هست." };
    return { cards: cards.map(function (c) { return c === o ? n : c; }), error: "" };
  }
  function removeCard(list, name) {
    var cards = normalizeCards(list), n = cleanCardName(name);
    return { cards: cards.filter(function (c) { return c !== n; }), error: "" };
  }
  // کارت پیش‌فرض صریح کاربر: null یعنی هنوز تعیین نشده (رفتار قدیمیِ
  // آخرین کارت)، "" یعنی «بدون کارت» پیش‌فرض است، و نام کارت یعنی همان.
  function normalizeDefaultCard(value, cards) {
    if (value == null) return null;
    if (value === "" || value === "بدون کارت") return "";
    var n = normalizeCard(value, cards);
    return n || null; // کارت ناموجود/حذف‌شده -> تعیین‌نشده
  }
  // کارت ازپیش‌انتخاب‌شده در فرم‌ها: پیش‌فرض صریح بر آخرین کارت می‌چربد.
  function preselectCard(defaultValue, lastCard, cards) {
    var d = normalizeDefaultCard(defaultValue, cards);
    if (d !== null) return d;
    return normalizeCard(lastCard, cards);
  }
  // تغییر نام/حذف کارت پیش‌فرض: rename -> نام جدید، delete -> «بدون کارت».
  function applyDefaultCardChange(defaultValue, oldName, newName) {
    if (defaultValue == null) return null;
    var d = cleanCardName(defaultValue), o = cleanCardName(oldName);
    if (!d || d !== o) return d;
    return cleanCardName(newName);
  }
  // تغییر نام/حذف کارت روی موردها اعمال می‌شود (خالص؛ ورودی دست نمی‌خورد):
  // rename: کارت قدیمی -> جدید؛ delete (newName خالی): بدون کارت.
  // شناسهٔ موردهای عوض‌شده برگردانده می‌شود تا برای شیت صف شوند.
  function applyCardChange(entries, oldName, newName) {
    var o = cleanCardName(oldName), n = cleanCardName(newName), changed = [];
    var out = (entries || []).map(function (e) {
      if (!e || cleanCardName(e.card) !== o) return e;
      var copy = Object.assign({}, e);
      if (n) copy.card = n; else delete copy.card;
      if (copy.id != null) changed.push(String(copy.id));
      return copy;
    });
    return { entries: out, changedIds: changed };
  }
  // عبارت کارت در جمله برای هر کارتِ فهرست: «از کارت ملت»، «با ملت»،
  // «از ملت»، «کارت ملت»، «فارس کارت»… طولانی‌ترین تطابق برنده است.
  // «از حقوق» فقط در بافت هزینه‌ای کارت حساب می‌شود تا «حقوق گرفتم»
  // (درآمد) اشتباهی کارت نگیرد.
  function extractCards(tokens, cards) {
    var list = normalizeCards(cards);
    var expenseCtx = tokens.some(function (t) {
      return ["خرج", "خریدم", "خریدیم", "زدم", "دادم", "پرداخت", "هزینه", "برداشتم", "کم"].indexOf(t) !== -1;
    });
    var incomeCtx = tokens.some(function (t) {
      return ["گرفتم", "واریز", "واریزی", "درآمد", "دریافتی"].indexOf(t) !== -1;
    });
    // شکل‌های گفتاری هر کارت: [توکن‌ها, نیاز به حرف اضافه/«کارت»؟]
    var forms = [];
    list.forEach(function (name) {
      var nt = tokenize(name);
      forms.push({ card: name, toks: ["کارت"].concat(nt), bare: true });
      forms.push({ card: name, toks: nt, bare: nt.length > 1 });
      if (nt.length > 1) forms.push({ card: name, toks: [nt.join("")], bare: true });
      if (name === "فارس کارت") forms.push({ card: name, toks: ["کارت", "فارس"], bare: true });
      if (nt[nt.length - 1] !== "کارت")
        forms.push({ card: name, toks: nt.concat(["کارت"]), bare: true });
    });
    forms.sort(function (a, b) { return b.toks.length - a.toks.length; });
    var out = [];
    for (var i = 0; i < tokens.length;) {
      var prep = (tokens[i] === "از" || tokens[i] === "با" || tokens[i] === "به") ? 1 : 0;
      var best = null;
      for (var f = 0; f < forms.length; f++) {
        var form = forms[f];
        if (!prep && !form.bare) continue;
        var at = i + prep, ok = true;
        for (var j = 0; j < form.toks.length; j++)
          if (tokens[at + j] !== form.toks[j]) { ok = false; break; }
        if (!ok) continue;
        // «از حقوق» بدون واژهٔ «کارت»: فقط هزینه‌ای
        if (form.card === "حقوق" && prep && form.toks.length === 1 &&
            !(expenseCtx && !incomeCtx)) continue;
        if (!best || prep + form.toks.length > best.end - best.start)
          best = { card: form.card, start: i, end: i + prep + form.toks.length };
      }
      if (best) { out.push(best); i = best.end; } else i++;
    }
    return out;
  }
  // شیت ستون جدا برای کارت ندارد (جدول تایپ‌شده ۹ستونه)؛ کارت به‌صورت
  // پسوند عنوان فرستاده می‌شود: «بنزین (کارت ملت)».
  function sheetTitle(title, card) {
    var clean = parseSheetTitle(title).title;
    var c = cleanCardName(card);
    return c ? clean + " (کارت " + c + ")" : clean;
  }
  function parseSheetTitle(title) {
    var t = String(title || "").trim();
    var m = t.match(/^(.*?)\s*\(کارت ([^()]+)\)\s*$/);
    if (!m) return { title: t, card: "" };
    var c = cleanCardName(m[2]);
    return c ? { title: m[1].trim(), card: c } : { title: t, card: "" };
  }

  function parseExpenses(text, now, cards, categories) {
    var allTokens = tokenize(text);
    var nowDate = now instanceof Date && isFinite(now) ? now : new Date();
    // عبارت‌های تاریخ («سوم دی‌ماه هزار و چهارصد و پنج»، «دیروز») اول
    // جدا می‌شوند تا نه مبلغ حساب شوند نه عنوان.
    var dates = extractSpokenDates(allTokens, nowDate);
    var cards = extractCards(allTokens, cards);
    var removed = {};
    dates.forEach(function (d) { for (var k = d.start; k < d.end; k++) removed[k] = true; });
    cards.forEach(function (d) { for (var k = d.start; k < d.end; k++) removed[k] = true; });
    var tokens = [], origIndex = [];
    allTokens.forEach(function (t, idx) {
      if (!removed[idx]) { tokens.push(t); origIndex.push(idx); }
    });
    var amounts = [];
    for (var i = 0; i < tokens.length;) {
      var p = parseNumberAt(tokens, i);
      if (p) { amounts.push({ value: p.value, start: i, end: p.end }); i = p.end; }
      else i++;
    }
    if (!amounts.length) return [];
    // مبلغ‌هایی که در جملهٔ اصلی فقط «و» بینشان است یک مبلغ مرکب‌اند
    // («هشت میلیون و ۱۵۰ هزار»)؛ عنوان/بابت/کارت/تاریخ بینشان یعنی جدا.
    var merged = [];
    amounts.forEach(function (amt) {
      var last = merged[merged.length - 1];
      if (last) {
        var gap = allTokens.slice(origIndex[last.end - 1] + 1, origIndex[amt.start]);
        if (gap.length && gap.every(function (t) { return t === "و"; })) {
          last.value += amt.value; last.end = amt.end; return;
        }
      }
      merged.push(amt);
    });
    amounts = merged;

    var results = [];
    var preTitle = cleanTitle(tokens.slice(0, amounts[0].start));
    var preRaw = tokens.slice(0, amounts[0].start).join(" ");
    for (var a = 0; a < amounts.length; a++) {
      var amt = amounts[a];
      var postEnd = a + 1 < amounts.length ? amounts[a + 1].start : tokens.length;
      var post = tokens.slice(amt.end, postEnd);
      var hasHazineh = post.indexOf("هزینه") !== -1;
      var nextPre = "";
      // «سیب ۲۰۰ هزار و پنیر ۱۵۰ هزار»: title of next expense sits after «و»
      if (a + 1 < amounts.length && !hasHazineh) {
        var w = post.indexOf("و");
        if (w !== -1 && w + 1 < post.length) {
          nextPre = cleanTitle(post.slice(w + 1));
          post = post.slice(0, w);
        }
      }
      var title = cleanTitle(post);
      if (!title) title = preTitle;
      // Income context = this amount's own words (pre-title + its post
      // segment after the next expense's title was split off).
      // متن خام پیش‌عنوان هم لازم است: «واریز هشت میلیون…» که «واریز»
      // از عنوان پاک می‌شود ولی نشانهٔ درآمد است.
      var context = ((a === 0 ? preRaw : preTitle) + " " + post.join(" ")).trim();
      var income = isIncomeContext(context) ||
        // دستهٔ درآمدی سفارشی + «گرفتم/واریز» = درآمد («ارث گرفتم»)
        (!!categories && !!matchCategoryName(context, categories.income, "income") &&
         /(گرفتم|واریز|درآمد|دریافتی)/.test(context));
      var item;
      if (income) {
        var incCat = guessIncomeCategory(context, categories && categories.income);
        if (!title) {
          title = incCat === "حقوق" ? "حقوق" :
            incCat === "هدیه و پاداش" ? "پاداش" :
            /واریز/.test(context) ? "واریزی" : "درآمد";
        }
        item = { amount: amt.value, title: title, category: incCat, type: "income" };
      } else {
        if (!title) title = "هزینه";
        item = { amount: amt.value, title: title, category: guessCategory(title, categories && categories.expense), type: "expense" };
      }
      // نزدیک‌ترین عبارت تاریخ به این مبلغ؛ یک تاریخ برای همهٔ مبالغ جمله.
      if (dates.length) {
        var amtOrig = origIndex[amt.start], best = null, bestDist = Infinity;
        dates.forEach(function (d) {
          var dist = amtOrig < d.start ? d.start - amtOrig :
            amtOrig >= d.end ? amtOrig - d.end + 1 : 0;
          if (dist < bestDist) { bestDist = dist; best = d; }
        });
        item.dateISO = best.dateISO;
        item.shamsi = { jy: best.jy, jm: best.jm, jd: best.jd };
        item.dateLabel = best.dateLabel;
        item.ts = best.ts;
        if (best.invalid) item.dateInvalid = true;
      }
      // کارتِ هر مبلغ: اول کارتِ بعد از مبلغ (تا مبلغ بعدی)، بعد
      // کارتِ قبل از مبلغ (از مبلغ قبلی)؛ وگرنه نزدیک‌ترین کارت
      // (یک کارت برای همهٔ مبالغ جمله).
      if (cards.length) {
        var amtFrom = origIndex[amt.start], amtTo = origIndex[amt.end - 1] + 1;
        var prevTo = a > 0 ? origIndex[amounts[a - 1].end - 1] + 1 : 0;
        var nextFrom = a + 1 < amounts.length ? origIndex[amounts[a + 1].start] : Infinity;
        var after = cards.filter(function (d) { return d.start >= amtTo && d.start < nextFrom; });
        var before = cards.filter(function (d) { return d.end <= amtFrom && d.end > prevTo; });
        var pool = after.length ? after : before.length ? before : cards;
        var amtCenter = (amtFrom + amtTo - 1) / 2;
        var bestCard = null, bestCardDist = Infinity;
        pool.forEach(function (d) {
          var dist = Math.abs((d.start + d.end - 1) / 2 - amtCenter);
          if (dist < bestCardDist) { bestCardDist = dist; bestCard = d; }
        });
        item.card = bestCard.card;
      }
      results.push(item);
      preTitle = nextPre;
    }
    return results;
  }


  /* ---------- Jalali (Shamsi) conversion, algorithmic (jalaali) ---------- */
  var JALALI_BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210,
    1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
  var SHAMSI_MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور",
    "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
  function jDiv(a, b) { return Math.trunc(a / b); } // jalaali div truncates toward zero
  function jMod(a, b) { return a - jDiv(a, b) * b; }
  function jalCal(jy) {
    var bl = JALALI_BREAKS.length, gy = jy + 621, leapJ = -14, jp = JALALI_BREAKS[0], jm, jump, leap, n, i;
    for (i = 1; i < bl; i += 1) {
      jm = JALALI_BREAKS[i]; jump = jm - jp;
      if (jy < jm) break;
      leapJ += jDiv(jump, 33) * 8 + jDiv(jMod(jump, 33), 4);
      jp = jm;
    }
    n = jy - jp;
    leapJ += jDiv(n, 33) * 8 + jDiv(jMod(n, 33) + 3, 4);
    if (jMod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
    var leapG = jDiv(gy, 4) - jDiv((jDiv(gy, 100) + 1) * 3, 4) - 150;
    var march = 20 + leapJ - leapG;
    if (jump - n < 6) n = n - jump + jDiv(jump + 4, 33) * 33;
    leap = jMod(jMod(n + 1, 33) - 1, 4);
    if (leap === -1) leap = 4;
    return { leap: leap, gy: gy, march: march };
  }
  function g2d(gy, gm, gd) {
    var d = jDiv((gy + jDiv(gm - 8, 6) + 100100) * 1461, 4) +
      jDiv(153 * jMod(gm + 9, 12) + 2, 5) + gd - 34840408;
    return d - jDiv(jDiv(gy + 100100 + jDiv(gm - 8, 6), 100) * 3, 4) + 752;
  }
  function d2g(jdn) {
    var j = 4 * jdn + 139361631;
    j += jDiv(jDiv(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
    var i = jDiv(jMod(j, 1461), 4) * 5 + 308;
    var gd = jDiv(jMod(i, 153), 5) + 1;
    var gm = jMod(jDiv(i, 153), 12) + 1;
    var gy = jDiv(j, 1461) - 100100 + jDiv(8 - gm, 6);
    return { gy: gy, gm: gm, gd: gd };
  }
  function d2j(jdn) {
    var gy = d2g(jdn).gy, jy = gy - 621, r = jalCal(jy);
    var jdn1f = g2d(gy, 3, r.march), k = jdn - jdn1f;
    if (k >= 0) {
      if (k <= 185) return { jy: jy, jm: 1 + jDiv(k, 31), jd: jMod(k, 31) + 1 };
      k -= 186;
    } else {
      jy -= 1; k += 179;
      if (r.leap === 1) k += 1;
    }
    return { jy: jy, jm: 7 + jDiv(k, 30), jd: jMod(k, 30) + 1 };
  }
  function gregorianToJalali(gy, gm, gd) { return d2j(g2d(gy, gm, gd)); }
  function faDigits(s) {
    return String(s).replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[+d]; });
  }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function j2d(jy, jm, jd) {
    var r = jalCal(jy);
    return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - jDiv(jm, 7) * (jm - 7) + jd - 1;
  }
  function shamsiMonthDays(jy, jm) {
    var ny = jm === 12 ? jy + 1 : jy, nm = jm === 12 ? 1 : jm + 1;
    return j2d(ny, nm, 1) - j2d(jy, jm, 1);
  }
  function shiftShamsiMonth(jy, jm, delta) {
    var t = jy * 12 + (jm - 1) + delta;
    return { jy: Math.floor(t / 12), jm: (t % 12) + 1 };
  }
  function expenseShamsi(e) {
    var d = new Date(e.ts);
    return gregorianToJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }
  // Pure monthly aggregation over local expenses for one Shamsi month.
  // now: JS Date used only to decide elapsed days of the current month.
  function monthlyReport(expenses, jy, jm, now) {
    var prev = shiftShamsiMonth(jy, jm, -1);
    var inMonth = [], prevTotal = 0, incomeTotal = 0, incomeCount = 0, prevIncome = 0;
    (expenses || []).forEach(function (e) {
      if (!e || !isFinite(e.amount) || !isFinite(e.ts)) return;
      var j = expenseShamsi(e);
      var income = entryType(e) === "income";
      if (j.jy === jy && j.jm === jm) {
        if (income) { incomeTotal += e.amount; incomeCount++; }
        else inMonth.push(e);
      } else if (j.jy === prev.jy && j.jm === prev.jm) {
        if (income) prevIncome += e.amount; else prevTotal += e.amount;
      }
    });
    var total = inMonth.reduce(function (s, e) { return s + e.amount; }, 0);
    var byCat = {};
    inMonth.forEach(function (e) {
      var c = normalizeCategory(e.category);
      byCat[c] = (byCat[c] || 0) + e.amount;
    });
    var categories = Object.keys(byCat).map(function (c) {
      return { category: c, total: byCat[c], percent: total ? byCat[c] * 100 / total : 0 };
    }).sort(function (a, b) { return b.total - a.total; });
    var cardTotals = {};
    inMonth.forEach(function (e) {
      var c = cleanCardName(e.card);
      if (c) cardTotals[c] = (cardTotals[c] || 0) + e.amount;
    });
    var sorted = inMonth.slice().sort(function (a, b) { return b.amount - a.amount; });
    var daysInMonth = shamsiMonthDays(jy, jm);
    var elapsedDays = daysInMonth;
    if (now) {
      var nj = gregorianToJalali(now.getFullYear(), now.getMonth() + 1, now.getDate());
      if (nj.jy === jy && nj.jm === jm) elapsedDays = nj.jd;
    }
    var diff = total - prevTotal;
    return {
      jy: jy, jm: jm, monthName: SHAMSI_MONTHS[jm - 1] + " " + faDigits(jy),
      total: total, count: inMonth.length, categories: categories, cardTotals: cardTotals,
      incomeTotal: incomeTotal, incomeCount: incomeCount,
      balance: incomeTotal - total,
      savingsRate: incomeTotal ? (incomeTotal - total) * 100 / incomeTotal : null,
      largest: sorted.length ? sorted[0] : null, top: sorted.slice(0, 5),
      daysInMonth: daysInMonth, elapsedDays: elapsedDays,
      dailyAverage: elapsedDays ? total / elapsedDays : 0,
      prev: { jy: prev.jy, jm: prev.jm, monthName: SHAMSI_MONTHS[prev.jm - 1] + " " + faDigits(prev.jy),
        total: prevTotal, incomeTotal: prevIncome, balance: prevIncome - prevTotal },
      diff: diff, diffPercent: prevTotal ? diff * 100 / prevTotal : null
    };
  }
  // date: JS Date (local components used) -> sheet fields
  function shamsiFields(date) {
    var j = gregorianToJalali(date.getFullYear(), date.getMonth() + 1, date.getDate());
    return {
      dateShamsi: j.jy + "/" + pad2(j.jm) + "/" + pad2(j.jd),
      monthShamsi: j.jy + "-" + pad2(j.jm),
      monthNameShamsi: SHAMSI_MONTHS[j.jm - 1] + " " + faDigits(j.jy)
    };
  }


  /* ---------- تاریخ گفتاری شمسی ---------- */
  function jalaliToGregorian(jy, jm, jd) { return d2g(j2d(jy, jm, jd)); }
  function shamsiDateLabel(jy, jm, jd) {
    return faDigits(jd) + " " + SHAMSI_MONTHS[jm - 1] + " " + faDigits(jy);
  }
  var ORDINALS = { "اول":1,"یکم":1,"دوم":2,"سوم":3,"چهارم":4,"پنجم":5,"ششم":6,
    "هفتم":7,"هشتم":8,"نهم":9,"دهم":10,"یازدهم":11,"دوازدهم":12,"سیزدهم":13,
    "چهاردهم":14,"پانزدهم":15,"شانزدهم":16,"هفدهم":17,"هجدهم":18,"نوزدهم":19,
    "بیستم":20,"سی‌ام":30 };
  var MONTH_ALIASES = { "اذر": "آذر", "ابان": "آبان" };
  function monthAt(tokens, i) {
    // «دی» / «دیماه» / «دی ماه» / «ماه دی» -> {jm, end} یا null
    var t = tokens[i];
    if (t === "ماه" && i + 1 < tokens.length) {
      var inner = monthAt(tokens, i + 1);
      if (inner) return { jm: inner.jm, end: inner.end };
      return null;
    }
    var name = MONTH_ALIASES[t] || t;
    var jm = SHAMSI_MONTHS.indexOf(name) + 1;
    if (jm) {
      var end = i + 1;
      if (tokens[end] === "ماه") end++;
      return { jm: jm, end: end };
    }
    if (t && t.length > 3 && t.slice(-3) === "ماه") {
      var base = t.slice(0, -3);
      jm = SHAMSI_MONTHS.indexOf(MONTH_ALIASES[base] || base) + 1;
      if (jm) return { jm: jm, end: i + 1 };
    }
    return null;
  }
  function dayAt(tokens, i) {
    // روز: رقمی، ترتیبی («سوم»، «بیست و یکم»، «سی ام») یا عددی («بیست و پنج»)
    var t = tokens[i];
    if (t === undefined) return null;
    // «بیست و یکم» / «سی و یکم»
    if ((t === "بیست" || t === "سی") && tokens[i + 1] === "و" &&
        tokens[i + 2] in ORDINALS && ORDINALS[tokens[i + 2]] < 10)
      return { day: (t === "بیست" ? 20 : 30) + ORDINALS[tokens[i + 2]], end: i + 3 };
    if (t === "سی" && tokens[i + 1] === "ام") return { day: 30, end: i + 2 };
    if (t in ORDINALS) return { day: ORDINALS[t], end: i + 1 };
    if (isDigitToken(t)) {
      var v = digitValue(t);
      if (v >= 1 && v <= 31) return { day: v, end: i + 1 };
      return null;
    }
    var p = parseNumberAt(tokens, i);
    if (p && p.value >= 1 && p.value <= 31) return { day: p.value, end: p.end };
    return null;
  }
  function yearAt(tokens, i) {
    // سال بعد از ماه: «۱۴۰۵» یا «هزار و چهارصد و پنج»؛ اگر بعدش تومان
    // باشد مبلغ است نه سال («سوم دی هزار و چهارصد و پنج تومن بنزین»).
    var j = i;
    if (tokens[j] === "سال") j++;
    // طولانی‌ترین پیشوندی که دقیقاً یک سال معتبر است؛ تا «۱۴۰۵ صد هزار»
    // سال ۱۴۰۵ + مبلغ صد هزار خوانده شود، نه مبلغ ۱٬۵۰۵٬۰۰۰.
    for (var k = Math.min(tokens.length, j + 9); k > j; k--) {
      var slice = tokens.slice(j, k);
      var p = parseNumberAt(slice, 0);
      if (!p || p.end !== slice.length || p.value < 1300 || p.value > 1500) continue;
      if (tokens[k] === "تومان" || tokens[k] === "تومن" || tokens[k] === "تومانی")
        return null;
      return { year: p.value, end: k };
    }
    return null;
  }
  function makeSpokenDate(start, end, jy, jm, jd, nowDate) {
    var invalid = !(jd >= 1 && jd <= shamsiMonthDays(jy, jm));
    if (invalid) { // تاریخ نامعتبر: امروز، با پرچم تا در پیش‌نمایش دیده شود
      var t = gregorianToJalali(nowDate.getFullYear(), nowDate.getMonth() + 1, nowDate.getDate());
      jy = t.jy; jm = t.jm; jd = t.jd;
    }
    var g = jalaliToGregorian(jy, jm, jd);
    var d = new Date(g.gy, g.gm - 1, g.gd,
      nowDate.getHours(), nowDate.getMinutes(), nowDate.getSeconds());
    return { start: start, end: end, jy: jy, jm: jm, jd: jd, invalid: invalid,
      dateISO: g.gy + "-" + pad2(g.gm) + "-" + pad2(g.gd),
      dateLabel: shamsiDateLabel(jy, jm, jd), ts: d.getTime() };
  }
  function extractSpokenDates(tokens, nowDate) {
    var todayJ = gregorianToJalali(nowDate.getFullYear(), nowDate.getMonth() + 1, nowDate.getDate());
    var RELATIVE = { "امروز": 0, "دیروز": -1, "پریروز": -2, "فردا": 1 };
    var out = [];
    for (var i = 0; i < tokens.length;) {
      var t = tokens[i];
      if (t === "پس" && tokens[i + 1] === "فردا") {
        var g2 = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate() + 2);
        var j2 = gregorianToJalali(g2.getFullYear(), g2.getMonth() + 1, g2.getDate());
        out.push(makeSpokenDate(i, i + 2, j2.jy, j2.jm, j2.jd, nowDate));
        i += 2; continue;
      }
      if (t in RELATIVE) {
        var g = new Date(nowDate.getFullYear(), nowDate.getMonth(),
          nowDate.getDate() + RELATIVE[t]);
        var j = gregorianToJalali(g.getFullYear(), g.getMonth() + 1, g.getDate());
        out.push(makeSpokenDate(i, i + 1, j.jy, j.jm, j.jd, nowDate));
        i++; continue;
      }
      var day = dayAt(tokens, i);
      if (day) {
        var mon = monthAt(tokens, day.end);
        if (mon) {
          var yr = yearAt(tokens, mon.end);
          // بدون سال: سال شمسی جاری (حتی اگر تاریخ در آینده باشد)
          out.push(makeSpokenDate(i, yr ? yr.end : mon.end,
            yr ? yr.year : todayJ.jy, mon.jm, day.day, nowDate));
          i = yr ? yr.end : mon.end;
          continue;
        }
      }
      i++;
    }
    return out;
  }

  /* ---------- هزینه‌های ثابت ماهانه (توابع خالص) ---------- */
  function shamsiMonthKey(jy, jm) { return jy + "-" + pad2(jm); }
  function enDigitsStr(v) {
    return String(v == null ? "" : v)
      .replace(/[۰-۹]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); })
      .replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); });
  }
  function normalizeDueDay(v) {
    // ارقام فارسی/عربی کیبورد (۲۳ / ١٦ / ترکیبی 2۳) هم مثل مبلغ پذیرفته می‌شوند
    var t = enDigitsStr(v).trim();
    if (!/^\d+$/.test(t)) return null;
    var n = parseInt(t, 10);
    return n >= 1 && n <= 31 ? n : null;
  }
  // تاریخ پایان قسط (اختیاری): {jy,jm,jd} یا رشتهٔ «1406/10/23»
  // (ارقام فارسی/عربی هم قبول است) -> همان شیء؛ نامعتبر -> null.
  function normalizeEndDate(v) {
    if (!v) return null;
    var jy, jm, jd;
    if (typeof v === "object") {
      jy = Number(enDigitsStr(v.jy)); jm = Number(enDigitsStr(v.jm));
      jd = Number(enDigitsStr(v.jd));
    } else {
      var m = enDigitsStr(v).trim().match(/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})$/);
      if (!m) return null;
      jy = +m[1]; jm = +m[2]; jd = +m[3];
    }
    if (!Number.isInteger(jy) || !Number.isInteger(jm) || !Number.isInteger(jd) ||
        jy < 1200 || jy > 1600 || jm < 1 || jm > 12 ||
        jd < 1 || jd > shamsiMonthDays(jy, jm)) return null;
    return { jy: jy, jm: jm, jd: jd };
  }
  // سه ورودی فرم (سال/ماه/روز): همه خالی -> null (بدون تاریخ پایان)،
  // تاریخ معتبر -> {jy,jm,jd}، ناقص یا نامعتبر -> false.
  function parseFixedEndDate(year, month, day) {
    var parts = [year, month, day].map(function (x) { return enDigitsStr(x).trim(); });
    if (parts.every(function (x) { return x === ""; })) return null;
    if (!parts.every(function (x) { return /^\d+$/.test(x); })) return false;
    return normalizeEndDate({ jy: +parts[0], jm: +parts[1], jd: +parts[2] }) || false;
  }
  function fixedEndLabel(fixed) {
    var e = normalizeEndDate(fixed && fixed.endDate);
    return e ? shamsiDateLabel(e.jy, e.jm, e.jd) : null;
  }
  // در خودِ روز پایان هنوز در لیست است؛ از روز بعد منقضی حساب می‌شود.
  function isFixedExpired(fixed, now) {
    var e = normalizeEndDate(fixed && fixed.endDate);
    if (!e) return false;
    var d = now || new Date();
    var cur = gregorianToJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
    if (cur.jy !== e.jy) return cur.jy > e.jy;
    if (cur.jm !== e.jm) return cur.jm > e.jm;
    return cur.jd > e.jd;
  }
  function pruneExpiredFixed(list, now) {
    var items = [], removed = [];
    (list || []).forEach(function (f) {
      if (f && isFixedExpired(f, now)) removed.push(f); else if (f) items.push(f);
    });
    return { items: items, removed: removed };
  }
  // هزینه پرداخت‌شده این هزینه ثابت در ماه شمسی مشخص (اگر باشد).
  // paidMonth روی هزینه ثبت می‌شود؛ برای داده قدیمی از تاریخ هزینه خوانده می‌شود.
  function fixedPaidEntry(expenses, fixedId, jy, jm) {
    var key = shamsiMonthKey(jy, jm), found = null;
    (expenses || []).forEach(function (e) {
      if (!e || String(e.fixedId) !== String(fixedId) || entryType(e) !== "expense") return;
      var match = e.paidMonth ? e.paidMonth === key : (function () {
        if (!isFinite(e.ts)) return false;
        var j = expenseShamsi(e); return j.jy === jy && j.jm === jm;
      })();
      if (match) found = e;
    });
    return found;
  }
  // سررسید جاری/بعدی: اگر این ماه پرداخت شده، سررسید ماه بعد؛ اگر روز
  // سررسید گذشته و پرداخت نشده، همان تاریخ این ماه با overdue=true.
  // روز ۳۱ در ماه ۳۰روزه به روز آخر ماه محدود می‌شود.
  function nextFixedDue(fixed, expenses, now) {
    var d = now || new Date();
    var cur = gregorianToJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
    var paid = !!fixedPaidEntry(expenses, fixed && fixed.id, cur.jy, cur.jm);
    var dueDay = normalizeDueDay(fixed && fixed.dueDay);
    var target = paid ? shiftShamsiMonth(cur.jy, cur.jm, 1) : { jy: cur.jy, jm: cur.jm };
    var jd = dueDay ? Math.min(dueDay, shamsiMonthDays(target.jy, target.jm)) : null;
    return {
      paid: paid, jy: target.jy, jm: target.jm, jd: jd,
      monthKey: shamsiMonthKey(target.jy, target.jm),
      monthName: SHAMSI_MONTHS[target.jm - 1] + " " + faDigits(target.jy),
      dateLabel: jd ? faDigits(jd) + " " + SHAMSI_MONTHS[target.jm - 1] + " " + faDigits(target.jy) : null,
      overdue: !paid && !!jd && cur.jd > jd
    };
  }
  function fixedSummary(fixedItems, expenses, now) {
    var d = now || new Date();
    var cur = gregorianToJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
    var total = 0, paidTotal = 0, remaining = 0, paidCount = 0;
    (fixedItems || []).forEach(function (f) {
      if (!f || !isFinite(f.amount) || isFixedExpired(f, d)) return;
      total += f.amount;
      var paid = fixedPaidEntry(expenses, f.id, cur.jy, cur.jm);
      if (paid) { paidCount++; paidTotal += isFinite(paid.amount) ? paid.amount : f.amount; }
      else remaining += f.amount;
    });
    return { total: total, paidTotal: paidTotal, remaining: remaining,
      count: (fixedItems || []).filter(function (f) {
        return f && isFinite(f.amount) && !isFixedExpired(f, d); }).length,
      paidCount: paidCount,
      monthKey: shamsiMonthKey(cur.jy, cur.jm),
      monthName: SHAMSI_MONTHS[cur.jm - 1] + " " + faDigits(cur.jy) };
  }

  /* ---------- صف همگام‌سازی حذف/ویرایش با گوگل‌شیت (توابع خالص) ---------- */
  function normalizeQueue(q) {
    var out = { updates: [], deletes: [] };
    if (!q) return out;
    ["updates", "deletes"].forEach(function (k) {
      (Array.isArray(q[k]) ? q[k] : []).forEach(function (id) {
        id = String(id);
        if (id && out[k].indexOf(id) === -1) out[k].push(id);
      });
    });
    // حذف بر ویرایش مقدم است
    out.updates = out.updates.filter(function (id) { return out.deletes.indexOf(id) === -1; });
    return out;
  }
  function queueAfterEdit(queue, id, wasSynced) {
    var q = normalizeQueue(queue);
    if (wasSynced && q.deletes.indexOf(String(id)) === -1 && q.updates.indexOf(String(id)) === -1)
      q.updates.push(String(id));
    return q;
  }
  function queueAfterDelete(queue, id, wasSynced) {
    var q = normalizeQueue(queue);
    q.updates = q.updates.filter(function (x) { return x !== String(id); });
    if (wasSynced && q.deletes.indexOf(String(id)) === -1) q.deletes.push(String(id));
    return q;
  }
  // expenses: هزینه‌های فعلی گوشی؛ syncedIds: شناسه‌های قبلاً رفته به شیت
  function syncPlan(expenses, syncedIds, queue) {
    var synced = {};
    (syncedIds || []).forEach(function (id) { synced[String(id)] = true; });
    var q = normalizeQueue(queue);
    var byId = {};
    (expenses || []).forEach(function (e) { if (e && e.id != null) byId[String(e.id)] = e; });
    var news = [], updates = [];
    (expenses || []).forEach(function (e) {
      if (!e || e.id == null) return;
      if (!synced[String(e.id)]) news.push(e);
      else if (q.updates.indexOf(String(e.id)) !== -1) updates.push(e);
    });
    return { news: news, updates: updates, deletes: q.deletes.slice() };
  }

  /* ---------- بازیابی از گوگل‌شیت (توابع خالص) ---------- */
  // مورد برگشتی از شیت به قالب ذخیرهٔ گوشی تبدیل می‌شود. ساعت روی
  // ظهر گذاشته می‌شود تا اختلاف ساعت روز را جابه‌جا نکند.
  function restoredEntry(r) {
    if (!r || r.id == null || !String(r.title || "").trim()) return null;
    var amount = parseAmountInput(r.amount);
    var m = String(r.dateISO || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!amount || !m) return null;
    var ts = new Date(+m[1], +m[2] - 1, +m[3], 12, 0, 0).getTime();
    if (!isFinite(ts)) return null;
    var type = r.type === "income" ? "income" : "expense";
    // کارت در شیت پسوند عنوان است: «بنزین (کارت حقوق)»
    var parsed = parseSheetTitle(r.title);
    var entry = { id: String(r.id), amount: amount, title: parsed.title,
      category: normalizeCategory(r.category) || (type === "income" ? "سایر درآمد" : "سایر"),
      type: type, ts: ts };
    var card = cleanCardName(r.card) || parsed.card;
    if (card) entry.card = card;
    return entry;
  }
  // ادغام بازیابی: موردهای گمشده از شیت اضافه می‌شوند؛ موردی که
  // روی گوشی هست دست نمی‌خورد (نسخهٔ گوشی برنده است) و مورد
  // فقط-روی-گوشی هرگز حذف نمی‌شود.
  function mergeRestoredEntries(local, restored) {
    var byId = {}, out = [];
    (local || []).forEach(function (e) {
      if (e && e.id != null) { byId[String(e.id)] = true; out.push(e); }
    });
    var added = 0, skipped = 0, restoredIds = [];
    (restored || []).forEach(function (r) {
      var e = restoredEntry(r);
      if (!e) { skipped++; return; }
      restoredIds.push(e.id);
      if (byId[e.id]) { skipped++; return; }
      byId[e.id] = true; out.push(e); added++;
    });
    var foundCards = [], foundCats = { expense: [], income: [] };
    out.forEach(function (e) { var c = cleanCardName(e.card);
      if (c && foundCards.indexOf(c) === -1) foundCards.push(c);
      var cn = cleanCategoryName(normalizeCategory(e.category));
      var bucket = foundCats[entryType(e)];
      if (cn && bucket.indexOf(cn) === -1) bucket.push(cn); });
    return { entries: out, added: added, skipped: skipped, restoredIds: restoredIds,
      cards: foundCards, categories: foundCats };
  }
  function mergeRestoredFixed(local, restored) {
    var byId = {}, out = [];
    (local || []).forEach(function (f) {
      if (f && f.id != null) { byId[String(f.id)] = true; out.push(f); }
    });
    var added = 0, skipped = 0;
    (restored || []).forEach(function (r) {
      var amount = Math.round(Number(r && r.amount) || 0);
      if (!r || r.id == null || !String(r.title || "").trim() || !amount ||
          byId[String(r.id)]) { skipped++; return; }
      byId[String(r.id)] = true;
      var parsedF = parseSheetTitle(r.title);
      var item = { id: String(r.id), title: parsedF.title, amount: amount,
        category: normalizeCategory(r.category) || "سایر",
        dueDay: normalizeDueDay(r.dueDay) };
      var cardF = cleanCardName(r.card) || parsedF.card;
      if (cardF) item.card = cardF;
      var endF = normalizeEndDate(r.endDate);
      if (endF) item.endDate = endF;
      out.push(item);
      added++;
    });
    var foundCardsF = [], foundCatsF = [];
    out.forEach(function (f) { var c = cleanCardName(f.card);
      if (c && foundCardsF.indexOf(c) === -1) foundCardsF.push(c);
      var cn = cleanCategoryName(normalizeCategory(f.category));
      if (cn && foundCatsF.indexOf(cn) === -1) foundCatsF.push(cn); });
    return { items: out, added: added, skipped: skipped, cards: foundCardsF,
      categories: foundCatsF };
  }

  /* ---------- قالب‌بندی مبلغ (جداکنندهٔ هزارگان) ---------- */
  var FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
  function formatAmountFa(n) {
    var v = Math.round(Number(n) || 0);
    var neg = v < 0; v = Math.abs(v);
    var digits = String(v), out = "";
    while (digits.length > 3) { out = "٬" + digits.slice(-3) + out; digits = digits.slice(0, -3); }
    out = digits + out;
    out = out.replace(/[0-9]/g, function (d) { return FA_DIGITS[+d]; });
    return (neg ? "−" : "") + out;
  }
  // «۱٬۲۳۴٬۵۶۷» / «1,234,567» / ارقام عربی -> عدد؛ خالی یا نامعتبر -> 0
  function parseAmountInput(str) {
    if (typeof str === "number") return Math.round(str) || 0;
    var t = String(str == null ? "" : str)
      .replace(/[۰-۹]/g, function (d) { return FA_DIGITS.indexOf(d); })
      .replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); })
      .replace(/[^0-9]/g, "");
    return t ? parseInt(t, 10) : 0;
  }

  var api = { CARDS: CARDS, MAX_CARDS: MAX_CARDS, cleanCardName: cleanCardName, normalizeCards: normalizeCards, normalizeCard: normalizeCard, addCard: addCard, renameCard: renameCard, removeCard: removeCard, normalizeDefaultCard: normalizeDefaultCard, preselectCard: preselectCard, applyDefaultCardChange: applyDefaultCardChange, applyCardChange: applyCardChange, extractCards: extractCards, sheetTitle: sheetTitle, parseSheetTitle: parseSheetTitle, formatAmountFa: formatAmountFa, parseAmountInput: parseAmountInput, jalaliToGregorian: jalaliToGregorian, shamsiDateLabel: shamsiDateLabel, extractSpokenDates: extractSpokenDates, shamsiMonthKey: shamsiMonthKey, normalizeDueDay: normalizeDueDay, normalizeEndDate: normalizeEndDate, parseFixedEndDate: parseFixedEndDate, fixedEndLabel: fixedEndLabel, isFixedExpired: isFixedExpired, pruneExpiredFixed: pruneExpiredFixed, fixedPaidEntry: fixedPaidEntry, nextFixedDue: nextFixedDue, fixedSummary: fixedSummary, normalizeQueue: normalizeQueue, queueAfterEdit: queueAfterEdit, queueAfterDelete: queueAfterDelete, syncPlan: syncPlan, restoredEntry: restoredEntry, mergeRestoredEntries: mergeRestoredEntries, mergeRestoredFixed: mergeRestoredFixed, gregorianToJalali: gregorianToJalali, shamsiFields: shamsiFields, monthlyReport: monthlyReport, shiftShamsiMonth: shiftShamsiMonth, shamsiMonthDays: shamsiMonthDays, SHAMSI_MONTHS: SHAMSI_MONTHS, parseExpenses: parseExpenses, guessCategory: guessCategory, guessIncomeCategory: guessIncomeCategory, entryType: entryType, CATEGORIES: CATEGORIES, CATEGORY_META: CATEGORY_META, INCOME_CATEGORIES: INCOME_CATEGORIES, INCOME_CATEGORY_META: INCOME_CATEGORY_META, normalizeCategory: normalizeCategory, MAX_CATEGORIES: MAX_CATEGORIES, cleanCategoryName: cleanCategoryName, normalizeCategoryList: normalizeCategoryList, categoryNames: categoryNames, addCategory: addCategory, renameCategory: renameCategory, removeCategory: removeCategory, applyCategoryChange: applyCategoryChange, matchCategoryName: matchCategoryName, OLD_CATEGORY_MAP: OLD_CATEGORY_MAP, _parseNumberAt: parseNumberAt, _tokenize: tokenize };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.HazinehParser = api;
})(typeof window !== "undefined" ? window : globalThis);
