/* EcoGhar sync server: a Google Sheet that stores demo accounts.
   Paste ALL of this into Extensions > Apps Script of a new Google Sheet, then deploy it
   as a web app (see README.md). Each account is one row of the "Accounts" tab.
   Demo only: the password is stored as a hash, but this is not a secure login system. */

/** @OnlyCurrentDoc */ // lets this script open only the Sheet it is attached to, nothing else in your Google Drive

const SHEET_NAME = 'Accounts';
const HEAD = ['Username', 'Password (hashed)', 'Last saved', 'updatedAt', 'Data'];
const FORMATS = ['@', '@', 'dd mmm yyyy, hh:mm', '@', '@']; // '@' = plain text

// Opening the web app link in a browser shows this, so you can check it works.
function doGet() {
  return ContentService.createTextOutput('EcoGhar sync is running. Accounts: ' + Math.max(sheet_().getLastRow() - 1, 0));
}

// The app sends every request here.
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000); // one request at a time, so two phones cannot overwrite each other mid-save
    return reply_(handle_(JSON.parse(e.postData.contents)));
  } catch (err) {
    return reply_({ ok: false, error: 'server' });
  } finally {
    lock.releaseLock();
  }
}

function handle_(b) {
  const user = String(b.user || '');
  const pw = String(b.pw || '');
  if (!/^[a-z0-9_-]{3,20}$/.test(user) || !pw) return { ok: false, error: 'bad' };
  const sh = sheet_();
  const row = findRow_(sh, user);
  if (b.action === 'signup') {
    if (row) return { ok: false, error: 'taken' };
    return save_(sh, sh.getLastRow() + 1, user, pw, b);
  }
  if (!row) return { ok: false, error: 'missing' };
  const rec = sh.getRange(row, 1, 1, HEAD.length).getValues()[0];
  if (String(rec[1]) !== pw) return { ok: false, error: 'wrong' };
  if (b.action === 'login') return { ok: true, data: String(rec[4]), updatedAt: Number(rec[3]) || 0 };
  if (b.action === 'save') return save_(sh, row, user, pw, b);
  if (b.action === 'delete') { sh.deleteRow(row); return { ok: true }; }
  return { ok: false, error: 'bad' };
}

function save_(sh, row, user, pw, b) {
  const data = String(b.data || '');
  if (data.length > 49000) return { ok: false, error: 'big' }; // a Sheet cell holds 50,000 characters
  const at = Number(b.updatedAt) || Date.now();
  if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 1);
  const range = sh.getRange(row, 1, 1, HEAD.length);
  range.setNumberFormats([FORMATS]);
  range.setValues([[user, pw, new Date(at), String(at), data]]);
  return { ok: true };
}

function findRow_(sh, user) {
  const n = sh.getLastRow() - 1;
  if (n < 1) return 0;
  const names = sh.getRange(2, 1, n, 1).getValues();
  for (let i = 0; i < n; i++) if (String(names[i][0]) === user) return i + 2;
  return 0;
}

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function reply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
