/**
 * LoggerTrack MY v46 — Google Apps Script Backend (Data Logger + Live GPS)
 * ------------------------------------------------------------------------
 * Ciri Baharu v46:
 * 1. Auto-sync Data Logger & Rekod Pengambilan/Kerosakan (termasuk offline batch sync).
 * 2. Live GPS Staf (tab "LiveGPS" — 1 baris per staf, overwrite jimat storan < 5 KB).
 * 3. Sejarah Laluan GPS (tab "SejarahGPS" — had masa kerja Isnin–Jumaat, 8:30 pagi – 5:30 petang MYT).
 * 4. Auto-Delete Data GPS selepas 5 hari bekerja (pembersihan harian automatik + fungsi trigger).
 * 5. Pengecualian Cuti Umum Malaysia boleh dikonfigurasi oleh Admin (tab "TetapanGPS").
 *
 * Cara kemaskini (URL Web App kekal sama):
 * 1. Buka Google Sheet anda -> Extensions -> Apps Script.
 * 2. Gantikan keseluruhan kod dengan kod ini & tekan Save.
 * 3. (Pilihan disyorkan) Pilih fungsi "pasangTriggerPembersihanHarian" di toolbar atas dan klik Run sekali
 *    supaya pemadaman automatik data > 5 hari bekerja berjalan setiap 12:05 pagi.
 * 4. Klik Deploy -> Manage deployments -> ikon pensel (Edit) -> Version: "New version" -> Deploy.
 */

const API_TOKEN = ''; // Pilihan: isi kata laluan ringkas jika perlu. Biarkan kosong jika tiada.

const MY_TZ = 'Asia/Kuala_Lumpur';
const WORK_START_MIN = 8 * 60 + 30;  // 08:30 pagi
const WORK_END_MIN = 17 * 60 + 30;   // 05:30 petang
const WORK_DAYS = [1, 2, 3, 4, 5];   // 1=Isnin ... 5=Jumaat (ISO)
const GPS_RETENTION_WORKDAYS = 5;    // Simpan 5 hari bekerja sahaja, selebihnya auto-padam

const SHEET_LOGGERS = 'DataLoggers';
const SHEET_RECORDS = 'RekodPengambilanKerosakan';
const SHEET_LIVE_GPS = 'LiveGPS';
const SHEET_GPS_HISTORY = 'SejarahGPS';
const SHEET_GPS_SETTINGS = 'TetapanGPS';
const SHEET_STAFF_PROFILES = 'ProfilStaf';

const LOGGER_HEADERS = [
  'DMA_ID',
  'Brand_Jenis',
  'No_Siri',
  'Status_Terkini',
  'Wilayah_Zon',
  'Latitud',
  'Longitud',
  'Nota_Akses',
  'Kemaskini_Terakhir',
];

const RECORD_HEADERS = [
  'ID_Rekod',
  'DMA_ID',
  'Created_At',
  'Status_Rekod',
  'Keutamaan',
  'Tarikh_Kerosakan',
  'Jenis_Kerosakan',
  'Penerangan_Kerosakan',
  'Dilaporkan_Oleh',
  'Lokasi_Kejadian',
  'Latitud_Kerosakan',
  'Longitud_Kerosakan',
  'Status_Pengambilan',
  'Tarikh_Pengambilan',
  'Pegawai_Pengambil',
  'Status_Unit',
  'Jenis_Data_Logger',
  'DMA_ID_Pengambilan',
  'Format_Fail',
  'Latitud_Pengambilan',
  'Longitud_Pengambilan',
  'Nota_Pengambilan',
  'Pengesahan_Selepas_Pembaikan',
  'Kadar_Masa_Pembaikan',
  'Tarikh_Siap_Pembaikan',
  'Dibaiki_Oleh',
  'Tindakan_Pembaikan',
  'Alat_Ganti',
  'Kos_RM',
  'Tarikh_Mula_Data_Baharu',
  'Bacaan_Ujian',
  'Sela_Masa',
  'Catatan_Pengesahan',
  'Logger_Unit_ID',
];

const LIVE_GPS_HEADERS = [
  'Staff_ID',
  'Nama_Staf',
  'Zon_Wilayah',
  'DMA_Sasaran',
  'Status_Kerja',
  'Latitud',
  'Longitud',
  'Ketepatan_m',
  'Kelajuan_kmj',
  'Bateri_Pct',
  'DMA_Berdekatan',
  'Jarak_DMA_m',
  'Status_GPS',
  'Kemaskini_Terakhir',
  'Tarikh_MY',
];

