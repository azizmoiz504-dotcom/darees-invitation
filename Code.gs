/**
 * DAREES: guest list and replies, kept in this private Google Sheet.
 * 1. Run setup() once.  2. Deploy as a web app.  Full steps are in SETUP.md.
 */
var HEADERS = ['id', 'name', 'phone', 'men', 'women', 'status', 'menComing', 'womenComing', 'message', 'updatedAt', 'sentAt'];
var COUNT_COLUMNS = [4, 5, 7, 8];
var MAX_EACH = 50, MAX_ADD = 300, MAX_NAME = 80, MAX_MESSAGE = 500;

/** Run this once. Running it again is safe: the guests and the key stay the same. */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var props = PropertiesService.getScriptProperties();
  props.setProperty('SHEET_ID', ss.getId());
  var sh = ss.getSheetByName('Guests') || ss.insertSheet('Guests');
  if (sh.getLastRow() === 0) sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
  sh.setFrozenRows(1);
  var key = props.getProperty('HOST_KEY');
  if (!key) {
    key = randomId_(24);
    props.setProperty('HOST_KEY', key);
  }
  showKey_(ss, key);
}

/** Run this if the key was shared by mistake. The old key stops working at once. */
function changeHostKey() {
  var key = randomId_(24);
  PropertiesService.getScriptProperties().setProperty('HOST_KEY', key);
  showKey_(SpreadsheetApp.getActiveSpreadsheet(), key);
}

function showKey_(ss, key) {
  var s = ss.getSheetByName('Settings') || ss.insertSheet('Settings');
  s.getRange(1, 1, 2, 2).setValues([
    ['Host key', key],
    ['Keep private', 'Only the hosts should see this sheet. To get a new key, run changeHostKey in Apps Script.']
  ]);
  Logger.log('Host key: ' + key);
}

function doGet(e) {
  return respond_(function () {
    var p = (e && e.parameter) || {};
    if (p.action !== 'guest') throw problem_('Nothing to see here.', 'invalid');
    return { guest: publicGuest_(find_(sheet_(), p.id).guest) };
  });
}

function doPost(e) {
  return respond_(function () {
    var b;
    try { b = JSON.parse(e.postData.contents); } catch (err) { b = null; }
    if (!b || typeof b !== 'object') throw problem_('Something was missing. Please try again.', 'invalid');
    if (b.action === 'reply') return locked_(function () { return reply_(b); });
    if (['hostList', 'hostAdd', 'hostUpdate', 'hostDelete'].indexOf(b.action) < 0) throw problem_('Something was missing. Please try again.', 'invalid');
    checkKey_(b.key);
    if (b.action === 'hostList') return { guests: all_(sheet_()) };
    return locked_(function () {
      if (b.action === 'hostAdd') return add_(b.guests);
      if (b.action === 'hostUpdate') return update_(b.id, b.patch);
      var sh = sheet_();
      sh.deleteRow(find_(sh, b.id).row);
      return {};
    });
  });
}

/* ---------- actions ---------- */
function reply_(b) {
  var sh = sheet_(), hit = find_(sh, b.id), g = hit.guest;
  if (b.status !== 'yes' && b.status !== 'no') throw problem_('Please choose whether you are coming.', 'invalid');
  var men = b.status === 'yes' ? count_(b.men, g.men) : 0;
  var women = b.status === 'yes' ? count_(b.women, g.women) : 0;
  if (b.status === 'yes' && men + women < 1) throw problem_('Please choose at least one person.', 'invalid');
  g.status = b.status;
  g.menComing = men;
  g.womenComing = women;
  g.message = clean_(b.message, MAX_MESSAGE);
  g.updatedAt = new Date().toISOString();
  write_(sh, hit.row, [g]);
  return { guest: publicGuest_(g) };
}

function add_(list) {
  if (!Array.isArray(list) || !list.length) throw problem_('There are no guests to add.', 'invalid');
  if (list.length > MAX_ADD) throw problem_('Please add at most ' + MAX_ADD + ' guests at a time.', 'invalid');
  var guests = list.map(function (item) {
    var g = details_(item || {});
    g.id = randomId_(16);
    g.status = g.message = g.updatedAt = g.sentAt = '';
    g.menComing = g.womenComing = 0;
    return g;
  });
  var sh = sheet_();
  write_(sh, sh.getLastRow() + 1, guests);
  return { guests: guests };
}

