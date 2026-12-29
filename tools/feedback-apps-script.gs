// Happy Family House: keeps ideas and play times in a Google Sheet.
//
// Setup (about 5 minutes):
// 1. Make a new Google Sheet. Choose Extensions > Apps Script.
// 2. Delete what is there, paste this whole file, and click Save.
// 3. Click Deploy > New deployment. Type: Web app.
//    Execute as: Me. Who has access: Anyone. Click Deploy and allow access.
// 4. Copy the Web app URL (it ends in /exec) and put it in FEEDBACK_URL in index.html.
//
// Anyone with the URL can add rows or read the list, so keep the URL to the game.

function sheet_(name, head) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(head); sh.setFrozenRows(1); }
  return sh;
}

function rowOf_(sh, id) {
  const f = sh.getRange('A:A').createTextFinder(String(id)).matchEntireCell(true).findNext();
  return f ? f.getRow() : 0;
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    let items = JSON.parse(e.postData.contents);
    if (!Array.isArray(items)) items = [items];
    const ideas = sheet_('Ideas', ['id', 'when', 'name', 'emoji', 'idea', 'device']);
    const plays = sheet_('Plays', ['id', 'when', 'name', 'emoji', 'minutes', 'device', 'player']);
    items.slice(0, 200).forEach(function (it) {
      const t = new Date(Number(it.t) || Date.now());
      const name = String(it.name || '').slice(0, 20), emoji = String(it.emoji || '').slice(0, 8);
      if (it.k === 'idea') {
        if (!rowOf_(ideas, it.id)) ideas.appendRow([String(it.id), t, name, emoji, String(it.text || '').slice(0, 500), String(it.dev || '')]);
      } else if (it.k === 'play') {
        const mins = Math.min(Number(it.mins) || 0, 1440), r = rowOf_(plays, it.id);
        if (r) { if (mins > Number(plays.getRange(r, 5).getValue())) plays.getRange(r, 5).setValue(mins); }
        else plays.appendRow([String(it.id), t, name, emoji, mins, String(it.dev || ''), String(it.pid || '')]);
      }
    });
  } finally { lock.releaseLock(); }
  return ContentService.createTextOutput('ok');
}

function doGet() {
  const read = function (name, map) {
    const sh = SpreadsheetApp.getActive().getSheetByName(name);
    if (!sh || sh.getLastRow() < 2) return [];
    const first = Math.max(2, sh.getLastRow() - 999);
    return sh.getRange(first, 1, sh.getLastRow() - first + 1, sh.getLastColumn()).getValues().map(map);
  };
  const out = {
    ideas: read('Ideas', function (r) { return { id: r[0], t: new Date(r[1]).getTime(), name: r[2], emoji: r[3], text: r[4] }; }),
    plays: read('Plays', function (r) { return { id: r[0], t: new Date(r[1]).getTime(), name: r[2], emoji: r[3], mins: r[4], dev: r[5] }; })
  };
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