const GPS_HISTORY_HEADERS = [
  'Log_ID',
  'Tarikh_MY',
  'Masa_MY',
  'Staff_ID',
  'Nama_Staf',
  'Zon_Wilayah',
  'DMA_Sasaran',
  'Status_Kerja',
  'Latitud',
  'Longitud',
  'Ketepatan_m',
  'DMA_Berdekatan',
  'Timestamp_ISO',
];

const GPS_SETTINGS_HEADERS = ['Kunci', 'Nilai', 'Kemaskini_Terakhir'];
const STAFF_PROFILE_HEADERS = ['Staff_ID', 'Nama_Staf', 'No_Staf', 'Zon_Wilayah', 'Kemaskini_Terakhir'];

function jsonOutput(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function isAuthorized(token) {
  if (!API_TOKEN) return true;
  return String(token || '') === String(API_TOKEN);
}

function ensureSheet(ss, name, headers) {
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
  }
  if (sh.getLastRow() === 0) {
    sh.appendRow(headers);
    const range = sh.getRange(1, 1, 1, headers.length);
    range.setFontWeight('bold');
    range.setBackground('#0f172a');
    range.setFontColor('#ffffff');
    sh.setFrozenRows(1);
    sh.autoResizeColumns(1, Math.min(headers.length, 10));
  } else {
    // Jika ada lajur baharu ditambah pada versi baharu, tambah di hujung baris header tanpa ganggu data sedia ada
    const currentCols = sh.getLastColumn();
    if (currentCols < headers.length) {
      const missing = headers.slice(currentCols);
      const r = sh.getRange(1, currentCols + 1, 1, missing.length);
      r.setValues([missing]);
      r.setFontWeight('bold');
      r.setBackground('#0f172a');
      r.setFontColor('#ffffff');
    }
  }
  return sh;
}

function readRows(sh, headers) {
  const lastRow = sh.getLastRow();
  if (lastRow < 2) return [];
  const colCount = Math.min(sh.getLastColumn(), headers.length);
  const values = sh.getRange(2, 1, lastRow - 1, colCount).getValues();
  const tz = sh.getParent().getSpreadsheetTimeZone() || MY_TZ;
  return values
    .filter((row) => String(row[0] || '').trim() !== '')
    .map((row) => {
      const obj = {};
      headers.forEach((h, i) => {
        const val = i < row.length ? row[i] : '';
        if (val instanceof Date) {
          if (h === 'Tarikh_MY') {
            obj[h] = Utilities.formatDate(val, tz, 'yyyy-MM-dd');
          } else if (h === 'Masa_MY') {
            obj[h] = Utilities.formatDate(val, tz, 'HH:mm:ss');
          } else if (h === 'Created_At' || h === 'Kemaskini_Terakhir' || h === 'Timestamp_ISO') {
            obj[h] = val.toISOString();
          } else {
            // Kekalkan waktu tempatan tepat (elak anjakan zon masa pada Tarikh_Pengambilan / Tarikh_Siap_Pembaikan)
            obj[h] = Utilities.formatDate(val, tz, "yyyy-MM-dd'T'HH:mm");
          }
        } else {
          obj[h] = val === null || val === undefined ? '' : String(val);
        }
      });
      return obj;
    });
}

/* ===========================
 * WAKTU MALAYSIA & JADUAL KERJA
 * =========================== */

function getMyTimeInfo(dateObj) {
  const d = dateObj || new Date();
  const dateStr = Utilities.formatDate(d, MY_TZ, 'yyyy-MM-dd');
  const timeStr = Utilities.formatDate(d, MY_TZ, 'HH:mm:ss');
  const isoDow = parseInt(Utilities.formatDate(d, MY_TZ, 'u'), 10); // 1=Isnin..7=Ahad
  const hour = parseInt(Utilities.formatDate(d, MY_TZ, 'HH'), 10);
  const minute = parseInt(Utilities.formatDate(d, MY_TZ, 'mm'), 10);
  return {
    dateStr: dateStr,
    timeStr: timeStr,
    isoDow: isoDow,
    minutesOfDay: hour * 60 + minute,
    iso: d.toISOString(),
  };
}

function getHolidayList(ss) {
  const sh = ensureSheet(ss, SHEET_GPS_SETTINGS, GPS_SETTINGS_HEADERS);
  const rows = readRows(sh, GPS_SETTINGS_HEADERS);
  const found = rows.find((r) => r.Kunci === 'holidays');
  if (!found || !found.Nilai) return [];
  return String(found.Nilai)
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s));
}

