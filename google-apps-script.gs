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

// NOTIFIKASI TELEGRAM AUTOMATIK (100% Percuma & Rasmi — 0% Risiko Ban)
// 1. Buka Telegram -> cari @BotFather -> taip /newbot -> salin Bot Token ke bawah.
// 2. Hantar mesej "hi" kepada bot baharu anda (atau masukkan bot ke Group), kemudian pilih fungsi
//    "cariChatIdTelegram" di atas dan klik Run untuk lihat Chat ID anda, lalu tampal di bawah.
// 3. Boleh isi lebih daripada satu Chat ID dipisahkan dengan koma (cth: '123456789,-100987654321').
const TELEGRAM_BOT_TOKEN = '';
const TELEGRAM_CHAT_ID = '';
const APP_PUBLIC_URL = 'https://harizulsafuan-dev.github.io/Logger-Tracker-v45/';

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
const SHEET_CLAIMS = 'TuntutanClaim';
const SHEET_STANDALONE_CLAIMS = 'BorangClaim';
const SHEET_CLAIM_PHOTOS = 'FotoClaimData';
const SHEET_STOCK = 'StokAlatGanti';
const SHEET_STOCK_LOGS = 'LogStokAlatGanti';
const DRIVE_CLAIM_PHOTO_FOLDER = 'LoggerTrack_Claim_Photos';
const CLAIM_PHOTO_HEADERS = ['Photo_ID', 'Mime_Type', 'Chunk_1', 'Chunk_2', 'Chunk_3', 'Chunk_4', 'Chunk_5', 'Updated_At'];
const STOCK_HEADERS = ['BQ_ID', 'Bil_BQ', 'Komponen', 'Baki_Semasa', 'Had_Minimum', 'Kemaskini_Terakhir'];
const STOCK_LOG_HEADERS = ['Log_ID', 'Tarikh_MY', 'Masa_MY', 'BQ_ID', 'Komponen', 'Jenis', 'Perubahan', 'Baki_Selepas', 'Rujukan', 'Oleh', 'Dedup_Key'];

const STANDALONE_CLAIM_HEADERS = [
  'ID_Claim',
  'Tarikh',
  'Wilayah',
  'DMA_ID',
  'Nama_Zon',
  'No_Siri',
  'Jenis_Kerosakan',
  'Claim_Items_BQ',
  'Foto_Sebelum_ID',
  'Foto_Selepas_ID',
  'Dihantar_Oleh',
  'Created_At',
];

const BQ_CATALOG_GS = {
  bateri_transmitter: { sheetName: 'Bateri Transmitter', bqCode: '6.2.(i)', unitPrice: 450, faultLabel: 'PENUKARAN BATERI TRANSMITTER' },
  pcb_transmitter: { sheetName: 'PCB Transmitter', bqCode: '6.2.(ii)', unitPrice: 4100, faultLabel: 'PCB TRANSMETER' },
  remote_cable: { sheetName: 'Remote Cable', bqCode: '6.2.(iii)', unitPrice: 3000, faultLabel: 'REMOTE CABLE' },
  ultrasonic_transducer: { sheetName: 'Ultrasonic Transducer', bqCode: '6.2.(iv)', unitPrice: 2800, faultLabel: 'ULTRASONIC TRANSDUCER' },
  bateri_unit_kuasa: { sheetName: 'Bateri Unit Kuasa', bqCode: '6.2.(v)', unitPrice: 1600, faultLabel: 'PENUKARAN BATERI UNIT KUASA' },
  sd_card: { sheetName: 'SD Card', bqCode: '6.3.(i)', unitPrice: 200, faultLabel: 'SD CARD' },
  main_bateri: { sheetName: 'Main Bateri', bqCode: '6.3.(ii)', unitPrice: 600, faultLabel: 'PENUKARAN BATERI' },
  auxilliary_bateri: { sheetName: 'Auxilliary Bateri', bqCode: '6.3.(iii)', unitPrice: 180, faultLabel: 'AUXILLIARY BATERI' },
  tranducer: { sheetName: 'Tranducer', bqCode: '6.3.(iv)', unitPrice: 800, faultLabel: 'TRANDUCER' },
  modem_module: { sheetName: 'Modem Module', bqCode: '6.3.(v)', unitPrice: 1500, faultLabel: 'MODEM MODULE' },
  pcb: { sheetName: 'PCB', bqCode: '6.3.(vi)', unitPrice: 2200, faultLabel: 'PENUKARAN PCB' },
  digital: { sheetName: 'Digital', bqCode: '6.3.(vii)', unitPrice: 300, faultLabel: 'DIGITAL CONNECTOR' },
};

const CLAIM_HEADERS = [
  'Claim_Row_ID',
  'ID_Rekod',
  'Tarikh',
  'DMA_ID',
  'Zon_Claim',
  'SN',
  'Tab_BQ',
  'Bil_BQ',
  'Jenis_Kerosakan',
  'Wilayah',
  'Harga_Unit_RM',
  'Foto_Sebelum_URL',
  'Foto_Selepas_URL',
  'Kemaskini_Terakhir',
];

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
  'Claim_Items_BQ',
  'Claim_Zon_Nama',
  'Foto_Sebelum_ID',
  'Foto_Selepas_ID',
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

/* ===========================
 * NOTIFIKASI TELEGRAM BOT (RASMI & PERCUMA)
 * =========================== */

function escapeTgHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function hantarNotifikasiTelegram(mesejHtml) {
  const token = String(TELEGRAM_BOT_TOKEN || '').trim();
  const rawIds = String(TELEGRAM_CHAT_ID || '').trim();
  if (!token || !rawIds) return false;
  const chatIds = rawIds.split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean);
  if (!chatIds.length) return false;

  const url = 'https://api.telegram.org/bot' + token + '/sendMessage';
  let anyOk = false;
  chatIds.forEach((cid) => {
    try {
      const res = UrlFetchApp.fetch(url, {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify({
          chat_id: cid,
          text: mesejHtml,
          parse_mode: 'HTML',
          disable_web_page_preview: true,
        }),
        muteHttpExceptions: true,
      });
      if (res.getResponseCode() >= 200 && res.getResponseCode() < 300) {
        anyOk = true;
      }
    } catch (err) {
      // Jangan gagalkan simpanan utama jika Telegram tergendala sementara
    }
  });
  return anyOk;
}

