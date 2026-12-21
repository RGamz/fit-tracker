/**
 * CrossFit Open Gym Tracker — двусторонний API для Google Таблицы
 * Читает: «Дневник тренировок» (B9:L) + опционально App_Plan и App_Exercises
 * Пишет: новые тренировки ровно в столбцы B:L листа «Дневник тренировок»
 */

const CONFIG = {
  // Замените на свой сложный секретный ключ (его же вставите в приложении)
  API_TOKEN: 'CHANGE_ME_TO_YOUR_SECRET_TOKEN_2026',

  DIARY_SHEET: 'Дневник тренировок',
  DIARY_START_ROW: 9,   // Строка 8 — заголовки, с 9-й идут записи
  DIARY_START_COL: 2,   // Столбец B
  DIARY_NUM_COLS: 11,   // Столбцы B:L (11 колонок)

  // Опциональные технические листы (создаются через setupAppSheets)
  PLAN_SHEET: 'App_Plan',
  EXERCISES_SHEET: 'App_Exercises'
};

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    assertToken_(params.token);

    const action = (params.action || 'all').toLowerCase();
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === 'ping') {
      const diary = readDiary_(ss);
      return jsonResponse_({
        ok: true,
        status: 'connected',
        sheetName: CONFIG.DIARY_SHEET,
        totalEntries: diary.length,
        serverTime: new Date().toISOString()
      });
    }

    if (action === 'diary') {
      return jsonResponse_({
        ok: true,
        diary: readDiary_(ss)
      });
    }

    return jsonResponse_({
      ok: true,
      diary: readDiary_(ss),
      plan: readGenericTable_(ss, CONFIG.PLAN_SHEET),
      exercises: readGenericTable_(ss, CONFIG.EXERCISES_SHEET),
      serverTime: new Date().toISOString()
    });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);

    const rawBody = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const payload = JSON.parse(rawBody);
    const token = payload.token || (e && e.parameter && e.parameter.token);
    assertToken_(token);

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(CONFIG.DIARY_SHEET);
    if (!sheet) {
      throw new Error('Лист «' + CONFIG.DIARY_SHEET + '» не найден в таблице.');
    }

    const action = (payload.action || 'add_entry').toLowerCase();

    if (action === 'sync_batch') {
      const entries = Array.isArray(payload.entries) ? payload.entries : [];
      const addedRows = [];
      entries.forEach(function(item) {
        addedRows.push(appendDiaryEntry_(sheet, item));
      });
      return jsonResponse_({
        ok: true,
        action: 'sync_batch',
        addedCount: addedRows.length,
        rows: addedRows
      });
    }

    const entry = payload.entry || payload;
    const rowNumber = appendDiaryEntry_(sheet, entry);

    return jsonResponse_({
      ok: true,
      action: 'add_entry',
      row: rowNumber
    });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message });
  } finally {
    lock.releaseLock();
  }
}

function appendDiaryEntry_(sheet, entry) {
  const nextRow = findNextDiaryRow_(sheet);
  const tz = Session.getScriptTimeZone() || 'Europe/Paris';
  const today = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');

  const rpeRaw = entry.rpe !== undefined ? entry.rpe : entry.effort;
  const rpeNum = rpeRaw === '' || rpeRaw === null || rpeRaw === undefined
    ? ''
    : Number(String(rpeRaw).replace(',', '.'));

  const rowValues = [
    entry.date || today,
    entry.type || 'Open Gym',
    entry.muscles || entry.focusMuscles || '',
    entry.wod || entry.description || '',
    entry.result || entry.weights || '',
    isNaN(rpeNum) ? '' : rpeNum,
    entry.painBefore || 'Нет',
    entry.painAfter || 'Нет',
    entry.wins || entry.good || '',
    entry.fails || entry.bad || '',
    entry.aiNotes || entry.recommendations || ''
  ];

  const targetRange = sheet.getRange(
    nextRow,
    CONFIG.DIARY_START_COL,
    1,
    CONFIG.DIARY_NUM_COLS
  );

  if (nextRow > CONFIG.DIARY_START_ROW) {
    const prevRange = sheet.getRange(
      nextRow - 1,
      CONFIG.DIARY_START_COL,
      1,
      CONFIG.DIARY_NUM_COLS
    );
    prevRange.copyFormatToRange(
      sheet,
      CONFIG.DIARY_START_COL,
      CONFIG.DIARY_START_COL + CONFIG.DIARY_NUM_COLS - 1,
      nextRow,
      nextRow
    );
  }

  targetRange.setValues([rowValues]);
  return nextRow;
}