function saveHolidayList(ss, holidays) {
  const sh = ensureSheet(ss, SHEET_GPS_SETTINGS, GPS_SETTINGS_HEADERS);
  const clean = (Array.isArray(holidays) ? holidays : String(holidays || '').split(/[\s,;]+/))
    .map((s) => String(s || '').trim())
    .filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s));
  const unique = Array.from(new Set(clean)).sort();
  const idx = findRowIndexById(sh, 'holidays');
  const row = ['holidays', unique.join(','), new Date().toISOString()];
  if (idx > 0) sh.getRange(idx, 1, 1, GPS_SETTINGS_HEADERS.length).setValues([row]);
  else sh.appendRow(row);
  return unique;
}

function getWorkScheduleStatus(ss, dateObj) {
  const info = getMyTimeInfo(dateObj);
  const holidays = getHolidayList(ss);
  const isWorkday = WORK_DAYS.indexOf(info.isoDow) >= 0;
  const isHoliday = holidays.indexOf(info.dateStr) >= 0;
  const isWorkHour = info.minutesOfDay >= WORK_START_MIN && info.minutesOfDay <= WORK_END_MIN;
  const active = isWorkday && !isHoliday && isWorkHour;

  let reason = '';
  if (isHoliday) {
    reason = 'Hari ini cuti umum (' + info.dateStr + '). Live GPS tidak aktif.';
  } else if (!isWorkday) {
    reason = 'Hujung minggu. Live GPS hanya aktif pada hari bekerja (Isnin–Jumaat, 8:30 pagi – 5:30 petang).';
  } else if (!isWorkHour) {
    reason = 'Di luar waktu bekerja. Live GPS hanya aktif dari 8:30 pagi hingga 5:30 petang (MYT).';
  }

  return {
    active: active,
    isWorkday: isWorkday,
    isHoliday: isHoliday,
    isWorkHour: isWorkHour,
    reason: reason,
    serverDateMY: info.dateStr,
    serverTimeMY: info.timeStr,
    workWindow: 'Isnin–Jumaat, 08:30 – 17:30 MYT',
    retentionWorkdays: GPS_RETENTION_WORKDAYS,
    holidays: holidays,
  };
}

/**
 * Kira tarikh potong tepat N hari bekerja ke belakang (melangkau Sabtu, Ahad & cuti umum).
 * Sebarang rekod dengan Tarikh_MY < cutoffDate akan dipadam secara automatik.
 */
function computeRetentionCutoffDateMY(holidays, keepWorkdays) {
  const keep = keepWorkdays || GPS_RETENTION_WORKDAYS;
  const holSet = {};
  (holidays || []).forEach((h) => { holSet[h] = true; });

  const cursor = new Date();
  let counted = 0;
  let cutoffStr = Utilities.formatDate(cursor, MY_TZ, 'yyyy-MM-dd');

  for (let guard = 0; guard < 60 && counted < keep; guard++) {
    const dStr = Utilities.formatDate(cursor, MY_TZ, 'yyyy-MM-dd');
    const dow = parseInt(Utilities.formatDate(cursor, MY_TZ, 'u'), 10);
    if (WORK_DAYS.indexOf(dow) >= 0 && !holSet[dStr]) {
      counted++;
      cutoffStr = dStr;
    }
    if (counted < keep) {
      cursor.setTime(cursor.getTime() - 24 * 60 * 60 * 1000);
    }
  }
  return cutoffStr;
}

/**
 * Padam automatik semua data GPS (SejarahGPS & sesi lama LiveGPS) melebihi 5 hari bekerja.
 * Boleh dipanggil oleh Trigger Harian (12:05 pagi) atau dipanggil automatik sekali sehari.
 */