/**
 * Jalankan fungsi ini di editor Apps Script selepas hantar mesej "hi" kepada bot anda
 * (atau ke dalam Group yang mengandungi bot) untuk dapatkan nombor TELEGRAM_CHAT_ID.
 */
function cariChatIdTelegram() {
  const token = String(TELEGRAM_BOT_TOKEN || '').trim();
  if (!token) {
    Logger.log('Sila isi TELEGRAM_BOT_TOKEN daripada @BotFather terlebih dahulu, kemudian tekan Save.');
    return;
  }
  const res = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/getUpdates', { muteHttpExceptions: true });
  const data = JSON.parse(res.getContentText() || '{}');
  if (!data.ok || !Array.isArray(data.result) || !data.result.length) {
    Logger.log('Tiada mesej dijumpai. Sila buka Telegram, cari bot anda, tekan START / hantar "hi", kemudian Run semula fungsi ini.');
    return;
  }
  const seen = {};
  data.result.forEach((u) => {
    const chat = (u.message && u.message.chat) || (u.my_chat_member && u.my_chat_member.chat) || (u.channel_post && u.channel_post.chat);
    if (chat && chat.id && !seen[chat.id]) {
      seen[chat.id] = true;
      const nama = chat.title || [chat.first_name, chat.last_name].filter(Boolean).join(' ') || chat.username || '-';
      Logger.log('Chat ID dijumpai => ' + chat.id + '  (' + chat.type + ': ' + nama + ')');
    }
  });
}

/**
 * Jalankan fungsi ini SEKALI selepas isi TELEGRAM_BOT_TOKEN & TELEGRAM_CHAT_ID untuk uji penerimaan mesej.
 */
function ujiNotifikasiTelegram() {
  const ok = hantarNotifikasiTelegram(
    '✅ <b>Ujian Notifikasi LoggerTrack MY Berjaya!</b>\n'
    + 'Notifikasi pengambilan data logger & tuntutan claim kini aktif dan akan dihantar secara automatik ke Telegram ini.\n'
    + '🔗 ' + escapeTgHtml(APP_PUBLIC_URL)
  );
  Logger.log(ok ? 'Mesej ujian berjaya dihantar ke Telegram!' : 'Gagal hantar — semak TELEGRAM_BOT_TOKEN dan TELEGRAM_CHAT_ID.');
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
          if (h === 'Tarikh_MY' || h === 'Tarikh') {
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

function getSavedAdminPin(ss) {
  const sh = ensureSheet(ss, SHEET_GPS_SETTINGS, GPS_SETTINGS_HEADERS);
  const rows = readRows(sh, GPS_SETTINGS_HEADERS);
  const found = rows.find((r) => r.Kunci === 'adminPin');
  return found && found.Nilai ? String(found.Nilai).trim() : '';
}

function saveAdminPinSetting(ss, pinVal) {
  const clean = String(pinVal || '').trim();
  if (clean.length < 4) return '';
  const sh = ensureSheet(ss, SHEET_GPS_SETTINGS, GPS_SETTINGS_HEADERS);
  const idx = findRowIndexById(sh, 'adminPin');
  const row = ['adminPin', clean, new Date().toISOString()];
  if (idx > 0) sh.getRange(idx, 1, 1, GPS_SETTINGS_HEADERS.length).setValues([row]);
  else sh.appendRow(row);
  return clean;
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

/**
 * Hantar emel peringatan bulanan (setiap 1hb jam 8:30 pagi MYT) kepada pemilik Sheet
 * berisi ringkasan tuntutan bulan lepas & pautan 1-klik untuk auto-muat turun fail Excel.
 * Data claim TIDAK dipadam — kekal disimpan dalam Google Sheets.
 */
function hantarPeringatanClaimBulanan() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const shClaims = ss.getSheetByName(SHEET_CLAIMS);
  if (!shClaims || shClaims.getLastRow() < 2) return;

  const nowMy = getMyTimeInfo();
  const parts = nowMy.dateStr.split('-');
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const prevY = m === 1 ? y - 1 : y;
  const prevM = m === 1 ? 12 : m - 1;
  const prevMonthKey = prevY + '-' + (prevM < 10 ? '0' + prevM : String(prevM));

  const rows = readRows(shClaims, CLAIM_HEADERS).filter((r) => String(r.Tarikh || '').slice(0, 7) === prevMonthKey);
  if (!rows.length) return;

  const byTab = {};
  let grandTotal = 0;
  rows.forEach((r) => {
    const tab = r.Tab_BQ || 'Lain-lain';
    const price = parseFloat(r.Harga_Unit_RM) || 0;
    if (!byTab[tab]) byTab[tab] = { qty: 0, total: 0 };
    byTab[tab].qty++;
    byTab[tab].total += price;
    grandTotal += price;
  });

  const email = Session.getEffectiveUser().getEmail();
  if (!email) return;

  const lines = [
    'Salam sejahtera,',
    '',
    'Peringatan bulanan LoggerTrack MY: Tuntutan Claim bagi bulan ' + prevMonthKey + ' sedia untuk dimuat turun dan dihantar kepada Unit Kontrak.',
    '',
    'Ringkasan Bulan ' + prevMonthKey + ':',
    '- Jumlah Item Tuntutan: ' + rows.length + ' item',
    '- Jumlah Keseluruhan: RM ' + grandTotal.toFixed(2),
    '',
    'Pecahan Mengikut Tab BQ:',
  ];
  Object.keys(byTab).forEach((tab) => {
    lines.push('  • ' + tab + ': ' + byTab[tab].qty + ' unit (RM ' + byTab[tab].total.toFixed(2) + ')');
  });
  lines.push(
    '',
    'Klik pautan di bawah untuk terus memuat turun fail Excel Claim 12 tab secara automatik:',
    'https://harizulsafuan-dev.github.io/Logger-Tracker-v45/?claimDownload=' + prevMonthKey,
    '',
    '(Nota: Semua rekod & gambar claim disimpan kekal di Google Sheets dan tidak pernah dipadam automatik.)'
  );

  MailApp.sendEmail({
    to: email,
    subject: '[LoggerTrack MY] Peringatan Muat Turun Borang Claim Excel — Bulan ' + prevMonthKey + ' (' + rows.length + ' item)',
    body: lines.join('\n'),
  });

  hantarNotifikasiTelegram(
    '📅 <b>PERINGATAN TUNTUTAN CLAIM BULANAN (' + escapeTgHtml(prevMonthKey) + ')</b>\n'
    + '• Jumlah Item: <b>' + rows.length + ' item</b>\n'
    + '• Jumlah Tuntutan: <b>RM ' + grandTotal.toFixed(2) + '</b>\n'
    + '📥 Muat turun Excel 1-klik:\n' + escapeTgHtml(APP_PUBLIC_URL + '?claimDownload=' + prevMonthKey)
  );
}

/**
 * Jalankan fungsi ini SEKALI di editor Apps Script untuk pasang peringatan emel bulanan
 * setiap 1hb jam 8:30 pagi MYT.
 */
function pasangTriggerClaimBulanan() {
  const existing = ScriptApp.getProjectTriggers();
  existing.forEach((t) => {
    if (t.getHandlerFunction() === 'hantarPeringatanClaimBulanan') {
      ScriptApp.deleteTrigger(t);
    }
  });
  ScriptApp.newTrigger('hantarPeringatanClaimBulanan')
    .timeBased()
    .onMonthDay(1)
    .atHour(8)
    .nearMinute(30)
    .inTimezone(MY_TZ)
    .create();
  Logger.log('Trigger peringatan emel claim bulanan (setiap 1hb, 8:30 pagi MYT) berjaya dipasang.');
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
    Array.isArray(rec.claimItems) ? rec.claimItems.join(',') : String(rec.claimItems || ''),
    rec.claimZoneName || '',
    rec.beforePhotoDriveId || '',
    rec.afterPhotoDriveId || '',
  ];
}

function rowToRecord(r) {
  const rawClaim = String(r.Claim_Items_BQ || '').trim();
  const claimArr = rawClaim
    ? rawClaim.split(/[;,]+/).map((s) => s.trim()).filter((s) => Boolean(s))
    : [];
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
    claimItems: claimArr,
    claimZoneName: r.Claim_Zon_Nama || '',
    beforePhotoDriveId: r.Foto_Sebelum_ID || '',
    afterPhotoDriveId: r.Foto_Selepas_ID || '',
    faultPhotos: [],
    repairPhotos: [],
  };
}