function update_(id, patch) {
  patch = patch || {};
  var sh = sheet_(), hit = find_(sh, id), g = hit.guest;
  var has = function (k) { return Object.prototype.hasOwnProperty.call(patch, k); };
  if (['name', 'phone', 'men', 'women'].some(has)) {
    var d = details_({
      name: has('name') ? patch.name : g.name, phone: has('phone') ? patch.phone : g.phone,
      men: has('men') ? patch.men : g.men, women: has('women') ? patch.women : g.women
    });
    g.name = d.name; g.phone = d.phone; g.men = d.men; g.women = d.women;
    g.menComing = Math.min(g.menComing, g.men);
    g.womenComing = Math.min(g.womenComing, g.women);
    if (g.status === 'yes' && g.menComing + g.womenComing < 1) g.status = '';
  }
  if (has('sentAt')) g.sentAt = patch.sentAt ? new Date().toISOString() : '';
  write_(sh, hit.row, [g]);
  return { guest: g };
}

/* ---------- checks ---------- */
function details_(x) {
  var g = {
    name: clean_(x.name, MAX_NAME).replace(/\s+/g, ' '),
    phone: String(x.phone == null ? '' : x.phone).replace(/\D/g, ''),
    men: count_(x.men, MAX_EACH),
    women: count_(x.women, MAX_EACH)
  };
  if (!g.name) throw problem_('Please enter a name.', 'invalid');
  if (g.phone.length < 8 || g.phone.length > 15) throw problem_('Please check the WhatsApp number for ' + g.name + '.', 'invalid');
  if (g.men + g.women < 1) throw problem_('Please invite at least one person for ' + g.name + '.', 'invalid');
  return g;
}
function count_(v, max) {
  var n = Math.floor(Number(v));
  return isFinite(n) ? Math.min(Math.max(n, 0), max) : 0;
}
function clean_(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, max);
}
function checkKey_(given) {
  var real = PropertiesService.getScriptProperties().getProperty('HOST_KEY');
  var a = digest_(String(given || '')), b = digest_(String(real || '')), diff = real ? 0 : 1;
  for (var i = 0; i < b.length; i++) diff |= a[i] ^ b[i];
  if (diff !== 0) throw problem_('That host key is not right.', 'auth');
}
function digest_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8);
}
function randomId_(length) {
  var out = '';
  while (out.length < length) {
    out += Utilities.base64EncodeWebSafe(digest_(Utilities.getUuid() + Utilities.getUuid())).replace(/[^A-Za-z0-9]/g, '');
  }
  return out.slice(0, length);
}

/* ---------- sheet ---------- */
function sheet_() {
  var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  var ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss && ss.getSheetByName('Guests');
  if (!sh) throw problem_('The guest list is not set up yet.', 'setup');
  return sh;
}
function all_(sh) {
  var n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, HEADERS.length).getValues().map(fromRow_).filter(function (g) { return g.id; });
}
function find_(sh, id) {
  id = String(id || '');
  var n = sh.getLastRow() - 1;
  if (/^[A-Za-z0-9_-]{12,40}$/.test(id) && n > 0) {
    var rows = sh.getRange(2, 1, n, HEADERS.length).getValues();
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][0]) === id) return { row: i + 2, guest: fromRow_(rows[i]) };
    }
  }
  throw problem_('We could not find this invitation. Please check your link.', 'notfound');
}
function fromRow_(r) {
  var g = {};
  HEADERS.forEach(function (h, i) {
    var v = r[i];
    if (COUNT_COLUMNS.indexOf(i + 1) >= 0) g[h] = count_(v, MAX_EACH);
    else g[h] = v instanceof Date ? v.toISOString() : String(v == null ? '' : v).replace(/^'(?=[=+\-@])/, '');
  });
  return g;
}
function write_(sh, row, guests) {
  var last = row + guests.length - 1;
  if (last > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), last - sh.getMaxRows());
  var range = sh.getRange(row, 1, guests.length, HEADERS.length);
  range.setNumberFormat('@'); // text, so phone numbers and names are never changed
  COUNT_COLUMNS.forEach(function (c) { sh.getRange(row, c, guests.length, 1).setNumberFormat('0'); });
  range.setValues(guests.map(function (g) { return HEADERS.map(function (h) { return safe_(g[h]); }); }));
  SpreadsheetApp.flush();
}
/** Stops typed text from ever running as a spreadsheet formula. */
function safe_(v) {
  return typeof v === 'string' && /^\s*[=+\-@]/.test(v) ? "'" + v : v;
}

/* ---------- plumbing ---------- */
function publicGuest_(g) {
  return { id: g.id, name: g.name, men: g.men, women: g.women, status: g.status, menComing: g.menComing, womenComing: g.womenComing, message: g.message };
}
function problem_(message, code) {
  var e = new Error(message);
  e.friendly = true;
  e.code = code;
  return e;
}
function locked_(work) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw problem_('It is busy right now. Please try again in a moment.', 'busy');
  try { return work(); } finally { lock.releaseLock(); }
}
function respond_(work) {
  var out;
  try {
    out = work();
    out.ok = true;
  } catch (err) {
    if (!err.friendly) console.error(err);
    out = { ok: false, error: err.friendly ? err.message : 'Something went wrong. Please try again.', code: err.friendly ? err.code : 'server' };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