function bersihDataGpsLuput(ssArg) {
  const ss = ssArg || SpreadsheetApp.getActiveSpreadsheet();
  const holidays = getHolidayList(ss);
  const cutoffDate = computeRetentionCutoffDateMY(holidays, GPS_RETENTION_WORKDAYS);

  let deletedHistory = 0;
  let deletedLive = 0;

  // 1. Bersihkan SejarahGPS
  const shHist = ensureSheet(ss, SHEET_GPS_HISTORY, GPS_HISTORY_HEADERS);
  const histLastRow = shHist.getLastRow();
  if (histLastRow >= 2) {
    const allHist = shHist.getRange(2, 1, histLastRow - 1, GPS_HISTORY_HEADERS.length).getValues();
    const keptHist = allHist.filter((row) => {
      const tarikh = String(row[1] || '').trim(); // lajur Tarikh_MY
      return tarikh && tarikh >= cutoffDate;
    });
    deletedHistory = allHist.length - keptHist.length;
    if (deletedHistory > 0) {
      shHist.getRange(2, 1, histLastRow - 1, GPS_HISTORY_HEADERS.length).clearContent();
      if (keptHist.length > 0) {
        shHist.getRange(2, 1, keptHist.length, GPS_HISTORY_HEADERS.length).setValues(keptHist);
      }
      if (shHist.getLastRow() > keptHist.length + 1) {
        shHist.deleteRows(keptHist.length + 2, shHist.getLastRow() - (keptHist.length + 1));
      }
    }
  }

  // 2. Bersihkan baris LiveGPS tidak aktif melebihi 5 hari bekerja
  const shLive = ensureSheet(ss, SHEET_LIVE_GPS, LIVE_GPS_HEADERS);
  const liveLastRow = shLive.getLastRow();
  if (liveLastRow >= 2) {
    const allLive = shLive.getRange(2, 1, liveLastRow - 1, LIVE_GPS_HEADERS.length).getValues();
    const keptLive = allLive.filter((row) => {
      const tarikh = String(row[14] || '').trim(); // lajur Tarikh_MY
      return !tarikh || tarikh >= cutoffDate;
    });
    deletedLive = allLive.length - keptLive.length;
    if (deletedLive > 0) {
      shLive.getRange(2, 1, liveLastRow - 1, LIVE_GPS_HEADERS.length).clearContent();
      if (keptLive.length > 0) {
        shLive.getRange(2, 1, keptLive.length, LIVE_GPS_HEADERS.length).setValues(keptLive);
      }
      if (shLive.getLastRow() > keptLive.length + 1) {
        shLive.deleteRows(keptLive.length + 2, shLive.getLastRow() - (keptLive.length + 1));
      }
    }
  }

  PropertiesService.getScriptProperties().setProperty('LAST_GPS_CLEANUP_MY', getMyTimeInfo().dateStr);
  return {
    cutoffDate: cutoffDate,
    retentionWorkdays: GPS_RETENTION_WORKDAYS,
    deletedHistory: deletedHistory,
    deletedLive: deletedLive,
  };
}

function maybeRunDailyCleanup(ss) {
  try {
    const todayMY = getMyTimeInfo().dateStr;
    const lastRun = PropertiesService.getScriptProperties().getProperty('LAST_GPS_CLEANUP_MY') || '';
    if (lastRun !== todayMY) {
      bersihDataGpsLuput(ss);
    }
  } catch (err) {
    // Jangan gagalkan permintaan utama jika pembersihan latar bermasalah
  }
}

/**
 * Jalankan fungsi ini SEKALI di editor Apps Script untuk pasang pembersihan harian automatik jam 12:05 pagi.
 */
function pasangTriggerPembersihanHarian() {
  const existing = ScriptApp.getProjectTriggers();
  existing.forEach((t) => {
    if (t.getHandlerFunction() === 'bersihDataGpsLuput') {
      ScriptApp.deleteTrigger(t);
    }
  });
  ScriptApp.newTrigger('bersihDataGpsLuput')
    .timeBased()
    .everyDays(1)
    .atHour(0)
    .nearMinute(5)
    .inTimezone(MY_TZ)
    .create();
  Logger.log('Trigger pembersihan harian automatik (12:05 pagi MYT) berjaya dipasang.');
}

/* ===========================
 * PENUKAR DATA LOGGER & REKOD
 * =========================== */

function loggerToRow(l) {
  return [
    l.id || '',
    l.category || 'Xilog+',
    l.serialNo || '',
    l.status || 'normal',
    (l.location && l.location.name) || 'WTGH1',
    (l.location && l.location.lat) || '',
    (l.location && l.location.lng) || '',
    (l.location && l.location.accessNotes) || '',
    l.lastUpdated || '',
  ];
}

function rowToLogger(r) {
  return {
    id: r.DMA_ID,
    category: r.Brand_Jenis || 'Lain-lain',
    serialNo: r.No_Siri || '',
    status: r.Status_Terkini || 'normal',
    location: {
      name: r.Wilayah_Zon || 'WTGH1',
      lat: r.Latitud || '',
      lng: r.Longitud || '',
      accessNotes: r.Nota_Akses || '',
    },
    lastUpdated: r.Kemaskini_Terakhir || '',
    records: [],
  };
}