function getOrCreateClaimPhotoFolder() {
  const it = DriveApp.getFoldersByName(DRIVE_CLAIM_PHOTO_FOLDER);
  if (it.hasNext()) return it.next();
  return DriveApp.createFolder(DRIVE_CLAIM_PHOTO_FOLDER);
}

function saveClaimPhotoToDrive(dataUrl, fileName) {
  if (!dataUrl || String(dataUrl).indexOf('base64,') < 0) return '';
  try {
    const parts = String(dataUrl).split('base64,');
    const mimeMatch = parts[0].match(/data:(image\/[a-zA-Z0-9+.-]+);/);
    const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const bytes = Utilities.base64Decode(parts[1]);
    const ext = mime === 'image/png' ? '.png' : '.jpg';
    const blob = Utilities.newBlob(bytes, mime, fileName + ext);
    const folder = getOrCreateClaimPhotoFolder();
    const file = folder.createFile(blob);
    return file.getId();
  } catch (err) {
    return '';
  }
}

function driveFileUrl(fileId) {
  if (!fileId) return '';
  if (String(fileId).indexOf('SHEET:') === 0) return 'Tersimpan di Sheet (' + String(fileId).slice(6) + ')';
  return 'https://drive.google.com/file/d/' + fileId + '/view';
}

function saveClaimPhotoToSheet(ss, photoKey, dataUrl) {
  if (!dataUrl || String(dataUrl).indexOf('base64,') < 0) return '';
  try {
    const parts = String(dataUrl).split('base64,');
    const mimeMatch = parts[0].match(/data:(image\/[a-zA-Z0-9+.-]+);/);
    const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const b64 = parts[1] || '';
    if (!b64) return '';
    const CHUNK_SIZE = 45000;
    const c1 = b64.slice(0, CHUNK_SIZE);
    const c2 = b64.slice(CHUNK_SIZE, CHUNK_SIZE * 2);
    const c3 = b64.slice(CHUNK_SIZE * 2, CHUNK_SIZE * 3);
    const c4 = b64.slice(CHUNK_SIZE * 3, CHUNK_SIZE * 4);
    const c5 = b64.slice(CHUNK_SIZE * 4, CHUNK_SIZE * 5);
    const sh = ensureSheet(ss, SHEET_CLAIM_PHOTOS, CLAIM_PHOTO_HEADERS);
    const row = [photoKey, mime, c1, c2, c3, c4, c5, new Date().toISOString()];
    const idx = findRowIndexById(sh, photoKey);
    if (idx > 0) sh.getRange(idx, 1, 1, CLAIM_PHOTO_HEADERS.length).setValues([row]);
    else sh.appendRow(row);
    return 'SHEET:' + photoKey;
  } catch (err) {
    return '';
  }
}

function readClaimPhotoFromSheet(ss, photoKey) {
  const sh = ss.getSheetByName(SHEET_CLAIM_PHOTOS);
  if (!sh) return '';
  const idx = findRowIndexById(sh, photoKey);
  if (idx < 2) return '';
  const row = sh.getRange(idx, 1, 1, CLAIM_PHOTO_HEADERS.length).getValues()[0];
  const mime = String(row[1] || 'image/jpeg').trim();
  const b64 = [row[2], row[3], row[4], row[5], row[6]].map((x) => String(x || '')).join('');
  if (!b64) return '';
  return 'data:' + mime + ';base64,' + b64;
}

