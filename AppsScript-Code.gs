// AppADay Sync -- one Apps Script Web App for every AppADay app that syncs.
//
// Each app gets its own plain JSON file inside an "AppADay Sync" folder in
// your Drive (plain text, never a Google Doc, since Docs curl straight
// quotes and corrupt JSON). The file is created on the first save, so there
// is no file ID to copy. App 163 Rule of Life Builder is the first user;
// later apps reuse this same deployment by sending their own app number.
//
// Contract (a home server can replace this script by honoring the same two
// calls, and the apps only need the new URL):
//   GET  ?app=163&pass=PASSPHRASE
//        -> {"rev":N,"updatedAt":"ISO","data":{...}|null}  or {"error":"..."}
//   GET  ?app=163&pass=PASSPHRASE&head=1
//        -> {"rev":N,"updatedAt":"ISO"}  (cheap check before a full pull)
//   POST body (sent as text/plain): {"app":"163","pass":"...","baseRev":N,"data":{...}}
//        -> {"ok":true,"rev":N+1}
//        -> {"error":"conflict","rev":M} when another device wrote since baseRev
//
// Setup steps are in the README of the app that uses it.
//
// Passphrases (version 2, added for App 217 Closeout, backward compatible):
//   SYNC_PASSPHRASE       the master passphrase; works for every app (yours).
//   SYNC_PASSPHRASE_NNN   optional, one per app (for example SYNC_PASSPHRASE_217);
//                         works for that app only, so you can give it to
//                         coworkers without opening your other apps' data.
// Apps that already sync keep working with no change.
var BACKEND_VERSION = 2;

// Preferred: set the passphrase as a Script Property named SYNC_PASSPHRASE
// (Project Settings > Script Properties). The constant below is only a
// fallback for anyone who would rather keep it in the code.
var SYNC_PASSPHRASE = 'PASTE_YOUR_OWN_PASSPHRASE_HERE';
var FOLDER_NAME = 'AppADay Sync';

// Run once from the editor to authorize Drive access and create the folder.
function setup() {
  if (getPass_().length < 12) {
    throw new Error('Add a Script Property named SYNC_PASSPHRASE (12 characters or more) first.');
  }
  var folder = getFolder_();
  Logger.log('Ready. Sync files will live in the Drive folder: ' + folder.getName() + ' (' + folder.getUrl() + ')');
  Logger.log('Now Deploy > New deployment > Web app, Execute as Me, Who has access Anyone.');
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  var app = cleanApp_(p.app);
  if (!app) return json_({ error: 'bad app' });
  if (!checkPass_(p.pass, app)) return json_({ error: 'unauthorized' });
  try {
    var cur = read_(app);
    if (p.head === '1') return json_({ rev: cur.rev, updatedAt: cur.updatedAt || '' });
    return json_(cur);
  } catch (err) {
    return json_({ error: String(err) });
  }
}

function doPost(e) {
  var body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({ error: 'bad request body' }); }
  var app = cleanApp_(body.app);
  if (!app) return json_({ error: 'bad app' });
  if (!checkPass_(body.pass, app)) return json_({ error: 'unauthorized' });
  if (body.data === undefined) return json_({ error: 'no data' });
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return json_({ error: 'busy' });
  try {
    var cur = read_(app);
    if (typeof body.baseRev === 'number' && body.baseRev !== cur.rev) {
      return json_({ error: 'conflict', rev: cur.rev });
    }
    var next = { app: app, rev: cur.rev + 1, updatedAt: new Date().toISOString(), data: body.data };
    write_(app, next);
    return json_({ ok: true, rev: next.rev });
  } catch (err) {
    return json_({ error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function getPass_() {
  var p = PropertiesService.getScriptProperties().getProperty('SYNC_PASSPHRASE');
  if (p && p.trim()) return p.trim();
  return SYNC_PASSPHRASE.indexOf('PASTE_') === 0 ? '' : SYNC_PASSPHRASE;
}

// Per-app passphrase from Script Property SYNC_PASSPHRASE_NNN, or '' if none.
function getAppPass_(app) {
  if (!app) return '';
  var p = PropertiesService.getScriptProperties().getProperty('SYNC_PASSPHRASE_' + app);
  return p && p.trim() ? p.trim() : '';
}

function checkPass_(pass, app) {
  if (typeof pass !== 'string' || !pass) return false;
  var real = getPass_();
  if (real.length >= 12 && pass === real) return true;
  var own = getAppPass_(app);
  return own.length >= 12 && pass === own;
}

function cleanApp_(app) {
  app = String(app || '');
  return /^\d{3,4}$/.test(app) ? app : '';
}

function getFolder_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('folderId');
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (err) { /* deleted, make a new one */ }
  }
  var folder = DriveApp.createFolder(FOLDER_NAME);
  props.setProperty('folderId', folder.getId());
  return folder;
}

function getFile_(app, create) {
  var props = PropertiesService.getScriptProperties();
  var key = 'file_' + app;
  var id = props.getProperty(key);
  if (id) {
    try { var f = DriveApp.getFileById(id); if (!f.isTrashed()) return f; } catch (err) { /* gone */ }
  }
  if (!create) return null;
  var file = getFolder_().createFile('appaday-' + app + '-sync.json', JSON.stringify({ app: app, rev: 0, updatedAt: '', data: null }), MimeType.PLAIN_TEXT);
  props.setProperty(key, file.getId());
  return file;
}

function read_(app) {
  var file = getFile_(app, false);
  if (!file) return { app: app, rev: 0, updatedAt: '', data: null };
  var text = file.getBlob().getDataAsString();
  if (!text || !text.trim()) return { app: app, rev: 0, updatedAt: '', data: null };
  var o = JSON.parse(text);
  if (typeof o.rev !== 'number') o.rev = 0;
  return o;
}

function write_(app, obj) {
  getFile_(app, true).setContent(JSON.stringify(obj));
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