function recordToRow(dmaId, rec) {
  return [
    rec.id || '',
    dmaId || '',
    rec.createdAt || '',
    rec.status || 'diambil',
    rec.severity || 'Sederhana',
    rec.faultDate || '',
    rec.faultType || '',
    rec.faultDescription || '',
    rec.reportedBy || '',
    rec.locationName || '',
    rec.lat || '',
    rec.lng || '',
    rec.retrieved || 'ya',
    rec.retrievalDate || '',
    rec.retrievalBy || '',
    rec.unitRemoved || 'diambil',
    rec.loggerType || '',
    rec.dmaId || dmaId || '',
    rec.dataFormat || '',
    rec.retrievalLat || '',
    rec.retrievalLng || '',
    rec.retrievalNotes || '',
    rec.postDataVerified || 'belum',
    rec.repairDuration || '',
    rec.repairDate || '',
    rec.repairedBy || '',
    rec.repairAction || '',
    rec.partsReplaced || '',
    rec.repairCost || '',
    rec.postDataStartDate || '',
    rec.postReadingValue || '',
    rec.postInterval || '',
    rec.repairNotes || '',
    rec.loggerUnitId || '',
  ];
}

function rowToRecord(r) {
  return {
    id: r.ID_Rekod,
    createdAt: r.Created_At || '',
    status: r.Status_Rekod || 'diambil',
    severity: r.Keutamaan || 'Sederhana',
    faultDate: r.Tarikh_Kerosakan || '',
    faultType: r.Jenis_Kerosakan || '',
    faultDescription: r.Penerangan_Kerosakan || '',
    reportedBy: r.Dilaporkan_Oleh || '',
    locationName: r.Lokasi_Kejadian || '',
    lat: r.Latitud_Kerosakan || '',
    lng: r.Longitud_Kerosakan || '',
    retrieved: r.Status_Pengambilan || 'ya',
    retrievalDate: r.Tarikh_Pengambilan || '',
    retrievalBy: r.Pegawai_Pengambil || '',
    unitRemoved: r.Status_Unit || 'diambil',
    loggerType: r.Jenis_Data_Logger || '',
    dmaId: r.DMA_ID_Pengambilan || r.DMA_ID || '',
    loggerUnitId: r.Logger_Unit_ID || '',
    dataFormat: r.Format_Fail || '',
    retrievalLat: r.Latitud_Pengambilan || '',
    retrievalLng: r.Longitud_Pengambilan || '',
    retrievalNotes: r.Nota_Pengambilan || '',
    postDataVerified: r.Pengesahan_Selepas_Pembaikan || 'belum',
    repairDuration: r.Kadar_Masa_Pembaikan || '',
    repairDate: r.Tarikh_Siap_Pembaikan || '',
    repairedBy: r.Dibaiki_Oleh || '',
    repairAction: r.Tindakan_Pembaikan || '',
    partsReplaced: r.Alat_Ganti || '',
    repairCost: r.Kos_RM || '',
    postDataStartDate: r.Tarikh_Mula_Data_Baharu || '',
    postReadingValue: r.Bacaan_Ujian || '',
    postInterval: r.Sela_Masa || '',
    repairNotes: r.Catatan_Pengesahan || '',
    faultPhotos: [],
    repairPhotos: [],
  };
}

function rowToLiveStaff(r) {
  return {
    staffId: r.Staff_ID,
    name: r.Nama_Staf || r.Staff_ID,
    zone: r.Zon_Wilayah || '',
    targetDma: r.DMA_Sasaran || '',
    workStatus: r.Status_Kerja || 'Dalam Perjalanan',
    lat: parseFloat(r.Latitud),
    lng: parseFloat(r.Longitud),
    accuracy: r.Ketepatan_m !== '' ? parseFloat(r.Ketepatan_m) : null,
    speed: r.Kelajuan_kmj !== '' ? parseFloat(r.Kelajuan_kmj) : null,
    battery: r.Bateri_Pct !== '' ? parseInt(r.Bateri_Pct, 10) : null,
    nearbyDma: r.DMA_Berdekatan || '',
    nearbyDistM: r.Jarak_DMA_m !== '' ? parseInt(r.Jarak_DMA_m, 10) : null,
    gpsStatus: r.Status_GPS || 'offline',
    updatedAt: r.Kemaskini_Terakhir || '',
    dateMY: r.Tarikh_MY || '',
  };
}

function findRowIndexById(sh, idValue) {
  const lastRow = sh.getLastRow();
  if (lastRow < 2) return -1;
  const ids = sh.getRange(2, 1, lastRow - 1, 1).getValues();
  const target = String(idValue || '').trim();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0] || '').trim() === target) {
      return i + 2;
    }
  }
  return -1;
}