function deleteClaimPhotosFromSheet(ss, prefixId) {
  const sh = ss.getSheetByName(SHEET_CLAIM_PHOTOS);
  if (!sh || sh.getLastRow() < 2) return;
  const col = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues();
  const target = String(prefixId || '').trim();
  for (let i = col.length - 1; i >= 0; i--) {
    const k = String(col[i][0] || '').trim();
    if (k === target + '_SEBELUM' || k === target + '_SELEPAS') {
      sh.deleteRow(i + 2);
    }
  }
}

function saveClaimPhotoSmart(ss, dataUrl, fileName, photoKey) {
  if (!dataUrl || String(dataUrl).indexOf('base64,') < 0) return '';
  // 1. Cuba simpan ke Google Drive dahulu (jika kebenaran Drive telah diberi)
  const driveId = saveClaimPhotoToDrive(dataUrl, fileName);
  if (driveId) return driveId;
  // 2. Fallback automatik: simpan terus ke tab FotoClaimData dalam Google Sheets (tiada kebenaran tambahan diperlukan!)
  return saveClaimPhotoToSheet(ss, photoKey, dataUrl);
}

function deleteClaimRowsForRecord(shClaims, recordId) {
  const lastRow = shClaims.getLastRow();
  if (lastRow < 2) return;
  const col = shClaims.getRange(2, 2, lastRow - 1, 1).getValues();
  const target = String(recordId || '').trim();
  for (let i = col.length - 1; i >= 0; i--) {
    if (String(col[i][0] || '').trim() === target) {
      shClaims.deleteRow(i + 2);
    }
  }
}

function deleteClaimRowsForDma(shClaims, dmaId) {
  const lastRow = shClaims.getLastRow();
  if (lastRow < 2) return;
  const col = shClaims.getRange(2, 4, lastRow - 1, 1).getValues();
  const target = String(dmaId || '').trim();
  for (let i = col.length - 1; i >= 0; i--) {
    if (String(col[i][0] || '').trim() === target) {
      shClaims.deleteRow(i + 2);
    }
  }
}