function findNextDiaryRow_(sheet) {
  const maxRows = Math.max(sheet.getLastRow(), CONFIG.DIARY_START_ROW);
  const colBValues = sheet
    .getRange(CONFIG.DIARY_START_ROW, CONFIG.DIARY_START_COL, maxRows - CONFIG.DIARY_START_ROW + 1, 1)
    .getValues();

  let lastFilledOffset = -1;
  for (let i = 0; i < colBValues.length; i++) {
    if (String(colBValues[i][0]).trim() !== '') {
      lastFilledOffset = i;
    }
  }
  return CONFIG.DIARY_START_ROW + lastFilledOffset + 1;
}

function readDiary_(ss) {
  const sheet = ss.getSheetByName(CONFIG.DIARY_SHEET);
  if (!sheet) return [];

  const lastRow = sheet.getLastRow();
  if (lastRow < CONFIG.DIARY_START_ROW) return [];

  const numRows = lastRow - CONFIG.DIARY_START_ROW + 1;
  const values = sheet
    .getRange(CONFIG.DIARY_START_ROW, CONFIG.DIARY_START_COL, numRows, CONFIG.DIARY_NUM_COLS)
    .getValues();

  const tz = Session.getScriptTimeZone() || 'Europe/Paris';
  const result = [];

  values.forEach(function(row, idx) {
    const hasContent = row.some(function(cell) {
      return String(cell).trim() !== '';
    });
    if (!hasContent) return;

    const rawDate = row[0];
    const formattedDate = rawDate instanceof Date
      ? Utilities.formatDate(rawDate, tz, 'yyyy-MM-dd')
      : String(rawDate || '');

    result.push({
      rowNumber: CONFIG.DIARY_START_ROW + idx,
      date: formattedDate,
      type: String(row[1] || ''),
      muscles: String(row[2] || ''),
      wod: String(row[3] || ''),
      result: String(row[4] || ''),
      rpe: row[5] === '' ? null : Number(row[5]),
      painBefore: String(row[6] || ''),
      painAfter: String(row[7] || ''),
      wins: String(row[8] || ''),
      fails: String(row[9] || ''),
      aiNotes: String(row[10] || '')
    });
  });

  return result;
}

function readGenericTable_(ss, sheetName) {
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() < 2) return [];

  const data = sheet.getDataRange().getValues();
  const headers = data[0].map(function(h) { return String(h).trim(); });
  const rows = [];

  for (let r = 1; r < data.length; r++) {
    const row = data[r];
    if (!row.some(function(c) { return String(c).trim() !== ''; })) continue;
    const obj = {};
    headers.forEach(function(h, c) {
      if (h) obj[h] = row[c];
    });
    rows.push(obj);
  }
  return rows;
}

function assertToken_(provided) {
  if (!provided || provided !== CONFIG.API_TOKEN) {
    throw new Error('Unauthorized: неверный API_TOKEN');
  }
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function setupAppSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  if (!ss.getSheetByName(CONFIG.PLAN_SHEET)) {
    const plan = ss.insertSheet(CONFIG.PLAN_SHEET);
    plan.appendRow([
      'week', 'day_id', 'date', 'title', 'block', 'exercise_id',
      'exercise_name', 'sets', 'reps_or_time', 'rest_sec', 'target_load', 'notes'
    ]);
    plan.setFrozenRows(1);
  }

  if (!ss.getSheetByName(CONFIG.EXERCISES_SHEET)) {
    const ex = ss.insertSheet(CONFIG.EXERCISES_SHEET);
    ex.appendRow([
      'exercise_id', 'name', 'media_url', 'cues', 'safe_alternative', 'muscle_group'
    ]);
    ex.setFrozenRows(1);
  }
}