function buildStateFromSheets(ss) {
  const shLoggers = ensureSheet(ss, SHEET_LOGGERS, LOGGER_HEADERS);
  const shRecords = ensureSheet(ss, SHEET_RECORDS, RECORD_HEADERS);

  const loggerRows = readRows(shLoggers, LOGGER_HEADERS);
  const recordRows = readRows(shRecords, RECORD_HEADERS);

  const loggers = loggerRows.map(rowToLogger);
  const byId = {};
  loggers.forEach((l) => { byId[l.id] = l; });

  recordRows.forEach((rr) => {
    const target = byId[rr.DMA_ID];
    if (target) {
      target.records.push(rowToRecord(rr));
    }
  });

  loggers.forEach((l) => {
    l.records.sort((a, b) => String(b.faultDate || b.createdAt).localeCompare(String(a.faultDate || a.createdAt)));
  });

  return loggers;
}

function getLiveStaffList(ss) {
  const shLive = ensureSheet(ss, SHEET_LIVE_GPS, LIVE_GPS_HEADERS);
  return readRows(shLive, LIVE_GPS_HEADERS)
    .map(rowToLiveStaff)
    .filter((s) => !isNaN(s.lat) && !isNaN(s.lng));
}

function getStaffProfilesList(ss) {
  const sh = ensureSheet(ss, SHEET_STAFF_PROFILES, STAFF_PROFILE_HEADERS);
  return readRows(sh, STAFF_PROFILE_HEADERS)
    .filter((r) => String(r.Nama_Staf || '').trim() !== '')
    .map((r) => ({
      staffId: r.Staff_ID,
      name: r.Nama_Staf,
      staffCode: r.No_Staf || '',
      zone: r.Zon_Wilayah || 'WTGH1',
      updatedAt: r.Kemaskini_Terakhir || '',
    }));
}

function getGpsHistoryList(ss, staffIdFilter, dateFilter) {
  const shHist = ensureSheet(ss, SHEET_GPS_HISTORY, GPS_HISTORY_HEADERS);
  const rows = readRows(shHist, GPS_HISTORY_HEADERS);
  return rows
    .filter((r) => {
      if (staffIdFilter && String(r.Staff_ID).trim() !== String(staffIdFilter).trim()) return false;
      if (dateFilter && String(r.Tarikh_MY).trim() !== String(dateFilter).trim()) return false;
      return true;
    })
    .map((r) => ({
      logId: r.Log_ID,
      dateMY: r.Tarikh_MY,
      timeMY: r.Masa_MY,
      staffId: r.Staff_ID,
      name: r.Nama_Staf,
      zone: r.Zon_Wilayah,
      targetDma: r.DMA_Sasaran,
      workStatus: r.Status_Kerja,
      lat: parseFloat(r.Latitud),
      lng: parseFloat(r.Longitud),
      accuracy: r.Ketepatan_m !== '' ? parseFloat(r.Ketepatan_m) : null,
      nearbyDma: r.DMA_Berdekatan || '',
      timestamp: r.Timestamp_ISO || '',
    }))
    .filter((p) => !isNaN(p.lat) && !isNaN(p.lng));
}

/* ===========================
 * HTTP ENDPOINTS (GET & POST)
 * =========================== */

function doGet(e) {
  const params = (e && e.parameter) || {};
  if (!isAuthorized(params.token)) {
    return jsonOutput({ ok: false, error: 'Kod akses (token) tidak sah.' });
  }
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  maybeRunDailyCleanup(ss);
  const action = params.action || '';
  const workSchedule = getWorkScheduleStatus(ss);

  if (action === 'getLiveGps') {
    return jsonOutput({
      ok: true,
      updatedAt: new Date().toISOString(),
      workSchedule: workSchedule,
      liveStaff: getLiveStaffList(ss),
    });
  }

  if (action === 'getGpsHistory') {
    const cutoffDate = computeRetentionCutoffDateMY(workSchedule.holidays, GPS_RETENTION_WORKDAYS);
    return jsonOutput({
      ok: true,
      updatedAt: new Date().toISOString(),
      cutoffDate: cutoffDate,
      retentionWorkdays: GPS_RETENTION_WORKDAYS,
      history: getGpsHistoryList(ss, params.staffId || '', params.date || ''),
    });
  }

  const loggers = buildStateFromSheets(ss);
  return jsonOutput({
    ok: true,
    sheetName: ss.getName(),
    updatedAt: new Date().toISOString(),
    loggers: loggers,
    liveStaff: getLiveStaffList(ss),
    staffProfiles: getStaffProfilesList(ss),
    workSchedule: workSchedule,
  });
}