function syncClaimRowsForRecord(ss, dmaId, rec, loggerObj) {
  const shClaims = ensureSheet(ss, SHEET_CLAIMS, CLAIM_HEADERS);
  deleteClaimRowsForRecord(shClaims, rec.id);
  const rawItems = Array.isArray(rec.claimItems)
    ? rec.claimItems
    : String(rec.claimItems || '').split(/[;,]+/).map((s) => s.trim()).filter(Boolean);
  if (!rawItems.length) return;

  const dmaCode = String(rec.dmaId || dmaId || '').trim().toUpperCase();
  const region = String(rec.locationName || (loggerObj && loggerObj.location && loggerObj.location.name) || '').trim();
  const zonExtra = String(rec.claimZoneName || '').trim().toUpperCase();
  const zonClaim = zonExtra
    ? (zonExtra.indexOf(dmaCode) === 0 ? zonExtra : (dmaCode + ' ' + zonExtra).trim())
    : (region ? (dmaCode + ' ' + region.toUpperCase()).trim() : dmaCode);
  const sn = String(rec.loggerUnitId || (loggerObj && loggerObj.serialNo) || '').trim();
  const tarikh = String(rec.repairDate || rec.retrievalDate || rec.faultDate || '').slice(0, 10);
  const nowIso = new Date().toISOString();

  rawItems.forEach((bqId) => {
    const bq = BQ_CATALOG_GS[bqId];
    if (!bq) return;
    shClaims.appendRow([
      String(rec.id || '') + '__' + bqId,
      String(rec.id || ''),
      tarikh,
      dmaCode,
      zonClaim,
      sn,
      bq.sheetName,
      bq.bqCode,
      bq.faultLabel,
      region,
      String(bq.unitPrice),
      driveFileUrl(rec.beforePhotoDriveId || ''),
      driveFileUrl(rec.afterPhotoDriveId || ''),
      nowIso,
    ]);
  });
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

function getStandaloneClaimsList(ss) {
  const sh = ensureSheet(ss, SHEET_STANDALONE_CLAIMS, STANDALONE_CLAIM_HEADERS);
  return readRows(sh, STANDALONE_CLAIM_HEADERS).map((r) => {
    const rawItems = String(r.Claim_Items_BQ || '').trim();
    return {
      id: r.ID_Claim,
      date: String(r.Tarikh || '').slice(0, 10),
      wilayah: r.Wilayah || 'WTGH1',
      dmaId: r.DMA_ID || '',
      zoneName: r.Nama_Zon || '',
      serialNo: r.No_Siri || '',
      damageText: r.Jenis_Kerosakan || '',
      claimItems: rawItems ? rawItems.split(/[;,]+/).map((s) => s.trim()).filter(Boolean) : [],
      beforePhotoDriveId: r.Foto_Sebelum_ID || '',
      afterPhotoDriveId: r.Foto_Selepas_ID || '',
      submittedBy: r.Dihantar_Oleh || '',
      createdAt: r.Created_At || '',
    };
  });
}

function syncStandaloneClaimToSummarySheet(ss, entry) {
  const shClaims = ensureSheet(ss, SHEET_CLAIMS, CLAIM_HEADERS);
  deleteClaimRowsForRecord(shClaims, entry.id);
  const rawItems = Array.isArray(entry.claimItems)
    ? entry.claimItems
    : String(entry.claimItems || '').split(/[;,]+/).map((s) => s.trim()).filter(Boolean);
  if (!rawItems.length) return;

  const dmaCode = String(entry.dmaId || '').trim().toUpperCase();
  const zonExtra = String(entry.zoneName || '').trim().toUpperCase();
  const zonClaim = zonExtra
    ? (zonExtra.indexOf(dmaCode) === 0 ? zonExtra : (dmaCode + ' ' + zonExtra).trim())
    : dmaCode;
  const sn = String(entry.serialNo || '').trim();
  const tarikh = String(entry.date || '').slice(0, 10);
  const customDmg = String(entry.damageText || '').trim().toUpperCase();
  const nowIso = new Date().toISOString();

  rawItems.forEach((bqId) => {
    const bq = BQ_CATALOG_GS[bqId];
    if (!bq) return;
    shClaims.appendRow([
      String(entry.id || '') + '__' + bqId,
      String(entry.id || ''),
      tarikh,
      dmaCode,
      zonClaim,
      sn,
      bq.sheetName,
      bq.bqCode,
      customDmg || bq.faultLabel,
      String(entry.wilayah || 'WTGH1'),
      String(bq.unitPrice),
      driveFileUrl(entry.beforePhotoDriveId || ''),
      driveFileUrl(entry.afterPhotoDriveId || ''),
      nowIso,
    ]);
  });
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

/* ===========================
 * PENGURUSAN STOK ALAT GANTI (12 ITEM BQ)
 * =========================== */

function ensureStockSeeded(ss) {
  const sh = ensureSheet(ss, SHEET_STOCK, STOCK_HEADERS);
  const existingRows = readRows(sh, STOCK_HEADERS);
  const existingMap = {};
  existingRows.forEach((r) => {
    const id = String(r.BQ_ID || '').trim();
    if (id) existingMap[id] = true;
  });
  Object.keys(BQ_CATALOG_GS).forEach((bqId) => {
    if (!existingMap[bqId]) {
      const meta = BQ_CATALOG_GS[bqId];
      sh.appendRow([bqId, meta.bqCode, meta.sheetName, '0', '5', '']);
    }
  });
  return sh;
}

function getStockItemsList(ss) {
  const sh = ensureStockSeeded(ss);
  const rows = readRows(sh, STOCK_HEADERS);
  const byId = {};
  rows.forEach((r) => {
    const id = String(r.BQ_ID || '').trim();
    if (id) byId[id] = r;
  });
  return Object.keys(BQ_CATALOG_GS).map((bqId) => {
    const r = byId[bqId] || {};
    const qty = parseInt(r.Baki_Semasa, 10);
    const minQty = parseInt(r.Had_Minimum, 10);
    return {
      bqId: bqId,
      qty: isNaN(qty) ? 0 : Math.max(0, qty),
      minQty: isNaN(minQty) ? 5 : Math.max(0, minQty),
      updatedAt: r.Kemaskini_Terakhir || '',
    };
  });
}

function getStockLogsList(ss, limitCount) {
  const sh = ensureSheet(ss, SHEET_STOCK_LOGS, STOCK_LOG_HEADERS);
  const rows = readRows(sh, STOCK_LOG_HEADERS);
  const maxN = limitCount || 100;
  const list = rows.map((r) => ({
    logId: r.Log_ID,
    dateMY: String(r.Tarikh_MY || '').slice(0, 10),
    timeMY: String(r.Masa_MY || '').slice(0, 5),
    bqId: r.BQ_ID || '',
    label: r.Komponen || '',
    type: r.Jenis || '',
    delta: parseInt(r.Perubahan, 10) || 0,
    balanceAfter: parseInt(r.Baki_Selepas, 10) || 0,
    refNote: r.Rujukan || '',
    byUser: r.Oleh || '',
    dedupKey: r.Dedup_Key || '',
  }));
  list.reverse();
  return list.slice(0, maxN);
}

function stockLogHasDedupKey(shLogs, dedupKey) {
  const target = String(dedupKey || '').trim();
  if (!target || shLogs.getLastRow() < 2) return false;
  const col = shLogs.getRange(2, 11, shLogs.getLastRow() - 1, 1).getValues();
  for (let i = 0; i < col.length; i++) {
    if (String(col[i][0] || '').trim() === target) return true;
  }
  return false;
}

function adjustStockItem(ss, opts) {
  const bqId = String((opts && opts.bqId) || '').trim();
  const meta = BQ_CATALOG_GS[bqId];
  if (!meta) return { ok: false, error: 'Komponen BQ tidak dikenali: ' + bqId };

  const shStock = ensureStockSeeded(ss);
  const shLogs = ensureSheet(ss, SHEET_STOCK_LOGS, STOCK_LOG_HEADERS);
  const dedupKey = String((opts && opts.dedupKey) || '').trim();
  if (dedupKey && stockLogHasDedupKey(shLogs, dedupKey)) {
    return { ok: true, skippedDuplicate: true, bqId: bqId };
  }

  let idx = findRowIndexById(shStock, bqId);
  if (idx < 2) {
    shStock.appendRow([bqId, meta.bqCode, meta.sheetName, '0', '5', '']);
    idx = shStock.getLastRow();
  }

  const curRow = shStock.getRange(idx, 1, 1, STOCK_HEADERS.length).getValues()[0];
  const oldQty = Math.max(0, parseInt(curRow[3], 10) || 0);
  const curMin = isNaN(parseInt(curRow[4], 10)) ? 5 : Math.max(0, parseInt(curRow[4], 10));
  const mode = String((opts && opts.mode) || 'in').trim();
  const qtyArg = Math.max(0, parseInt(opts && opts.qty, 10) || 0);
  const hasMinOverride = opts && opts.minQty !== undefined && opts.minQty !== null && opts.minQty !== '';
  const newMin = hasMinOverride ? Math.max(0, parseInt(opts.minQty, 10) || 0) : curMin;

  let newQty = oldQty;
  if (mode === 'in') newQty = oldQty + qtyArg;
  else if (mode === 'out' || mode === 'auto_out') newQty = Math.max(0, oldQty - qtyArg);
  else if (mode === 'set') newQty = qtyArg;

  const delta = newQty - oldQty;
  const myInfo = getMyTimeInfo();
  shStock.getRange(idx, 1, 1, STOCK_HEADERS.length).setValues([[
    bqId,
    meta.bqCode,
    meta.sheetName,
    String(newQty),
    String(newMin),
    myInfo.iso,
  ]]);

  const logId = 'STK-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
  const refNote = String((opts && opts.refNote) || '').trim() || (mode === 'in' ? 'Stok Masuk' : (mode === 'set' ? 'Pelarasan Baki' : 'Pengeluaran'));
  const byUser = String((opts && opts.byUser) || '').trim() || '-';
  shLogs.appendRow([
    logId,
    myInfo.dateStr,
    myInfo.timeStr.slice(0, 5),
    bqId,
    meta.sheetName,
    mode,
    String(delta),
    String(newQty),
    refNote,
    byUser,
    dedupKey,
  ]);

  // Hantar amaran Telegram automatik apabila stok berkurang & mencapai/bawah had minimum
  const shouldAlert = (mode === 'out' || mode === 'auto_out' || (mode === 'set' && delta < 0))
    && newMin > 0
    && newQty <= newMin;
  if (shouldAlert) {
    const headerTxt = newQty === 0
      ? '🚨 <b>STOK ALAT GANTI HABIS (0 UNIT)</b>'
      : '⚠️ <b>AMARAN STOK ALAT GANTI RENDAH</b>';
    hantarNotifikasiTelegram(
      headerTxt + '\n'
      + '🔧 <b>Komponen:</b> ' + escapeTgHtml(meta.sheetName + ' (' + meta.bqCode + ')') + '\n'
      + '📦 <b>Baki Semasa:</b> <b>' + newQty + ' unit</b> (Had Min: ' + newMin + ' unit)\n'
      + '📝 <b>Punca / Rujukan:</b> ' + escapeTgHtml(refNote) + '\n'
      + '👤 <b>Oleh:</b> ' + escapeTgHtml(byUser) + '\n'
      + '🔗 ' + escapeTgHtml(APP_PUBLIC_URL)
    );
  }

  return {
    ok: true,
    bqId: bqId,
    oldQty: oldQty,
    newQty: newQty,
    minQty: newMin,
    delta: delta,
    alerted: shouldAlert,
  };
}

function autoDeductStockForItems(ss, refId, sourceLabel, dmaLabel, rawItems, byUser) {
  const cleanRef = String(refId || '').trim();
  if (!cleanRef) return;
  const itemsArr = Array.isArray(rawItems)
    ? rawItems
    : String(rawItems || '').split(/[;,]+/).map((s) => s.trim()).filter(Boolean);
  if (!itemsArr.length) return;

  const seen = {};
  itemsArr.forEach((rawId) => {
    const bqId = String(rawId || '').trim();
    if (!bqId || !BQ_CATALOG_GS[bqId] || seen[bqId]) return;
    seen[bqId] = true;
    adjustStockItem(ss, {
      bqId: bqId,
      mode: 'auto_out',
      qty: 1,
      refNote: sourceLabel + ' · ' + (dmaLabel || cleanRef),
      byUser: byUser || '-',
      dedupKey: cleanRef + '__' + bqId,
    });
  });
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

  if (action === 'getPhotoBase64' && params.fileId) {
    const fid = String(params.fileId).trim();
    if (fid.indexOf('SHEET:') === 0) {
      const sheetDataUrl = readClaimPhotoFromSheet(ss, fid.slice(6));
      if (sheetDataUrl) return jsonOutput({ ok: true, dataUrl: sheetDataUrl });
      return jsonOutput({ ok: false, error: 'Foto tidak ditemui dalam FotoClaimData.' });
    }
    try {
      const file = DriveApp.getFileById(fid);
      const blob = file.getBlob();
      const mime = blob.getContentType() || 'image/jpeg';
      const b64 = Utilities.base64Encode(blob.getBytes());
      return jsonOutput({ ok: true, dataUrl: 'data:' + mime + ';base64,' + b64 });
    } catch (err) {
      return jsonOutput({ ok: false, error: 'Gagal baca foto Drive: ' + String(err && err.message ? err.message : err) });
    }
  }

  const loggers = buildStateFromSheets(ss);
  return jsonOutput({
    ok: true,
    sheetName: ss.getName(),
    updatedAt: new Date().toISOString(),
    loggers: loggers,
    claimEntries: getStandaloneClaimsList(ss),
    stockItems: getStockItemsList(ss),
    stockLogs: getStockLogsList(ss, 100),
    liveStaff: getLiveStaffList(ss),
    staffProfiles: getStaffProfilesList(ss),
    adminPin: getSavedAdminPin(ss),
    workSchedule: workSchedule,
  });
}

function handleSingleAction(ss, shLoggers, shRecords, body) {
  const action = body.action || '';

  if (action === 'syncAll') {
    const loggers = Array.isArray(body.loggers) ? body.loggers : [];
    const shClaims = ensureSheet(ss, SHEET_CLAIMS, CLAIM_HEADERS);
    if (shLoggers.getLastRow() > 1) shLoggers.deleteRows(2, shLoggers.getLastRow() - 1);
    if (shRecords.getLastRow() > 1) shRecords.deleteRows(2, shRecords.getLastRow() - 1);
    if (shClaims.getLastRow() > 1) shClaims.deleteRows(2, shClaims.getLastRow() - 1);

    const lRows = loggers.map(loggerToRow);
    if (lRows.length) {
      shLoggers.getRange(2, 1, lRows.length, LOGGER_HEADERS.length).setValues(lRows);
    }
    const rRows = [];
    loggers.forEach((l) => {
      (l.records || []).forEach((rec) => {
        rRows.push(recordToRow(l.id, rec));
        syncClaimRowsForRecord(ss, l.id, rec, l);
      });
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
    const shClaims = ensureSheet(ss, SHEET_CLAIMS, CLAIM_HEADERS);
    deleteClaimRowsForDma(shClaims, body.id);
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
    const isNewRecord = rIdx < 0;
    if (rIdx > 0) shRecords.getRange(rIdx, 1, 1, RECORD_HEADERS.length).setValues([rRow]);
    else shRecords.appendRow(rRow);
    syncClaimRowsForRecord(ss, body.dmaId, body.record, body.logger || null);

    // Auto-tolak stok alat ganti bagi komponen BQ yang ditukar (dilindungi Dedup_Key)
    if (body.record.claimItems && body.record.claimItems.length) {
      autoDeductStockForItems(
        ss,
        body.record.id,
        'Pembaikan Logger',
        String(body.dmaId || '').toUpperCase() + (body.record.claimZoneName ? ' ' + body.record.claimZoneName : ''),
        body.record.claimItems,
        body.record.repairedBy || body.record.reportedBy || '-'
      );
    }

    // Hantar notifikasi Telegram automatik apabila rekod pengambilan baharu dimasukkan
    if (isNewRecord && String(body.record.retrieved || 'ya') !== 'belum') {
      const rec = body.record;
      const wilayah = (body.logger && body.logger.location && body.logger.location.name) || rec.locationName || '-';
      const loggerType = rec.loggerType || (body.logger && body.logger.category) || '-';
      const sn = rec.loggerUnitId || (body.logger && body.logger.serialNo) || '-';
      const tech = rec.reportedBy || rec.retrievalBy || '-';
      const tgl = String(rec.retrievalDate || rec.faultDate || '').replace('T', ' ');
      hantarNotifikasiTelegram(
        '🔔 <b>PENGAMBILAN DATA LOGGER BAHARU</b>\n'
        + '📍 <b>DMA ID:</b> ' + escapeTgHtml(body.dmaId) + ' (' + escapeTgHtml(wilayah) + ')\n'
        + '📟 <b>Jenis Logger:</b> ' + escapeTgHtml(loggerType) + (sn !== '-' ? ' · SN: ' + escapeTgHtml(sn) : '') + '\n'
        + '👤 <b>Juruteknik:</b> ' + escapeTgHtml(tech) + '\n'
        + '🕒 <b>Tarikh Ambil:</b> ' + escapeTgHtml(tgl || '-') + '\n'
        + '🔗 ' + escapeTgHtml(APP_PUBLIC_URL)
      );
    }
    return { ok: true, action: 'upsertRecord', id: body.record.id };
  }

  if (action === 'uploadClaimPhotos' && body.recordId) {
    const rIdx = findRowIndexById(shRecords, body.recordId);
    let beforeId = '';
    let afterId = '';
    const prefix = String(body.dmaId || 'DMA').replace(/[^A-Za-z0-9_-]/g, '') + '_' + String(body.recordId).replace(/[^A-Za-z0-9_-]/g, '');
    if (body.beforePhotoBase64) {
      beforeId = saveClaimPhotoSmart(ss, body.beforePhotoBase64, prefix + '_SEBELUM', String(body.recordId) + '_SEBELUM');
    }
    if (body.afterPhotoBase64) {
      afterId = saveClaimPhotoSmart(ss, body.afterPhotoBase64, prefix + '_SELEPAS', String(body.recordId) + '_SELEPAS');
    }
    if (rIdx > 0) {
      const colBefore = RECORD_HEADERS.indexOf('Foto_Sebelum_ID') + 1;
      const colAfter = RECORD_HEADERS.indexOf('Foto_Selepas_ID') + 1;
      if (beforeId && colBefore > 0) shRecords.getRange(rIdx, colBefore).setValue(beforeId);
      if (afterId && colAfter > 0) shRecords.getRange(rIdx, colAfter).setValue(afterId);
    }
    const shClaims = ensureSheet(ss, SHEET_CLAIMS, CLAIM_HEADERS);
    const cLast = shClaims.getLastRow();
    if (cLast >= 2) {
      const recCol = shClaims.getRange(2, 2, cLast - 1, 1).getValues();
      const target = String(body.recordId).trim();
      for (let i = 0; i < recCol.length; i++) {
        if (String(recCol[i][0] || '').trim() === target) {
          if (beforeId) shClaims.getRange(i + 2, 12).setValue(driveFileUrl(beforeId));
          if (afterId) shClaims.getRange(i + 2, 13).setValue(driveFileUrl(afterId));
        }
      }
    }
    return {
      ok: true,
      action: 'uploadClaimPhotos',
      recordId: body.recordId,
      beforePhotoDriveId: beforeId,
      afterPhotoDriveId: afterId,
    };
  }

  if (action === 'upsertClaimEntry' && body.entry && body.entry.id) {
    const c = body.entry;
    const sh = ensureSheet(ss, SHEET_STANDALONE_CLAIMS, STANDALONE_CLAIM_HEADERS);
    const row = [
      String(c.id || ''),
      String(c.date || '').slice(0, 10),
      String(c.wilayah || 'WTGH1'),
      String(c.dmaId || '').toUpperCase(),
      String(c.zoneName || ''),
      String(c.serialNo || ''),
      String(c.damageText || ''),
      Array.isArray(c.claimItems) ? c.claimItems.join(',') : String(c.claimItems || ''),
      String(c.beforePhotoDriveId || ''),
      String(c.afterPhotoDriveId || ''),
      String(c.submittedBy || ''),
      String(c.createdAt || new Date().toISOString()),
    ];
    const idx = findRowIndexById(sh, c.id);
    const isNewClaim = idx < 0;
    if (idx > 0) sh.getRange(idx, 1, 1, STANDALONE_CLAIM_HEADERS.length).setValues([row]);
    else sh.appendRow(row);
    syncStandaloneClaimToSummarySheet(ss, c);

    // Auto-tolak stok alat ganti bagi komponen BQ yang dituntut (dilindungi Dedup_Key)
    autoDeductStockForItems(
      ss,
      c.id,
      'Tuntutan Claim',
      String(c.dmaId || '').toUpperCase() + (c.zoneName ? ' ' + c.zoneName : ''),
      c.claimItems,
      c.submittedBy || '-'
    );

    if (isNewClaim) {
      const itemsList = (Array.isArray(c.claimItems) ? c.claimItems : String(c.claimItems || '').split(/[;,]+/))
        .map((k) => (BQ_CATALOG_GS[String(k).trim()] ? BQ_CATALOG_GS[String(k).trim()].sheetName : ''))
        .filter(Boolean);
      hantarNotifikasiTelegram(
        '📋 <b>REKOD TUNTUTAN CLAIM BAHARU</b>\n'
        + '📍 <b>DMA / Zon:</b> ' + escapeTgHtml(String(c.dmaId || '').toUpperCase() + (c.zoneName ? ' ' + c.zoneName : '')) + ' (' + escapeTgHtml(c.wilayah || 'WTGH1') + ')\n'
        + '📟 <b>SN:</b> ' + escapeTgHtml(c.serialNo || '-') + '\n'
        + '🔧 <b>Komponen BQ:</b> ' + escapeTgHtml(itemsList.join(', ') || '-') + '\n'
        + '👤 <b>Oleh:</b> ' + escapeTgHtml(c.submittedBy || '-') + '\n'
        + '📅 <b>Tarikh:</b> ' + escapeTgHtml(String(c.date || '').slice(0, 10))
      );
    }
    return { ok: true, action: 'upsertClaimEntry', id: c.id };
  }

  if (action === 'deleteClaimEntry' && body.entryId) {
    const sh = ensureSheet(ss, SHEET_STANDALONE_CLAIMS, STANDALONE_CLAIM_HEADERS);
    const idx = findRowIndexById(sh, body.entryId);
    if (idx > 0) sh.deleteRow(idx);
    const shClaims = ensureSheet(ss, SHEET_CLAIMS, CLAIM_HEADERS);
    deleteClaimRowsForRecord(shClaims, body.entryId);
    deleteClaimPhotosFromSheet(ss, body.entryId);
    return { ok: true, action: 'deleteClaimEntry', entryId: body.entryId };
  }

  if (action === 'deleteAllClaims') {
    const shStandalone = ensureSheet(ss, SHEET_STANDALONE_CLAIMS, STANDALONE_CLAIM_HEADERS);
    if (shStandalone.getLastRow() > 1) shStandalone.deleteRows(2, shStandalone.getLastRow() - 1);
    const shClaims = ensureSheet(ss, SHEET_CLAIMS, CLAIM_HEADERS);
    if (shClaims.getLastRow() > 1) shClaims.deleteRows(2, shClaims.getLastRow() - 1);
    const shPhotos = ss.getSheetByName(SHEET_CLAIM_PHOTOS);
    if (shPhotos && shPhotos.getLastRow() > 1) shPhotos.deleteRows(2, shPhotos.getLastRow() - 1);
    // Kosongkan lajur claim pada RekodPengambilanKerosakan tanpa memadam rekod pembaikan
    const recLast = shRecords.getLastRow();
    const colStart = RECORD_HEADERS.indexOf('Claim_Items_BQ') + 1;
    if (recLast >= 2 && colStart > 0 && shRecords.getLastColumn() >= colStart) {
      const clearWidth = Math.min(4, shRecords.getLastColumn() - colStart + 1);
      shRecords.getRange(2, colStart, recLast - 1, clearWidth).clearContent();
    }
    return { ok: true, action: 'deleteAllClaims' };
  }

  if (action === 'uploadStandaloneClaimPhotos' && body.entryId) {
    const sh = ensureSheet(ss, SHEET_STANDALONE_CLAIMS, STANDALONE_CLAIM_HEADERS);
    const idx = findRowIndexById(sh, body.entryId);
    let beforeId = '';
    let afterId = '';
    const prefix = String(body.dmaId || 'DMA').replace(/[^A-Za-z0-9_-]/g, '') + '_' + String(body.entryId).replace(/[^A-Za-z0-9_-]/g, '');
    if (body.beforePhotoBase64) {
      beforeId = saveClaimPhotoSmart(ss, body.beforePhotoBase64, prefix + '_SEBELUM', String(body.entryId) + '_SEBELUM');
    }
    if (body.afterPhotoBase64) {
      afterId = saveClaimPhotoSmart(ss, body.afterPhotoBase64, prefix + '_SELEPAS', String(body.entryId) + '_SELEPAS');
    }
    if (idx > 0) {
      if (beforeId) sh.getRange(idx, 9).setValue(beforeId);
      if (afterId) sh.getRange(idx, 10).setValue(afterId);
    }
    const shClaims = ensureSheet(ss, SHEET_CLAIMS, CLAIM_HEADERS);
    const cLast = shClaims.getLastRow();
    if (cLast >= 2) {
      const recCol = shClaims.getRange(2, 2, cLast - 1, 1).getValues();
      const target = String(body.entryId).trim();
      for (let i = 0; i < recCol.length; i++) {
        if (String(recCol[i][0] || '').trim() === target) {
          if (beforeId) shClaims.getRange(i + 2, 12).setValue(driveFileUrl(beforeId));
          if (afterId) shClaims.getRange(i + 2, 13).setValue(driveFileUrl(afterId));
        }
      }
    }
    return {
      ok: true,
      action: 'uploadStandaloneClaimPhotos',
      entryId: body.entryId,
      beforePhotoDriveId: beforeId,
      afterPhotoDriveId: afterId,
    };
  }

  if (action === 'deleteRecord' && body.recordId) {
    const rIdx = findRowIndexById(shRecords, body.recordId);
    if (rIdx > 0) shRecords.deleteRow(rIdx);
    const shClaims = ensureSheet(ss, SHEET_CLAIMS, CLAIM_HEADERS);
    deleteClaimRowsForRecord(shClaims, body.recordId);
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

  if (action === 'saveAdminPin' && body.adminPin) {
    const savedPin = saveAdminPinSetting(ss, body.adminPin);
    return { ok: Boolean(savedPin), action: 'saveAdminPin' };
  }

  if (action === 'cleanupGpsNow') {
    const res = bersihDataGpsLuput(ss);
    return { ok: true, action: 'cleanupGpsNow', result: res };
  }

  if (action === 'adjustStock' && body.bqId) {
    const res = adjustStockItem(ss, {
      bqId: body.bqId,
      mode: body.mode || 'in',
      qty: body.qty,
      minQty: body.minQty,
      refNote: body.refNote || '',
      byUser: body.byUser || '',
      dedupKey: body.dedupKey || '',
    });
    if (!res.ok) return res;
    return {
      ok: true,
      action: 'adjustStock',
      result: res,
      stockItems: getStockItemsList(ss),
      stockLogs: getStockLogsList(ss, 100),
    };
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
