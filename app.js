(() => {
  'use strict';

  const STORAGE_KEY = 'loggertrack_my_state_v1';
  const SHEET_CFG_KEY = 'loggertrack_my_sheet_cfg_v1';
  const ADMIN_SESSION_KEY = 'loggertrack_my_admin_session_v1';
  const ADMIN_PIN_KEY = 'loggertrack_my_admin_pin_v1';
  const DEFAULT_ADMIN_PIN = '1234';

  const STATUS_META = {
    rosak: { label: 'Rosak / Gangguan', short: 'Rosak', badge: 'badge-rosak', dot: 'dot-red', color: '#dc2626', priority: 1 },
    diambil: { label: 'Diambil (Servis)', short: 'Diambil', badge: 'badge-diambil', dot: 'dot-red', color: '#dc2626', priority: 2 },
    pembaikan: { label: 'Dalam Pembaikan', short: 'Pembaikan', badge: 'badge-pembaikan', dot: 'dot-blue', color: '#0284c7', priority: 3 },
    pantau: { label: 'Berfungsi — Perlu Pemantauan', short: 'Pemantauan', badge: 'badge-pantau', dot: 'dot-ok', color: '#059669', priority: 3.5 },
    selesai_pantau: { label: 'Siap Dibaik Pulih (Dalam Pemantauan)', short: 'Siap (Pemantauan)', badge: 'badge-pantau', dot: 'dot-ok', color: '#059669', priority: 3.6 },
    normal: { label: 'Normal / Aktif', short: 'Normal', badge: 'badge-normal', dot: 'dot-ok', color: '#059669', priority: 4 },
    selesai: { label: 'Siap Dibaik Pulih', short: 'Siap Dibaik Pulih', badge: 'badge-selesai', dot: 'dot-selesai', color: '#2563eb', priority: 5 },
  };

  const RETRIEVAL_LABELS = {
    belum: 'Belum diambil',
    ya: 'Ya — Lengkap',
    sebahagian: 'Sebahagian (ada jurang)',
    gagal: 'Gagal diambil',
  };

  const VERIFIED_LABELS = {
    belum: 'Belum diuji',
    normal: 'Normal & Lengkap',
    pantau: 'Perlu Pemantauan',
    ralat: 'Ralat Masih Berlaku',
  };

  const UNIT_REMOVED_LABELS = {
    kekal: 'Kekal di tapak',
    diambil: 'Ditanggalkan untuk pembaikan',
    diganti: 'Diganti unit sementara',
  };

  const VIEW_META = {
    dashboard: { title: 'Papan Pemuka', subtitle: 'Ringkasan status terkini & keutamaan kerosakan data logger' },
    faults: { title: 'Rekod Kerosakan', subtitle: 'Urus kerosakan, pengambilan data semasa rosak & data setelah pembaikan' },
    loggers: { title: 'Senarai Data Logger', subtitle: 'Status terkini, carian, penapis dan lokasi setiap unit' },
    locations: { title: 'Lokasi & Peta Stesen', subtitle: 'Paparan Google Maps mengikut DMA ID & pautan navigasi ke tapak' },
    reports: { title: 'Laporan & Eksport Data', subtitle: 'Muat turun CSV/JSON, sandaran data dan cetakan laporan' },
  };

  function createDemoState() {
    return {
      isDemo: true,
      lastSaved: '2026-12-25T16:15:00+08:00',
      loggers: [
        {
          id: 'DMA-PJ01',
          name: 'Xilog+ — Stesen Sungai Klang',
          category: 'Xilog+',
          serialNo: 'CR1K-88412',
          status: 'rosak',
          location: {
            name: 'WTGH1',
            lat: '3.0147',
            lng: '101.6085',
            accessNotes: 'Pintu pagar berkunci sebelah pondok pam. Hubungi penyelia zon sebelum masuk.',
          },
          lastUpdated: '2026-12-25T10:20',
          records: [
            {
              id: 'REC-1001',
              createdAt: '2026-12-25T10:20',
              status: 'rosak',
              severity: 'Kritikal',
              faultDate: '2026-12-25T08:15',
              faultType: 'UPDATE NETWORK',
              faultDescription: 'Tiada penghantaran data ke pelayan sejak jam 08:15 pagi selepas ribut petir malam tadi. Perlu turun tapak untuk pengambilan data manual & semakan solar.',
              reportedBy: 'Ahmad Faizal',
              locationName: 'Jambatan Puchong Prima, Sg. Klang',
              lat: '3.0147',
              lng: '101.6085',
              retrieved: 'belum',
              retrievalDate: '',
              unitRemoved: 'kekal',
              loggerType: 'Xilog+',
              dmaId: 'DMA-PJ01',
              dataFormat: '',
              retrievalLat: '',
              retrievalLng: '',
              postDataVerified: 'belum',
              repairDate: '',
              repairedBy: '',
              repairAction: '',
              partsReplaced: '',
              postReadingValue: '',
              postInterval: '',
              repairNotes: '',
              faultPhotos: [],
              repairPhotos: [],
            },
          ],
        },
        {
          id: 'DMA-KL04',
          name: 'Xilog 4G — Stesen Sg. Gombak',
          category: 'Xilog 4G',
          serialNo: 'OTT-44109',
          status: 'diambil',
          location: {
            name: 'WTGH2',
            lat: '3.1684',
            lng: '101.7012',
            accessNotes: 'Akses melalui laluan pejalan kaki tepi jambatan. Parkir di bahu jalan bertanda.',
          },
          lastUpdated: '2026-12-24T15:40',
          records: [
            {
              id: 'REC-1002',
              createdAt: '2026-12-24T09:05',
              status: 'diambil',
              severity: 'Tinggi',
              faultDate: '2026-12-24T07:30',
              faultType: 'PRESSURE TRANDUCER 1 FAIL',
              faultDescription: 'Bacaan paras air melompat tidak munasabah (0.00m ke 9.99m berulang kali). Disyaki kelembapan masuk pada sambungan kabel transducer.',
              reportedBy: 'Nurul Huda',
              locationName: 'Stesen Jalan Tun Razak, Sg. Gombak',
              lat: '3.1684',
              lng: '101.7012',
              retrieved: 'ya',
              retrievalDate: '2026-12-24T14:30',
              unitRemoved: 'diganti',
              loggerType: 'Xilog 4G',
              dmaId: 'DMA-KL04',
              dataFormat: 'CSV',
              retrievalLat: '3.1684',
              retrievalLng: '101.7012',
              postDataVerified: 'belum',
              repairDate: '',
              repairedBy: '',
              repairAction: '',
              partsReplaced: '',
              postReadingValue: '',
              postInterval: '',
              repairNotes: '',
              faultPhotos: [],
              repairPhotos: [],
            },
          ],
        },
        {
          id: 'DMA-HL12',
          name: 'Cello — Stesen Bangi',
          category: 'Cello',
          serialNo: 'DVP-77301',
          status: 'pembaikan',
          location: {
            name: 'W.Selatan',
            lat: '2.9278',
            lng: '101.7783',
            accessNotes: 'Atas bumbung blok C. Kunci pintu bumbung di kaunter keselamatan.',
          },
          lastUpdated: '2026-12-23T17:10',
          records: [
            {
              id: 'REC-1003',
              createdAt: '2026-12-22T11:45',
              status: 'pembaikan',
              severity: 'Sederhana',
              faultDate: '2026-12-22T06:00',
              faultType: 'MAIN BATTERY DRAIN',
              faultDescription: 'Voltan bateri jatuh bawah 11.2V setiap waktu malam menyebabkan logger terpadam dan gagal merekod data hujan awal pagi.',
              reportedBy: 'Hafizuddin Rahman',
              locationName: 'Kompleks Kajian Cuaca, Bandar Baru Bangi',
              lat: '2.9278',
              lng: '101.7783',
              retrieved: 'sebahagian',
              retrievalDate: '2026-12-22T16:15',
              unitRemoved: 'diambil',
              loggerType: 'Cello',
              dmaId: 'DMA-HL12',
              dataFormat: 'DAT / TOA5',
              retrievalLat: '2.9278',
              retrievalLng: '101.7783',
              postDataVerified: 'belum',
              repairDate: '',
              repairedBy: 'Team Teknikal Pusat',
              repairAction: 'Tempahan bateri SLA 12V 9Ah terkini dan pembersihan panel solar sedang dijalankan.',
              partsReplaced: 'Bateri SLA 12V 9Ah (dalam proses)',
              postReadingValue: '',
              postInterval: '15 minit',
              repairNotes: 'Dijangka pasang semula selepas ujian beban 24 jam.',
              faultPhotos: [],
              repairPhotos: [],
            },
          ],
        },
        {
          id: 'DMA-SP07',
          name: 'i20 — Stesen Sg. Langat',
          category: 'i20',
          serialNo: 'YSI-61022',
          status: 'normal',
          location: {
            name: 'W.Selatan',
            lat: '2.8661',
            lng: '101.6789',
            accessNotes: 'Dalam kawasan berpagar stesen rawatan air. Daftar di pondok pengawal.',
          },
          lastUpdated: '2026-12-21T16:00',
          records: [
            {
              id: 'REC-1004',
              createdAt: '2026-12-18T10:00',
              status: 'selesai',
              severity: 'Tinggi',
              faultDate: '2026-12-18T08:40',
              faultType: 'SD CARD FAIL',
              faultDescription: 'Logger berhenti menulis fail log terkini kerana memori dalaman penuh 100%.',
              reportedBy: 'Siti Aisyah',
              locationName: 'Muka Sauk Bukit Tampoi, Sg. Langat',
              lat: '2.8661',
              lng: '101.6789',
              retrieved: 'ya',
              retrievalDate: '2026-12-18T13:20',
              unitRemoved: 'kekal',
              loggerType: 'i20',
              dmaId: 'DMA-SP07',
              dataFormat: 'XLSX',
              retrievalLat: '2.8661',
              retrievalLng: '101.6789',
              postDataVerified: 'normal',
              repairDate: '2026-12-18T15:30',
              repairedBy: 'Siti Aisyah',
              repairAction: 'Memformat memori dalaman, memasang kad SD industri terkini 32GB & mengaktifkan fungsi auto-overwrite.',
              partsReplaced: 'Kad SD Industri 32GB',
              postReadingValue: 'pH: 6.92 | DO: 5.8 mg/L | Kekeruhan: 14 NTU | Bateri: 12.8V',
              postInterval: '15 minit',
              repairNotes: 'Pemantauan 3 hari berturut-turut menunjukkan bacaan stabil tanpa ralat.',
              faultPhotos: [],
              repairPhotos: [],
            },
          ],
        },
        {
          id: 'DMA-SA13',
          name: 'Cello — Stesen Shah Alam',
          category: 'Cello',
          serialNo: 'HOB-99104',
          status: 'normal',
          location: {
            name: 'W.Barat',
            lat: '3.0819',
            lng: '101.5523',
            accessNotes: 'Tiang keluli bersebelahan laluan jogging tasik.',
          },
          lastUpdated: '2026-12-20T09:15',
          records: [],
        },
        {
          id: 'DMA-ML02',
          name: 'Xilog 4G — Loji Melaka',
          category: 'Xilog 4G',
          serialNo: 'CR3-22019',
          status: 'rosak',
          location: {
            name: 'W.Utara',
            lat: '2.2754',
            lng: '102.2886',
            accessNotes: 'Bilik suis utama tingkat bawah. Pakai PPE & sarung tangan penebat.',
          },
          lastUpdated: '2026-12-25T13:05',
          records: [
            {
              id: 'REC-1006',
              createdAt: '2026-12-25T13:05',
              status: 'rosak',
              severity: 'Tinggi',
              faultDate: '2026-12-25T11:20',
              faultType: 'LIQUID DAMAGE',
              faultDescription: 'Pintu enclosure terkopak akibat angin kencang dan kabel antena modem putus. Bacaan kuasa masih menyala.',
              reportedBy: 'Azlan Ismail',
              locationName: 'Loji Ayer Keroh, Melaka Tengah',
              lat: '2.2754',
              lng: '102.2886',
              retrieved: 'belum',
              retrievalDate: '',
              unitRemoved: 'kekal',
              loggerType: 'Xilog 4G',
              dmaId: 'DMA-ML02',
              dataFormat: '',
              retrievalLat: '',
              retrievalLng: '',
              postDataVerified: 'belum',
              repairDate: '',
              repairedBy: '',
              repairAction: '',
              partsReplaced: '',
              postReadingValue: '',
              postInterval: '',
              repairNotes: '',
              faultPhotos: [],
              repairPhotos: [],
            },
          ],
        },
      ],
    };
  }

  // State
  let sheetConfig = loadSheetConfig();
  let sheetSyncState = sheetConfig.url ? 'connected' : 'disconnected';
  let state = loadState();
  let currentView = 'dashboard';
  let loggerStatusFilter = 'all';
  let loggerViewMode = 'cards';
  let faultFilter = 'active';
  let selectedPinId = null;
  let mapViewMode = 'google';
  let currentTabIndex = 0;
  let pendingPhotos = { faultPhotos: [], repairPhotos: [] };
  let confirmCallback = null;
  let isAdminMode = sessionStorage.getItem(ADMIN_SESSION_KEY) === '1';

  const TAB_IDS = ['tab-retrieval', 'tab-fault'];

  // Utilities
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.loggers)) {
          normalizeLoggersDates(parsed.loggers);
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Gagal membaca localStorage:', e);
    }
    const demo = createDemoState();
    saveStateObj(demo);
    return demo;
  }

  function saveStateObj(obj) {
    obj.lastSaved = new Date().toISOString();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(obj));
      updateStorageIndicator(true);
      return true;
    } catch (e) {
      console.error('Storan penuh:', e);
      updateStorageIndicator(false);
      showToast('Storan pelayar penuh! Cuba padam sebahagian gambar atau eksport JSON.', 'error');
      return false;
    }
  }

  function saveState() {
    const ok = saveStateObj(state);
    updateLastSavedText();
    return ok;
  }

  function loadSheetConfig() {
    try {
      const raw = localStorage.getItem(SHEET_CFG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            url: String(parsed.url || '').trim(),
            token: String(parsed.token || ''),
            autoSync: parsed.autoSync !== false,
            lastSync: parsed.lastSync || '',
            sheetName: parsed.sheetName || '',
          };
        }
      }
    } catch (e) { /* ignore */ }
    return { url: '', token: '', autoSync: true, lastSync: '', sheetName: '' };
  }

  function saveSheetConfig() {
    try {
      localStorage.setItem(SHEET_CFG_KEY, JSON.stringify(sheetConfig));
    } catch (e) { /* ignore */ }
  }

  function stripPhotosForSheet(obj) {
    if (!obj) return obj;
    if (Array.isArray(obj.records)) {
      return {
        ...obj,
        records: obj.records.map((r) => ({ ...r, faultPhotos: [], repairPhotos: [] })),
      };
    }
    return { ...obj, faultPhotos: [], repairPhotos: [] };
  }

  function setSheetSyncUi(status, message) {
    sheetSyncState = status;
    const sidebarEl = document.getElementById('storageIndicator');
    const badgeEl = document.getElementById('sheetStatusBadge');
    const metaEl = document.getElementById('sheetLastSyncInfo');

    const map = {
      disconnected: { dot: 'dot-amber', badgeCls: 'badge-diambil', label: 'Belum Disambung', sideText: 'Data disimpan secara tempatan' },
      connected: { dot: 'dot-ok', badgeCls: 'badge-normal', label: 'Disambung', sideText: 'Google Sheets: Disambung' },
      syncing: { dot: 'dot-blue', badgeCls: 'badge-pembaikan', label: 'Menyegerak...', sideText: 'Menyegerak Google Sheets...' },
      error: { dot: 'dot-red', badgeCls: 'badge-rosak', label: 'Ralat Segerak', sideText: 'Google Sheets: Ralat sambungan' },
    };
    const m = map[status] || map.disconnected;
    if (sidebarEl) sidebarEl.innerHTML = `<span class="dot ${m.dot}"></span><span>${escapeHtml(m.sideText)}</span>`;
    if (badgeEl) {
      badgeEl.className = `badge ${m.badgeCls}`;
      badgeEl.innerHTML = `<span class="dot ${m.dot}"></span>${escapeHtml(m.label)}`;
    }
    if (metaEl && message) metaEl.textContent = message;
  }

  function renderSheetConfigInputs() {
    const urlEl = document.getElementById('sheetUrlInput');
    const tokEl = document.getElementById('sheetTokenInput');
    const autoEl = document.getElementById('sheetAutoSyncInput');
    if (urlEl && urlEl !== document.activeElement) urlEl.value = sheetConfig.url || '';
    if (tokEl && tokEl !== document.activeElement) tokEl.value = sheetConfig.token || '';
    if (autoEl) autoEl.checked = sheetConfig.autoSync !== false;

    if (!sheetConfig.url) {
      setSheetSyncUi('disconnected', 'Status: Data hanya disimpan secara tempatan pada peranti ini.');
    } else if (sheetSyncState === 'error') {
      setSheetSyncUi('error', 'Status: Ralat semasa menyambung ke Google Sheets. Semak URL/kebenaran Web App.');
    } else if (sheetSyncState === 'syncing') {
      setSheetSyncUi('syncing', 'Sedang menyegerak dengan Google Sheets...');
    } else {
      const sheetInfo = sheetConfig.sheetName ? ` (${sheetConfig.sheetName})` : '';
      const lastTxt = sheetConfig.lastSync ? formatDateTime(sheetConfig.lastSync) : '—';
      setSheetSyncUi('connected', `Disambung${sheetInfo} · Segerak terakhir: ${lastTxt}`);
    }
  }

  async function sheetPull(silent = false) {
    if (!sheetConfig.url) {
      if (!silent) showToast('Sila masukkan URL Web App Google Apps Script dahulu.', 'error');
      return false;
    }
    setSheetSyncUi('syncing', 'Sedang menarik data dari Google Sheets...');
    try {
      const sep = sheetConfig.url.includes('?') ? '&' : '?';
      const query = sheetConfig.token ? `${sep}token=${encodeURIComponent(sheetConfig.token)}` : '';
      const res = await fetch(`${sheetConfig.url}${query}`, { method: 'GET' });
      const data = await res.json();
      if (!data || !data.ok) throw new Error(data?.error || 'Respons Google Sheets tidak sah.');

      sheetConfig.sheetName = data.sheetName || '';
      sheetConfig.lastSync = new Date().toISOString();
      saveSheetConfig();

      if (Array.isArray(data.loggers) && (data.loggers.length > 0 || !silent)) {
        normalizeLoggersDates(data.loggers);
        state = { isDemo: false, lastSaved: sheetConfig.lastSync, loggers: data.loggers };
        saveState();
        renderAll();
      }
      setSheetSyncUi('connected', `Disambung${sheetConfig.sheetName ? ` (${sheetConfig.sheetName})` : ''} · Segerak terakhir: ${formatDateTime(sheetConfig.lastSync)}`);
      if (!silent) showToast(`Berjaya tarik ${data.loggers.length} rekod data logger dari Google Sheets!`, 'success');
      return true;
    } catch (err) {
      setSheetSyncUi('error', `Ralat sambungan: ${err.message}`);
      if (!silent) showToast(`Gagal tarik dari Google Sheets: ${err.message}`, 'error');
      return false;
    }
  }

  async function sheetPost(payload, silent = true) {
    if (!sheetConfig.url) return false;
    setSheetSyncUi('syncing', 'Menghantar perubahan ke Google Sheets...');
    try {
      const body = { ...payload, token: sheetConfig.token || '' };
      const res = await fetch(sheetConfig.url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!data || !data.ok) throw new Error(data?.error || 'Gagal mengemaskini Google Sheets.');
      sheetConfig.lastSync = new Date().toISOString();
      saveSheetConfig();
      setSheetSyncUi('connected', `Disambung${sheetConfig.sheetName ? ` (${sheetConfig.sheetName})` : ''} · Segerak terakhir: ${formatDateTime(sheetConfig.lastSync)}`);
      return true;
    } catch (err) {
      setSheetSyncUi('error', `Ralat hantar ke Sheet: ${err.message} (data kekal selamat di peranti)`);
      if (!silent) showToast(`Gagal hantar ke Google Sheets: ${err.message}`, 'error');
      else showToast('Data disimpan di peranti, tetapi gagal segerak ke Google Sheets.', 'error');
      return false;
    }
  }

  function autoPushSheet(payload) {
    if (sheetConfig.url && sheetConfig.autoSync !== false) {
      sheetPost(payload, true);
    }
  }

  function updateStorageIndicator(ok) {
    if (sheetConfig?.url) return;
    const el = document.getElementById('storageIndicator');
    if (!el) return;
    el.innerHTML = ok
      ? '<span class="dot dot-ok"></span><span>Data disimpan secara tempatan</span>'
      : '<span class="dot dot-red"></span><span>Storan tempatan hampir penuh</span>';
  }

  function updateLastSavedText() {
    const el = document.getElementById('lastSyncText');
    if (!el) return;
    el.textContent = 'Kemaskini terakhir: ' + formatDateTime(state.lastSaved);
  }

  function escapeHtml(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function nowLocalInput() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function toLocalInputValue(val) {
    if (!val) return '';
    const str = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(str)) return str;
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(str)) {
      return str.replace(' ', 'T').slice(0, 16);
    }
    const d = new Date(str);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function normalizeLoggersDates(loggers) {
    if (!Array.isArray(loggers)) return;
    loggers.forEach((l) => {
      if (!l || !Array.isArray(l.records)) return;
      l.records.forEach((r) => {
        if (!r) return;
        if (r.retrievalDate) {
          const norm = toLocalInputValue(r.retrievalDate);
          if (norm) r.retrievalDate = norm;
        }
        if (r.faultDate) {
          const norm = toLocalInputValue(r.faultDate);
          if (norm) r.faultDate = norm;
        }
        if (r.repairDate) {
          const norm = toLocalInputValue(r.repairDate);
          if (norm) r.repairDate = norm;
        }
      });
    });
  }

  function getActiveFaultRecord(logger) {
    if (!logger || !Array.isArray(logger.records)) return null;
    const active = logger.records.filter((r) =>
      r &&
      r.status !== 'selesai' &&
      r.status !== 'selesai_pantau' &&
      r.postDataVerified !== 'normal'
    );
    if (!active.length) return null;
    active.sort((a, b) => String(b.retrievalDate || b.faultDate || b.createdAt).localeCompare(String(a.retrievalDate || a.faultDate || a.createdAt)));
    return active[0];
  }

  function formatDateTime(val) {
    if (!val) return '—';
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return val;
    return d.toLocaleString('ms-MY', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  function formatDurationMs(ms) {
    if (!Number.isFinite(ms) || ms < 0) return '—';
    const totalMin = Math.floor(ms / 60000);
    if (totalMin < 1) return 'Kurang 1 minit';
    if (totalMin < 60) return `${totalMin} minit`;
    const totalHours = Math.floor(totalMin / 60);
    const remMin = totalMin % 60;
    if (totalHours < 24) {
      return remMin ? `${totalHours} jam ${remMin} minit` : `${totalHours} jam`;
    }
    const days = Math.floor(totalHours / 24);
    const remHours = totalHours % 24;
    return remHours ? `${days} hari ${remHours} jam` : `${days} hari`;
  }

  function calcRepairDuration(rec) {
    const startStr = rec.retrievalDate;
    if (!startStr) return { ms: null, label: 'Tiada tarikh pengambilan', shortLabel: '—', done: false };
    const start = new Date(startStr).getTime();
    if (Number.isNaN(start)) return { ms: null, label: '—', shortLabel: '—', done: false };
    const isDone = rec.status === 'selesai' || rec.status === 'selesai_pantau' || rec.postDataVerified === 'normal';
    const endStr = isDone ? (rec.repairDate || rec.lastUpdated || new Date().toISOString()) : new Date().toISOString();
    const end = new Date(endStr).getTime();
    if (Number.isNaN(end) || end < start) return { ms: 0, label: '—', shortLabel: '—', done: isDone };
    const ms = end - start;
    const text = formatDurationMs(ms);
    return {
      ms,
      done: isDone,
      label: isDone ? text : `${text} (sedang berjalan)`,
      shortLabel: text,
    };
  }

  function getLatestCompletedRepair(logger) {
    const completed = (logger.records || []).filter((r) => r.status === 'selesai' || r.postDataVerified === 'normal');
    if (!completed.length) return null;
    completed.sort((a, b) => String(b.repairDate || b.createdAt).localeCompare(String(a.repairDate || a.createdAt)));
    return completed[0];
  }

  function loggerDisplayStatus(logger) {
    if (logger.status === 'normal' && getLatestCompletedRepair(logger)) {
      return 'selesai';
    }
    return logger.status;
  }

  function updateRetrievalMapPreview() {
    const wrap = document.getElementById('fRetrievalMapWrap');
    const box = document.getElementById('fRetrievalMapPreview');
    const linkWrap = document.getElementById('fRetrievalMapLinkWrap');
    if (!wrap || !box) return;
    const lat = document.getElementById('fRetrievalLat')?.value.trim() || '';
    const lng = document.getElementById('fRetrievalLng')?.value.trim() || '';
    const embed = mapsEmbedUrl(lat, lng, 16);
    if (!embed) {
      wrap.hidden = true;
      box.dataset.src = '';
      box.innerHTML = '';
      if (linkWrap) linkWrap.innerHTML = '';
      return;
    }
    const gUrl = mapsUrl(lat, lng, '');
    wrap.hidden = false;
    if (box.dataset.src !== embed) {
      box.dataset.src = embed;
      box.innerHTML = `<iframe class="gmap-iframe" src="${embed}" loading="lazy" allowfullscreen referrerpolicy="no-referrer-when-downgrade" title="Pratonton Google Maps — Pengambilan Data"></iframe>`;
    }
    if (linkWrap) {
      linkWrap.innerHTML = gUrl ? `✓ LOKASI LOGGER direkodkan · <a href="${gUrl}" target="_blank" rel="noopener">Buka Google Maps ↗</a>` : '';
    }
  }

  function updateRepairDurationPreview() {
    const previewEl = document.getElementById('fRepairDurationPreview');
    const bannerEl = document.getElementById('fRepairDurationBanner');
    const badgeEl = document.getElementById('fRepairReadyBadge');
    if (!previewEl || !bannerEl || !badgeEl) return;
    const fakeRec = {
      retrievalDate: document.getElementById('fRetrievalDate')?.value || '',
      faultDate: document.getElementById('fFaultDate')?.value || '',
      repairDate: document.getElementById('fRepairDate')?.value || '',
      postDataVerified: document.getElementById('fPostVerified')?.value || 'belum',
      status: document.getElementById('fRecordStatus')?.value || 'diambil',
    };
    const isDone = fakeRec.postDataVerified === 'normal' || fakeRec.status === 'selesai';
    const isPantau = !isDone && (fakeRec.postDataVerified === 'pantau' || fakeRec.status === 'pantau' || fakeRec.status === 'selesai_pantau');
    const dur = calcRepairDuration(fakeRec);
    previewEl.textContent = dur.label;
    bannerEl.classList.toggle('is-done', isDone);
    bannerEl.classList.toggle('is-pantau', isPantau);
    if (isDone) {
      badgeEl.className = 'badge badge-selesai';
      badgeEl.innerHTML = '<span class="dot dot-selesai"></span>✓ Siap Dibaik Pulih';
    } else if (isPantau) {
      badgeEl.className = 'badge badge-pantau';
      badgeEl.innerHTML = fakeRec.status === 'selesai_pantau'
        ? '<span class="dot dot-ok"></span>✓ Siap Dibaik Pulih (Dalam Pemantauan)'
        : '<span class="dot dot-ok"></span>Berfungsi — Perlu Pemantauan';
    } else {
      badgeEl.className = 'badge badge-diambil';
      badgeEl.innerHTML = '<span class="dot dot-red"></span>Belum Siap Dibaik Pulih';
    }
  }

  function formatDate(val) {
    if (!val) return '—';
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return val;
    return d.toLocaleDateString('ms-MY', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }

  function mapsUrl(lat, lng, fallbackQuery) {
    const la = parseFloat(lat);
    const ln = parseFloat(lng);
    if (!Number.isNaN(la) && !Number.isNaN(ln)) {
      return `https://www.google.com/maps?q=${encodeURIComponent(`${la},${ln}`)}`;
    }
    if (fallbackQuery) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fallbackQuery)}`;
    }
    return '';
  }

  function mapsEmbedUrl(lat, lng, zoom = 15) {
    const la = parseFloat(lat);
    const ln = parseFloat(lng);
    if (Number.isNaN(la) || Number.isNaN(ln)) return '';
    return `https://maps.google.com/maps?q=${encodeURIComponent(`${la},${ln}`)}&z=${zoom}&output=embed`;
  }

  function statusBadge(status) {
    const m = STATUS_META[status] || STATUS_META.normal;
    return `<span class="badge ${m.badge}"><span class="dot ${m.dot}"></span>${escapeHtml(m.label)}</span>`;
  }

  function severityChip(sev) {
    const cls = `chip-${String(sev || 'sederhana').toLowerCase()}`;
    return `<span class="chip ${cls}">${escapeHtml(sev || 'Sederhana')}</span>`;
  }

  function getAllFaultRecords() {
    const list = [];
    state.loggers.forEach((logger) => {
      (logger.records || []).forEach((rec) => {
        list.push({ logger, rec });
      });
    });
    list.sort((a, b) => {
      const pa = a.rec.status === 'selesai' ? 99 : (STATUS_META[a.rec.status]?.priority || 5);
      const pb = b.rec.status === 'selesai' ? 99 : (STATUS_META[b.rec.status]?.priority || 5);
      if (pa !== pb) return pa - pb;
      return String(b.rec.faultDate || b.rec.createdAt).localeCompare(String(a.rec.faultDate || a.rec.createdAt));
    });
    return list;
  }

  function syncLoggerStatus(logger) {
    const activeRecords = (logger.records || []).filter((r) => r.status !== 'selesai');
    if (activeRecords.length === 0) {
      logger.status = 'normal';
    } else {
      activeRecords.sort((a, b) => (STATUS_META[a.status]?.priority || 9) - (STATUS_META[b.status]?.priority || 9));
      logger.status = activeRecords[0].status;
    }
    logger.lastUpdated = nowLocalInput();
  }

  function showToast(msg, type = 'default') {
    const container = document.getElementById('toastContainer');
    const el = document.createElement('div');
    el.className = `toast ${type !== 'default' ? `toast-${type}` : ''}`;
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(6px)';
      el.style.transition = 'all 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 3200);
  }

  function openConfirm(title, message, onConfirm) {
    document.getElementById('confirmTitle').textContent = title;
    document.getElementById('confirmMessage').textContent = message;
    confirmCallback = onConfirm;
    showModal('confirmModal');
  }

  function showModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.hidden = false;
    el.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function hideModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.hidden = true;
    el.setAttribute('aria-hidden', 'true');
    const anyOpen = document.querySelector('.modal-backdrop:not([hidden])');
    if (!anyOpen) document.body.style.overflow = '';
  }

  function getAdminPin() {
    try {
      const saved = localStorage.getItem(ADMIN_PIN_KEY);
      if (saved && saved.trim().length >= 4) return saved.trim();
    } catch (e) { /* ignore */ }
    return DEFAULT_ADMIN_PIN;
  }

  function setAdminMode(enabled) {
    isAdminMode = Boolean(enabled);
    try {
      if (isAdminMode) sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
      else sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch (e) { /* ignore */ }
    applyRoleUi();
  }

  function applyRoleUi() {
    document.body.classList.toggle('is-admin', isAdminMode);

    const sidebarBtn = document.getElementById('btnRoleSwitchSidebar');
    if (sidebarBtn) {
      sidebarBtn.innerHTML = isAdminMode
        ? '<span class="role-icon" aria-hidden="true">🛡️</span><span class="role-text">Mod Admin (Aktif)</span>'
        : '<span class="role-icon" aria-hidden="true">🔒</span><span class="role-text">Mod Juruteknik</span>';
    }

    const topBtn = document.getElementById('btnRoleSwitchTop');
    if (topBtn) {
      topBtn.innerHTML = isAdminMode
        ? '<span class="role-icon" aria-hidden="true">🛡️</span><span class="hide-xs role-text">Admin</span>'
        : '<span class="role-icon" aria-hidden="true">🔒</span><span class="hide-xs role-text">Juruteknik</span>';
    }

    if (!isAdminMode && currentView === 'reports') {
      switchView('dashboard');
    }
  }

  function openAdminRoleModal() {
    const loginForm = document.getElementById('adminLoginForm');
    const activePanel = document.getElementById('adminActivePanel');
    const titleEl = document.getElementById('adminRoleModalTitle');
    const subEl = document.getElementById('adminRoleModalSub');
    if (!loginForm || !activePanel) return;

    loginForm.reset();
    document.getElementById('adminChangePinForm')?.reset();

    if (isAdminMode) {
      loginForm.hidden = true;
      activePanel.hidden = false;
      if (titleEl) titleEl.textContent = 'Mod Admin Aktif';
      if (subEl) subEl.textContent = 'Tukar kembali ke Mod Juruteknik atau kemaskini PIN Admin';
    } else {
      loginForm.hidden = false;
      activePanel.hidden = true;
      if (titleEl) titleEl.textContent = 'Log Masuk Mod Admin';
      if (subEl) subEl.textContent = 'Juruteknik (Non-Admin) tidak mempunyai akses ke Laporan & Data';
    }
    showModal('adminRoleModal');
    if (!isAdminMode) {
      setTimeout(() => document.getElementById('adminPinInput')?.focus(), 50);
    }
  }

  function switchView(viewName) {
    if (!VIEW_META[viewName]) return;
    if (viewName === 'reports' && !isAdminMode) {
      showToast('Akses Laporan & Data hanya dibenarkan untuk Mod Admin.', 'error');
      return;
    }
    currentView = viewName;
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    document.getElementById(`view-${viewName}`).classList.add('active');

    document.querySelectorAll('.nav-item, .bottom-nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });

    document.getElementById('pageTitle').textContent = VIEW_META[viewName].title;
    document.getElementById('pageSubtitle').textContent = VIEW_META[viewName].subtitle;

    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function buildStepperHtml(rec) {
    const retrievalOk = rec.retrieved === 'ya' || rec.retrieved === 'sebahagian' || rec.retrieved === 'gagal';
    const repairOk = rec.status === 'selesai' || rec.postDataVerified === 'normal';
    const isPantau = !repairOk && (rec.status === 'pantau' || rec.status === 'selesai_pantau' || rec.postDataVerified === 'pantau');

    const s1 = retrievalOk ? 'done' : 'active-amber';
    const s2 = repairOk ? 'done-blue' : (isPantau ? 'done' : (retrievalOk ? 'active-red' : ''));

    return `
      <div class="stepper">
        <span class="step-pill ${s1}">${retrievalOk ? '✓' : '1'} Pengambilan Data</span>
        <span class="step-sep">›</span>
        <span class="step-pill ${s2}">${repairOk ? '✓ Siap Dibaik Pulih' : (rec.status === 'selesai_pantau' ? '✓ Siap (Pemantauan)' : (isPantau ? '● Perlu Pemantauan' : (retrievalOk ? '● Kerosakan & Pembaikan' : '2 Kerosakan & Pembaikan')))}</span>
      </div>
    `;
  }

  // Rendering
  function renderAll() {
    document.getElementById('demoBanner').hidden = !state.isDemo;
    updateLastSavedText();

    const activeFaultCount = getAllFaultRecords().filter((x) => x.rec.status !== 'selesai').length;
    const badge = document.getElementById('navFaultBadge');
    badge.textContent = activeFaultCount;
    badge.classList.toggle('zero', activeFaultCount === 0);

    if (currentView === 'dashboard') renderDashboard();
    if (currentView === 'faults') renderFaults();
    if (currentView === 'loggers') renderLoggers();
    if (currentView === 'locations') renderLocations();
    if (currentView === 'reports' && isAdminMode) renderReports();
  }

  function renderDashboard() {
    renderSheetConfigInputs();
    const total = state.loggers.length;
    const counts = { rosak: 0, diambil: 0, pembaikan: 0, pantau: 0, normal: 0 };
    state.loggers.forEach((l) => {
      const k = l.status === 'selesai_pantau' ? 'pantau' : l.status;
      counts[k] = (counts[k] || 0) + 1;
    });
    const allFaults = getAllFaultRecords();
    const needsRetrieval = allFaults.filter((x) => x.rec.status !== 'selesai' && x.rec.retrieved === 'belum').length;
    const needsRepair = allFaults.filter((x) => x.rec.status !== 'selesai' && x.rec.retrieved !== 'belum').length;

    const completedList = allFaults.filter((x) => x.rec.status === 'selesai');
    const validDurs = completedList.map((x) => calcRepairDuration(x.rec).ms).filter((m) => Number.isFinite(m) && m > 0);
    const avgMs = validDurs.length ? validDurs.reduce((a, b) => a + b, 0) / validDurs.length : null;
    const avgSub = avgMs ? `Purata: ${formatDurationMs(avgMs)}` : `${completedList.length} siap dibaik pulih`;

    document.getElementById('dashboardKpis').innerHTML = `
      <div class="kpi-card kpi-alert" data-kpi-action="rosak">
        <div>
          <div class="kpi-label">Kerosakan Aktif (Rosak)</div>
          <div class="kpi-value" style="color: var(--red);">${counts.rosak}</div>
          <div class="kpi-sub">${needsRetrieval} belum ambil data</div>
        </div>
        <div class="kpi-icon icon-red">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/><path d="M12 9v4m0 4h.01"/></svg>
        </div>
      </div>

      <div class="kpi-card" data-kpi-action="servis">
        <div>
          <div class="kpi-label">Diambil / Pembaikan</div>
          <div class="kpi-value" style="color: var(--red);">${counts.diambil + counts.pembaikan}</div>
          <div class="kpi-sub">${needsRepair} tunggu pengesahan</div>
        </div>
        <div class="kpi-icon icon-red">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76Z"/></svg>
        </div>
      </div>

      <div class="kpi-card" data-kpi-action="normal">
        <div>
          <div class="kpi-label">Beroperasi Normal</div>
          <div class="kpi-value" style="color: var(--green);">${counts.normal + counts.pantau}</div>
          <div class="kpi-sub">${counts.pantau ? `${counts.pantau} dalam pemantauan · ` : ''}${total ? Math.round(((counts.normal + counts.pantau) / total) * 100) : 0}% aktif</div>
        </div>
        <div class="kpi-icon icon-green">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
        </div>
      </div>

      <div class="kpi-card" data-kpi-action="all">
        <div>
          <div class="kpi-label">Jumlah Data Logger</div>
          <div class="kpi-value">${total}</div>
          <div class="kpi-sub">${completedList.length} siap dibaik pulih · ${avgSub}</div>
        </div>
        <div class="kpi-icon icon-slate">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 11h8M8 15h4"/></svg>
        </div>
      </div>
    `;

    document.querySelectorAll('.kpi-card').forEach((card) => {
      card.addEventListener('click', () => {
        const act = card.dataset.kpiAction;
        if (act === 'rosak') {
          faultFilter = 'active';
          switchView('faults');
        } else if (act === 'servis') {
          faultFilter = 'needs-repair';
          switchView('faults');
        } else if (act === 'normal') {
          loggerStatusFilter = 'normal';
          switchView('loggers');
        } else {
          loggerStatusFilter = 'all';
          switchView('loggers');
        }
      });
    });

    // Priority Fault Queue
    const activeFaults = allFaults.filter((x) => x.rec.status !== 'selesai');
    const pList = document.getElementById('dashboardPriorityList');
    if (activeFaults.length === 0) {
      pList.innerHTML = `
        <div class="empty-state">
          <strong>Semua data logger beroperasi normal 🎉</strong>
          <span>Tiada rekod kerosakan aktif buat masa ini.</span>
        </div>
      `;
    } else {
      pList.innerHTML = activeFaults.slice(0, 5).map(({ logger, rec }) => {
        const mapLink = mapsUrl(rec.lat || logger.location.lat, rec.lng || logger.location.lng, rec.locationName || logger.location.name);
        const nextBtnLabel = rec.retrieved === 'belum' ? '1. Rekod Pengambilan' : '2. Kerosakan & Pembaikan';
        const nextTab = rec.retrieved === 'belum' ? 0 : 1;
        return `
          <div class="priority-item status-${escapeHtml(rec.status)}">
            <div class="priority-top">
              <div>
                <div class="priority-title">
                  <span class="logger-code">${escapeHtml(logger.id)}</span>
                  ${escapeHtml(rec.faultType)}
                </div>
                <div class="priority-meta">
                  <span>📍 ${escapeHtml(rec.locationName || logger.location.name)}</span>
                  <span>🕒 ${formatDateTime(rec.faultDate)}</span>
                  ${mapLink ? `<a href="${mapLink}" target="_blank" rel="noopener">Buka Peta ↗</a>` : ''}
                </div>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                ${severityChip(rec.severity)}
                ${statusBadge(rec.status)}
              </div>
            </div>
            <p class="priority-desc">${escapeHtml(rec.faultDescription)}</p>
            <div class="priority-bottom">
              ${buildStepperHtml(rec)}
              <div class="btn-row">
                <button class="btn btn-xs btn-secondary" data-view-logger="${escapeHtml(logger.id)}" type="button">Butiran</button>
                <button class="btn btn-xs btn-primary" data-edit-fault="${escapeHtml(rec.id)}" data-logger-id="${escapeHtml(logger.id)}" data-open-tab="${nextTab}" type="button">${nextBtnLabel}</button>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    // Donut Chart
    renderStatusDonut(counts, total);

    // Location Summary
    const groups = groupLoggersByDistrict();
    const locWrap = document.getElementById('dashboardLocations');
    if (groups.length === 0) {
      locWrap.innerHTML = '<div class="empty-state"><strong>Belum ada lokasi berdaftar</strong></div>';
    } else {
      locWrap.innerHTML = groups.map((g) => {
        const rosak = g.items.filter((i) => i.status === 'rosak').length;
        const servis = g.items.filter((i) => i.status === 'diambil' || i.status === 'pembaikan').length;
        const ok = g.items.filter((i) => i.status === 'normal').length;
        return `
          <div class="loc-summary-card" data-filter-district="${escapeHtml(g.district)}">
            <div class="loc-summary-name">📍 ${escapeHtml(g.district)}</div>
            <div class="loc-summary-count">${g.items.length} data logger</div>
            <div class="loc-mini-badges">
              ${rosak ? `<span class="badge badge-rosak">${rosak} Rosak</span>` : ''}
              ${servis ? `<span class="badge badge-diambil">${servis} Servis</span>` : ''}
              ${ok ? `<span class="badge badge-normal">${ok} Normal</span>` : ''}
            </div>
          </div>
        `;
      }).join('');
      locWrap.querySelectorAll('[data-filter-district]').forEach((el) => {
        el.addEventListener('click', () => {
          document.getElementById('loggerSearch').value = el.dataset.filterDistrict;
          loggerStatusFilter = 'all';
          switchView('loggers');
        });
      });
    }

    // Activity Feed
    const acts = allFaults.slice(0, 6);
    const actEl = document.getElementById('dashboardActivity');
    if (acts.length === 0) {
      actEl.innerHTML = '<div class="empty-state"><span>Tiada aktiviti lagi.</span></div>';
    } else {
      actEl.innerHTML = acts.map(({ logger, rec }) => {
        const color = STATUS_META[rec.status]?.color || '#64748b';
        let detail = `Kerosakan direkod: ${rec.faultType}`;
        if (rec.status === 'selesai') detail = `Selesai pembaikan & disahkan (${VERIFIED_LABELS[rec.postDataVerified] || ''})`;
        else if (rec.retrieved !== 'belum') detail = `Data diambil (${RETRIEVAL_LABELS[rec.retrieved]})`;
        return `
          <div class="activity-item">
            <span class="activity-dot" style="background:${color};"></span>
            <div>
              <div class="activity-title">${escapeHtml(logger.id)} — ${escapeHtml(logger.location.name)}</div>
              <div class="activity-sub">${escapeHtml(detail)}</div>
              <div class="activity-sub">${formatDateTime(rec.repairDate || rec.retrievalDate || rec.faultDate)}</div>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  function renderStatusDonut(counts, total) {
    const segments = [
      { key: 'rosak', label: 'Rosak / Gangguan', val: counts.rosak, color: '#dc2626' },
      { key: 'diambil', label: 'Diambil (Servis)', val: counts.diambil, color: '#dc2626' },
      { key: 'pembaikan', label: 'Dalam Pembaikan', val: counts.pembaikan, color: '#0284c7' },
      { key: 'pantau', label: 'Perlu Pemantauan', val: counts.pantau || 0, color: '#059669' },
      { key: 'normal', label: 'Normal / Aktif', val: counts.normal, color: '#10b981' },
    ];
    const r = 64;
    const c = 2 * Math.PI * r;
    let offset = 0;

    const arcs = total === 0
      ? `<circle cx="90" cy="90" r="${r}" fill="none" stroke="#e2e8f0" stroke-width="22" />`
      : segments.map((s) => {
          if (!s.val) return '';
          const len = (s.val / total) * c;
          const html = `<circle cx="90" cy="90" r="${r}" fill="none" stroke="${s.color}" stroke-width="22" stroke-dasharray="${len} ${c - len}" stroke-dashoffset="${-offset}" transform="rotate(-90 90 90)" />`;
          offset += len;
          return html;
        }).join('');

    document.getElementById('statusChartWrap').innerHTML = `
      <svg class="donut-svg" viewBox="0 0 180 180" role="img" aria-label="Carta status data logger">
        <circle cx="90" cy="90" r="${r}" fill="none" stroke="#f1f5f9" stroke-width="22" />
        ${arcs}
        <text x="90" y="84" text-anchor="middle" font-size="28" font-weight="800" fill="#0f172a">${total}</text>
        <text x="90" y="105" text-anchor="middle" font-size="11.5" font-weight="600" fill="#64748b">UNIT LOGGER</text>
      </svg>
      <div class="donut-legend">
        ${segments.map((s) => `
          <div class="legend-row">
            <span class="legend-left"><span class="dot" style="background:${s.color};"></span>${escapeHtml(s.label)}</span>
            <span class="legend-val">${s.val} (${total ? Math.round((s.val / total) * 100) : 0}%)</span>
          </div>
        `).join('')}
      </div>
    `;
  }

  function renderFaults() {
    document.querySelectorAll('#faultFilterPills .pill').forEach((p) => {
      p.classList.toggle('active', p.dataset.faultFilter === faultFilter);
    });

    const query = (document.getElementById('faultSearch').value || '').trim().toLowerCase();
    let list = getAllFaultRecords();

    if (faultFilter === 'active') list = list.filter((x) => x.rec.status !== 'selesai');
    if (faultFilter === 'needs-retrieval') list = list.filter((x) => x.rec.status !== 'selesai' && x.rec.retrieved === 'belum');
    if (faultFilter === 'needs-repair') list = list.filter((x) => x.rec.status !== 'selesai' && x.rec.retrieved !== 'belum');
    if (faultFilter === 'selesai') list = list.filter((x) => x.rec.status === 'selesai');

    if (query) {
      list = list.filter(({ logger, rec }) =>
        [
          logger.id, logger.category, logger.location.name,
          rec.locationName, rec.faultType, rec.faultDescription,
          rec.dmaId, rec.loggerUnitId, logger.serialNo, rec.loggerType, rec.reportedBy, rec.repairedBy,
        ].join(' ').toLowerCase().includes(query)
      );
    }

    const wrap = document.getElementById('faultsList');
    if (list.length === 0) {
      wrap.innerHTML = `
        <div class="card" style="grid-column: 1 / -1;">
          <div class="empty-state">
            <strong>Tiada rekod kerosakan ditemui</strong>
            <span>Cuba tukar penapis atau tambah rekod kerosakan terkini.</span>
            <div style="margin-top:12px;">
              <button class="btn btn-danger btn-sm" id="btnEmptyAddFault" type="button">+ Rekod Kerosakan Terkini</button>
            </div>
          </div>
        </div>
      `;
      document.getElementById('btnEmptyAddFault')?.addEventListener('click', () => openFaultModal());
      return;
    }

    wrap.innerHTML = list.map(({ logger, rec }) => {
      const mapLink = mapsUrl(rec.lat || logger.location.lat, rec.lng || logger.location.lng, rec.locationName || logger.location.name);
      const rOk = rec.retrieved !== 'belum';
      const pOk = rec.postDataVerified === 'normal' || rec.status === 'selesai';
      const totalPhotos = (rec.faultPhotos?.length || 0) + (rec.repairPhotos?.length || 0);
      const rMapLink = mapsUrl(rec.retrievalLat, rec.retrievalLng, rec.locationName || logger.location.name);

      return `
        <article class="fault-card status-${escapeHtml(rec.status)}">
          <div class="fault-card-header">
            <div>
              <div class="fault-id-line">
                <span class="logger-code">${escapeHtml(logger.id)}</span>
                ${severityChip(rec.severity)}
                ${statusBadge(rec.status)}
              </div>
              <h3 style="margin:6px 0 2px;font-size:15px;">${escapeHtml(rec.faultType)}</h3>
              <div class="priority-meta">
                <span>📍 ${escapeHtml(rec.locationName || logger.location.name)}</span>
                <span>🕒 ${formatDateTime(rec.faultDate)}</span>
                ${mapLink ? `<a href="${mapLink}" target="_blank" rel="noopener">Peta ↗</a>` : ''}
              </div>
            </div>
          </div>

          ${buildStepperHtml(rec)}

          <p class="priority-desc">${escapeHtml(rec.faultDescription)}</p>

          <div class="phase-grid">
            <div class="phase-box ${rOk ? 'phase-ok' : 'phase-warn'}">
              <div class="phase-box-title">
                <span>1. Pengambilan Data</span>
                <span>${rOk ? '✓' : '!'}</span>
              </div>
              <p><strong>Status:</strong> ${escapeHtml(RETRIEVAL_LABELS[rec.retrieved] || 'Belum diambil')}</p>
              ${rec.retrievalDate ? `<p><strong>Tarikh:</strong> ${formatDateTime(rec.retrievalDate)}</p>` : ''}
              ${rec.loggerType ? `<p><strong>Jenis Logger:</strong> <span class="chip chip-info">${escapeHtml(rec.loggerType)}</span></p>` : ''}
              ${rec.dmaId ? `<p><strong>DMA ID:</strong> <code>${escapeHtml(rec.dmaId)}</code></p>` : ''}
              ${rec.loggerUnitId || logger.serialNo ? `<p><strong>LOGGER ID:</strong> <code>${escapeHtml(rec.loggerUnitId || logger.serialNo)}</code></p>` : ''}
              ${rec.dataFormat ? `<p><strong>Format:</strong> ${escapeHtml(rec.dataFormat)}</p>` : ''}
              ${rec.unitRemoved && rec.unitRemoved !== 'kekal' ? `<p><strong>Unit:</strong> ${escapeHtml(UNIT_REMOVED_LABELS[rec.unitRemoved])}</p>` : ''}
              ${rec.retrievalLat && rec.retrievalLng ? `<p><strong>GPS:</strong> <code>${escapeHtml(rec.retrievalLat)}, ${escapeHtml(rec.retrievalLng)}</code>${rMapLink ? ` · <a href="${rMapLink}" target="_blank" rel="noopener">Peta ↗</a>` : ''}</p>` : ''}
            </div>

            <div class="phase-box ${pOk ? 'phase-blue' : (rec.postDataVerified === 'pantau' || rec.status === 'pantau' || rec.status === 'selesai_pantau' ? 'phase-ok' : '')}">
              <div class="phase-box-title">
                <span>2. Kerosakan &amp; Pembaikan</span>
                <span>${pOk ? '✓' : (rec.postDataVerified === 'pantau' || rec.status === 'pantau' || rec.status === 'selesai_pantau' ? '●' : '—')}</span>
              </div>
              <p><strong>Pengesahan:</strong> ${escapeHtml(VERIFIED_LABELS[rec.postDataVerified] || 'Belum diuji')}</p>
              <p><strong>Masa Baik Pulih:</strong> ${pOk ? `<span class="badge badge-selesai" style="padding:2px 8px;font-size:11px;">✓ ${escapeHtml(calcRepairDuration(rec).shortLabel)}</span>` : (rec.postDataVerified === 'pantau' || rec.status === 'pantau' || rec.status === 'selesai_pantau' ? `<span class="badge badge-pantau" style="padding:2px 8px;font-size:11px;">${escapeHtml(calcRepairDuration(rec).label)}</span>` : `<span style="color:#b45309;font-weight:600;">${escapeHtml(calcRepairDuration(rec).label)}</span>`)}</p>
              ${rec.repairDate ? `<p><strong>Tarikh:</strong> ${formatDateTime(rec.repairDate)}</p>` : ''}
              ${rec.postReadingValue ? `<p><strong>Bacaan:</strong> ${escapeHtml(rec.postReadingValue)}</p>` : ''}
              ${rec.partsReplaced ? `<p><strong>Alat ganti:</strong> ${escapeHtml(rec.partsReplaced)}</p>` : ''}
            </div>
          </div>

          <div class="fault-card-actions">
            <div class="btn-row">
              <button class="btn btn-xs btn-secondary" data-edit-fault="${escapeHtml(rec.id)}" data-logger-id="${escapeHtml(logger.id)}" data-open-tab="0" type="button">1. Pengambilan</button>
              <button class="btn btn-xs btn-primary" data-edit-fault="${escapeHtml(rec.id)}" data-logger-id="${escapeHtml(logger.id)}" data-open-tab="1" type="button">2. Kerosakan &amp; Pembaikan</button>
            </div>
            <div class="btn-row" style="align-items:center;">
              ${totalPhotos ? `<span class="chip chip-neutral">📷 ${totalPhotos} foto</span>` : ''}
              <button class="btn btn-xs btn-ghost text-danger" data-delete-fault="${escapeHtml(rec.id)}" data-logger-id="${escapeHtml(logger.id)}" type="button">Padam</button>
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  function renderLoggers() {
    document.querySelectorAll('#loggerFilterPills .pill').forEach((p) => {
      p.classList.toggle('active', p.dataset.statusFilter === loggerStatusFilter);
    });
    document.getElementById('btnViewCards').classList.toggle('active', loggerViewMode === 'cards');
    document.getElementById('btnViewTable').classList.toggle('active', loggerViewMode === 'table');

    const query = (document.getElementById('loggerSearch').value || '').trim().toLowerCase();
    const sortBy = document.getElementById('loggerSort').value;

    let list = [...state.loggers];
    if (loggerStatusFilter !== 'all') {
      list = list.filter((l) => loggerStatusFilter === 'pantau'
        ? (l.status === 'pantau' || l.status === 'selesai_pantau')
        : l.status === loggerStatusFilter);
    }
    if (query) {
      list = list.filter((l) =>
        [l.id, l.category, l.serialNo, l.location.name, l.location.accessNotes]
          .join(' ').toLowerCase().includes(query)
      );
    }

    list.sort((a, b) => {
      if (sortBy === 'priority') {
        const diff = (STATUS_META[a.status]?.priority || 9) - (STATUS_META[b.status]?.priority || 9);
        return diff !== 0 ? diff : a.id.localeCompare(b.id);
      }
      if (sortBy === 'updated') return String(b.lastUpdated).localeCompare(String(a.lastUpdated));
      if (sortBy === 'location') return String(a.location.name).localeCompare(String(b.location.name));
      return a.id.localeCompare(b.id);
    });

    const container = document.getElementById('loggersContainer');
    if (list.length === 0) {
      container.innerHTML = `
        <div class="card">
          <div class="empty-state">
            <strong>Tiada data logger ditemui</strong>
            <span>Cuba ubah kata carian atau tambah unit data logger terkini.</span>
          </div>
        </div>
      `;
      return;
    }

    if (loggerViewMode === 'cards') {
      container.innerHTML = `<div class="loggers-grid">${list.map((l) => {
        const activeCount = (l.records || []).filter((r) => r.status !== 'selesai').length;
        const lastRepaired = l.status === 'normal' ? getLatestCompletedRepair(l) : null;
        const activeRec = getActiveFaultRecord(l);
        const dispStatus = loggerDisplayStatus(l);
        const link = mapsUrl(l.location.lat, l.location.lng, l.location.name);
        return `
          <div class="logger-card ${l.status === 'rosak' ? 'has-fault' : ''} ${l.status === 'diambil' ? 'status-diambil' : ''} ${l.status === 'pantau' || l.status === 'selesai_pantau' ? 'status-pantau' : ''} ${dispStatus === 'selesai' ? 'status-selesai' : ''}">
            <div class="logger-card-top">
              <div>
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  <span class="logger-code">${escapeHtml(l.id)}</span>
                  <span class="chip chip-neutral">${escapeHtml(l.category)}</span>
                </div>
                <h3 class="logger-name">${escapeHtml(l.category)} — ${escapeHtml(l.location.name)}</h3>
              </div>
              ${statusBadge(loggerDisplayStatus(l))}
            </div>

            <div class="logger-info-rows">
              <div class="info-row">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
                <span><strong>${escapeHtml(l.location.name)}</strong>${l.location.lat && l.location.lng ? `<br/><code>${escapeHtml(l.location.lat)}, ${escapeHtml(l.location.lng)}</code>` : ''}</span>
              </div>
              ${l.serialNo ? `<div class="info-row"><span><strong>LOGGER ID:</strong> <code>${escapeHtml(l.serialNo)}</code></span></div>` : ''}
              <div class="info-row">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                <span>Kemaskini: ${formatDateTime(l.lastUpdated)}</span>
              </div>
              ${activeCount ? `<div class="info-row"><span class="chip chip-kritikal">${activeCount} rekod kerosakan aktif</span></div>` : ''}
              ${lastRepaired ? `<div class="info-row" style="color:#1d4ed8;font-weight:600;"><span>✓ Masa baik pulih: ${escapeHtml(calcRepairDuration(lastRepaired).shortLabel)}</span></div>` : ''}
            </div>

            <div class="logger-card-footer">
              <div class="btn-row">
                <button class="btn btn-xs btn-secondary" data-view-logger="${escapeHtml(l.id)}" type="button">Butiran</button>
                ${activeRec
                  ? `<button class="btn btn-xs btn-primary" data-edit-fault="${escapeHtml(activeRec.id)}" data-logger-id="${escapeHtml(l.id)}" data-open-tab="0" type="button">Kemaskini Rekod</button>`
                  : `<button class="btn btn-xs btn-danger" data-new-fault-for="${escapeHtml(l.id)}" type="button">+ Kerosakan</button>`}
              </div>
              ${link ? `<a class="btn btn-xs btn-ghost" href="${link}" target="_blank" rel="noopener">Peta ↗</a>` : ''}
            </div>
          </div>
        `;
      }).join('')}</div>`;
    } else {
      container.innerHTML = `
        <div class="card">
          <div class="table-scroll">
            <table class="data-table">
              <thead>
                <tr>
                  <th>DMA ID</th>
                  <th>Brand / Jenis</th>
                  <th>Status Terkini</th>
                  <th>Wilayah / Zon</th>
                  <th>LOGGER ID</th>
                  <th>Kemaskini</th>
                  <th>Tindakan</th>
                </tr>
              </thead>
              <tbody>
                ${list.map((l) => {
                  const link = mapsUrl(l.location.lat, l.location.lng, l.location.name);
                  const activeRec = getActiveFaultRecord(l);
                  return `
                    <tr class="${l.status === 'diambil' ? 'row-status-diambil' : ''}">
                      <td><span class="logger-code">${escapeHtml(l.id)}</span></td>
                      <td><strong>${escapeHtml(l.category)}</strong>${l.serialNo ? `<div style="font-size:12px;color:var(--text-subtle);">LOGGER ID: <code>${escapeHtml(l.serialNo)}</code></div>` : ''}</td>
                      <td>${statusBadge(loggerDisplayStatus(l))}${l.status === 'normal' && getLatestCompletedRepair(l) ? `<div style="font-size:11.5px;color:#1d4ed8;font-weight:600;margin-top:3px;">Masa baik pulih: ${escapeHtml(calcRepairDuration(getLatestCompletedRepair(l)).shortLabel)}</div>` : ''}</td>
                      <td><strong>${escapeHtml(l.location.name)}</strong></td>
                      <td>${l.serialNo ? `<code>${escapeHtml(l.serialNo)}</code>` : '—'}</td>
                      <td>${formatDateTime(l.lastUpdated)}</td>
                      <td>
                        <div class="btn-row">
                          <button class="btn btn-xs btn-secondary" data-view-logger="${escapeHtml(l.id)}" type="button">Butiran</button>
                          ${activeRec
                            ? `<button class="btn btn-xs btn-primary" data-edit-fault="${escapeHtml(activeRec.id)}" data-logger-id="${escapeHtml(l.id)}" data-open-tab="0" type="button">Kemaskini Rekod</button>`
                            : `<button class="btn btn-xs btn-danger" data-new-fault-for="${escapeHtml(l.id)}" type="button">+ Kerosakan</button>`}
                          ${link ? `<a class="btn btn-xs btn-ghost" href="${link}" target="_blank" rel="noopener">Peta ↗</a>` : ''}
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }
  }

  function groupLoggersByDistrict() {
    const map = new Map();
    state.loggers.forEach((l) => {
      const key = (l.location.name || 'Lain-lain').trim();
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(l);
    });
    return [...map.entries()]
      .map(([district, items]) => ({ district, items }))
      .sort((a, b) => a.district.localeCompare(b.district));
  }

  function renderLocations() {
    document.getElementById('btnMapGoogle')?.classList.toggle('active', mapViewMode === 'google');
    document.getElementById('btnMapPlot')?.classList.toggle('active', mapViewMode === 'plot');

    const withCoords = state.loggers
      .map((l) => ({ logger: l, lat: parseFloat(l.location.lat), lng: parseFloat(l.location.lng) }))
      .filter((x) => !Number.isNaN(x.lat) && !Number.isNaN(x.lng));

    const mapWrap = document.getElementById('coordMapWrap');
    if (withCoords.length === 0) {
      mapWrap.innerHTML = `<div class="empty-state" style="padding-top:120px;"><strong>Tiada lokasi direkodkan</strong><span>Tambah lokasi pada DMA ID untuk paparan Google Maps.</span></div>`;
      selectedPinId = null;
    } else {
      if (!selectedPinId || !withCoords.some((x) => x.logger.id === selectedPinId)) {
        const firstUrgent = withCoords.find((x) => x.logger.status === 'rosak' || x.logger.status === 'diambil');
        selectedPinId = (firstUrgent || withCoords[0]).logger.id;
      }

      const activePin = withCoords.find((x) => x.logger.id === selectedPinId) || withCoords[0];
      const embedUrl = mapsEmbedUrl(activePin.lat, activePin.lng, 16);

      if (mapViewMode === 'google' && embedUrl) {
        mapWrap.innerHTML = `
          <iframe
            class="gmap-iframe"
            src="${embedUrl}"
            loading="lazy"
            allowfullscreen
            referrerpolicy="no-referrer-when-downgrade"
            title="Google Maps — ${escapeHtml(activePin.logger.id)}"
          ></iframe>
        `;
      } else {
        const lats = withCoords.map((x) => x.lat);
        const lngs = withCoords.map((x) => x.lng);
        let minLat = Math.min(...lats);
        let maxLat = Math.max(...lats);
        let minLng = Math.min(...lngs);
        let maxLng = Math.max(...lngs);
        const padLat = Math.max((maxLat - minLat) * 0.25, 0.08);
        const padLng = Math.max((maxLng - minLng) * 0.25, 0.08);
        minLat -= padLat; maxLat += padLat;
        minLng -= padLng; maxLng += padLng;

        const W = 720, H = 360, M = 42;
        const toX = (lng) => M + ((lng - minLng) / (maxLng - minLng || 1)) * (W - M * 2);
        const toY = (lat) => H - M - ((lat - minLat) / (maxLat - minLat || 1)) * (H - M * 2);

        const pinsSvg = withCoords.map(({ logger, lat, lng }) => {
          const x = toX(lng);
          const y = toY(lat);
          const disp = loggerDisplayStatus(logger);
          const color = STATUS_META[disp]?.color || '#059669';
          const isSel = logger.id === selectedPinId;
          return `
            <g class="map-pin" data-pin-id="${escapeHtml(logger.id)}" transform="translate(${x.toFixed(1)}, ${y.toFixed(1)})">
              ${isSel ? `<circle r="22" fill="${color}" opacity="0.18"><animate attributeName="r" values="16;26;16" dur="2s" repeatCount="indefinite"/></circle>` : ''}
              <circle class="pin-core" r="${isSel ? 11 : 9}" fill="${color}" stroke="#ffffff" stroke-width="${isSel ? 3.5 : 2.5}" />
              <text class="map-pin-label" x="0" y="${isSel ? -16 : -14}" text-anchor="middle">${escapeHtml(logger.id)}</text>
            </g>
          `;
        }).join('');

        mapWrap.innerHTML = `
          <svg class="coord-map-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
            <text x="14" y="22" font-size="11" fill="#64748b" font-weight="600">Utara ↑ · Lat ${maxLat.toFixed(2)}°</text>
            <text x="14" y="${H - 12}" font-size="11" fill="#64748b" font-weight="600">Lat ${minLat.toFixed(2)}° · Lng ${minLng.toFixed(2)}° – ${maxLng.toFixed(2)}°</text>
            ${pinsSvg}
          </svg>
        `;

        mapWrap.querySelectorAll('[data-pin-id]').forEach((pin) => {
          pin.addEventListener('click', () => {
            selectedPinId = pin.dataset.pinId;
            renderLocations();
          });
        });
      }
    }

    // Selected pin panel
    const sel = state.loggers.find((l) => l.id === selectedPinId);
    const panel = document.getElementById('selectedPinPanel');
    if (!sel) {
      panel.innerHTML = '<div class="empty-state"><span>Pilih satu pin stesen pada peta.</span></div>';
    } else {
      const gUrl = mapsUrl(sel.location.lat, sel.location.lng, sel.location.name);
      panel.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <span class="logger-code">${escapeHtml(sel.id)}</span>
          ${statusBadge(loggerDisplayStatus(sel))}
        </div>
        <h3 style="margin:2px 0;">${escapeHtml(sel.category)} — ${escapeHtml(sel.location.name)}</h3>
        <div class="meta-box">
          <div class="meta-label">LOGGER ID</div>
          <div class="meta-val"><code>${escapeHtml(sel.serialNo || '—')}</code></div>
        </div>
        <div class="meta-box">
          <div class="meta-label">DMA ID</div>
          <div class="meta-val"><code>${escapeHtml(sel.id)}</code></div>
        </div>
        <div class="meta-box">
          <div class="meta-label">JENIS DATA LOGGER</div>
          <div class="meta-val"><span class="chip chip-info">${escapeHtml(sel.category || 'Lain-lain')}</span></div>
        </div>
        ${sel.location.accessNotes ? `<div class="meta-box"><div class="meta-label">Nota Akses / Mercu Tanda</div><div style="font-size:12.5px;margin-top:2px;">${escapeHtml(sel.location.accessNotes)}</div></div>` : ''}
        <div class="btn-row">
          ${gUrl ? `<a class="btn btn-sm btn-primary" href="${gUrl}" target="_blank" rel="noopener">Navigasi Google Maps ↗</a>` : ''}
          <button class="btn btn-sm btn-secondary" data-copy-coords="${escapeHtml(`${sel.location.lat}, ${sel.location.lng}`)}" type="button">Salin GPS</button>
          <button class="btn btn-sm btn-secondary" data-view-logger="${escapeHtml(sel.id)}" type="button">Butiran Penuh</button>
        </div>
      `;
    }

    // Grouped by District
    const groups = groupLoggersByDistrict();
    const gWrap = document.getElementById('locationGroups');
    if (groups.length === 0) {
      gWrap.innerHTML = '<div class="empty-state"><strong>Belum ada lokasi berdaftar</strong></div>';
    } else {
      gWrap.innerHTML = groups.map((g) => `
        <div class="loc-group-card">
          <div class="loc-group-header">
            <strong>📍 ${escapeHtml(g.district)}</strong>
            <span class="chip chip-neutral">${g.items.length} unit</span>
          </div>
          <div class="loc-group-list">
            ${g.items.map((l) => `
              <div class="loc-group-item ${l.status === 'diambil' ? 'status-diambil' : ''}" data-select-map-pin="${escapeHtml(l.id)}">
                <div>
                  <div><span class="logger-code">${escapeHtml(l.id)}</span> <strong>${escapeHtml(l.location.name)}</strong></div>
                  <div style="font-size:12px;color:var(--text-subtle);margin-top:2px;">${escapeHtml(l.category)} · ${l.location.lat && l.location.lng ? `${escapeHtml(l.location.lat)}, ${escapeHtml(l.location.lng)}` : 'Tiada GPS'}</div>
                </div>
                ${statusBadge(loggerDisplayStatus(l))}
              </div>
            `).join('')}
          </div>
        </div>
      `).join('');
    }
  }

  let reportMonthFilter = 'all';

  function getRecordMonthKey(rec) {
    const raw = rec.retrievalDate || rec.faultDate || rec.createdAt;
    if (!raw) return 'lain';
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return 'lain';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }

  function formatMonthKey(key) {
    if (!key || key === 'lain') return 'Tiada Tarikh';
    const parts = key.split('-');
    if (parts.length !== 2) return key;
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, 1);
    if (Number.isNaN(d.getTime())) return key;
    return d.toLocaleDateString('ms-MY', { month: 'long', year: 'numeric' });
  }

  function renderReports() {
    const allList = getAllFaultRecords();

    // Populate month filter dropdown dynamically
    const monthKeys = [...new Set(allList.map(({ rec }) => getRecordMonthKey(rec)))]
      .filter(Boolean)
      .sort((a, b) => b.localeCompare(a));

    const monthSel = document.getElementById('reportMonthFilter');
    if (monthSel) {
      if (reportMonthFilter !== 'all' && !monthKeys.includes(reportMonthFilter)) {
        reportMonthFilter = 'all';
      }
      monthSel.innerHTML = `<option value="all">Semua Bulan</option>` +
        monthKeys.map((k) => `<option value="${escapeHtml(k)}">${escapeHtml(formatMonthKey(k))}</option>`).join('');
      monthSel.value = reportMonthFilter;
    }

    const scopeLabel = reportMonthFilter === 'all' ? 'Semua Bulan' : formatMonthKey(reportMonthFilter);
    const genText = formatDateTime(new Date().toISOString());
    document.getElementById('printDateLine').textContent = `Dijana pada: ${genText} · Skop: ${scopeLabel} · Jumlah Unit Logger: ${state.loggers.length}`;
    const ceoMetaEl = document.getElementById('ceoBannerMeta');
    if (ceoMetaEl) ceoMetaEl.textContent = `Skop: ${scopeLabel} · Jumlah Unit Berdaftar: ${state.loggers.length} · Dijana: ${genText}`;

    const scopedList = reportMonthFilter === 'all'
      ? allList
      : allList.filter(({ rec }) => getRecordMonthKey(rec) === reportMonthFilter);

    // Executive KPI Scorecards
    const scTotal = scopedList.length;
    const scDoneItems = scopedList.filter(({ rec }) => rec.status === 'selesai');
    const scDone = scDoneItems.length;
    const scPantau = scopedList.filter(({ rec }) => rec.status === 'pantau' || rec.status === 'selesai_pantau').length;
    const scOpen = scopedList.filter(({ rec }) => ['diambil', 'rosak', 'pembaikan'].includes(rec.status)).length;
    const scDonePct = scTotal ? Math.round((scDone / scTotal) * 100) : 0;
    const scActivePct = scTotal ? Math.round(((scDone + scPantau) / scTotal) * 100) : 0;
    const scDurs = scopedList
      .filter(({ rec }) => rec.status === 'selesai' || rec.status === 'selesai_pantau')
      .map(({ rec }) => calcRepairDuration(rec).ms)
      .filter((m) => Number.isFinite(m) && m > 0);
    const scAvgMs = scDurs.length ? scDurs.reduce((a, b) => a + b, 0) / scDurs.length : null;

    const kpiEl = document.getElementById('ceoKpiGrid');
    if (kpiEl) {
      kpiEl.innerHTML = `
        <div class="ceo-kpi ceo-kpi-slate">
          <div class="ceo-kpi-label">Jumlah Kes / Pengambilan</div>
          <div class="ceo-kpi-val">${scTotal}</div>
          <div class="ceo-kpi-sub">${state.loggers.length} jumlah unit berdaftar</div>
        </div>
        <div class="ceo-kpi kpi-blue">
          <div class="ceo-kpi-label">Siap Dibaik Pulih</div>
          <div class="ceo-kpi-val">${scDone}</div>
          <div class="ceo-kpi-sub">${scDonePct}% selesai penuh</div>
        </div>
        <div class="ceo-kpi kpi-green">
          <div class="ceo-kpi-label">Pemantauan</div>
          <div class="ceo-kpi-val">${scPantau}</div>
          <div class="ceo-kpi-sub">${scActivePct}% unit berfungsi</div>
        </div>
        <div class="ceo-kpi kpi-red">
          <div class="ceo-kpi-label">Belum Selesai / Servis</div>
          <div class="ceo-kpi-val">${scOpen}</div>
          <div class="ceo-kpi-sub">${scOpen ? 'Perlu tindakan segera' : 'Tiada tunggakan'}</div>
        </div>
        <div class="ceo-kpi">
          <div class="ceo-kpi-label">Purata Masa (MTTR)</div>
          <div class="ceo-kpi-val" style="font-size:${scAvgMs ? '19px' : '24px'};">${scAvgMs ? escapeHtml(formatDurationMs(scAvgMs)) : '—'}</div>
          <div class="ceo-kpi-sub">${scDurs.length} rekod siap dikira</div>
        </div>
      `;
    }

    // Executive Fault Code Frequency
    const faultCounts = new Map();
    scopedList.forEach(({ rec }) => {
      const k = (rec.faultType || 'Lain-lain').trim();
      faultCounts.set(k, (faultCounts.get(k) || 0) + 1);
    });
    const topFaults = [...faultCounts.entries()].sort((a, b) => b[1] - a[1]);

    // Fault Chart (Horizontal Bars)
    const fChart = document.getElementById('ceoFaultChart');
    if (fChart) {
      if (!topFaults.length) {
        fChart.innerHTML = '<div class="empty-state" style="padding:18px;"><span>Tiada rekod kerosakan dalam tempoh ini.</span></div>';
      } else {
        const maxF = topFaults[0][1] || 1;
        fChart.innerHTML = `<div class="hbar-list">${topFaults.slice(0, 6).map(([label, cnt]) => {
          const pctW = Math.round((cnt / maxF) * 100);
          const pctShare = scTotal ? Math.round((cnt / scTotal) * 100) : 0;
          return `
            <div class="hbar-row">
              <div class="hbar-top"><span>${escapeHtml(label)}</span><span>${cnt} kes (${pctShare}%)</span></div>
              <div class="hbar-track"><div class="hbar-fill" style="width:${pctW}%;"></div></div>
            </div>
          `;
        }).join('')}</div>`;
      }
    }

    // Monthly Trend SVG Stacked Bar Chart (last 6 months chronological)
    const mChart = document.getElementById('ceoMonthlyChart');
    if (mChart) {
      const trendKeys = [...monthKeys].sort((a, b) => a.localeCompare(b)).slice(-6);
      if (!trendKeys.length) {
        mChart.innerHTML = '<div class="empty-state" style="padding:18px;"><span>Tiada data trend bulanan lagi.</span></div>';
      } else {
        const series = trendKeys.map((key) => {
          const items = allList.filter(({ rec }) => getRecordMonthKey(rec) === key);
          return {
            key,
            label: formatMonthKey(key).split(' ')[0].slice(0, 3) + ' ' + String(key.split('-')[0]).slice(2),
            done: items.filter(({ rec }) => rec.status === 'selesai').length,
            pantau: items.filter(({ rec }) => rec.status === 'pantau' || rec.status === 'selesai_pantau').length,
            open: items.filter(({ rec }) => ['diambil', 'rosak', 'pembaikan'].includes(rec.status)).length,
            total: items.length,
          };
        });
        const maxVal = Math.max(...series.map((s) => s.total), 1);
        const W = 420, H = 160, padB = 28, padT = 18, padL = 26, padR = 12;
        const chartH = H - padB - padT;
        const slotW = (W - padL - padR) / series.length;
        const barW = Math.min(44, slotW * 0.56);

        const bars = series.map((s, idx) => {
          const cx = padL + slotW * idx + slotW / 2;
          const x = cx - barW / 2;
          let yCur = H - padB;
          const seg = (val, color) => {
            if (!val) return '';
            const h = (val / maxVal) * chartH;
            yCur -= h;
            return `<rect x="${x.toFixed(1)}" y="${yCur.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="${color}" />`;
          };
          return `
            ${seg(s.done, '#2563eb')}
            ${seg(s.pantau, '#059669')}
            ${seg(s.open, '#dc2626')}
            <text x="${cx.toFixed(1)}" y="${(yCur - 4).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#0f172a">${s.total}</text>
            <text x="${cx.toFixed(1)}" y="${H - 9}" text-anchor="middle" font-size="10" font-weight="600" fill="#475569">${escapeHtml(s.label)}</text>
          `;
        }).join('');

        mChart.innerHTML = `
          <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block;">
            <line x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}" stroke="#cbd5e1" stroke-width="1" />
            ${bars}
          </svg>
          <div class="ceo-legend">
            <span><i class="dot dot-selesai"></i> Siap Dibaik Pulih</span>
            <span><i class="dot dot-ok"></i> Pemantauan</span>
            <span><i class="dot dot-red"></i> Belum Selesai</span>
          </div>
        `;
      }
    }

    // Wilayah Performance Table
    const wWrap = document.getElementById('ceoWilayahTable');
    if (wWrap) {
      const regions = ['WTGH1', 'WTGH2', 'W.Barat', 'W.Selatan', 'W.Utara'];
      const regionMap = new Map(regions.map((r) => [r, { total: 0, done: 0, pantau: 0, open: 0 }]));
      scopedList.forEach(({ logger, rec }) => {
        const rName = (rec.locationName || logger.location.name || 'Lain-lain').trim();
        if (!regionMap.has(rName)) regionMap.set(rName, { total: 0, done: 0, pantau: 0, open: 0 });
        const st = regionMap.get(rName);
        st.total++;
        if (rec.status === 'selesai') st.done++;
        else if (rec.status === 'pantau' || rec.status === 'selesai_pantau') st.pantau++;
        else st.open++;
      });
      const rRows = [...regionMap.entries()].map(([name, st]) => {
        const pct = st.total ? Math.round(((st.done + st.pantau) / st.total) * 100) : 0;
        return `
          <tr>
            <td><strong>${escapeHtml(name)}</strong></td>
            <td style="text-align:center;">${st.total}</td>
            <td style="text-align:center;color:#1d4ed8;font-weight:700;">${st.done}</td>
            <td style="text-align:center;color:#047857;font-weight:700;">${st.pantau}</td>
            <td style="text-align:center;color:${st.open ? '#dc2626' : '#64748b'};font-weight:700;">${st.open}</td>
            <td style="text-align:center;"><strong>${st.total ? `${pct}%` : '—'}</strong></td>
          </tr>
        `;
      }).join('');
      wWrap.innerHTML = `
        <table class="data-table">
          <thead><tr><th>Wilayah</th><th style="text-align:center;">Kes</th><th style="text-align:center;">Siap</th><th style="text-align:center;">Pantau</th><th style="text-align:center;">Terbuka</th><th style="text-align:center;">Aktif</th></tr></thead>
          <tbody>${rRows}</tbody>
        </table>
      `;
    }

    // Brand Performance Table
    const bWrap = document.getElementById('ceoBrandTable');
    if (bWrap) {
      const brands = ['Xilog+', 'Xilog 4G', 'Cello', 'i20', 'Lain-lain'];
      const bMap = new Map(brands.map((b) => [b, { units: 0, total: 0, done: 0, pantau: 0, open: 0 }]));
      state.loggers.forEach((l) => {
        const b = brands.includes(l.category) ? l.category : 'Lain-lain';
        bMap.get(b).units++;
      });
      scopedList.forEach(({ logger, rec }) => {
        const bRaw = rec.loggerType || logger.category || 'Lain-lain';
        const b = brands.includes(bRaw) ? bRaw : 'Lain-lain';
        const st = bMap.get(b);
        st.total++;
        if (rec.status === 'selesai') st.done++;
        else if (rec.status === 'pantau' || rec.status === 'selesai_pantau') st.pantau++;
        else st.open++;
      });
      const bRows = [...bMap.entries()].map(([name, st]) => {
        const pct = st.total ? Math.round(((st.done + st.pantau) / st.total) * 100) : 0;
        return `
          <tr>
            <td><strong>${escapeHtml(name)}</strong></td>
            <td style="text-align:center;">${st.units}</td>
            <td style="text-align:center;">${st.total}</td>
            <td style="text-align:center;color:#1d4ed8;font-weight:700;">${st.done}</td>
            <td style="text-align:center;color:${st.open ? '#dc2626' : '#64748b'};font-weight:700;">${st.open}</td>
            <td style="text-align:center;"><strong>${st.total ? `${pct}%` : '—'}</strong></td>
          </tr>
        `;
      }).join('');
      bWrap.innerHTML = `
        <table class="data-table">
          <thead><tr><th>Brand Logger</th><th style="text-align:center;">Unit</th><th style="text-align:center;">Kes</th><th style="text-align:center;">Siap</th><th style="text-align:center;">Terbuka</th><th style="text-align:center;">Aktif</th></tr></thead>
          <tbody>${bRows}</tbody>
        </table>
      `;

      // Frequency Chart: Kekerapan Jenis Logger Yang Dibaiki
      const bcEl = document.getElementById('ceoBrandChart');
      if (bcEl) {
        const bSeries = [...bMap.entries()]
          .map(([name, st]) => ({ name, repaired: st.done + st.pantau, done: st.done, pantau: st.pantau, open: st.open, total: st.total }))
          .sort((a, b) => (b.repaired - a.repaired) || (b.total - a.total));
        const maxB = Math.max(...bSeries.map((s) => s.total), 1);
        const totalRepairsAll = bSeries.reduce((sum, s) => sum + s.total, 0);
        if (totalRepairsAll === 0) {
          bcEl.innerHTML = '<div class="empty-state" style="padding:18px;"><span>Tiada rekod jenis logger dibaiki dalam tempoh ini.</span></div>';
        } else {
          bcEl.innerHTML = `
            <div class="hbar-list">
              ${bSeries.map((s) => {
                const wBlue = (s.done / maxB) * 100;
                const wGreen = (s.pantau / maxB) * 100;
                const wRed = (s.open / maxB) * 100;
                const pctShare = totalRepairsAll ? Math.round((s.total / totalRepairsAll) * 100) : 0;
                return `
                  <div class="hbar-row">
                    <div class="hbar-top">
                      <span>${escapeHtml(s.name)}</span>
                      <span>${s.repaired} siap/${s.total} kes (${pctShare}%)</span>
                    </div>
                    <div class="hbar-stack">
                      ${s.done ? `<div class="hbar-seg-blue" style="width:${wBlue.toFixed(1)}%;" title="Siap Dibaik Pulih: ${s.done}"></div>` : ''}
                      ${s.pantau ? `<div class="hbar-seg-green" style="width:${wGreen.toFixed(1)}%;" title="Pemantauan: ${s.pantau}"></div>` : ''}
                      ${s.open ? `<div class="hbar-seg-red" style="width:${wRed.toFixed(1)}%;" title="Belum Selesai: ${s.open}"></div>` : ''}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
            <div class="ceo-legend">
              <span><i class="dot dot-selesai"></i> Siap Dibaik Pulih</span>
              <span><i class="dot dot-ok"></i> Pemantauan</span>
              <span><i class="dot dot-red"></i> Belum Selesai</span>
            </div>
          `;
        }
      }
    }

    // Auto Executive Insights (Key Takeaways for CEO)
    const insEl = document.getElementById('ceoInsightsList');
    if (insEl) {
      if (scTotal === 0) {
        insEl.innerHTML = '<li>Tiada rekod pengambilan atau kerosakan direkodkan bagi skop bulan ini.</li>';
      } else {
        const bullets = [];
        bullets.push(`Bagi tempoh <strong>${escapeHtml(scopeLabel)}</strong>, sebanyak <strong>${scTotal} kes</strong> direkodkan: <strong style="color:#1d4ed8;">${scDone} siap dibaik pulih (${scDonePct}%)</strong>, <strong style="color:#047857;">${scPantau} dalam pemantauan</strong>, dan <strong style="color:#dc2626;">${scOpen} masih belum selesai</strong>.`);
        if (topFaults.length) {
          bullets.push(`Punca kerosakan paling kerap ialah <strong>${escapeHtml(topFaults[0][0])}</strong> (${topFaults[0][1]} kes, ${Math.round((topFaults[0][1] / scTotal) * 100)}% daripada jumlah kes).`);
        }
        if (scAvgMs) {
          bullets.push(`Purata kadar masa baik pulih (MTTR) bagi kes yang telah disiapkan ialah <strong>${escapeHtml(formatDurationMs(scAvgMs))}</strong>.`);
        }
        const openIds = scopedList.filter(({ rec }) => ['diambil', 'rosak', 'pembaikan'].includes(rec.status)).map(({ logger }) => logger.id);
        const uniqOpenIds = [...new Set(openIds)];
        if (uniqOpenIds.length) {
          bullets.push(`Tindakan susulan diperlukan bagi DMA ID yang masih terbuka: <strong>${escapeHtml(uniqOpenIds.slice(0, 8).join(', '))}${uniqOpenIds.length > 8 ? ` (+${uniqOpenIds.length - 8} lagi)` : ''}</strong>.`);
        } else {
          bullets.push('Semua unit data logger dalam tempoh ini telah selesai dibaik pulih atau sedang berfungsi dalam pemantauan.');
        }
        insEl.innerHTML = bullets.map((b) => `<li>${b}</li>`).join('');
      }
    }

    // 1. Monthly Overall Report (shows all months or selected month)
    const mWrap = document.getElementById('monthlyReportTable');
    const monthlyKeysToShow = reportMonthFilter === 'all' ? monthKeys : [reportMonthFilter];
    if (allList.length === 0) {
      mWrap.innerHTML = '<div class="empty-state"><strong>Tiada rekod bulanan lagi.</strong></div>';
    } else {
      let grandTotal = 0, grandDone = 0, grandPantau = 0, grandOpen = 0;
      const grandDurs = [];

      const rowsHtml = monthlyKeysToShow.map((key) => {
        const items = allList.filter(({ rec }) => getRecordMonthKey(rec) === key);
        const total = items.length;
        const doneItems = items.filter(({ rec }) => rec.status === 'selesai');
        const pantauItems = items.filter(({ rec }) => rec.status === 'pantau' || rec.status === 'selesai_pantau');
        const done = doneItems.length;
        const pantau = pantauItems.length;
        const open = total - done - pantau;
        const pct = total ? Math.round(((done + pantau) / total) * 100) : 0;
        const durs = [...doneItems, ...items.filter(({ rec }) => rec.status === 'selesai_pantau')]
          .map(({ rec }) => calcRepairDuration(rec).ms)
          .filter((m) => Number.isFinite(m) && m > 0);
        const avgMs = durs.length ? durs.reduce((a, b) => a + b, 0) / durs.length : null;

        grandTotal += total;
        grandDone += done;
        grandPantau += pantau;
        grandOpen += open;
        grandDurs.push(...durs);

        return `
          <tr>
            <td><strong>${escapeHtml(formatMonthKey(key))}</strong></td>
            <td style="text-align:center;"><strong>${total}</strong></td>
            <td style="text-align:center;color:#1d4ed8;font-weight:700;">${done}</td>
            <td style="text-align:center;color:#047857;font-weight:700;">${pantau}</td>
            <td style="text-align:center;color:${open ? '#dc2626' : '#64748b'};font-weight:700;">${open}</td>
            <td style="text-align:center;"><strong>${pct}%</strong></td>
            <td>${avgMs ? escapeHtml(formatDurationMs(avgMs)) : '—'}</td>
          </tr>
        `;
      }).join('');

      const grandPct = grandTotal ? Math.round(((grandDone + grandPantau) / grandTotal) * 100) : 0;
      const grandAvgMs = grandDurs.length ? grandDurs.reduce((a, b) => a + b, 0) / grandDurs.length : null;

      mWrap.innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th>Bulan / Tahun</th>
              <th style="text-align:center;">Jumlah Rekod</th>
              <th style="text-align:center;">Siap Dibaik Pulih</th>
              <th style="text-align:center;">Pemantauan</th>
              <th style="text-align:center;">Belum Selesai</th>
              <th style="text-align:center;">Kadar Aktif</th>
              <th>Purata Masa Pembaikan</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
          <tfoot>
            <tr style="background:var(--surface-alt);font-weight:700;border-top:2px solid var(--border-strong);">
              <td>JUMLAH KESELURUHAN</td>
              <td style="text-align:center;">${grandTotal}</td>
              <td style="text-align:center;color:#1d4ed8;">${grandDone}</td>
              <td style="text-align:center;color:#047857;">${grandPantau}</td>
              <td style="text-align:center;color:${grandOpen ? '#dc2626' : '#64748b'};">${grandOpen}</td>
              <td style="text-align:center;">${grandPct}%</td>
              <td>${grandAvgMs ? escapeHtml(formatDurationMs(grandAvgMs)) : '—'}</td>
            </tr>
          </tfoot>
        </table>
      `;
    }

    // 2. Integrated Report Summary Table (respects selected month filter)
    const list = reportMonthFilter === 'all'
      ? allList
      : allList.filter(({ rec }) => getRecordMonthKey(rec) === reportMonthFilter);
    const wrap = document.getElementById('reportSummaryTable');

    if (list.length === 0) {
      wrap.innerHTML = '<div class="empty-state"><strong>Tiada rekod kerosakan untuk dipaparkan.</strong></div>';
      return;
    }

    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Logger &amp; Lokasi</th>
            <th>Status &amp; Kerosakan</th>
            <th>Pengambilan Data (Semasa Rosak)</th>
            <th>Data Setelah Pembaikan</th>
          </tr>
        </thead>
        <tbody>
          ${list.map(({ logger, rec }) => `
            <tr class="${rec.status === 'diambil' ? 'row-status-diambil' : ''}">
              <td>
                <span class="logger-code">${escapeHtml(logger.id)}</span>
                <div style="font-weight:600;margin-top:4px;">${escapeHtml(rec.locationName || logger.location.name)}</div>
                ${rec.lat && rec.lng ? `<div style="font-size:11.5px;color:var(--text-subtle);">GPS: ${escapeHtml(rec.lat)}, ${escapeHtml(rec.lng)}</div>` : ''}
              </td>
              <td>
                ${statusBadge(rec.status)} ${severityChip(rec.severity)}
                <div style="font-weight:600;margin-top:4px;">${escapeHtml(rec.faultType)}</div>
                <div style="font-size:12px;color:var(--text-muted);">${escapeHtml(rec.faultDescription)}</div>
                <div style="font-size:11.5px;color:var(--text-subtle);margin-top:2px;">${formatDateTime(rec.faultDate)}</div>
              </td>
              <td>
                <div><strong>${escapeHtml(RETRIEVAL_LABELS[rec.retrieved] || 'Belum diambil')}</strong></div>
                ${rec.retrievalDate ? `<div style="font-size:12px;">Tarikh: ${formatDateTime(rec.retrievalDate)}</div>` : ''}
                ${rec.loggerType ? `<div style="font-size:12px;">Jenis: <span class="chip chip-info">${escapeHtml(rec.loggerType)}</span></div>` : ''}
                ${rec.dmaId ? `<div style="font-size:12px;">DMA ID: <code>${escapeHtml(rec.dmaId)}</code></div>` : ''}
                ${rec.loggerUnitId || logger.serialNo ? `<div style="font-size:12px;">LOGGER ID: <code>${escapeHtml(rec.loggerUnitId || logger.serialNo)}</code></div>` : ''}
                ${rec.dataFormat ? `<div style="font-size:12px;">Format: ${escapeHtml(rec.dataFormat)}</div>` : ''}
                ${rec.retrievalLat && rec.retrievalLng ? `<div style="font-size:11.5px;color:var(--text-subtle);">GPS: <code>${escapeHtml(rec.retrievalLat)}, ${escapeHtml(rec.retrievalLng)}</code></div>` : ''}
              </td>
              <td>
                <div><strong>${escapeHtml(VERIFIED_LABELS[rec.postDataVerified] || 'Belum diuji')}</strong></div>
                <div style="font-size:12px;margin-top:2px;"><strong>Masa Baik Pulih:</strong> ${rec.status === 'selesai' || rec.status === 'selesai_pantau' ? `<span style="color:#1d4ed8;font-weight:700;">✓ ${escapeHtml(calcRepairDuration(rec).shortLabel)} (Siap)</span>` : `<span style="color:#b45309;">${escapeHtml(calcRepairDuration(rec).label)}</span>`}</div>
                ${rec.repairDate ? `<div style="font-size:12px;">Siap: ${formatDateTime(rec.repairDate)}</div>` : ''}
                ${rec.postReadingValue ? `<div style="font-size:12px;">Bacaan: ${escapeHtml(rec.postReadingValue)}</div>` : ''}
                ${rec.partsReplaced ? `<div style="font-size:12px;color:var(--text-subtle);">Alat ganti: ${escapeHtml(rec.partsReplaced)}</div>` : ''}
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  // Detail Modal
  function openLoggerDetail(loggerId) {
    const logger = state.loggers.find((l) => l.id === loggerId);
    if (!logger) return;
    const gUrl = mapsUrl(logger.location.lat, logger.location.lng, logger.location.name);
    const gEmbed = mapsEmbedUrl(logger.location.lat, logger.location.lng, 16);

    document.getElementById('detailModalTitle').textContent = `${logger.id} — ${logger.category}`;
    document.getElementById('detailModalSubtitle').textContent = `${logger.category}${logger.serialNo ? ` · LOGGER ID: ${logger.serialNo}` : ''}`;

    const records = [...(logger.records || [])].sort((a, b) => String(b.faultDate || b.createdAt).localeCompare(String(a.faultDate || a.createdAt)));

    document.getElementById('detailModalBody').innerHTML = `
      <div class="detail-hero">
        <div>
          <div style="margin-bottom:6px;">${statusBadge(loggerDisplayStatus(logger))}</div>
          <div style="font-size:12.5px;color:var(--text-subtle);">Kemaskini terakhir: ${formatDateTime(logger.lastUpdated)}</div>
        </div>
        <div class="btn-row">
          <button class="btn btn-sm btn-danger" data-detail-add-fault="${escapeHtml(logger.id)}" type="button">+ Rekod Kerosakan</button>
          <button class="btn btn-sm btn-secondary" data-detail-edit-logger="${escapeHtml(logger.id)}" type="button">Edit Logger</button>
          <button class="btn btn-sm btn-ghost text-danger" data-detail-del-logger="${escapeHtml(logger.id)}" type="button">Padam</button>
        </div>
      </div>

      <div class="detail-meta-grid">
        <div class="meta-box">
          <div class="meta-label">LOGGER ID</div>
          <div class="meta-val"><code>${escapeHtml(logger.serialNo || '—')}</code></div>
        </div>
        <div class="meta-box">
          <div class="meta-label">DMA ID</div>
          <div class="meta-val">
            <code>${escapeHtml(logger.id)}</code>
            ${gUrl ? ` · <a href="${gUrl}" target="_blank" rel="noopener">Peta ↗</a>` : ''}
          </div>
        </div>
        <div class="meta-box">
          <div class="meta-label">JENIS DATA LOGGER</div>
          <div class="meta-val"><span class="chip chip-info">${escapeHtml(logger.category || 'Lain-lain')}</span></div>
        </div>
        ${logger.location.accessNotes ? `
          <div class="meta-box" style="grid-column: 1 / -1;">
            <div class="meta-label">Nota Akses / Mercu Tanda</div>
            <div class="meta-val" style="font-weight:500;">${escapeHtml(logger.location.accessNotes)}</div>
          </div>
        ` : ''}
      </div>

      ${gEmbed ? `
        <div class="gmap-preview-box">
          <iframe
            class="gmap-iframe"
            src="${gEmbed}"
            loading="lazy"
            allowfullscreen
            referrerpolicy="no-referrer-when-downgrade"
            title="Peta Google Maps — ${escapeHtml(logger.id)}"
          ></iframe>
        </div>
      ` : ''}

      <div class="section-divider" style="margin-bottom:12px;">Sejarah Kerosakan, Pengambilan Data &amp; Pembaikan (${records.length})</div>

      ${records.length === 0
        ? '<div class="empty-state"><strong>Tiada rekod kerosakan</strong><span>Unit ini beroperasi normal tanpa laporan gangguan.</span></div>'
        : `<div class="timeline">${records.map((rec) => {
            const photosBlock = (arr, label) => arr?.length ? `
              <div style="margin-top:8px;">
                <div style="font-size:11.5px;font-weight:600;color:var(--text-subtle);margin-bottom:4px;">${label}:</div>
                <div class="photo-preview">
                  ${arr.map((src, idx) => `<div class="photo-thumb" data-open-lightbox="${escapeHtml(src)}" data-lightbox-cap="${escapeHtml(label)} #${idx + 1}"><img src="${src}" alt="${escapeHtml(label)}" /></div>`).join('')}
                </div>
              </div>` : '';
            return `
              <div class="timeline-card status-${escapeHtml(rec.status)}">
                <div class="priority-top">
                  <div>
                    <strong>${escapeHtml(rec.faultType)}</strong>
                    <div class="priority-meta">
                      <span>🕒 ${formatDateTime(rec.faultDate)}</span>
                      ${rec.reportedBy ? `<span>👤 ${escapeHtml(rec.reportedBy)}</span>` : ''}
                    </div>
                  </div>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    ${severityChip(rec.severity)}
                    ${statusBadge(rec.status)}
                  </div>
                </div>
                <p class="priority-desc" style="margin:8px 0;">${escapeHtml(rec.faultDescription)}</p>
                ${buildStepperHtml(rec)}
                <div class="phase-grid" style="margin-top:10px;">
                  <div class="phase-box ${rec.retrieved !== 'belum' ? 'phase-ok' : 'phase-warn'}">
                    <div class="phase-box-title">1. Pengambilan Data</div>
                    <p><strong>Status:</strong> ${escapeHtml(RETRIEVAL_LABELS[rec.retrieved] || 'Belum diambil')}</p>
                    <p><strong>Tarikh:</strong> ${formatDateTime(rec.retrievalDate)}</p>
                    <p><strong>Jenis Logger:</strong> ${rec.loggerType ? `<span class="chip chip-info">${escapeHtml(rec.loggerType)}</span>` : '—'}</p>
                    <p><strong>DMA ID:</strong> ${rec.dmaId ? `<code>${escapeHtml(rec.dmaId)}</code>` : '—'}</p>
                    <p><strong>LOGGER ID:</strong> ${rec.loggerUnitId || logger.serialNo ? `<code>${escapeHtml(rec.loggerUnitId || logger.serialNo)}</code>` : '—'}</p>
                    ${rec.dataFormat ? `<p><strong>Format:</strong> ${escapeHtml(rec.dataFormat)}</p>` : ''}
                    <p><strong>Status Unit:</strong> ${escapeHtml(UNIT_REMOVED_LABELS[rec.unitRemoved] || '—')}</p>
                    ${rec.retrievalLat && rec.retrievalLng ? `<p><strong>GPS:</strong> <code>${escapeHtml(rec.retrievalLat)}, ${escapeHtml(rec.retrievalLng)}</code> · <a href="${mapsUrl(rec.retrievalLat, rec.retrievalLng, rec.locationName)}" target="_blank" rel="noopener">Peta ↗</a></p>` : ''}
                  </div>
                  <div class="phase-box ${rec.postDataVerified === 'normal' || rec.status === 'selesai' ? 'phase-blue' : (rec.postDataVerified === 'pantau' || rec.status === 'pantau' || rec.status === 'selesai_pantau' ? 'phase-ok' : '')}">
                    <div class="phase-box-title">2. Kerosakan &amp; Pembaikan</div>
                    <p><strong>Pengesahan:</strong> ${escapeHtml(VERIFIED_LABELS[rec.postDataVerified] || 'Belum diuji')}</p>
                    <p><strong>Kadar Masa Pembaikan:</strong> ${rec.status === 'selesai' || rec.status === 'selesai_pantau' ? `<span class="badge badge-selesai" style="padding:2px 8px;font-size:11px;">✓ Siap Dibaik Pulih · ${escapeHtml(calcRepairDuration(rec).shortLabel)}</span>` : `<strong style="color:#b45309;">${escapeHtml(calcRepairDuration(rec).label)}</strong>`}</p>
                    <p><strong>Tarikh Siap:</strong> ${formatDateTime(rec.repairDate)}</p>
                    <p><strong>Juruteknik:</strong> ${escapeHtml(rec.repairedBy || '—')}</p>
                    <p><strong>Tindakan:</strong> ${escapeHtml(rec.repairAction || '—')}</p>
                    <p><strong>Alat Ganti:</strong> ${escapeHtml(rec.partsReplaced || '—')}</p>
                    <p><strong>Bacaan Ujian:</strong> ${escapeHtml(rec.postReadingValue || '—')}</p>
                    ${rec.repairNotes ? `<p><strong>Nota:</strong> ${escapeHtml(rec.repairNotes)}</p>` : ''}
                  </div>
                </div>
                ${photosBlock(rec.faultPhotos, 'Foto Kerosakan')}
                ${photosBlock(rec.repairPhotos, 'Foto Setelah Pembaikan')}
                <div class="fault-card-actions" style="margin-top:10px;">
                  <div class="btn-row">
                    <button class="btn btn-xs btn-secondary" data-edit-fault="${escapeHtml(rec.id)}" data-logger-id="${escapeHtml(logger.id)}" data-open-tab="0" type="button">Kemaskini Pengambilan</button>
                    <button class="btn btn-xs btn-primary" data-edit-fault="${escapeHtml(rec.id)}" data-logger-id="${escapeHtml(logger.id)}" data-open-tab="1" type="button">Kerosakan &amp; Pembaikan</button>
                  </div>
                  <button class="btn btn-xs btn-ghost text-danger" data-delete-fault="${escapeHtml(rec.id)}" data-logger-id="${escapeHtml(logger.id)}" type="button">Padam Rekod</button>
                </div>
              </div>
            `;
          }).join('')}</div>`
      }
    `;

    showModal('detailModal');
  }

  // Fault Form Modal
  function setFaultModalTab(idx) {
    currentTabIndex = Math.max(0, Math.min(TAB_IDS.length - 1, idx));
    document.querySelectorAll('.modal-tab').forEach((t, i) => t.classList.toggle('active', i === currentTabIndex));
    document.querySelectorAll('.tab-panel').forEach((p, i) => p.classList.toggle('active', i === currentTabIndex));
    document.getElementById('btnPrevTab').hidden = currentTabIndex === 0;
    document.getElementById('btnNextTab').hidden = currentTabIndex === TAB_IDS.length - 1;
    const formEl = document.getElementById('faultForm');
    if (formEl) formEl.scrollTop = 0;
  }

  function populateLoggerSelect(selectedId) {
    const sel = document.getElementById('fLoggerId');
    if (state.loggers.length === 0) {
      sel.innerHTML = '<option value="">— Sila tambah data logger dahulu —</option>';
      return;
    }
    sel.innerHTML = state.loggers.map((l) => `<option value="${escapeHtml(l.id)}">${escapeHtml(l.id)} — ${escapeHtml(l.category)} (${escapeHtml(l.location.name)})</option>`).join('');
    if (selectedId && state.loggers.some((l) => l.id === selectedId)) sel.value = selectedId;
    updateFaultLoggerLocationPreview(false);
  }

  function updateFaultLoggerLocationPreview(overwriteInputs) {
    const id = document.getElementById('fLoggerId').value;
    const logger = state.loggers.find((l) => l.id === id);
    const hint = document.getElementById('fLoggerLocationPreview');
    if (!logger) {
      hint.textContent = '';
      return;
    }
    hint.textContent = `Wilayah berdaftar: ${logger.location.name}`;
    if (overwriteInputs || !document.getElementById('fLocationOverride').value) {
      document.getElementById('fLocationOverride').value = logger.location.name;
      document.getElementById('fLat').value = logger.location.lat || '';
      document.getElementById('fLng').value = logger.location.lng || '';
      document.getElementById('fRetrievalLat').value = logger.location.lat || '';
      document.getElementById('fRetrievalLng').value = logger.location.lng || '';
    }
    const knownTypes = ['Xilog+', 'Xilog 4G', 'Cello', 'i20'];
    const typeEl = document.getElementById('fLoggerType');
    if (typeEl && (overwriteInputs || !typeEl.value) && knownTypes.includes(logger.category)) {
      typeEl.value = logger.category;
    }
    const dmaEl = document.getElementById('fDmaId');
    if (dmaEl && (overwriteInputs || !dmaEl.value)) {
      dmaEl.value = logger.id;
    }
    const unitEl = document.getElementById('fLoggerUnitId');
    if (unitEl && (overwriteInputs || !unitEl.value)) {
      unitEl.value = logger.serialNo || '';
    }
  }

  function renderPhotoPreviews(key, elId) {
    const el = document.getElementById(elId);
    const arr = pendingPhotos[key] || [];
    el.innerHTML = arr.map((src, idx) => `
      <div class="photo-thumb">
        <img src="${src}" alt="Lampiran ${idx + 1}" data-open-lightbox="${escapeHtml(src)}" data-lightbox-cap="Pratonton Foto" />
        <button class="photo-remove" type="button" data-remove-photo="${key}" data-photo-idx="${idx}" title="Buang foto">✕</button>
      </div>
    `).join('');
  }

  function openFaultModal(presetLoggerId = null, recordId = null, initialTab = 0) {
    if (state.loggers.length === 0) {
      showToast('Sila daftar sekurang-kurangnya satu data logger terlebih dahulu.', 'error');
      openLoggerModal();
      return;
    }

    document.getElementById('faultForm').reset();
    document.getElementById('fRecordId').value = '';
    pendingPhotos = { faultPhotos: [], repairPhotos: [] };
    populateLoggerSelect(presetLoggerId);

    const logger = state.loggers.find((l) => l.id === document.getElementById('fLoggerId').value);
    let existing = null;
    if (logger) {
      existing = recordId
        ? (logger.records || []).find((r) => r.id === recordId)
        : getActiveFaultRecord(logger);
    }

    if (existing) {
      document.getElementById('faultModalTitle').textContent = `Kemaskini Rekod Kerosakan — ${logger.id}`;
      document.getElementById('fRecordId').value = existing.id;
      document.getElementById('fLoggerId').disabled = Boolean(recordId);
      document.getElementById('fRecordStatus').value = existing.status || 'rosak';
      document.getElementById('fSeverity').value = existing.severity || 'Sederhana';
      document.getElementById('fFaultDate').value = toLocalInputValue(existing.faultDate) || nowLocalInput();
      const faultTypeEl = document.getElementById('fFaultType');
      const fVal = existing.faultType || 'SD CARD FAIL';
      if (!Array.from(faultTypeEl.options).some((o) => o.value === fVal)) {
        const opt = document.createElement('option');
        opt.value = fVal;
        opt.textContent = fVal;
        faultTypeEl.appendChild(opt);
      }
      faultTypeEl.value = fVal;
      document.getElementById('fFaultDesc').value = existing.faultDescription || '';
      const repEl = document.getElementById('fReportedBy');
      const rVal = existing.reportedBy || '';
      if (rVal && !Array.from(repEl.options).some((o) => o.value === rVal)) {
        const opt = document.createElement('option');
        opt.value = rVal;
        opt.textContent = rVal;
        repEl.appendChild(opt);
      }
      repEl.value = rVal;
      document.getElementById('fLocationOverride').value = existing.locationName || logger.location.name;
      document.getElementById('fLat').value = existing.lat || '';
      document.getElementById('fLng').value = existing.lng || '';

      document.getElementById('fRetrievalDate').value = toLocalInputValue(existing.retrievalDate);
      document.getElementById('fUnitRemoved').value = existing.unitRemoved || 'kekal';
      document.getElementById('fLoggerType').value = existing.loggerType || '';
      document.getElementById('fDmaId').value = existing.dmaId || '';
      document.getElementById('fLoggerUnitId').value = existing.loggerUnitId || logger.serialNo || '';
      document.getElementById('fDataFormat').value = existing.dataFormat || '';
      document.getElementById('fRetrievalLat').value = existing.retrievalLat || '';
      document.getElementById('fRetrievalLng').value = existing.retrievalLng || '';

      document.getElementById('fPostVerified').value = existing.postDataVerified || 'belum';
      document.getElementById('fRepairDate').value = toLocalInputValue(existing.repairDate);
      document.getElementById('fRepairedBy').value = existing.repairedBy || '';
      document.getElementById('fRepairAction').value = existing.repairAction || '';
      document.getElementById('fPartsReplaced').value = existing.partsReplaced || '';
      document.getElementById('fPostReading').value = existing.postReadingValue || '';
      document.getElementById('fPostInterval').value = existing.postInterval || '';
      document.getElementById('fRepairNotes').value = existing.repairNotes || '';

      pendingPhotos = {
        faultPhotos: [...(existing.faultPhotos || [])],
        repairPhotos: [...(existing.repairPhotos || [])],
      };
    } else {
      document.getElementById('faultModalTitle').textContent = 'Laporan Pengambilan Data Logger Terkini';
      document.getElementById('fLoggerId').disabled = false;
      document.getElementById('fUnitRemoved').value = 'diambil';
      document.getElementById('fRetrievalDate').value = nowLocalInput();
      document.getElementById('fFaultDate').value = nowLocalInput();
      document.getElementById('fRecordStatus').value = 'diambil';
      document.getElementById('fSeverity').value = 'Tinggi';
      updateFaultLoggerLocationPreview(true);
    }

    renderPhotoPreviews('faultPhotos', 'fFaultPhotoPreview');
    renderPhotoPreviews('repairPhotos', 'fRepairPhotoPreview');

    setFaultModalTab(initialTab);
    updateRepairDurationPreview();
    updateRetrievalMapPreview();
    showModal('faultModal');
  }

  function handleFaultSubmit(e) {
    e.preventDefault();
    const loggerId = document.getElementById('fLoggerId').value;
    const logger = state.loggers.find((l) => l.id === loggerId);
    if (!logger) {
      showToast('Sila pilih data logger.', 'error');
      return;
    }

    const rawDesc = document.getElementById('fFaultDesc').value.trim();
    const rawLoc = document.getElementById('fLocationOverride').value.trim();
    const desc = rawDesc || 'Menunggu laporan kerosakan terperinci selepas pengambilan data logger.';
    const locName = rawLoc || logger.location.name;

    let statusVal = document.getElementById('fRecordStatus').value;
    const existingRecordForStatus = (logger.records || []).find((r) => r.id === document.getElementById('fRecordId').value);
    const retrievedVal = existingRecordForStatus ? (existingRecordForStatus.retrieved || 'ya') : 'ya';
    const verifiedVal = document.getElementById('fPostVerified').value;

    // Lifecycle driven by retrieval: stays open as an active fault report until repair is verified complete
    if (statusVal === 'selesai_pantau') {
      // Keep explicit "Siap Dibaik Pulih (Dalam Pemantauan)" green status
    } else if (verifiedVal === 'normal' || statusVal === 'selesai') {
      statusVal = 'selesai';
    } else if (verifiedVal === 'pantau') {
      statusVal = 'pantau';
    } else if (retrievedVal !== 'belum' && !['diambil', 'rosak', 'pembaikan', 'pantau', 'selesai_pantau'].includes(statusVal)) {
      statusVal = 'diambil';
    }

    const isDoneStatus = statusVal === 'selesai' || statusVal === 'selesai_pantau' || verifiedVal === 'normal';
    const retrievalDateVal = document.getElementById('fRetrievalDate').value
      || (existingRecordForStatus && toLocalInputValue(existingRecordForStatus.retrievalDate))
      || '';
    const faultDateVal = document.getElementById('fFaultDate').value
      || (existingRecordForStatus && toLocalInputValue(existingRecordForStatus.faultDate))
      || retrievalDateVal
      || nowLocalInput();
    const repairDateVal = document.getElementById('fRepairDate').value
      || (isDoneStatus ? ((existingRecordForStatus && toLocalInputValue(existingRecordForStatus.repairDate)) || nowLocalInput()) : '');

    const recordData = {
      id: document.getElementById('fRecordId').value || `REC-${Date.now()}`,
      createdAt: new Date().toISOString(),
      status: statusVal,
      severity: document.getElementById('fSeverity').value,
      faultDate: faultDateVal,
      faultType: document.getElementById('fFaultType').value,
      faultDescription: desc,
      reportedBy: document.getElementById('fReportedBy').value.trim(),
      locationName: locName,
      lat: document.getElementById('fLat').value.trim(),
      lng: document.getElementById('fLng').value.trim(),

      retrieved: retrievedVal,
      retrievalDate: retrievalDateVal,
      unitRemoved: document.getElementById('fUnitRemoved').value,
      loggerType: document.getElementById('fLoggerType').value,
      dmaId: document.getElementById('fDmaId').value.trim(),
      loggerUnitId: document.getElementById('fLoggerUnitId').value.trim(),
      dataFormat: document.getElementById('fDataFormat').value,
      retrievalLat: document.getElementById('fRetrievalLat').value.trim(),
      retrievalLng: document.getElementById('fRetrievalLng').value.trim(),

      postDataVerified: verifiedVal,
      repairDate: repairDateVal,
      repairedBy: document.getElementById('fRepairedBy').value.trim(),
      repairAction: document.getElementById('fRepairAction').value.trim(),
      partsReplaced: document.getElementById('fPartsReplaced').value.trim(),
      postReadingValue: document.getElementById('fPostReading').value.trim(),
      postInterval: document.getElementById('fPostInterval').value.trim(),
      repairNotes: document.getElementById('fRepairNotes').value.trim(),

      faultPhotos: [...pendingPhotos.faultPhotos],
      repairPhotos: [...pendingPhotos.repairPhotos],
    };
    recordData.repairDuration = calcRepairDuration(recordData).done ? calcRepairDuration(recordData).shortLabel : calcRepairDuration(recordData).label;

    if (!Array.isArray(logger.records)) logger.records = [];
    const existingIdx = logger.records.findIndex((r) => r.id === recordData.id);
    if (existingIdx >= 0) {
      recordData.createdAt = logger.records[existingIdx].createdAt || recordData.createdAt;
      logger.records[existingIdx] = recordData;
    } else {
      logger.records.unshift(recordData);
    }

    // Update logger location if user supplied GPS
    const activeLat = recordData.retrievalLat || recordData.lat;
    const activeLng = recordData.retrievalLng || recordData.lng;
    if (activeLat && activeLng) {
      logger.location.lat = activeLat;
      logger.location.lng = activeLng;
    }
    if (recordData.loggerUnitId) {
      logger.serialNo = recordData.loggerUnitId;
    }
    syncLoggerStatus(logger);
    saveState();
    autoPushSheet({
      action: 'upsertRecord',
      dmaId: logger.id,
      logger: stripPhotosForSheet(logger),
      record: stripPhotosForSheet(recordData),
    });
    hideModal('faultModal');
    renderAll();
    if (!document.getElementById('detailModal').hidden) openLoggerDetail(logger.id);
    showToast(
      statusVal === 'selesai'
        ? 'Pembaikan disahkan — laporan kerosakan ditutup!'
        : (existingIdx >= 0 ? 'Rekod berjaya dikemaskini.' : 'Laporan pengambilan disimpan — status laporan kerosakan kini AKTIF.'),
      'success'
    );
  }

  // Logger Add/Edit Modal
  function openLoggerModal(editId = null) {
    document.getElementById('loggerForm').reset();
    document.getElementById('lOriginalId').value = '';
    const idInput = document.getElementById('lId');

    if (editId) {
      const l = state.loggers.find((x) => x.id === editId);
      if (!l) return;
      document.getElementById('loggerModalTitle').textContent = `Edit Data Logger — ${l.id}`;
      document.getElementById('lOriginalId').value = l.id;
      idInput.value = l.id;
      idInput.disabled = true;
      document.getElementById('lStatus').value = l.status;
      const catEl = document.getElementById('lCategory');
      catEl.value = Array.from(catEl.options).some((o) => o.value === l.category) ? l.category : 'Lain-lain';
      document.getElementById('lSerial').value = l.serialNo || '';
      const locEl = document.getElementById('lLocationName');
      locEl.value = Array.from(locEl.options).some((o) => o.value === l.location.name) ? l.location.name : 'WTGH1';
      document.getElementById('lLat').value = l.location.lat || '';
      document.getElementById('lLng').value = l.location.lng || '';
      document.getElementById('lAccessNotes').value = l.location.accessNotes || '';
    } else {
      document.getElementById('loggerModalTitle').textContent = 'Tambah Data Logger Terkini';
      idInput.disabled = false;
      idInput.value = '';
    }

    showModal('loggerModal');
  }

  function handleLoggerSubmit(e) {
    e.preventDefault();
    const originalId = document.getElementById('lOriginalId').value;
    const id = document.getElementById('lId').value.trim().toUpperCase();
    const locName = document.getElementById('lLocationName').value.trim();

    if (!id || !locName) {
      showToast('Sila lengkapkan semua medan wajib bertanda *.', 'error');
      return;
    }

    if (!originalId && state.loggers.some((l) => l.id.toUpperCase() === id)) {
      showToast(`DMA ID "${id}" telah wujud. Gunakan DMA ID lain.`, 'error');
      return;
    }

    const payload = {
      id,
      category: document.getElementById('lCategory').value,
      serialNo: document.getElementById('lSerial').value.trim(),
      status: document.getElementById('lStatus').value,
      location: {
        name: locName,
        lat: document.getElementById('lLat').value.trim(),
        lng: document.getElementById('lLng').value.trim(),
        accessNotes: document.getElementById('lAccessNotes').value.trim(),
      },
      lastUpdated: nowLocalInput(),
    };

    if (originalId) {
      const idx = state.loggers.findIndex((l) => l.id === originalId);
      if (idx >= 0) {
        state.loggers[idx] = { ...state.loggers[idx], ...payload, id: originalId };
      }
    } else {
      state.loggers.unshift({ ...payload, records: [] });
    }

    saveState();
    const savedLogger = state.loggers.find((l) => l.id === (originalId || id));
    if (savedLogger) autoPushSheet({ action: 'upsertLogger', logger: stripPhotosForSheet(savedLogger) });
    hideModal('loggerModal');
    renderAll();
    if (!document.getElementById('detailModal').hidden && originalId) openLoggerDetail(originalId);
    showToast(originalId ? 'Maklumat data logger dikemaskini.' : `Data logger ${id} berjaya ditambah.`, 'success');
  }

  // GPS Helper
  function captureGps(latId, lngId, btnEl) {
    if (!navigator.geolocation) {
      showToast('Pelayar ini tidak menyokong GPS/Geolocation.', 'error');
      return;
    }
    const origText = btnEl.textContent;
    btnEl.disabled = true;
    btnEl.textContent = 'Mengesan...';
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        document.getElementById(latId).value = pos.coords.latitude.toFixed(6);
        document.getElementById(lngId).value = pos.coords.longitude.toFixed(6);
        if (latId === 'fRetrievalLat') updateRetrievalMapPreview();
        btnEl.disabled = false;
        btnEl.textContent = origText;
        showToast('Koordinat GPS berjaya diambil!', 'success');
      },
      (err) => {
        btnEl.disabled = false;
        btnEl.textContent = origText;
        showToast(`Gagal mendapatkan GPS: ${err.message}`, 'error');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  // Photo Compression
  function handlePhotoInput(inputEl, targetKey, previewElId) {
    const files = Array.from(inputEl.files || []);
    if (!files.length) return;
    files.forEach((file) => {
      if (!file.type.startsWith('image/')) return;
      if ((pendingPhotos[targetKey]?.length || 0) >= 4) {
        showToast('Maksimum 4 foto bagi setiap bahagian.', 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 900;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width >= height) { height = Math.round((height * maxDim) / width); width = maxDim; }
            else { width = Math.round((width * maxDim) / height); height = maxDim; }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          canvas.getContext('2d').drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
          pendingPhotos[targetKey].push(dataUrl);
          renderPhotoPreviews(targetKey, previewElId);
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
    inputEl.value = '';
  }

  // Exports
  function csvCell(v) {
    const s = String(v ?? '').replace(/"/g, '""');
    return `"${s}"`;
  }

  function downloadFile(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function exportLoggersCsv() {
    const header = ['DMA ID', 'Brand / Jenis Logger', 'LOGGER ID', 'Status Terkini', 'Wilayah / Zon', 'Latitud', 'Longitud', 'Nota Akses', 'Bil. Rekod Aktif', 'Kemaskini Terakhir'];
    const rows = state.loggers.map((l) => [
      l.id, l.category, l.serialNo || '', STATUS_META[l.status]?.label || l.status,
      l.location.name, l.location.lat || '', l.location.lng || '',
      l.location.accessNotes || '',
      (l.records || []).filter((r) => r.status !== 'selesai').length,
      l.lastUpdated,
    ]);
    const csv = '\uFEFF' + [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
    downloadFile(csv, `status_data_logger_${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8;');
    showToast('Fail CSV status logger dimuat turun.', 'success');
  }

  function exportFaultsCsv() {
    const header = [
      'ID Rekod', 'DMA ID', 'Brand / Jenis Logger', 'Wilayah / Lokasi Kejadian', 'Latitud', 'Longitud',
      'Status Rekod', 'Keutamaan', 'Tarikh Kerosakan', 'Jenis Kerosakan', 'Penerangan Kerosakan', 'Dilaporkan Oleh',
      'Status Pengambilan Data', 'Tarikh Pengambilan', 'Status Unit', 'Jenis Data Logger', 'DMA ID', 'LOGGER ID', 'Format Fail', 'Latitud Pengambilan', 'Longitud Pengambilan',
      'Pengesahan Selepas Pembaikan', 'Kadar Masa Pembaikan', 'Tarikh Siap Pembaikan', 'Dibaiki Oleh', 'Tindakan Pembaikan', 'Alat Ganti', 'Bacaan Ujian Selepas Pembaikan', 'Sela Masa', 'Catatan Pengesahan',
    ];
    const rows = getAllFaultRecords().map(({ logger, rec }) => [
      rec.id, logger.id, logger.category, rec.locationName || logger.location.name, rec.lat || logger.location.lat, rec.lng || logger.location.lng,
      STATUS_META[rec.status]?.label || rec.status, rec.severity, rec.faultDate, rec.faultType, rec.faultDescription, rec.reportedBy,
      RETRIEVAL_LABELS[rec.retrieved] || rec.retrieved, rec.retrievalDate, UNIT_REMOVED_LABELS[rec.unitRemoved] || rec.unitRemoved, rec.loggerType || '', rec.dmaId || '', rec.loggerUnitId || logger.serialNo || '', rec.dataFormat, rec.retrievalLat || '', rec.retrievalLng || '',
      VERIFIED_LABELS[rec.postDataVerified] || rec.postDataVerified, calcRepairDuration(rec).label, rec.repairDate, rec.repairedBy, rec.repairAction, rec.partsReplaced, rec.postReadingValue, rec.postInterval, rec.repairNotes,
    ]);
    const csv = '\uFEFF' + [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
    downloadFile(csv, `rekod_kerosakan_logger_${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8;');
    showToast('Fail CSV kerosakan & pembaikan dimuat turun.', 'success');
  }

  function exportJson() {
    downloadFile(JSON.stringify(state, null, 2), `loggertrack_backup_${new Date().toISOString().slice(0, 10)}.json`, 'application/json');
    showToast('Sandaran JSON berjaya dimuat turun.', 'success');
  }

  function importJson(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        if (!parsed || !Array.isArray(parsed.loggers)) throw new Error('Format JSON tidak sah');
        normalizeLoggersDates(parsed.loggers);
        state = parsed;
        saveState();
        renderAll();
        showToast('Data sandaran JSON berjaya dipulihkan!', 'success');
      } catch (err) {
        showToast(`Gagal import JSON: ${err.message}`, 'error');
      }
    };
    reader.readAsText(file);
  }

  // Event Wiring
  function bindEvents() {
    // Navigation
    document.querySelectorAll('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    document.querySelectorAll('[data-goto]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.goto));
    });

    // Primary CTAs
    ['btnQuickFaultSidebar', 'btnQuickFaultTop'].forEach((id) => {
      document.getElementById(id).addEventListener('click', () => openFaultModal());
    });
    ['btnAddLoggerTop', 'btnAddLoggerLoc'].forEach((id) => {
      document.getElementById(id).addEventListener('click', () => openLoggerModal());
    });

    // Role Switch (Technician Non-Admin / Admin PIN)
    ['btnRoleSwitchSidebar', 'btnRoleSwitchTop'].forEach((id) => {
      document.getElementById(id)?.addEventListener('click', openAdminRoleModal);
    });
    document.getElementById('adminLoginForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const entered = (document.getElementById('adminPinInput')?.value || '').trim();
      if (entered !== getAdminPin()) {
        showToast('PIN Admin tidak sah. Sila cuba lagi.', 'error');
        document.getElementById('adminPinInput')?.select();
        return;
      }
      setAdminMode(true);
      hideModal('adminRoleModal');
      renderAll();
      showToast('Mod Admin diaktifkan — tab Laporan & Data kini dibuka.', 'success');
    });
    document.getElementById('btnExitAdminMode')?.addEventListener('click', () => {
      setAdminMode(false);
      hideModal('adminRoleModal');
      renderAll();
      showToast('Kembali ke Mod Juruteknik (Non-Admin).', 'success');
    });
    document.getElementById('adminChangePinForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const newPin = (document.getElementById('adminNewPinInput')?.value || '').trim();
      const confirmPin = (document.getElementById('adminConfirmPinInput')?.value || '').trim();
      if (newPin.length < 4) {
        showToast('PIN baharu mestilah sekurang-kurangnya 4 aksara.', 'error');
        return;
      }
      if (newPin !== confirmPin) {
        showToast('Pengesahan PIN baharu tidak sepadan.', 'error');
        return;
      }
      try {
        localStorage.setItem(ADMIN_PIN_KEY, newPin);
      } catch (err) {
        showToast('Gagal menyimpan PIN baharu.', 'error');
        return;
      }
      e.target.reset();
      showToast('PIN Admin berjaya dikemaskini!', 'success');
    });

    // Demo Banner & Reset
    document.getElementById('btnClearDemo').addEventListener('click', () => {
      if (!isAdminMode) {
        showToast('Tindakan ini hanya dibenarkan dalam Mod Admin.', 'error');
        return;
      }
      openConfirm(
        'Kosongkan Data Contoh?',
        'Semua data contoh akan dipadam supaya anda boleh mula memasukkan data logger sebenar anda.',
        () => {
          state = { isDemo: false, lastSaved: new Date().toISOString(), loggers: [] };
          saveState();
          renderAll();
          showToast('Data contoh telah dikosongkan.', 'success');
        }
      );
    });
    document.getElementById('btnResetDemoData').addEventListener('click', () => {
      if (!isAdminMode) {
        showToast('Tindakan ini hanya dibenarkan dalam Mod Admin.', 'error');
        return;
      }
      openConfirm(
        'Muat Semula Data Contoh?',
        'Tindakan ini akan menggantikan data semasa dengan set data contoh Malaysia.',
        () => {
          state = createDemoState();
          saveState();
          renderAll();
          showToast('Data contoh telah dimuat semula.', 'success');
        }
      );
    });

    // Filters & Search
    document.getElementById('faultSearch').addEventListener('input', renderFaults);
    document.querySelectorAll('#faultFilterPills .pill').forEach((p) => {
      p.addEventListener('click', () => {
        faultFilter = p.dataset.faultFilter;
        renderFaults();
      });
    });

    document.getElementById('loggerSearch').addEventListener('input', renderLoggers);
    document.getElementById('loggerSort').addEventListener('change', renderLoggers);
    document.querySelectorAll('#loggerFilterPills .pill').forEach((p) => {
      p.addEventListener('click', () => {
        loggerStatusFilter = p.dataset.statusFilter;
        renderLoggers();
      });
    });
    document.getElementById('btnViewCards').addEventListener('click', () => { loggerViewMode = 'cards'; renderLoggers(); });
    document.getElementById('btnViewTable').addEventListener('click', () => { loggerViewMode = 'table'; renderLoggers(); });
    document.getElementById('btnMapGoogle')?.addEventListener('click', () => { mapViewMode = 'google'; renderLocations(); });
    document.getElementById('btnMapPlot')?.addEventListener('click', () => { mapViewMode = 'plot'; renderLocations(); });

    // Modal tabs & controls
    document.querySelectorAll('.modal-tab').forEach((tab, idx) => {
      tab.addEventListener('click', () => setFaultModalTab(idx));
    });
    document.getElementById('btnPrevTab').addEventListener('click', () => setFaultModalTab(currentTabIndex - 1));
    document.getElementById('btnNextTab').addEventListener('click', () => setFaultModalTab(currentTabIndex + 1));

    document.getElementById('fLoggerId').addEventListener('change', (e) => {
      openFaultModal(e.target.value, null, currentTabIndex);
    });
    ['fRetrievalLat', 'fRetrievalLng'].forEach((id) => {
      document.getElementById(id).addEventListener('change', updateRetrievalMapPreview);
      document.getElementById(id).addEventListener('input', updateRetrievalMapPreview);
    });
    ['fRetrievalDate', 'fFaultDate', 'fRepairDate'].forEach((id) => {
      document.getElementById(id).addEventListener('change', updateRepairDurationPreview);
      document.getElementById(id).addEventListener('input', updateRepairDurationPreview);
    });
    document.getElementById('fRecordStatus').addEventListener('change', (e) => {
      if ((e.target.value === 'selesai' || e.target.value === 'selesai_pantau') && !document.getElementById('fRepairDate').value) {
        document.getElementById('fRepairDate').value = nowLocalInput();
      }
      updateRepairDurationPreview();
    });
    document.getElementById('fPostVerified').addEventListener('change', (e) => {
      if (e.target.value === 'normal' && !document.getElementById('fRepairDate').value) {
        document.getElementById('fRepairDate').value = nowLocalInput();
      }
      if (e.target.value === 'pantau') {
        document.getElementById('fRecordStatus').value = 'pantau';
      } else if (e.target.value === 'normal') {
        document.getElementById('fRecordStatus').value = 'selesai';
      }
      updateRepairDurationPreview();
    });
    document.getElementById('faultForm').addEventListener('submit', handleFaultSubmit);
    document.getElementById('loggerForm').addEventListener('submit', handleLoggerSubmit);

    document.getElementById('btnGetFaultGps')?.addEventListener('click', (e) => captureGps('fLat', 'fLng', e.currentTarget));
    document.getElementById('btnGetRetrievalGps').addEventListener('click', (e) => captureGps('fRetrievalLat', 'fRetrievalLng', e.currentTarget));
    document.getElementById('btnCopyFaultGpsToRetrieval').addEventListener('click', () => {
      const id = document.getElementById('fLoggerId').value;
      const logger = state.loggers.find((l) => l.id === id);
      const lat = logger?.location?.lat || document.getElementById('fLat').value.trim();
      const lng = logger?.location?.lng || document.getElementById('fLng').value.trim();
      document.getElementById('fRetrievalLat').value = lat;
      document.getElementById('fRetrievalLng').value = lng;
      updateRetrievalMapPreview();
      showToast('LOKASI LOGGER berdaftar disalin.', 'success');
    });
    document.getElementById('btnGetLoggerGps').addEventListener('click', (e) => captureGps('lLat', 'lLng', e.currentTarget));

    document.getElementById('fFaultPhotoInput').addEventListener('change', (e) => handlePhotoInput(e.target, 'faultPhotos', 'fFaultPhotoPreview'));
    document.getElementById('fRepairPhotoInput').addEventListener('change', (e) => handlePhotoInput(e.target, 'repairPhotos', 'fRepairPhotoPreview'));

    // Close modals
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => hideModal(btn.dataset.closeModal));
    });
    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) hideModal(backdrop.id);
      });
    });

    // Confirm Modal
    document.getElementById('btnConfirmCancel').addEventListener('click', () => {
      confirmCallback = null;
      hideModal('confirmModal');
    });
    document.getElementById('btnConfirmOk').addEventListener('click', () => {
      const fn = confirmCallback;
      confirmCallback = null;
      hideModal('confirmModal');
      if (typeof fn === 'function') fn();
    });

    // Lightbox
    document.getElementById('lightboxClose').addEventListener('click', () => {
      document.getElementById('lightbox').hidden = true;
    });
    document.getElementById('lightbox').addEventListener('click', (e) => {
      if (e.target.id === 'lightbox') document.getElementById('lightbox').hidden = true;
    });

    // Exports
    document.getElementById('btnSheetSaveTest').addEventListener('click', async () => {
      const url = document.getElementById('sheetUrlInput').value.trim();
      const token = document.getElementById('sheetTokenInput').value;
      const autoSync = document.getElementById('sheetAutoSyncInput').checked;
      if (!url || !url.startsWith('https://')) {
        showToast('Sila masukkan URL Web App Google Apps Script yang sah (https://...).', 'error');
        return;
      }
      sheetConfig.url = url;
      sheetConfig.token = token;
      sheetConfig.autoSync = autoSync;
      saveSheetConfig();
      const ok = await sheetPull(false);
      if (ok && state.loggers.length === 0) {
        showToast('Sambungan berjaya! Sheet masih kosong — anda boleh mula tambah data atau klik Hantar Semua.', 'success');
      }
    });
    document.getElementById('sheetAutoSyncInput').addEventListener('change', (e) => {
      sheetConfig.autoSync = e.target.checked;
      saveSheetConfig();
      showToast(sheetConfig.autoSync ? 'Segerak automatik diaktifkan.' : 'Segerak automatik dimatikan.', 'success');
    });
    document.getElementById('btnSheetPull').addEventListener('click', () => {
      sheetPull(false);
    });
    document.getElementById('btnSheetPushAll').addEventListener('click', () => {
      if (!sheetConfig.url) {
        showToast('Sila simpan URL Google Apps Script terlebih dahulu.', 'error');
        return;
      }
      openConfirm(
        'Hantar Semua Data ke Google Sheets?',
        `Tindakan ini akan menggantikan kandungan Google Sheets dengan ${state.loggers.length} rekod data logger semasa dari peranti ini.`,
        async () => {
          const clean = state.loggers.map(stripPhotosForSheet);
          const ok = await sheetPost({ action: 'syncAll', loggers: clean }, false);
          if (ok) showToast('Semua data berjaya dihantar ke Google Sheets!', 'success');
        }
      );
    });
    document.getElementById('btnSheetDisconnect').addEventListener('click', () => {
      if (!sheetConfig.url) return;
      openConfirm(
        'Putuskan Sambungan Google Sheets?',
        'Data tempatan pada peranti ini tidak akan dipadam. Anda boleh sambung semula bila-bila masa.',
        () => {
          sheetConfig = { url: '', token: '', autoSync: true, lastSync: '', sheetName: '' };
          saveSheetConfig();
          renderSheetConfigInputs();
          showToast('Sambungan Google Sheets diputuskan.', 'success');
        }
      );
    });

    document.getElementById('btnExportLoggersCsv').addEventListener('click', exportLoggersCsv);
    document.getElementById('btnExportFaultsCsv').addEventListener('click', exportFaultsCsv);
    document.getElementById('btnExportJson').addEventListener('click', exportJson);
    document.getElementById('inputImportJson').addEventListener('change', (e) => {
      importJson(e.target.files?.[0]);
      e.target.value = '';
    });
    document.getElementById('reportMonthFilter')?.addEventListener('change', (e) => {
      reportMonthFilter = e.target.value || 'all';
      renderReports();
    });

    document.getElementById('btnPrintReport').addEventListener('click', () => {
      renderReports();
      window.print();
    });
    document.getElementById('btnPrintCeoTop')?.addEventListener('click', () => {
      renderReports();
      window.print();
    });

    // Global delegated clicks
    document.body.addEventListener('click', (e) => {
      const pinSel = e.target.closest('[data-select-map-pin]');
      if (pinSel) {
        selectedPinId = pinSel.dataset.selectMapPin;
        renderLocations();
        document.getElementById('coordMapWrap')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }

      const viewBtn = e.target.closest('[data-view-logger]');
      if (viewBtn) {
        openLoggerDetail(viewBtn.dataset.viewLogger);
        return;
      }

      const newFaultFor = e.target.closest('[data-new-fault-for]');
      if (newFaultFor) {
        openFaultModal(newFaultFor.dataset.newFaultFor, null, 0);
        return;
      }

      const editFault = e.target.closest('[data-edit-fault]');
      if (editFault) {
        const tabIdx = parseInt(editFault.dataset.openTab || '0', 10);
        openFaultModal(editFault.dataset.loggerId, editFault.dataset.editFault, tabIdx);
        return;
      }

      const delFault = e.target.closest('[data-delete-fault]');
      if (delFault) {
        if (!isAdminMode) {
          showToast('Pemadaman rekod hanya dibenarkan dalam Mod Admin.', 'error');
          return;
        }
        const loggerId = delFault.dataset.loggerId;
        const recId = delFault.dataset.deleteFault;
        openConfirm('Padam Rekod Kerosakan?', 'Rekod ini (termasuk data pengambilan & pembaikan) akan dipadam kekal.', () => {
          const logger = state.loggers.find((l) => l.id === loggerId);
          if (!logger) return;
          logger.records = (logger.records || []).filter((r) => r.id !== recId);
          syncLoggerStatus(logger);
          saveState();
          autoPushSheet({
            action: 'deleteRecord',
            recordId: recId,
            logger: stripPhotosForSheet(logger),
          });
          renderAll();
          if (!document.getElementById('detailModal').hidden) openLoggerDetail(loggerId);
          showToast('Rekod kerosakan dipadam.', 'success');
        });
        return;
      }

      const dAddFault = e.target.closest('[data-detail-add-fault]');
      if (dAddFault) {
        openFaultModal(dAddFault.dataset.detailAddFault, null, 0);
        return;
      }

      const dEditLogger = e.target.closest('[data-detail-edit-logger]');
      if (dEditLogger) {
        openLoggerModal(dEditLogger.dataset.detailEditLogger);
        return;
      }

      const dDelLogger = e.target.closest('[data-detail-del-logger]');
      if (dDelLogger) {
        if (!isAdminMode) {
          showToast('Pemadaman data logger hanya dibenarkan dalam Mod Admin.', 'error');
          return;
        }
        const id = dDelLogger.dataset.detailDelLogger;
        openConfirm(`Padam Data Logger ${id}?`, 'Semua rekod kerosakan yang berkaitan dengan unit ini juga akan dipadam.', () => {
          state.loggers = state.loggers.filter((l) => l.id !== id);
          saveState();
          autoPushSheet({ action: 'deleteLogger', id });
          hideModal('detailModal');
          renderAll();
          showToast(`Data logger ${id} dipadam.`, 'success');
        });
        return;
      }

      const copyBtn = e.target.closest('[data-copy-coords]');
      if (copyBtn) {
        const txt = copyBtn.dataset.copyCoords;
        if (navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(txt).then(() => showToast(`Koordinat disalin: ${txt}`, 'success'));
        } else {
          showToast(`Koordinat: ${txt}`);
        }
        return;
      }

      const remPhoto = e.target.closest('[data-remove-photo]');
      if (remPhoto) {
        const key = remPhoto.dataset.removePhoto;
        const idx = parseInt(remPhoto.dataset.photoIdx, 10);
        pendingPhotos[key].splice(idx, 1);
        const mapId = { faultPhotos: 'fFaultPhotoPreview', repairPhotos: 'fRepairPhotoPreview' };
        renderPhotoPreviews(key, mapId[key]);
        return;
      }

      const lb = e.target.closest('[data-open-lightbox]');
      if (lb) {
        document.getElementById('lightboxImg').src = lb.dataset.openLightbox;
        document.getElementById('lightboxCaption').textContent = lb.dataset.lightboxCap || '';
        document.getElementById('lightbox').hidden = false;
      }
    });

    // Keyboard ESC closes modals
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (!document.getElementById('lightbox').hidden) {
        document.getElementById('lightbox').hidden = true;
        return;
      }
      const openModals = Array.from(document.querySelectorAll('.modal-backdrop:not([hidden])'))
        .sort((a, b) => (parseInt(getComputedStyle(a).zIndex, 10) || 0) - (parseInt(getComputedStyle(b).zIndex, 10) || 0));
      if (openModals.length) hideModal(openModals[openModals.length - 1].id);
    });
  }

  // Register Service Worker for offline PWA support
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  bindEvents();
  applyRoleUi();
  renderAll();
  renderSheetConfigInputs();
  if (sheetConfig.url && sheetConfig.autoSync !== false) {
    sheetPull(true);
  }
})();