function handleSingleAction(ss, shLoggers, shRecords, body) {
  const action = body.action || '';

  if (action === 'syncAll') {
    const loggers = Array.isArray(body.loggers) ? body.loggers : [];
    if (shLoggers.getLastRow() > 1) shLoggers.deleteRows(2, shLoggers.getLastRow() - 1);
    if (shRecords.getLastRow() > 1) shRecords.deleteRows(2, shRecords.getLastRow() - 1);

    const lRows = loggers.map(loggerToRow);
    if (lRows.length) {
      shLoggers.getRange(2, 1, lRows.length, LOGGER_HEADERS.length).setValues(lRows);
    }
    const rRows = [];
    loggers.forEach((l) => {
      (l.records || []).forEach((rec) => rRows.push(recordToRow(l.id, rec)));
    });
    if (rRows.length) {
      shRecords.getRange(2, 1, rRows.length, RECORD_HEADERS.length).setValues(rRows);
    }
    return { ok: true, action: 'syncAll', loggersCount: lRows.length, recordsCount: rRows.length };
  }

  if (action === 'upsertLogger' && body.logger) {
    const rowData = loggerToRow(body.logger);
    const idx = findRowIndexById(shLoggers, body.logger.id);
    if (idx > 0) shLoggers.getRange(idx, 1, 1, LOGGER_HEADERS.length).setValues([rowData]);
    else shLoggers.appendRow(rowData);
    return { ok: true, action: 'upsertLogger', id: body.logger.id };
  }

  if (action === 'deleteLogger' && body.id) {
    const idx = findRowIndexById(shLoggers, body.id);
    if (idx > 0) shLoggers.deleteRow(idx);
    const lastRow = shRecords.getLastRow();
    if (lastRow >= 2) {
      const dmaCol = shRecords.getRange(2, 2, lastRow - 1, 1).getValues();
      for (let i = dmaCol.length - 1; i >= 0; i--) {
        if (String(dmaCol[i][0] || '').trim() === String(body.id).trim()) {
          shRecords.deleteRow(i + 2);
        }
      }
    }
    return { ok: true, action: 'deleteLogger', id: body.id };
  }

  if (action === 'upsertRecord' && body.record && body.dmaId) {
    if (body.logger) {
      const lRow = loggerToRow(body.logger);
      const lIdx = findRowIndexById(shLoggers, body.logger.id);
      if (lIdx > 0) shLoggers.getRange(lIdx, 1, 1, LOGGER_HEADERS.length).setValues([lRow]);
      else shLoggers.appendRow(lRow);
    }
    const rRow = recordToRow(body.dmaId, body.record);
    const rIdx = findRowIndexById(shRecords, body.record.id);
    if (rIdx > 0) shRecords.getRange(rIdx, 1, 1, RECORD_HEADERS.length).setValues([rRow]);
    else shRecords.appendRow(rRow);
    return { ok: true, action: 'upsertRecord', id: body.record.id };
  }

  if (action === 'deleteRecord' && body.recordId) {
    const rIdx = findRowIndexById(shRecords, body.recordId);
    if (rIdx > 0) shRecords.deleteRow(rIdx);
    if (body.logger) {
      const lRow = loggerToRow(body.logger);
      const lIdx = findRowIndexById(shLoggers, body.logger.id);
      if (lIdx > 0) shLoggers.getRange(lIdx, 1, 1, LOGGER_HEADERS.length).setValues([lRow]);
    }
    return { ok: true, action: 'deleteRecord', recordId: body.recordId };
  }

  if (action === 'updateLiveGps' && body.gps) {
    const g = body.gps;
    const nowServer = new Date();
    let pingDate = nowServer;
    if (g.fromOfflineQueue && g.timestamp) {
      const parsed = new Date(g.timestamp);
      if (!isNaN(parsed.getTime()) && parsed.getTime() <= nowServer.getTime() + 5 * 60 * 1000) {
        pingDate = parsed;
      }
    }
    const sched = getWorkScheduleStatus(ss, pingDate);
    if (!sched.active) {
      return {
        ok: false,
        outsideWorkHours: true,
        error: sched.reason,
        workSchedule: sched,
      };
    }

    const myInfo = getMyTimeInfo(pingDate);
    const staffId = String(g.staffId || '').trim();
    if (!staffId) return { ok: false, error: 'Staff_ID diperlukan.' };

    const shLive = ensureSheet(ss, SHEET_LIVE_GPS, LIVE_GPS_HEADERS);
    const liveRow = [
      staffId,
      g.name || staffId,
      g.zone || '',
      g.targetDma || '',
      g.workStatus || 'Dalam Perjalanan',
      g.lat !== undefined ? String(g.lat) : '',
      g.lng !== undefined ? String(g.lng) : '',
      g.accuracy !== undefined && g.accuracy !== null ? String(Math.round(g.accuracy)) : '',
      g.speed !== undefined && g.speed !== null ? String(g.speed) : '',
      g.battery !== undefined && g.battery !== null ? String(g.battery) : '',
      g.nearbyDma || '',
      g.nearbyDistM !== undefined && g.nearbyDistM !== null ? String(Math.round(g.nearbyDistM)) : '',
      'online',
      myInfo.iso,
      myInfo.dateStr,
    ];
    const idx = findRowIndexById(shLive, staffId);
    if (idx > 0) shLive.getRange(idx, 1, 1, LIVE_GPS_HEADERS.length).setValues([liveRow]);
    else shLive.appendRow(liveRow);

    // Log sejarah laluan (hanya jika logHistory !== false)
    if (g.logHistory !== false) {
      const shHist = ensureSheet(ss, SHEET_GPS_HISTORY, GPS_HISTORY_HEADERS);
      const histRow = [
        'GPS-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
        myInfo.dateStr,
        myInfo.timeStr,
        staffId,
        g.name || staffId,
        g.zone || '',
        g.targetDma || '',
        g.workStatus || 'Dalam Perjalanan',
        g.lat !== undefined ? String(g.lat) : '',
        g.lng !== undefined ? String(g.lng) : '',
        g.accuracy !== undefined && g.accuracy !== null ? String(Math.round(g.accuracy)) : '',
        g.nearbyDma || '',
        myInfo.iso,
      ];
      shHist.appendRow(histRow);
    }

    return {
      ok: true,
      action: 'updateLiveGps',
      staffId: staffId,
      workSchedule: sched,
      updatedAt: myInfo.iso,
    };
  }

  if (action === 'stopLiveGps' && body.staffId) {
    const shLive = ensureSheet(ss, SHEET_LIVE_GPS, LIVE_GPS_HEADERS);
    const idx = findRowIndexById(shLive, body.staffId);
    if (idx > 0) {
      const myInfo = getMyTimeInfo();
      shLive.getRange(idx, 13, 1, 3).setValues([[body.reason || 'offline', myInfo.iso, myInfo.dateStr]]);
    }
    return { ok: true, action: 'stopLiveGps', staffId: body.staffId };
  }

  if (action === 'saveGpsSettings') {
    const saved = saveHolidayList(ss, body.holidays || []);
    return { ok: true, action: 'saveGpsSettings', holidays: saved };
  }

  if (action === 'cleanupGpsNow') {
    const res = bersihDataGpsLuput(ss);
    return { ok: true, action: 'cleanupGpsNow', result: res };
  }

  if (action === 'upsertStaffProfile' && body.profile && body.profile.name) {
    const p = body.profile;
    const sh = ensureSheet(ss, SHEET_STAFF_PROFILES, STAFF_PROFILE_HEADERS);
    const keyId = String(p.staffId || p.name).trim();
    const row = [
      keyId,
      String(p.name || '').trim(),
      String(p.staffCode || '').trim(),
      String(p.zone || 'WTGH1').trim(),
      new Date().toISOString(),
    ];
    // Padan ikut Staff_ID atau Nama_Staf (supaya tiada duplikasi nama)
    let idx = findRowIndexById(sh, keyId);
    if (idx < 0 && sh.getLastRow() >= 2) {
      const names = sh.getRange(2, 2, sh.getLastRow() - 1, 1).getValues();
      const targetName = String(p.name || '').trim().toUpperCase();
      for (let i = 0; i < names.length; i++) {
        if (String(names[i][0] || '').trim().toUpperCase() === targetName) {
          idx = i + 2;
          break;
        }
      }
    }
    if (idx > 0) sh.getRange(idx, 1, 1, STAFF_PROFILE_HEADERS.length).setValues([row]);
    else sh.appendRow(row);
    return { ok: true, action: 'upsertStaffProfile', name: p.name };
  }

  return { ok: false, error: 'Tindakan (action) tidak dikenali: ' + action };
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!isAuthorized(body.token)) {
      return jsonOutput({ ok: false, error: 'Kod akses (token) tidak sah.' });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    maybeRunDailyCleanup(ss);
    const shLoggers = ensureSheet(ss, SHEET_LOGGERS, LOGGER_HEADERS);
    const shRecords = ensureSheet(ss, SHEET_RECORDS, RECORD_HEADERS);

    // Sokongan batch sync untuk baris gilir luar talian (offline queue)
    if (body.action === 'batchSync' && Array.isArray(body.items)) {
      const results = body.items.map((item) => handleSingleAction(ss, shLoggers, shRecords, item));
      return jsonOutput({ ok: true, action: 'batchSync', count: results.length, results: results });
    }

    return jsonOutput(handleSingleAction(ss, shLoggers, shRecords, body));
  } catch (err) {
    return jsonOutput({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    try { lock.releaseLock(); } catch (e2) {}
  }
}
