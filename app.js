(() => {
  'use strict';

  const STORAGE_KEY = 'loggertrack_my_state_v1';
  const SHEET_CFG_KEY = 'loggertrack_my_sheet_cfg_v1';
  const DEFAULT_SHEET_URL = 'https://script.google.com/macros/s/AKfycbzHEHd6negDWoJydYaUTxlzKE9GSeLbetBZTA7Q6UTX3KV488LJzdsu1u3_vxMXyA-H/exec';
  const PENDING_QUEUE_KEY = 'loggertrack_my_pending_queue_v1';
  const GPS_PROFILE_KEY = 'loggertrack_my_gps_profile_v1';
  const SAVED_PROFILES_KEY = 'loggertrack_my_saved_profiles_v1';
  const GPS_HOLIDAYS_KEY = 'loggertrack_my_gps_holidays_v1';
  const HARIZUL_SEEN_KEY = 'loggertrack_my_harizul_seen_recs_v1';
  const HARIZUL_NOTIFS_KEY = 'loggertrack_my_harizul_notifs_v1';
  const HARIZUL_POLL_MS = 30 * 1000;
  const ADMIN_SESSION_KEY = 'loggertrack_my_admin_session_v1';
  const ADMIN_PIN_KEY = 'loggertrack_my_admin_pin_v1';
  const ADMIN_VERIFIED_KEY = 'loggertrack_my_admin_verified_v1';
  const CLAIM_DL_MONTHS_KEY = 'loggertrack_my_claim_downloaded_months_v1';
  const CLAIM_AUTODL_KEY = 'loggertrack_my_claim_autodl_v1';
  const DEFAULT_ADMIN_PIN = 'admin';

  const GPS_WORK_START_MIN = 8 * 60 + 30;  // 08:30 pagi MYT
  const GPS_WORK_END_MIN = 17 * 60 + 30;   // 05:30 petang MYT
  const GPS_GEOFENCE_RADIUS_M = 100;       // Auto-kesan tapak DMA dalam 100m
  const GPS_CHECK_INTERVAL_MS = 60 * 1000; // Semak setiap 60 saat (jimat kuota 20 staf)
  const GPS_MOVE_THRESHOLD_M = 30;         // Hantar jika bergerak > 30m
  const GPS_HEARTBEAT_MS = 5 * 60 * 1000;  // Heartbeat setiap 5 minit jika statik di tapak
  const GPS_ONLINE_STALE_MS = 10 * 60 * 1000; // Dianggap offline jika tiada ping > 10 minit
  const GPS_ADMIN_POLL_MS = 25 * 1000;     // Auto-refresh peta Admin setiap 25s dalam waktu kerja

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
    claims: { title: 'Tuntutan Claim Bulanan', subtitle: 'Isi borang tuntutan melalui aplikasi & auto-fill terus ke fail Excel 12 tab untuk Unit Kontrak' },
    loggers: { title: 'Senarai Data Logger', subtitle: 'Status terkini, carian, penapis dan lokasi setiap unit' },
    locations: { title: 'Lokasi & Peta Stesen', subtitle: 'Paparan Google Maps mengikut DMA ID & pautan navigasi ke tapak' },
    inventory: { title: 'Stok Alat Ganti', subtitle: 'Pengurusan baki 12 komponen BQ, auto-tolak & amaran stok rendah' },
    reports: { title: 'Laporan & Eksport Data', subtitle: 'Muat turun CSV/JSON, jumlah claim (RM), sandaran data dan cetakan laporan' },
  };

  // 12 Item BQ Rasmi Borang Claim (LAP/01/008/2024 — Millenia Aqua Services Sdn. Bhd.)
  // Nota: Harga unit (unitPrice) hanya dipaparkan dalam Laporan & Data (Admin) & Ruj. BQ Excel sahaja.
  const BQ_CLAIM_ITEMS = [
    {
      id: 'bateri_transmitter',
      sheetName: 'Bateri Transmitter',
      bqCode: '6.2.(i)',
      label: 'Bateri Transmitter',
      defaultFaultLabel: 'PENUKARAN BATERI TRANSMITTER',
      unitPrice: 450,
      bqRef: 'Ruj. BQ :- Bil.6.2.(i)-(Membeli & Mengganti Bateri Transmitter)-RM450.00',
    },
    {
      id: 'pcb_transmitter',
      sheetName: 'PCB Transmitter',
      bqCode: '6.2.(ii)',
      label: 'PCB Transmitter',
      defaultFaultLabel: 'PCB TRANSMETER',
      unitPrice: 4100,
      bqRef: 'Ruj. BQ :- Bil.6.2.(ii)-(Membeli & Mengganti PCB Transmitter)-RM4100.00',
    },
    {
      id: 'remote_cable',
      sheetName: 'Remote Cable',
      bqCode: '6.2.(iii)',
      label: 'Remote Cable',
      defaultFaultLabel: 'REMOTE CABLE',
      unitPrice: 3000,
      bqRef: 'Ruj. BQ :- Bil.6.2.(iii)-(Membeli & Mengganti Remote Cable)-RM3000.00',
    },
    {
      id: 'ultrasonic_transducer',
      sheetName: 'Ultrasonic Transducer',
      bqCode: '6.2.(iv)',
      label: 'Ultrasonic Transducer',
      defaultFaultLabel: 'ULTRASONIC TRANSDUCER',
      unitPrice: 2800,
      bqRef: 'Ruj. BQ :- Bil.6.2.(iv)-(Membeli & Mengganti Ultrasonic Transducer)-RM2800.00',
    },
    {
      id: 'bateri_unit_kuasa',
      sheetName: 'Bateri Unit Kuasa',
      bqCode: '6.2.(v)',
      label: 'Bateri Unit Kuasa',
      defaultFaultLabel: 'PENUKARAN BATERI UNIT KUASA',
      unitPrice: 1600,
      bqRef: 'Ruj. BQ :- Bil.6.2.(v)-(Membeli & Mengganti Bateri Unit Kuasa)-RM1600.00',
    },
    {
      id: 'sd_card',
      sheetName: 'SD Card',
      bqCode: '6.3.(i)',
      label: 'SD Card',
      defaultFaultLabel: 'SD CARD',
      unitPrice: 200,
      bqRef: 'Ruj. BQ :- Bil.6.3.(i)-(Membeli & Mengganti SD Card)-RM200.00',
    },
    {
      id: 'main_bateri',
      sheetName: 'Main Bateri',
      bqCode: '6.3.(ii)',
      label: 'Main Bateri',
      defaultFaultLabel: 'PENUKARAN BATERI',
      unitPrice: 600,
      bqRef: 'Ruj. BQ :- Bil.6.3.(ii)-(Membeli & Mengganti Main Battery @ main & Auxilliary Battery)-RM600.00',
    },
    {
      id: 'auxilliary_bateri',
      sheetName: 'Auxilliary Bateri',
      bqCode: '6.3.(iii)',
      label: 'Auxilliary Bateri',
      defaultFaultLabel: 'AUXILLIARY BATERI',
      unitPrice: 180,
      bqRef: 'Ruj. BQ :- Bil.6.3.(iii)-(Membeli & Mengganti Auxilliary Battery)-RM180.00',
    },
    {
      id: 'tranducer',
      sheetName: 'Tranducer',
      bqCode: '6.3.(iv)',
      label: 'Tranducer / Signal Cable / Pulse Unit',
      defaultFaultLabel: 'TRANDUCER',
      unitPrice: 800,
      bqRef: 'Ruj. BQ :- Bil.6.3.(iv)-(Membeli & Mengganti Transducer/Signal Cable/Pulse Unit)-RM800.00',
    },
    {
      id: 'modem_module',
      sheetName: 'Modem Module',
      bqCode: '6.3.(v)',
      label: 'Modem Module',
      defaultFaultLabel: 'MODEM MODULE',
      unitPrice: 1500,
      bqRef: 'Ruj. BQ :- Bil.6.3.(v)-(Membeli & Mengganti Modem Module)-RM1500.00',
    },
    {
      id: 'pcb',
      sheetName: 'PCB',
      bqCode: '6.3.(vi)',
      label: 'PCB',
      defaultFaultLabel: 'PENUKARAN PCB',
      unitPrice: 2200,
      bqRef: 'Ruj. BQ :- Bil.6.3.(vi)-(Membeli & Mengganti PCB)-RM2200.00',
    },
    {
      id: 'digital',
      sheetName: 'Digital',
      bqCode: '6.3.(vii)',
      label: 'Digital / Comm. Connector',
      defaultFaultLabel: 'DIGITAL CONNECTOR',
      unitPrice: 300,
      bqRef: 'Ruj. BQ :- Bil.6.3.(vii)-(Membeli & Mengganti Digital/Communication Connector)-RM300.00',
    },
  ];

  const BQ_CLAIM_BY_ID = Object.fromEntries(BQ_CLAIM_ITEMS.map((item) => [item.id, item]));

  const CLAIM_WILAYAH_TITLES = {
    all: 'WILAYAH TENGAH 1',
    WTGH1: 'WILAYAH TENGAH 1',
    WTGH2: 'WILAYAH TENGAH 2',
    'W.Barat': 'WILAYAH BARAT',
    'W.Selatan': 'WILAYAH SELATAN',
    'W.Utara': 'WILAYAH UTARA',
  };

  function normalizeClaimItems(raw) {
    const arr = Array.isArray(raw)
      ? raw
      : (typeof raw === 'string' && raw.trim() ? raw.split(/[;,]+/) : []);
    const seen = new Set();
    const out = [];
    arr.forEach((v) => {
      const k = String(v || '').trim();
      if (k && BQ_CLAIM_BY_ID[k] && !seen.has(k)) {
        seen.add(k);
        out.push(k);
      }
    });
    return out;
  }

  function normalizeStockItems(rawList) {
    const byId = new Map();
    if (Array.isArray(rawList)) {
      rawList.forEach((item) => {
        if (!item) return;
        const id = String(item.bqId || item.id || '').trim();
        if (id && BQ_CLAIM_BY_ID[id]) byId.set(id, item);
      });
    }
    return BQ_CLAIM_ITEMS.map((bq) => {
      const prev = byId.get(bq.id);
      const qtyNum = prev !== undefined && prev.qty !== '' && prev.qty !== undefined ? parseInt(prev.qty, 10) : 0;
      const minNum = prev !== undefined && prev.minQty !== '' && prev.minQty !== undefined ? parseInt(prev.minQty, 10) : 5;
      return {
        bqId: bq.id,
        qty: Number.isFinite(qtyNum) ? Math.max(0, qtyNum) : 0,
        minQty: Number.isFinite(minNum) ? Math.max(0, minNum) : 5,
        updatedAt: String(prev?.updatedAt || ''),
      };
    });
  }

  function formatRm(amount) {
    const num = Number(amount) || 0;
    return `RM ${num.toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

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
  let pendingSyncQueue = loadPendingQueue();
  let pendingFlushInProgress = false;
  let state = loadState();
  let currentView = 'dashboard';
  let loggerStatusFilter = 'all';
  let loggerViewMode = 'cards';
  let faultFilter = 'active';
  let stockStatusFilterVal = 'all';
  let selectedPinId = null;
  let selectedStaffId = null;
  let selectedGisDmaId = null;
  let showGisDmaLayer = true;
  let mapViewMode = 'live';
  let currentTabIndex = 0;
  let pendingPhotos = { faultPhotos: [], repairPhotos: [], claimBeforePhotos: [], claimAfterPhotos: [] };
  let confirmCallback = null;
  let isAdminMode = false;

  // Live GPS State
  let gpsProfile = loadGpsProfile();
  let savedProfiles = loadSavedProfiles();
  let gpsHolidays = loadGpsHolidays();
  let liveStaffList = [];
  let gpsHistoryRoute = [];
  let gpsZoneFilterVal = 'all';
  let gpsWatchId = null;
  let gpsActive = false;
  let gpsWakeLock = null;
  let gpsLastCoords = null;
  let gpsLastSentCoords = null;
  let gpsLastSentAt = 0;
  let gpsCurrentBattery = null;
  let gpsNearbyDma = null;
  let gpsIntervalTimer = null;
  let gpsAdminPollTimer = null;
  let gpsScheduleTimer = null;
  let gpsQueueRetryTimer = null;
  let harizulPollTimer = null;
  let harizulSeenIds = loadHarizulSeenIds();
  let harizulNotifs = loadHarizulNotifs();
  let latestHarizulAlertLoggerId = null;
  let leafletMap = null;
  let leafletLayerGroup = null;
  let leafletGisLayer = null;
  let leafletHistoryLayer = null;
  let leafletFittedOnce = false;

  const TAB_IDS = ['tab-retrieval', 'tab-fault'];
  const PHOTO_IDB_NAME = 'LoggerTrackPhotoDB';
  const PHOTO_IDB_STORE = 'photos';
  const photoVaultCache = new Map();
  const drivePhotoFetchInFlight = new Set();
  const recentlySavedClaims = new Map();
  let activePhotoLoads = 0;

  function openPhotoIdb() {
    return new Promise((resolve) => {
      if (typeof indexedDB === 'undefined') { resolve(null); return; }
      try {
        const req = indexedDB.open(PHOTO_IDB_NAME, 1);
        req.onupgradeneeded = (ev) => {
          const db = ev.target.result;
          if (!db.objectStoreNames.contains(PHOTO_IDB_STORE)) {
            db.createObjectStore(PHOTO_IDB_STORE);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
  }

  function idbPutPhoto(key, dataUrl) {
    if (!key) return;
    if (dataUrl) photoVaultCache.set(key, dataUrl);
    else photoVaultCache.delete(key);
    openPhotoIdb().then((db) => {
      if (!db) return;
      try {
        const tx = db.transaction(PHOTO_IDB_STORE, 'readwrite');
        const store = tx.objectStore(PHOTO_IDB_STORE);
        if (dataUrl) store.put(dataUrl, key);
        else store.delete(key);
      } catch (e) { /* ignore */ }
    });
  }

  function idbDeletePhoto(key) {
    idbPutPhoto(key, '');
  }

  function persistAllPhotosToVault(obj) {
    if (!obj) return;
    (obj.claimEntries || []).forEach((ce) => {
      if (!ce || !ce.id) return;
      if (ce.beforePhoto) idbPutPhoto(`claim:${ce.id}:before`, ce.beforePhoto);
      if (ce.afterPhoto) idbPutPhoto(`claim:${ce.id}:after`, ce.afterPhoto);
    });
    (obj.loggers || []).forEach((l) => {
      (l.records || []).forEach((r) => {
        if (!r || !r.id) return;
        if (Array.isArray(r.faultPhotos) && r.faultPhotos[0]) idbPutPhoto(`fault:${r.id}:0`, r.faultPhotos[0]);
        if (Array.isArray(r.repairPhotos) && r.repairPhotos[0]) idbPutPhoto(`repair:${r.id}:0`, r.repairPhotos[0]);
      });
    });
  }

  function reattachPhotosFromVault(obj) {
    if (!obj || photoVaultCache.size === 0) return false;
    let changed = false;
    (obj.claimEntries || []).forEach((ce) => {
      if (!ce || !ce.id) return;
      if (!ce.beforePhoto && photoVaultCache.has(`claim:${ce.id}:before`)) {
        ce.beforePhoto = photoVaultCache.get(`claim:${ce.id}:before`);
        changed = true;
      }
      if (!ce.afterPhoto && photoVaultCache.has(`claim:${ce.id}:after`)) {
        ce.afterPhoto = photoVaultCache.get(`claim:${ce.id}:after`);
        changed = true;
      }
    });
    (obj.loggers || []).forEach((l) => {
      (l.records || []).forEach((r) => {
        if (!r || !r.id) return;
        if ((!Array.isArray(r.faultPhotos) || !r.faultPhotos.length) && photoVaultCache.has(`fault:${r.id}:0`)) {
          r.faultPhotos = [photoVaultCache.get(`fault:${r.id}:0`)];
          changed = true;
        }
        if ((!Array.isArray(r.repairPhotos) || !r.repairPhotos.length) && photoVaultCache.has(`repair:${r.id}:0`)) {
          r.repairPhotos = [photoVaultCache.get(`repair:${r.id}:0`)];
          changed = true;
        }
      });
    });
    return changed;
  }

  function hydratePhotoVault() {
    openPhotoIdb().then((db) => {
      if (!db) return;
      try {
        const tx = db.transaction(PHOTO_IDB_STORE, 'readonly');
        const store = tx.objectStore(PHOTO_IDB_STORE);
        const req = store.openCursor();
        req.onsuccess = (ev) => {
          const cursor = ev.target.result;
          if (cursor) {
            if (cursor.key && cursor.value) photoVaultCache.set(String(cursor.key), String(cursor.value));
            cursor.continue();
          } else {
            persistAllPhotosToVault(state);
            if (reattachPhotosFromVault(state)) {
              renderAll();
            }
          }
        };
      } catch (e) { /* ignore */ }
    });
  }

  function stripHeavyPhotosForLocalStorage(obj) {
    return {
      ...obj,
      loggers: (obj.loggers || []).map((l) => ({
        ...l,
        records: (l.records || []).map((r) => ({ ...r, faultPhotos: [], repairPhotos: [] })),
      })),
      claimEntries: (obj.claimEntries || []).map((ce) => ({ ...ce, beforePhoto: '', afterPhoto: '' })),
    };
  }

  // Utilities
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.loggers)) {
          normalizeLoggersDates(parsed.loggers);
          if (!Array.isArray(parsed.claimEntries)) parsed.claimEntries = [];
          parsed.stockItems = normalizeStockItems(parsed.stockItems);
          if (!Array.isArray(parsed.stockLogs)) parsed.stockLogs = [];
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Gagal membaca localStorage:', e);
    }
    const demo = createDemoState();
    demo.stockItems = normalizeStockItems([]);
    demo.stockLogs = [];
    saveStateObj(demo);
    return demo;
  }

  function saveStateObj(obj) {
    obj.lastSaved = new Date().toISOString();
    persistAllPhotosToVault(obj);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(obj));
      updateStorageIndicator(true);
      return true;
    } catch (e) {
      // Jika localStorage melebihi had 5MB kerana banyak foto, simpan teks dalam localStorage & foto kekal selamat dalam IndexedDB!
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(stripHeavyPhotosForLocalStorage(obj)));
        updateStorageIndicator(true);
        return true;
      } catch (e2) {
        console.error('Storan penuh:', e2);
        updateStorageIndicator(false);
        showToast('Storan pelayar penuh! Cuba eksport JSON sebagai sandaran.', 'error');
        return false;
      }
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
          const explicitDisconnected = parsed.disconnected === true;
          const savedUrl = String(parsed.url || '').trim();
          return {
            url: explicitDisconnected ? '' : (savedUrl || DEFAULT_SHEET_URL),
            token: String(parsed.token || ''),
            autoSync: parsed.autoSync !== false,
            lastSync: parsed.lastSync || '',
            sheetName: parsed.sheetName || '',
            disconnected: explicitDisconnected,
          };
        }
      }
    } catch (e) { /* ignore */ }
    return { url: DEFAULT_SHEET_URL, token: '', autoSync: true, lastSync: '', sheetName: '', disconnected: false };
  }

  function saveSheetConfig() {
    try {
      localStorage.setItem(SHEET_CFG_KEY, JSON.stringify(sheetConfig));
    } catch (e) { /* ignore */ }
  }

  function loadPendingQueue() {
    try {
      const raw = localStorage.getItem(PENDING_QUEUE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function savePendingQueue() {
    try {
      localStorage.setItem(PENDING_QUEUE_KEY, JSON.stringify(pendingSyncQueue));
    } catch (e) { /* ignore */ }
    renderOfflineQueueBanner();
  }

  function enqueueSyncAction(payload) {
    if (!payload || !payload.action) return;
    // Deduplicate same record/logger/liveGps to keep queue lean
    if (payload.action === 'upsertRecord' && payload.record?.id) {
      pendingSyncQueue = pendingSyncQueue.filter((q) => !(q.action === 'upsertRecord' && q.record?.id === payload.record.id));
    } else if (payload.action === 'upsertLogger' && payload.logger?.id) {
      pendingSyncQueue = pendingSyncQueue.filter((q) => !(q.action === 'upsertLogger' && q.logger?.id === payload.logger.id));
    } else if (payload.action === 'updateLiveGps') {
      // Keep at most 15 recent offline GPS pings to avoid unbounded growth
      const gpsItems = pendingSyncQueue.filter((q) => q.action === 'updateLiveGps');
      if (gpsItems.length >= 15) {
        const oldestIdx = pendingSyncQueue.findIndex((q) => q.action === 'updateLiveGps');
        if (oldestIdx >= 0) pendingSyncQueue.splice(oldestIdx, 1);
      }
    }
    const item = { ...payload };
    if (item.action === 'updateLiveGps' && item.gps) {
      item.gps = { ...item.gps, fromOfflineQueue: true };
    }
    pendingSyncQueue.push(item);
    savePendingQueue();
  }

  function renderOfflineQueueBanner() {
    const banner = document.getElementById('offlineQueueBanner');
    const txt = document.getElementById('offlineQueueText');
    if (!banner || !txt) return;
    const count = pendingSyncQueue.length;
    banner.hidden = count === 0;
    if (count > 0) {
      const recCount = pendingSyncQueue.filter((q) => q.action !== 'updateLiveGps' && q.action !== 'stopLiveGps').length;
      const gpsCount = count - recCount;
      const parts = [];
      if (recCount > 0) parts.push(`${recCount} rekod logger/pengambilan`);
      if (gpsCount > 0) parts.push(`${gpsCount} titik GPS`);
      txt.textContent = `Menunggu liputan internet (${parts.join(' · ')}) — akan dihantar automatik ke Google Sheets apabila online.`;
    }
  }

  async function flushPendingQueue(silent = true) {
    if (pendingFlushInProgress || !sheetConfig.url || pendingSyncQueue.length === 0) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    pendingFlushInProgress = true;
    try {
      const snapshot = [...pendingSyncQueue];
      const okBatch = await sheetPost({ action: 'batchSync', items: snapshot }, true, true);
      if (okBatch) {
        pendingSyncQueue = pendingSyncQueue.slice(snapshot.length);
        savePendingQueue();
        if (!silent || snapshot.some((x) => x.action === 'upsertRecord' || x.action === 'upsertLogger')) {
          showToast(`✓ ${snapshot.length} data luar talian berjaya dihantar automatik ke Google Sheets!`, 'success');
        }
      } else {
        // Fallback sequential (jika Apps Script versi lama belum menyokong batchSync)
        let sentCount = 0;
        for (let i = 0; i < snapshot.length; i++) {
          const okOne = await sheetPost(snapshot[i], true, true);
          if (!okOne) break;
          sentCount++;
        }
        if (sentCount > 0) {
          pendingSyncQueue = pendingSyncQueue.slice(sentCount);
          savePendingQueue();
          showToast(`✓ ${sentCount} data luar talian berjaya dihantar ke Google Sheets!`, 'success');
        }
      }
    } finally {
      pendingFlushInProgress = false;
    }
  }

  function loadGpsProfile() {
    try {
      const raw = localStorage.getItem(GPS_PROFILE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === 'object') {
          return {
            staffId: p.staffId || (`STF-${Math.random().toString(36).slice(2, 8).toUpperCase()}`),
            staffCode: String(p.staffCode || ''),
            name: String(p.name || ''),
            zone: String(p.zone || 'WTGH1'),
            targetDma: String(p.targetDma || ''),
            workStatus: String(p.workStatus || 'Dalam Perjalanan'),
            autoStart: Boolean(p.autoStart),
            profileCompleted: Boolean(p.profileCompleted || p.name),
          };
        }
      }
    } catch (e) { /* ignore */ }
    const fresh = {
      staffId: `STF-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      staffCode: '',
      name: '',
      zone: 'WTGH1',
      targetDma: '',
      workStatus: 'Dalam Perjalanan',
      autoStart: false,
      profileCompleted: false,
    };
    try { localStorage.setItem(GPS_PROFILE_KEY, JSON.stringify(fresh)); } catch (e) { /* ignore */ }
    return fresh;
  }

  function isProfileSet() {
    return Boolean(gpsProfile?.profileCompleted && String(gpsProfile?.name || '').trim());
  }

  function loadSavedProfiles() {
    const defaults = [
      { staffId: 'HARIZUL', name: 'Harizul', staffCode: '', zone: 'WTGH1' },
      { staffId: 'SYAZWAN_IZZAT', name: 'Syazwan Izzat', staffCode: '', zone: 'WTGH1' },
    ];
    try {
      const raw = localStorage.getItem(SAVED_PROFILES_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return mergeSavedProfilesList(defaults, parsed);
      }
    } catch (e) { /* ignore */ }
    return defaults;
  }

  function mergeSavedProfilesList(baseList, incomingList) {
    const byKey = new Map();
    const addOne = (p) => {
      if (!p) return;
      const name = String(p.name || '').trim();
      if (!name) return;
      const key = name.toUpperCase();
      const prev = byKey.get(key) || {};
      byKey.set(key, {
        staffId: p.staffId || prev.staffId || `STF-${key.replace(/[^A-Z0-9]/g, '').slice(0, 12) || Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        name: p.name.trim(),
        staffCode: p.staffCode !== undefined && p.staffCode !== '' ? String(p.staffCode).trim() : (prev.staffCode || ''),
        zone: p.zone || prev.zone || 'WTGH1',
      });
    };
    (baseList || []).forEach(addOne);
    (incomingList || []).forEach(addOne);
    return [...byKey.values()].sort((a, b) => a.name.localeCompare(b.name, 'ms'));
  }

  function saveSavedProfiles() {
    try {
      localStorage.setItem(SAVED_PROFILES_KEY, JSON.stringify(savedProfiles));
    } catch (e) { /* ignore */ }
    populateSavedProfileControls();
  }

  function upsertSavedProfile(profile, pushRemote = false) {
    if (!profile || !String(profile.name || '').trim()) return;
    savedProfiles = mergeSavedProfilesList(savedProfiles, [profile]);
    saveSavedProfiles();
    if (pushRemote && sheetConfig.url) {
      sheetPost({
        action: 'upsertStaffProfile',
        profile: {
          staffId: profile.staffId || '',
          name: profile.name.trim(),
          staffCode: profile.staffCode || '',
          zone: profile.zone || 'WTGH1',
        },
      }, true, true);
    }
  }

  function harvestKnownStaffNames() {
    const found = [];
    if (gpsProfile?.name) {
      found.push({ staffId: gpsProfile.staffId, name: gpsProfile.name, staffCode: gpsProfile.staffCode || '', zone: gpsProfile.zone || 'WTGH1' });
    }
    (liveStaffList || []).forEach((s) => {
      if (s?.name) found.push({ staffId: s.staffId, name: s.name, staffCode: '', zone: s.zone || 'WTGH1' });
    });
    (state.loggers || []).forEach((l) => {
      (l.records || []).forEach((r) => {
        if (r?.reportedBy) found.push({ name: r.reportedBy, zone: l.location?.name || 'WTGH1' });
        if (r?.retrievalBy) found.push({ name: r.retrievalBy, zone: l.location?.name || 'WTGH1' });
      });
    });
    if (found.length) {
      savedProfiles = mergeSavedProfilesList(savedProfiles, found);
      saveSavedProfiles();
    } else {
      populateSavedProfileControls();
    }
  }

  function populateSavedProfileControls() {
    const publicProfiles = savedProfiles.filter((p) => p && p.name && !isAdminProfileName(p.name));
    const sel = document.getElementById('tpSavedProfileSelect');
    if (sel) {
      const curNameKey = String(document.getElementById('tpName')?.value || gpsProfile.name || '').trim().toUpperCase();
      sel.innerHTML = '<option value="">— Daftar nama baharu —</option>' + publicProfiles.map((p) => {
        const key = p.name.toUpperCase();
        const label = `${p.name}${p.staffCode ? ` (${p.staffCode})` : ''}${p.zone ? ` · ${p.zone}` : ''}`;
        return `<option value="${escapeHtml(key)}">${escapeHtml(label)}</option>`;
      }).join('');
      if (curNameKey && publicProfiles.some((p) => p.name.toUpperCase() === curNameKey)) {
        sel.value = curNameKey;
      }
    }

    const dl = document.getElementById('tpNameSuggestions');
    if (dl) {
      dl.innerHTML = publicProfiles.map((p) => `<option value="${escapeHtml(p.name)}"></option>`).join('');
    }

    const repEl = document.getElementById('fReportedBy');
    if (repEl) {
      const prevVal = repEl.value;
      const existingVals = new Set(Array.from(repEl.options).map((o) => o.value.toUpperCase()));
      savedProfiles.forEach((p) => {
        if (!existingVals.has(p.name.toUpperCase())) {
          const opt = document.createElement('option');
          opt.value = p.name;
          opt.textContent = p.name;
          repEl.appendChild(opt);
          existingVals.add(p.name.toUpperCase());
        }
      });
      if (prevVal) repEl.value = prevVal;
    }
  }

  function enforceProfileGate() {
    const locked = !isProfileSet();
    const modal = document.getElementById('techProfileModal');
    const closeBtn = document.getElementById('btnTechProfileClose');
    const laterBtn = document.getElementById('btnTechProfileLater');
    const subEl = document.getElementById('techProfileModalSub');
    document.body.classList.toggle('profile-required', locked);
    if (modal) modal.classList.toggle('profile-locked', locked);
    if (closeBtn) closeBtn.hidden = locked;
    if (laterBtn) laterBtn.hidden = locked;
    if (subEl) {
      subEl.textContent = locked
        ? 'Wajib pilih atau daftar profil anda dahulu sebelum menggunakan aplikasi'
        : 'Pilih profil tersimpan atau kemaskini butiran juruteknik';
    }
  }

  function isAdminProfileName(rawName) {
    const nm = String(rawName || '').trim().toUpperCase();
    return nm === 'HARIZUL' || nm === 'SYAZWAN' || /\bHARIZUL\b/.test(nm) || /\bSYAZWAN\b/.test(nm);
  }

  function getAdminCanonicalKey(rawName) {
    const nm = String(rawName || '').trim().toUpperCase();
    if (/\bHARIZUL\b/.test(nm)) return 'HARIZUL';
    if (/\bSYAZWAN\b/.test(nm)) return 'SYAZWAN';
    return '';
  }

  function isAdminDeviceVerified(rawName) {
    const canon = getAdminCanonicalKey(rawName);
    if (!canon) return false;
    try {
      const raw = localStorage.getItem(ADMIN_VERIFIED_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      return Boolean(parsed && parsed.verified === true && parsed.adminKey === canon);
    } catch (e) {
      return false;
    }
  }

  function setAdminDeviceVerified(rawName) {
    const canon = getAdminCanonicalKey(rawName);
    if (!canon) return;
    try {
      localStorage.setItem(ADMIN_VERIFIED_KEY, JSON.stringify({ verified: true, adminKey: canon, at: new Date().toISOString() }));
    } catch (e) { /* ignore */ }
  }

  function clearAdminDeviceVerified() {
    try {
      localStorage.removeItem(ADMIN_VERIFIED_KEY);
    } catch (e) { /* ignore */ }
  }

  function updateTechProfileAdminPinVisibility() {
    const box = document.getElementById('tpAdminPinBox');
    const pinInput = document.getElementById('tpAdminPinInput');
    const nameVal = document.getElementById('tpName')?.value.trim() || '';
    if (!box) return;
    const needsPin = isAdminProfileName(nameVal) && !isAdminDeviceVerified(nameVal);
    box.hidden = !needsPin;
    if (!needsPin && pinInput) pinInput.value = '';
  }

  function isAdminProfile() {
    return isAdminProfileName(gpsProfile?.name) && isAdminDeviceVerified(gpsProfile?.name);
  }

  function saveGpsProfile() {
    try {
      localStorage.setItem(GPS_PROFILE_KEY, JSON.stringify(gpsProfile));
    } catch (e) { /* ignore */ }
    renderTechProfileButtons();
    renderHarizulNotifUi();
    enforceProfileGate();
    applyRoleUi();
  }

  /* ==========================================
   * NOTIFIKASI PENGAMBILAN LOGGER (KHAS PROFIL HARIZUL SAHAJA)
   * ========================================== */

  function isHarizulProfile() {
    const nm = String(gpsProfile?.name || '').trim().toUpperCase();
    return (nm === 'HARIZUL' || /\bHARIZUL\b/.test(nm)) && isAdminDeviceVerified(nm);
  }

  function loadHarizulSeenIds() {
    try {
      const raw = localStorage.getItem(HARIZUL_SEEN_KEY);
      const arr = raw ? JSON.parse(raw) : null;
      return Array.isArray(arr) ? arr : null;
    } catch (e) {
      return null;
    }
  }

  function saveHarizulSeenIds() {
    try {
      localStorage.setItem(HARIZUL_SEEN_KEY, JSON.stringify((harizulSeenIds || []).slice(-500)));
    } catch (e) { /* ignore */ }
  }

  function loadHarizulNotifs() {
    try {
      const raw = localStorage.getItem(HARIZUL_NOTIFS_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function saveHarizulNotifs() {
    try {
      localStorage.setItem(HARIZUL_NOTIFS_KEY, JSON.stringify(harizulNotifs.slice(0, 30)));
    } catch (e) { /* ignore */ }
  }

  function collectRetrievedRecords(loggers) {
    const out = [];
    (loggers || []).forEach((l) => {
      (l.records || []).forEach((rec) => {
        if (rec && rec.id && rec.retrieved !== 'belum') {
          out.push({ logger: l, rec });
        }
      });
    });
    return out;
  }

  function playHarizulChime() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const now = ctx.currentTime;
      [880, 1174.66].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.14);
        gain.gain.setValueAtTime(0.12, now + i * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.14);
        osc.stop(now + i * 0.14 + 0.26);
      });
    } catch (e) { /* optional audio */ }
  }

  function sendHarizulOsNotification(title, body, loggerId) {
    if (!isHarizulProfile()) return;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    try {
      const n = new Notification(title, {
        body,
        tag: `logger-retrieval-${loggerId}-${Date.now()}`,
      });
      n.onclick = () => {
        window.focus();
        if (loggerId) openLoggerDetail(loggerId);
        n.close();
      };
      return;
    } catch (e) {
      // Fallback Android PWA (memerlukan ServiceWorkerRegistration.showNotification)
      try {
        if (navigator.serviceWorker) {
          navigator.serviceWorker.ready.then((reg) => {
            reg.showNotification(title, {
              body,
              tag: `logger-retrieval-${loggerId}-${Date.now()}`,
              renotify: true,
            });
          }).catch(() => {});
        }
      } catch (e2) { /* ignore */ }
    }
  }

  function pushHarizulRetrievalAlerts(entries) {
    if (!isHarizulProfile() || !Array.isArray(entries) || entries.length === 0) return;
    if (!Array.isArray(harizulSeenIds)) harizulSeenIds = [];
    const seenSet = new Set(harizulSeenIds);

    const added = [];
    entries.forEach(({ logger, rec }) => {
      if (!logger || !rec || !rec.id) return;
      if (!seenSet.has(rec.id)) {
        harizulSeenIds.push(rec.id);
        seenSet.add(rec.id);
      }
      const item = {
        id: rec.id,
        loggerId: logger.id,
        loggerType: rec.loggerType || logger.category || 'Data Logger',
        zone: logger.location?.name || '',
        by: rec.reportedBy || rec.retrievalBy || 'Juruteknik',
        faultType: rec.faultType || 'Pengambilan Logger',
        at: rec.retrievalDate || rec.createdAt || new Date().toISOString(),
        notifiedAt: new Date().toISOString(),
        unread: true,
      };
      harizulNotifs = harizulNotifs.filter((n) => n.id !== item.id);
      harizulNotifs.unshift(item);
      added.push({ logger, rec, item });

      const title = `Data Logger Diambil — ${item.loggerId}`;
      const body = `${item.loggerType}${item.zone ? ` (${item.zone})` : ''} · Pegawai: ${item.by} · ${item.faultType}`;
      sendHarizulOsNotification(title, body, item.loggerId);
    });

    if (added.length === 0) return;
    saveHarizulSeenIds();
    saveHarizulNotifs();
    playHarizulChime();

    const latest = added[0];
    latestHarizulAlertLoggerId = latest.logger.id;
    const banner = document.getElementById('harizulAlertBanner');
    const txt = document.getElementById('harizulAlertText');
    if (banner && txt) {
      txt.innerHTML = added.length === 1
        ? `<strong>${escapeHtml(latest.item.loggerId)}</strong> (${escapeHtml(latest.item.loggerType)}) baru diambil oleh <strong>${escapeHtml(latest.item.by)}</strong>.`
        : `<strong>${added.length} data logger</strong> baru diambil (terkini: <strong>${escapeHtml(latest.item.loggerId)}</strong> oleh ${escapeHtml(latest.item.by)}).`;
      banner.hidden = false;
    }

    showToast(`🔔 Notifikasi HARIZUL: Data logger ${latest.item.loggerId} baru diambil!`, 'info');
    renderHarizulNotifUi();
  }

  function checkNewRetrievalsForHarizul(loggers, seedOnly = false) {
    if (!isHarizulProfile()) return;
    const retrieved = collectRetrievedRecords(loggers);

    // Kali pertama profil HARIZUL diaktifkan: tandakan rekod sedia ada supaya hanya pengambilan BAHARU memicu notifikasi
    if (harizulSeenIds === null || seedOnly) {
      harizulSeenIds = retrieved.map((x) => x.rec.id);
      saveHarizulSeenIds();
      renderHarizulNotifUi();
      return;
    }

    const seenSet = new Set(harizulSeenIds);
    const newlyRetrieved = retrieved.filter((x) => !seenSet.has(x.rec.id));
    if (newlyRetrieved.length === 0) return;
    pushHarizulRetrievalAlerts(newlyRetrieved);
  }

  function renderHarizulNotifUi() {
    const isH = isHarizulProfile();
    const bellBtn = document.getElementById('btnHarizulNotif');
    const badge = document.getElementById('harizulNotifBadge');
    const banner = document.getElementById('harizulAlertBanner');
    if (bellBtn) bellBtn.hidden = !isH;
    if (!isH) {
      if (banner) banner.hidden = true;
      return;
    }

    const unreadCount = harizulNotifs.filter((n) => n.unread).length;
    if (badge) {
      badge.hidden = unreadCount === 0;
      badge.textContent = unreadCount > 99 ? '99+' : String(unreadCount);
    }

    const permStatus = document.getElementById('harizulPermStatus');
    const permBtn = document.getElementById('btnEnableBrowserNotif');
    if (permStatus && permBtn) {
      if (typeof Notification === 'undefined') {
        permStatus.textContent = 'Notifikasi peranti tidak disokong oleh browser ini (notifikasi dalam aplikasi tetap aktif).';
        permBtn.hidden = true;
      } else if (Notification.permission === 'granted') {
        permStatus.textContent = '✅ Notifikasi peranti AKTIF untuk profil HARIZUL.';
        permBtn.hidden = true;
      } else if (Notification.permission === 'denied') {
        permStatus.textContent = '⚠️ Notifikasi browser disekat — aktifkan dalam tetapan browser (notifikasi dalam aplikasi tetap berjalan).';
        permBtn.hidden = true;
      } else {
        permStatus.textContent = 'Aktifkan notifikasi peranti supaya makluman muncul di skrin telefon/komputer anda.';
        permBtn.hidden = false;
      }
    }

    const listEl = document.getElementById('harizulNotifList');
    if (listEl) {
      if (harizulNotifs.length === 0) {
        listEl.innerHTML = '<div class="empty-state"><strong>Tiada notifikasi baharu</strong><span>Notifikasi akan muncul di sini sebaik sahaja mana-mana juruteknik menyimpan rekod pengambilan data logger.</span></div>';
      } else {
        listEl.innerHTML = harizulNotifs.map((n) => `
          <div class="harizul-notif-item ${n.unread ? 'is-unread' : ''}">
            <div>
              <div class="harizul-notif-title">📍 ${escapeHtml(n.loggerId)} · ${escapeHtml(n.loggerType)}</div>
              <div class="harizul-notif-meta">
                Pegawai: <strong>${escapeHtml(n.by)}</strong>${n.zone ? ` · Zon: ${escapeHtml(n.zone)}` : ''}<br/>
                ${escapeHtml(n.faultType)} · ${escapeHtml(formatDateTime(n.at))}
              </div>
            </div>
            <button class="btn btn-xs btn-secondary" data-harizul-open-logger="${escapeHtml(n.loggerId)}" type="button">Lihat</button>
          </div>
        `).join('');
      }
    }
  }

  function requestHarizulNotifPermission() {
    if (!isHarizulProfile() || typeof Notification === 'undefined') return;
    Notification.requestPermission().then((perm) => {
      renderHarizulNotifUi();
      if (perm === 'granted') {
        showToast('✓ Notifikasi pengambilan logger diaktifkan untuk HARIZUL!', 'success');
      }
    }).catch(() => {});
  }

  function renderTechProfileButtons() {
    const sideLabel = document.getElementById('techProfileSidebarLabel');
    const topLabel = document.getElementById('techProfileTopLabel');
    const displayName = gpsProfile.name ? gpsProfile.name : 'Daftar Profil Staf';
    const shortName = gpsProfile.name ? gpsProfile.name.split(' ')[0].slice(0, 12) : 'Profil';
    if (sideLabel) sideLabel.textContent = gpsProfile.name ? `${displayName} (${gpsProfile.zone || '—'})` : 'Daftar Profil Staf';
    if (topLabel) topLabel.textContent = shortName;
  }

  function openTechProfileModal(presetParams = {}) {
    populateSavedProfileControls();
    enforceProfileGate();
    const selEl = document.getElementById('tpSavedProfileSelect');
    const nameEl = document.getElementById('tpName');
    const codeEl = document.getElementById('tpStaffCode');
    const zoneEl = document.getElementById('tpZone');
    const gpsEl = document.getElementById('tpEnableWorkGps');
    const targetName = presetParams.nama || gpsProfile.name || '';
    if (nameEl) nameEl.value = targetName;
    if (codeEl) codeEl.value = presetParams.kod || gpsProfile.staffCode || '';
    if (zoneEl) zoneEl.value = presetParams.zon || gpsProfile.zone || 'WTGH1';
    if (gpsEl) gpsEl.checked = gpsProfile.profileCompleted ? Boolean(gpsProfile.autoStart) : true;
    if (selEl) {
      const match = savedProfiles.find((p) => !isAdminProfileName(p.name) && p.name.toUpperCase() === targetName.trim().toUpperCase());
      selEl.value = match ? match.name.toUpperCase() : '';
    }
    const pinEl = document.getElementById('tpAdminPinInput');
    if (pinEl) pinEl.value = '';
    updateTechProfileAdminPinVisibility();
    showModal('techProfileModal');
    if (!gpsProfile.name) {
      setTimeout(() => (savedProfiles.some((p) => !isAdminProfileName(p.name)) ? selEl?.focus() : nameEl?.focus()), 60);
    } else if (isAdminProfileName(targetName) && !isAdminDeviceVerified(targetName)) {
      setTimeout(() => pinEl?.focus(), 60);
    }
  }

  function handleTechProfileSubmit(e) {
    e.preventDefault();
    const name = document.getElementById('tpName')?.value.trim() || '';
    const staffCode = document.getElementById('tpStaffCode')?.value.trim() || '';
    const zone = document.getElementById('tpZone')?.value || 'WTGH1';
    const enableWorkGps = Boolean(document.getElementById('tpEnableWorkGps')?.checked);

    if (!name) {
      showToast('Wajib pilih profil sedia ada atau masukkan Nama Penuh Juruteknik.', 'error');
      document.getElementById('tpName')?.focus();
      return;
    }

    if (isAdminProfileName(name)) {
      if (!isAdminDeviceVerified(name)) {
        const enteredPin = (document.getElementById('tpAdminPinInput')?.value || '').trim();
        if (!enteredPin) {
          updateTechProfileAdminPinVisibility();
          showToast('Profil HARIZUL / SYAZWAN dilindungi PIN Admin. Sila masukkan PIN pengesahan.', 'error');
          document.getElementById('tpAdminPinInput')?.focus();
          return;
        }
        if (enteredPin !== getAdminPin()) {
          showToast('PIN Pengesahan Admin tidak sah! Juruteknik tidak dibenarkan menggunakan profil Admin.', 'error');
          document.getElementById('tpAdminPinInput')?.select();
          return;
        }
        setAdminDeviceVerified(name);
      }
    } else {
      clearAdminDeviceVerified();
    }

    const existingMatch = savedProfiles.find((p) => p.name.toUpperCase() === name.toUpperCase());
    gpsProfile.name = name;
    gpsProfile.staffCode = staffCode;
    if (staffCode) {
      gpsProfile.staffId = staffCode.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24) || gpsProfile.staffId;
    } else if (existingMatch?.staffId) {
      gpsProfile.staffId = existingMatch.staffId;
    } else {
      gpsProfile.staffId = `STF-${name.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12) || Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    }
    gpsProfile.zone = zone;
    gpsProfile.autoStart = enableWorkGps;
    gpsProfile.profileCompleted = true;
    upsertSavedProfile({
      staffId: gpsProfile.staffId,
      name: gpsProfile.name,
      staffCode: gpsProfile.staffCode,
      zone: gpsProfile.zone,
    }, true);
    saveGpsProfile();
    if (isHarizulProfile()) {
      if (harizulSeenIds === null) {
        checkNewRetrievalsForHarizul(state.loggers, true);
      } else {
        checkNewRetrievalsForHarizul(state.loggers, false);
      }
      if (sheetConfig.url) sheetPull(true);
      if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
        requestHarizulNotifPermission();
      }
    }
    hideModal('techProfileModal');
    renderLiveGpsPanel();

    if (enableWorkGps) {
      const sched = getMyWorkSchedule();
      if (sched.active) {
        startLiveGps(false);
        showToast(`Profil ${name} disimpan — GPS waktu bekerja diaktifkan.`, 'success');
      } else {
        showToast(`Profil ${name} disimpan! GPS akan aktif automatik dalam waktu bekerja (8:30 pagi – 5:30 petang).`, 'success');
      }
    } else {
      if (gpsActive) stopLiveGps('offline', true);
      showToast(`Profil ${name} disimpan (GPS waktu bekerja tidak diaktifkan).`, 'success');
    }
  }

  function loadGpsHolidays() {
    try {
      const raw = localStorage.getItem(GPS_HOLIDAYS_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function saveGpsHolidaysLocal(list) {
    gpsHolidays = Array.from(new Set((list || []).map((s) => String(s || '').trim()).filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s)))).sort();
    try {
      localStorage.setItem(GPS_HOLIDAYS_KEY, JSON.stringify(gpsHolidays));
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
      connected: { dot: 'dot-ok', badgeCls: 'badge-normal', label: 'Disambung (Auto)', sideText: 'Google Sheets: Auto-Segerak' },
      syncing: { dot: 'dot-blue', badgeCls: 'badge-pembaikan', label: 'Menyegerak...', sideText: 'Menyegerak Google Sheets...' },
      error: { dot: 'dot-red', badgeCls: 'badge-rosak', label: 'Ralat / Luar Talian', sideText: 'Google Sheets: Menunggu talian' },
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
      setSheetSyncUi('error', 'Status: Ralat semasa menyambung ke Google Sheets. Rekod baharu akan dihantar automatik sebaik talian pulih.');
    } else if (sheetSyncState === 'syncing') {
      setSheetSyncUi('syncing', 'Sedang menyegerak dengan Google Sheets...');
    } else {
      const sheetInfo = sheetConfig.sheetName ? ` (${sheetConfig.sheetName})` : '';
      const lastTxt = sheetConfig.lastSync ? formatDateTime(sheetConfig.lastSync) : '—';
      setSheetSyncUi('connected', `Disambung${sheetInfo} · Auto-hantar aktif · Segerak terakhir: ${lastTxt}`);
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

      if (Array.isArray(data.liveStaff)) {
        liveStaffList = data.liveStaff;
      }
      if (Array.isArray(data.staffProfiles) && data.staffProfiles.length > 0) {
        savedProfiles = mergeSavedProfilesList(savedProfiles, data.staffProfiles);
        saveSavedProfiles();
      }
      if (data.workSchedule && Array.isArray(data.workSchedule.holidays)) {
        saveGpsHolidaysLocal(data.workSchedule.holidays);
      }
      if (data.adminPin && String(data.adminPin).trim().length >= 4) {
        try {
          localStorage.setItem(ADMIN_PIN_KEY, String(data.adminPin).trim());
        } catch (e) { /* ignore */ }
      }

      const nextStockItems = (Array.isArray(data.stockItems) && data.stockItems.length > 0)
        ? normalizeStockItems(data.stockItems)
        : normalizeStockItems(state.stockItems);
      const nextStockLogs = Array.isArray(data.stockLogs)
        ? data.stockLogs
        : (Array.isArray(state.stockLogs) ? state.stockLogs : []);

      const hasRemoteClaims = Array.isArray(data.claimEntries) && data.claimEntries.length > 0;
      if ((Array.isArray(data.loggers) && (data.loggers.length > 0 || !silent)) || hasRemoteClaims) {
        // Kekalkan foto tempatan (dan data claim tempatan jika Apps Script belum dikemaskini) mengikut ID rekod
        const localRecMap = new Map();
        (state.loggers || []).forEach((l) => {
          (l.records || []).forEach((r) => {
            if (r && r.id) localRecMap.set(r.id, r);
          });
        });
        const nextLoggers = Array.isArray(data.loggers) && (data.loggers.length > 0 || !silent)
          ? data.loggers
          : (state.loggers || []);
        nextLoggers.forEach((l) => {
          (l.records || []).forEach((r) => {
            r.claimItems = normalizeClaimItems(r.claimItems);
            const prev = localRecMap.get(r.id);
            if (prev) {
              if ((!r.faultPhotos || !r.faultPhotos.length) && Array.isArray(prev.faultPhotos) && prev.faultPhotos.length) {
                r.faultPhotos = [...prev.faultPhotos];
              }
              if ((!r.repairPhotos || !r.repairPhotos.length) && Array.isArray(prev.repairPhotos) && prev.repairPhotos.length) {
                r.repairPhotos = [...prev.repairPhotos];
              }
              if (!r.claimItems.length && Array.isArray(prev.claimItems) && prev.claimItems.length) {
                r.claimItems = normalizeClaimItems(prev.claimItems);
              }
              if (!r.claimZoneName && prev.claimZoneName) {
                r.claimZoneName = prev.claimZoneName;
              }
              if (!r.beforePhotoDriveId && prev.beforePhotoDriveId) {
                r.beforePhotoDriveId = prev.beforePhotoDriveId;
              }
              if (!r.afterPhotoDriveId && prev.afterPhotoDriveId) {
                r.afterPhotoDriveId = prev.afterPhotoDriveId;
              }
            }
          });
        });
        normalizeLoggersDates(nextLoggers);
        checkNewRetrievalsForHarizul(nextLoggers, false);

        // Segerakkan rekod Borang Tuntutan Claim (kekalkan foto tempatan + IndexedDB + lindungi entri baru disimpan < 60s)
        const prevClaims = Array.isArray(state.claimEntries) ? state.claimEntries : [];
        let mergedClaims = prevClaims;
        if (Array.isArray(data.claimEntries)) {
          const prevMap = new Map(prevClaims.map((c) => [c.id, c]));
          const nowMs = Date.now();
          mergedClaims = data.claimEntries.map((c) => {
            const old = prevMap.get(c.id);
            const savedAt = recentlySavedClaims.get(c.id) || 0;
            const isRecent = (nowMs - savedAt) < 60000;
            const base = (isRecent && old) ? { ...c, ...old } : c;
            return {
              ...base,
              claimItems: normalizeClaimItems(base.claimItems),
              beforePhoto: base.beforePhoto || old?.beforePhoto || photoVaultCache.get(`claim:${c.id}:before`) || '',
              afterPhoto: base.afterPhoto || old?.afterPhoto || photoVaultCache.get(`claim:${c.id}:after`) || '',
              beforePhotoDriveId: base.beforePhotoDriveId || c.beforePhotoDriveId || old?.beforePhotoDriveId || '',
              afterPhotoDriveId: base.afterPhotoDriveId || c.afterPhotoDriveId || old?.afterPhotoDriveId || '',
            };
          });
          // Kekalkan entri tempatan yang belum naik ke Sheet atau baru disimpan dalam 60 saat terakhir
          const remoteIds = new Set(mergedClaims.map((c) => c.id));
          prevClaims.forEach((old) => {
            if (!old || !old.id || remoteIds.has(old.id)) return;
            const isRecent = (nowMs - (recentlySavedClaims.get(old.id) || 0)) < 60000;
            if (old._localOnly || isRecent) {
              mergedClaims.push(old);
            }
          });
        }
        state = {
          isDemo: false,
          lastSaved: sheetConfig.lastSync,
          loggers: nextLoggers,
          claimEntries: mergedClaims,
          stockItems: nextStockItems,
          stockLogs: nextStockLogs,
        };
        reattachPhotosFromVault(state);
        saveState();
        enrichLoggersFromGisDb();
        harvestKnownStaffNames();
        renderAll();
      } else {
        state.stockItems = nextStockItems;
        state.stockLogs = nextStockLogs;
        saveState();
        harvestKnownStaffNames();
        renderLiveGpsPanel();
        if (currentView === 'inventory' && isAdminMode) renderInventoryView();
      }
      setSheetSyncUi('connected', `Disambung${sheetConfig.sheetName ? ` (${sheetConfig.sheetName})` : ''} · Auto-hantar aktif · Segerak terakhir: ${formatDateTime(sheetConfig.lastSync)}`);
      if (!silent) showToast(`Berjaya tarik ${data.loggers.length} rekod data logger dari Google Sheets!`, 'success');
      return true;
    } catch (err) {
      setSheetSyncUi('error', `Ralat sambungan: ${err.message}`);
      if (!silent) showToast(`Gagal tarik dari Google Sheets: ${err.message}`, 'error');
      return false;
    }
  }

  async function sheetPost(payload, silent = true, suppressErrorToast = false) {
    if (!sheetConfig.url) return false;
    const isGpsSilent = payload?.action === 'updateLiveGps' || payload?.action === 'stopLiveGps';
    if (!isGpsSilent) setSheetSyncUi('syncing', 'Menghantar perubahan ke Google Sheets...');
    try {
      const body = { ...payload, token: sheetConfig.token || '' };
      const res = await fetch(sheetConfig.url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data && data.outsideWorkHours) {
        return { ok: false, outsideWorkHours: true, error: data.error };
      }
      if (!data || !data.ok) throw new Error(data?.error || 'Gagal mengemaskini Google Sheets.');
      sheetConfig.lastSync = new Date().toISOString();
      saveSheetConfig();
      if (!isGpsSilent) {
        setSheetSyncUi('connected', `Disambung${sheetConfig.sheetName ? ` (${sheetConfig.sheetName})` : ''} · Auto-hantar aktif · Segerak terakhir: ${formatDateTime(sheetConfig.lastSync)}`);
      }
      return true;
    } catch (err) {
      if (!isGpsSilent) {
        setSheetSyncUi('error', `Luar talian / ralat hantar: ${err.message} (akan dihantar automatik apabila online)`);
      }
      if (!silent && !suppressErrorToast) {
        showToast(`Gagal hantar ke Google Sheets: ${err.message}`, 'error');
      }
      return false;
    }
  }

  async function autoPushSheet(payload, options = {}) {
    if (!sheetConfig.url || sheetConfig.autoSync === false) return false;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      enqueueSyncAction(payload);
      if (options.confirmToast) {
        showToast('Tiada internet — rekod disimpan & akan dihantar automatik ke Google Sheets apabila online.', 'info');
      }
      return false;
    }
    const res = await sheetPost(payload, true, true);
    if (res === true) {
      if (options.confirmToast) {
        showToast('✓ Rekod berjaya dihantar secara automatik ke Google Sheets!', 'success');
      }
      if (pendingSyncQueue.length > 0) flushPendingQueue(true);
      return true;
    }
    if (res && res.outsideWorkHours) {
      return res;
    }
    // Gagal kerana talian — masukkan ke baris gilir automatik tanpa perlu staf tekan manual
    enqueueSyncAction(payload);
    if (options.confirmToast) {
      showToast('Rekod disimpan di telefon & masuk baris gilir auto-hantar ke Google Sheets.', 'info');
    }
    return false;
  }

  /* ==========================================
   * LIVE GPS ENGINE (MYT 08:30–17:30, MON–FRI, 5-WORKDAY RETENTION)
   * ========================================== */

  function getMalaysiaNowParts(dateObj = new Date()) {
    try {
      const fmt = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kuala_Lumpur',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        weekday: 'short',
        hour12: false,
      });
      const parts = {};
      fmt.formatToParts(dateObj).forEach((p) => { parts[p.type] = p.value; });
      const dayMap = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
      const hour = parseInt(parts.hour, 10) % 24;
      const minute = parseInt(parts.minute, 10);
      return {
        dateStr: `${parts.year}-${parts.month}-${parts.day}`,
        timeStr: `${String(hour).padStart(2, '0')}:${parts.minute}`,
        isoDow: dayMap[parts.weekday] || 1,
        minutesOfDay: hour * 60 + minute,
      };
    } catch (e) {
      // Fallback UTC+8
      const my = new Date(dateObj.getTime() + (dateObj.getTimezoneOffset() + 480) * 60000);
      const pad = (n) => String(n).padStart(2, '0');
      const d = my.getDay();
      return {
        dateStr: `${my.getFullYear()}-${pad(my.getMonth() + 1)}-${pad(my.getDate())}`,
        timeStr: `${pad(my.getHours())}:${pad(my.getMinutes())}`,
        isoDow: d === 0 ? 7 : d,
        minutesOfDay: my.getHours() * 60 + my.getMinutes(),
      };
    }
  }

  function getMyWorkSchedule(dateObj = new Date()) {
    const info = getMalaysiaNowParts(dateObj);
    const isWorkday = info.isoDow >= 1 && info.isoDow <= 5;
    const isHoliday = gpsHolidays.includes(info.dateStr);
    const isWorkHour = info.minutesOfDay >= GPS_WORK_START_MIN && info.minutesOfDay <= GPS_WORK_END_MIN;
    const active = isWorkday && !isHoliday && isWorkHour;

    let reason = 'Waktu kerja aktif (Isnin–Jumaat, 08:30–17:30 MYT)';
    if (isHoliday) {
      reason = `Cuti Umum (${info.dateStr}) — Live GPS tidak aktif hari ini.`;
    } else if (!isWorkday) {
      reason = 'Hujung Minggu — Live GPS hanya aktif pada hari bekerja (Isnin–Jumaat, 08:30–17:30).';
    } else if (!isWorkHour) {
      reason = info.minutesOfDay < GPS_WORK_START_MIN
        ? `Belum waktu kerja (${info.timeStr} MYT) — Live GPS mula aktif jam 08:30 pagi.`
        : `Tamat waktu kerja (${info.timeStr} MYT) — Live GPS dihentikan selepas 05:30 petang.`;
    }
    return { ...info, isWorkday, isHoliday, isWorkHour, active, reason };
  }

  function haversineMeters(lat1, lng1, lat2, lng2) {
    const a1 = parseFloat(lat1);
    const o1 = parseFloat(lng1);
    const a2 = parseFloat(lat2);
    const o2 = parseFloat(lng2);
    if ([a1, o1, a2, o2].some((v) => Number.isNaN(v))) return null;
    const R = 6371000;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(a2 - a1);
    const dLng = toRad(o2 - o1);
    const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a1)) * Math.cos(toRad(a2)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
  }

  function formatDistanceM(meters) {
    if (meters === null || meters === undefined || Number.isNaN(meters)) return '—';
    if (meters < 1000) return `${Math.round(meters)} m`;
    return `${(meters / 1000).toFixed(1)} km`;
  }

  function formatRelativeAge(isoStr) {
    if (!isoStr) return '—';
    const ts = new Date(isoStr).getTime();
    if (Number.isNaN(ts)) return isoStr;
    const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 60) return `${diffSec} saat lalu`;
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin} minit lalu`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr} jam lalu`;
    return formatDateTime(isoStr);
  }

  function isStaffOnline(staff) {
    if (!staff || staff.gpsStatus !== 'online' || !staff.updatedAt) return false;
    const ts = new Date(staff.updatedAt).getTime();
    if (Number.isNaN(ts)) return false;
    return (Date.now() - ts) <= GPS_ONLINE_STALE_MS;
  }

  function normalizeDmaCode(raw) {
    return String(raw || '').trim()
      .toUpperCase()
      .replace(/-MP(?=\d|$)/i, '-')
      .replace(/-$/, '')
      .replace(/\s+MP$/i, '')
      .trim();
  }

  function getGisDmaDb() {
    return (typeof window !== 'undefined' && window.DMA_COORDINATES_DB && typeof window.DMA_COORDINATES_DB === 'object')
      ? window.DMA_COORDINATES_DB
      : {};
  }

  function lookupGisDma(rawCode) {
    const code = normalizeDmaCode(rawCode);
    if (!code) return null;
    const db = getGisDmaDb();
    if (db[code]) return { id: code, ...db[code] };
    // Sokong kod tanpa sifar di depan (cth: KP22 -> KP022, BG15 -> BG015, IP64 -> IP064)
    const m = code.match(/^([A-Z]+)(\d+)(-[A-Z0-9]+)?$/);
    if (m) {
      const padded3 = `${m[1]}${m[2].padStart(3, '0')}${m[3] || ''}`;
      if (db[padded3]) return { id: padded3, ...db[padded3] };
      const stripped = `${m[1]}${String(parseInt(m[2], 10))}${m[3] || ''}`;
      if (db[stripped]) return { id: stripped, ...db[stripped] };
    }
    return null;
  }

  function getSiteNameForDma(rawCode) {
    const hit = lookupGisDma(rawCode);
    return (hit && hit.name) ? String(hit.name).trim() : '';
  }

  function populateDmaAutocomplete() {
    const db = getGisDmaDb();
    const ids = Object.keys(db).sort();
    const dl = document.getElementById('dmaCodeSuggestions');
    if (dl) {
      dl.innerHTML = ids.map((id) => {
        const nm = db[id]?.name ? `${id} — ${db[id].name}` : id;
        return `<option value="${escapeHtml(id)}" label="${escapeHtml(nm)}"></option>`;
      }).join('');
    }
  }

  function renderDmaComboMenu(menuId, queryText, opts = {}) {
    const menu = document.getElementById(menuId);
    if (!menu) return [];
    const q = String(queryText || '').trim().toUpperCase();
    const db = getGisDmaDb();
    const gisIds = Object.keys(db).sort();
    const includeReg = opts.includeRegistered !== false;
    const selectedId = String(opts.selectedValue || '').trim();
    const regMap = new Map();
    if (includeReg) {
      state.loggers.forEach((l) => regMap.set(normalizeDmaCode(l.id), l));
    }

    const filteredReg = includeReg
      ? state.loggers.filter((l) => {
        if (!q) return true;
        const sName = getSiteNameForDma(l.id);
        return `${l.id} ${sName} ${l.category} ${l.location?.name || ''}`.toUpperCase().includes(q);
      })
      : [];
    const filteredGis = gisIds.filter((id) => {
      if (includeReg && regMap.has(id)) return false;
      if (!q) return true;
      const g = db[id];
      return `${id} ${g?.name || ''} ${g?.wilayah || ''}`.toUpperCase().includes(q);
    });

    const MAX_GIS_SHOW = 120;
    const shownGis = filteredGis.slice(0, MAX_GIS_SHOW);
    let html = '';

    if (filteredReg.length > 0) {
      html += `<div class="dma-combo-group">Data Logger Berdaftar (${filteredReg.length})</div>`;
      html += filteredReg.map((l) => {
        const sName = getSiteNameForDma(l.id);
        const sub = [sName, l.category, l.location?.name].filter(Boolean).join(' · ');
        return `
          <button type="button" class="dma-combo-opt ${l.id === selectedId ? 'is-selected' : ''}" data-combo-val="${escapeHtml(l.id)}">
            <span><strong>${escapeHtml(l.id)}</strong></span>
            <span class="dma-combo-opt-sub">${escapeHtml(sub)}</span>
          </button>
        `;
      }).join('');
    }

    if (shownGis.length > 0) {
      html += `<div class="dma-combo-group">Senarai Site ID &amp; Site Name (${filteredGis.length} tapak)</div>`;
      html += shownGis.map((id) => {
        const g = db[id] || {};
        const sub = [g.name || '', g.wilayah || ''].filter(Boolean).join(' · ');
        return `
          <button type="button" class="dma-combo-opt ${id === selectedId ? 'is-selected' : ''}" data-combo-val="${escapeHtml(id)}">
            <span><strong>${escapeHtml(id)}</strong></span>
            ${sub ? `<span class="dma-combo-opt-sub">${escapeHtml(sub)}</span>` : ''}
          </button>
        `;
      }).join('');
      if (filteredGis.length > MAX_GIS_SHOW) {
        html += `<div class="dma-combo-empty">Taip Site ID atau Site Name untuk menapis baki ${filteredGis.length - MAX_GIS_SHOW} tapak lagi...</div>`;
      }
    }

    if (!html) {
      html = '<div class="dma-combo-empty">Tiada Site ID atau Site Name sepadan ditemui.</div>';
    }
    menu.innerHTML = html;
    return [...filteredReg.map((l) => l.id), ...shownGis];
  }

  function bindDmaCombobox({ inputId, toggleId, menuId, includeRegistered, onPick }) {
    const input = document.getElementById(inputId);
    const toggle = document.getElementById(toggleId);
    const menu = document.getElementById(menuId);
    if (!input || !menu) return;

    const openMenu = (filterStr) => {
      if (input.disabled) return;
      renderDmaComboMenu(menuId, filterStr, { includeRegistered, selectedValue: input.value });
      menu.hidden = false;
    };
    const closeMenu = () => { menu.hidden = true; };

    input.addEventListener('focus', () => openMenu(''));
    input.addEventListener('click', () => openMenu(''));
    input.addEventListener('input', () => openMenu(input.value));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeMenu();
      } else if (e.key === 'Enter' && !menu.hidden) {
        const firstOpt = menu.querySelector('.dma-combo-opt');
        if (firstOpt) {
          e.preventDefault();
          const val = firstOpt.dataset.comboVal;
          input.value = val;
          closeMenu();
          onPick(val);
        }
      }
    });
    toggle?.addEventListener('mousedown', (e) => {
      e.preventDefault();
      if (input.disabled) return;
      if (menu.hidden) {
        input.focus();
        openMenu('');
      } else {
        closeMenu();
      }
    });
    menu.addEventListener('mousedown', (e) => {
      const opt = e.target.closest('.dma-combo-opt');
      if (!opt) return;
      e.preventDefault();
      const val = opt.dataset.comboVal;
      input.value = val;
      closeMenu();
      onPick(val);
    });
    input.addEventListener('blur', () => {
      setTimeout(closeMenu, 140);
    });
  }

  function enrichLoggersFromGisDb() {
    let updated = false;
    state.loggers.forEach((l) => {
      if (!l || !l.id) return;
      if (!l.location) l.location = { name: 'WTGH1', lat: '', lng: '', accessNotes: '' };
      if (!l.location.lat || !l.location.lng) {
        const hit = lookupGisDma(l.id);
        if (hit && hit.lat && hit.lng) {
          l.location.lat = hit.lat;
          l.location.lng = hit.lng;
          updated = true;
        }
      }
    });
    if (updated) saveState();
  }

  function ensureLoggerFromGisDma(dmaId) {
    const hit = lookupGisDma(dmaId);
    const code = hit ? hit.id : normalizeDmaCode(dmaId);
    let existing = state.loggers.find((l) => normalizeDmaCode(l.id) === code);
    if (existing) return existing;
    const notesParts = [];
    if (hit?.name) notesParts.push(`Tapak: ${hit.name}`);
    if (hit?.make) notesParts.push(`Meter: ${hit.make}`);
    if (hit?.pipe) notesParts.push(`Paip: ${hit.pipe}`);
    if (hit?.mdiam) notesParts.push(`Diam. Meter: ${hit.mdiam}`);
    const created = {
      id: code,
      name: hit?.name ? `${code} — ${hit.name}` : `Xilog+ — ${code}`,
      category: 'Xilog+',
      serialNo: hit?.serial || '',
      status: 'normal',
      location: {
        name: hit?.wilayah || gpsProfile.zone || 'WTGH1',
        lat: hit?.lat || '',
        lng: hit?.lng || '',
        accessNotes: notesParts.join(' · '),
      },
      lastUpdated: nowLocalInput(),
      records: [],
    };
    state.isDemo = false;
    state.loggers.unshift(created);
    saveState();
    autoPushSheet({ action: 'upsertLogger', logger: stripPhotosForSheet(created) });
    return created;
  }

  function findNearestDma(lat, lng) {
    let best = null;
    const seen = new Set();
    state.loggers.forEach((l) => {
      const d = haversineMeters(lat, lng, l.location?.lat, l.location?.lng);
      seen.add(normalizeDmaCode(l.id));
      if (d !== null && (!best || d < best.distanceM)) {
        best = { logger: l, distanceM: d, isGisOnly: false };
      }
    });
    const db = getGisDmaDb();
    Object.keys(db).forEach((id) => {
      if (seen.has(id)) return;
      const g = db[id];
      if (!g.lat || !g.lng) return;
      const d = haversineMeters(lat, lng, g.lat, g.lng);
      if (d !== null && (!best || d < best.distanceM)) {
        best = {
          logger: {
            id,
            category: g.make || 'DMA GIS',
            status: 'normal',
            location: { name: 'LAP GIS', lat: g.lat, lng: g.lng },
          },
          distanceM: d,
          isGisOnly: true,
        };
      }
    });
    return best;
  }

  function findNearestOnlineStaff(lat, lng) {
    if (!isAdminMode) return null;
    let best = null;
    getVisibleLiveStaff().forEach((s) => {
      if (!isStaffOnline(s)) return;
      const d = haversineMeters(lat, lng, s.lat, s.lng);
      if (d !== null && (!best || d < best.distanceM)) {
        best = { staff: s, distanceM: d };
      }
    });
    return best;
  }

  function getVisibleLiveStaff() {
    const merged = new Map();
    if (isAdminMode) {
      liveStaffList.forEach((s) => {
        if (!s || !s.staffId) return;
        if (gpsZoneFilterVal !== 'all' && s.zone && s.zone !== gpsZoneFilterVal) return;
        merged.set(s.staffId, s);
      });
    }
    // Sentiasa benarkan pengguna melihat kedudukan telefon sendiri apabila aktif
    if (gpsLastCoords && gpsProfile.name) {
      const selfRecord = {
        staffId: gpsProfile.staffId,
        name: gpsProfile.name,
        zone: gpsProfile.zone,
        targetDma: gpsProfile.targetDma,
        workStatus: gpsProfile.workStatus,
        lat: gpsLastCoords.lat,
        lng: gpsLastCoords.lng,
        accuracy: gpsLastCoords.accuracy,
        speed: gpsLastCoords.speed,
        battery: gpsCurrentBattery,
        nearbyDma: gpsNearbyDma?.logger?.id || '',
        nearbyDistM: gpsNearbyDma ? Math.round(gpsNearbyDma.distanceM) : null,
        gpsStatus: gpsActive ? 'online' : 'offline',
        updatedAt: new Date(gpsLastCoords.ts).toISOString(),
        isSelf: true,
      };
      if (!isAdminMode || gpsZoneFilterVal === 'all' || !selfRecord.zone || selfRecord.zone === gpsZoneFilterVal) {
        merged.set(selfRecord.staffId, selfRecord);
      }
    } else if (!isAdminMode) {
      const ownFromServer = liveStaffList.find((s) => s.staffId === gpsProfile.staffId);
      if (ownFromServer) merged.set(ownFromServer.staffId, { ...ownFromServer, isSelf: true });
    }
    return [...merged.values()].sort((a, b) => {
      const ao = isStaffOnline(a) ? 0 : 1;
      const bo = isStaffOnline(b) ? 0 : 1;
      if (ao !== bo) return ao - bo;
      return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    });
  }

  function updateGeofenceBanner(lat, lng) {
    const banner = document.getElementById('geofenceArrivalBanner');
    const txt = document.getElementById('geofenceArrivalText');
    if (!banner || !txt) return;
    const nearest = findNearestDma(lat, lng);
    if (nearest && nearest.distanceM <= GPS_GEOFENCE_RADIUS_M) {
      gpsNearbyDma = nearest;
      const l = nearest.logger;
      const stLabel = STATUS_META[loggerDisplayStatus(l)]?.short || l.status;
      txt.innerHTML = `Anda berada di tapak <strong>${escapeHtml(l.id)}</strong> (${Math.round(nearest.distanceM)}m) — ${escapeHtml(l.category)} · <em>${escapeHtml(stLabel)}</em>`;
      banner.hidden = false;
    } else {
      gpsNearbyDma = nearest && nearest.distanceM <= 50000 ? nearest : null;
      banner.hidden = true;
    }
  }

  function initBatteryMonitor() {
    if (navigator.getBattery) {
      navigator.getBattery().then((batt) => {
        const update = () => { gpsCurrentBattery = Math.round((batt.level || 0) * 100); };
        update();
        batt.addEventListener('levelchange', update);
      }).catch(() => {});
    }
  }

  async function requestGpsWakeLock() {
    try {
      if ('wakeLock' in navigator && document.visibilityState === 'visible') {
        gpsWakeLock = await navigator.wakeLock.request('screen');
      }
    } catch (e) { /* optional */ }
  }

  function releaseGpsWakeLock() {
    try {
      if (gpsWakeLock) {
        gpsWakeLock.release();
        gpsWakeLock = null;
      }
    } catch (e) { /* ignore */ }
  }

  function updateLiveGpsGlobalBar() {
    const bar = document.getElementById('liveGpsGlobalBar');
    const txt = document.getElementById('liveGpsGlobalText');
    const stopBtn = document.getElementById('btnStopLiveFromBar');
    if (!bar || !txt) return;
    const sched = getMyWorkSchedule();

    if (gpsActive) {
      bar.hidden = false;
      bar.classList.remove('bar-paused');
      if (stopBtn) stopBtn.hidden = false;
      const accTxt = gpsLastCoords?.accuracy ? ` · ±${Math.round(gpsLastCoords.accuracy)}m` : '';
      const battTxt = gpsCurrentBattery !== null ? ` · 🔋${gpsCurrentBattery}%` : '';
      const sentTxt = gpsLastSentAt ? ` · Dihantar ${formatRelativeAge(new Date(gpsLastSentAt).toISOString())}` : ' · Mendapatkan isyarat...';
      txt.textContent = `GPS Kerja Aktif (08:30–17:30) · ${gpsProfile.name || 'Staf'}${accTxt}${battTxt}${sentTxt}`;
    } else if (gpsProfile.autoStart && gpsProfile.name && !sched.active) {
      bar.hidden = false;
      bar.classList.add('bar-paused');
      if (stopBtn) stopBtn.hidden = true;
      txt.textContent = `GPS Dijeda (Luar Waktu Kerja) · ${sched.reason}`;
    } else {
      bar.hidden = true;
    }
  }

  function populateGpsDropdowns() {
    const targetSel = document.getElementById('gpsTargetDma');
    if (targetSel) {
      const prev = gpsProfile.targetDma || targetSel.value;
      const sorted = [...state.loggers].sort((a, b) => (STATUS_META[a.status]?.priority || 9) - (STATUS_META[b.status]?.priority || 9));
      targetSel.innerHTML = '<option value="">— Tiada sasaran khusus —</option>' + sorted.map((l) => {
        const st = STATUS_META[loggerDisplayStatus(l)]?.short || l.status;
        return `<option value="${escapeHtml(l.id)}">${escapeHtml(l.id)} · ${escapeHtml(l.location.name)} (${escapeHtml(st)})</option>`;
      }).join('');
      targetSel.value = prev;
    }

    const histStaffSel = document.getElementById('gpsHistoryStaffSelect');
    if (histStaffSel) {
      const prev = histStaffSel.value;
      const allStaff = getVisibleLiveStaff();
      histStaffSel.innerHTML = '<option value="">— Pilih staf —</option>' + allStaff.map((s) =>
        `<option value="${escapeHtml(s.staffId)}">${escapeHtml(s.name)}${s.zone ? ` (${escapeHtml(s.zone)})` : ''}</option>`
      ).join('');
      if (prev && allStaff.some((s) => s.staffId === prev)) histStaffSel.value = prev;
    }

    const dateEl = document.getElementById('gpsHistoryDateSelect');
    if (dateEl && !dateEl.value) {
      dateEl.value = getMalaysiaNowParts().dateStr;
    }
  }

  function renderLiveGpsPanel() {
    const sched = getMyWorkSchedule();
    const schedBadge = document.getElementById('gpsScheduleBadge');
    if (schedBadge) {
      if (sched.active) {
        schedBadge.className = 'badge badge-normal';
        schedBadge.innerHTML = `<span class="dot dot-ok"></span>Waktu Kerja Aktif (${escapeHtml(sched.timeStr)} MYT)`;
      } else {
        schedBadge.className = 'badge badge-diambil';
        schedBadge.innerHTML = `<span class="dot dot-amber"></span>Luar Waktu Kerja (${escapeHtml(sched.timeStr)} MYT)`;
      }
    }

    const nameEl = document.getElementById('gpsStaffName');
    const zoneEl = document.getElementById('gpsStaffZone');
    const statusEl = document.getElementById('gpsWorkStatus');
    const autoEl = document.getElementById('gpsAutoStartCheck');
    const holEl = document.getElementById('gpsHolidaysInput');
    if (nameEl && nameEl !== document.activeElement) nameEl.value = gpsProfile.name || '';
    if (zoneEl) zoneEl.value = gpsProfile.zone || 'WTGH1';
    if (statusEl) statusEl.value = gpsProfile.workStatus || 'Dalam Perjalanan';
    if (autoEl) autoEl.checked = Boolean(gpsProfile.autoStart);
    if (holEl && holEl !== document.activeElement) holEl.value = gpsHolidays.join(', ');

    populateGpsDropdowns();

    const startBtn = document.getElementById('btnStartLiveGps');
    const stopBtn = document.getElementById('btnStopLiveGps');
    const forceBtn = document.getElementById('btnForceGpsPing');
    if (startBtn) {
      startBtn.hidden = gpsActive;
      startBtn.disabled = !sched.active;
      startBtn.title = sched.active ? 'Mula berkongsi lokasi live' : sched.reason;
    }
    if (stopBtn) stopBtn.hidden = !gpsActive;
    if (forceBtn) forceBtn.hidden = !gpsActive;

    const adminBox = document.getElementById('gpsAdminMonitorBox');
    const techBox = document.getElementById('gpsTechPrivacyBox');
    const countBadge = document.getElementById('gpsLiveOnlineCount');
    const listCard = document.getElementById('liveStaffListCard');
    if (adminBox) adminBox.hidden = !isAdminMode;
    if (techBox) techBox.hidden = isAdminMode;
    if (listCard) listCard.hidden = !isAdminMode;

    const visibleStaff = getVisibleLiveStaff();
    const onlineCount = visibleStaff.filter(isStaffOnline).length;
    if (countBadge) {
      countBadge.hidden = !isAdminMode;
      countBadge.textContent = `${onlineCount} / ${Math.max(visibleStaff.length, 20)} Staf Aktif`;
    }

    const teleEl = document.getElementById('gpsSelfTelemetry');
    if (teleEl) {
      if (!sched.active) {
        teleEl.innerHTML = `<strong>🔒 ${escapeHtml(sched.reason)}</strong><br/>Penjejakan automatik dikunci di luar Isnin–Jumaat, 8:30 pagi – 5:30 petang.`;
      } else if (gpsActive && gpsLastCoords) {
        const nearTxt = gpsNearbyDma
          ? ` · Terdekat: <strong>${escapeHtml(gpsNearbyDma.logger.id)}</strong> (${formatDistanceM(gpsNearbyDma.distanceM)})`
          : '';
        const battTxt = gpsCurrentBattery !== null ? ` · Bateri: ${gpsCurrentBattery}%` : '';
        const sentTxt = gpsLastSentAt ? formatRelativeAge(new Date(gpsLastSentAt).toISOString()) : 'Menghantar...';
        teleEl.innerHTML = `<strong>🟢 Live GPS Aktif</strong> · <code>${gpsLastCoords.lat.toFixed(5)}, ${gpsLastCoords.lng.toFixed(5)}</code> (±${Math.round(gpsLastCoords.accuracy || 0)}m)${battTxt}${nearTxt}<br/>Segerak terakhir ke Sheet: <strong>${escapeHtml(sentTxt)}</strong> (auto-hantar setiap 60s jika bergerak &gt;30m atau 5 minit jika statik).`;
      } else if (gpsActive) {
        teleEl.innerHTML = '<strong>🟢 Live GPS Aktif</strong> — Sedang mendapatkan isyarat satelit GPS telefon...';
      } else {
        teleEl.innerHTML = 'Status GPS: Tidak aktif. Masukkan nama anda dan tekan <strong>Mula Kongsi GPS</strong> dalam waktu bekerja.';
      }
    }

    updateLiveGpsGlobalBar();
    renderLiveStaffCards();
  }

  function renderLiveStaffCards() {
    const grid = document.getElementById('liveStaffListGrid');
    const countEl = document.getElementById('liveStaffListCount');
    if (!grid || !isAdminMode) return;
    const list = getVisibleLiveStaff();
    if (countEl) countEl.textContent = `${list.filter(isStaffOnline).length} aktif / ${list.length} direkod`;

    if (list.length === 0) {
      grid.innerHTML = '<div class="empty-state"><strong>Belum ada staf menghantar Live GPS</strong><span>Lokasi staf akan muncul di sini apabila mereka mengaktifkan Live GPS dalam waktu bekerja (8:30–17:30).</span></div>';
      return;
    }

    grid.innerHTML = list.map((s) => {
      const online = isStaffOnline(s);
      const targetObj = s.targetDma ? state.loggers.find((l) => l.id === s.targetDma) : null;
      const distTarget = targetObj ? haversineMeters(s.lat, s.lng, targetObj.location.lat, targetObj.location.lng) : null;
      return `
        <div class="live-staff-card ${online ? 'staff-card-online' : 'staff-card-offline'}" data-select-staff-pin="${escapeHtml(s.staffId)}">
          <div class="live-staff-top">
            <span class="live-staff-name">${escapeHtml(s.name)}</span>
            <span class="badge ${online ? 'badge-normal' : 'badge-diambil'}"><span class="dot ${online ? 'dot-ok' : 'dot-amber'}"></span>${online ? 'Online' : 'Offline'}</span>
          </div>
          <div class="live-staff-meta">
            <span>📌 ${escapeHtml(s.workStatus || 'Aktif')}${s.zone ? ` · <strong>${escapeHtml(s.zone)}</strong>` : ''}</span>
            ${s.targetDma ? `<span>🎯 Sasaran: <code>${escapeHtml(s.targetDma)}</code>${distTarget !== null ? ` (${formatDistanceM(distTarget)})` : ''}</span>` : ''}
            ${s.nearbyDma ? `<span>📍 Berhampiran: <strong>${escapeHtml(s.nearbyDma)}</strong>${s.nearbyDistM !== null ? ` (${s.nearbyDistM}m)` : ''}</span>` : ''}
            <span>🕒 ${escapeHtml(formatRelativeAge(s.updatedAt))}${s.accuracy ? ` · ±${Math.round(s.accuracy)}m` : ''}${s.battery !== null && s.battery !== undefined ? ` · 🔋${s.battery}%` : ''}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  async function sendLiveGpsPing(force = false) {
    if (!gpsActive || !gpsLastCoords) return;
    const sched = getMyWorkSchedule();
    if (!sched.active) {
      stopLiveGps('tamat_waktu_kerja', false);
      showToast('Waktu kerja tamat (5:30 petang) — Live GPS dihentikan secara automatik.', 'info');
      return;
    }

    const now = Date.now();
    const movedM = gpsLastSentCoords
      ? haversineMeters(gpsLastCoords.lat, gpsLastCoords.lng, gpsLastSentCoords.lat, gpsLastSentCoords.lng)
      : Infinity;
    const elapsedMs = now - gpsLastSentAt;

    // Penapis Pintar 20 Staf: hantar jika dipaksa, pertama kali, bergerak > 30m, atau heartbeat 5 minit
    if (!force && gpsLastSentAt > 0 && (movedM === null || movedM < GPS_MOVE_THRESHOLD_M) && elapsedMs < GPS_HEARTBEAT_MS) {
      renderLiveGpsPanel();
      return;
    }

    const nearest = findNearestDma(gpsLastCoords.lat, gpsLastCoords.lng);
    const nearbyDmaId = (nearest && nearest.distanceM <= GPS_GEOFENCE_RADIUS_M) ? nearest.logger.id : '';
    const nearbyDist = nearest ? Math.round(nearest.distanceM) : null;

    const gpsPayload = {
      staffId: gpsProfile.staffId,
      name: gpsProfile.name || 'Staf Lapangan',
      zone: gpsProfile.zone || 'WTGH1',
      targetDma: gpsProfile.targetDma || '',
      workStatus: nearbyDmaId && gpsProfile.workStatus === 'Dalam Perjalanan' ? 'Di Tapak' : (gpsProfile.workStatus || 'Dalam Perjalanan'),
      lat: Number(gpsLastCoords.lat.toFixed(6)),
      lng: Number(gpsLastCoords.lng.toFixed(6)),
      accuracy: gpsLastCoords.accuracy ? Math.round(gpsLastCoords.accuracy) : null,
      speed: gpsLastCoords.speed !== null && gpsLastCoords.speed !== undefined ? Number((gpsLastCoords.speed * 3.6).toFixed(1)) : null,
      battery: gpsCurrentBattery,
      nearbyDma: nearbyDmaId,
      nearbyDistM: nearbyDist,
      timestamp: new Date(now).toISOString(),
      logHistory: force || movedM === Infinity || movedM >= GPS_MOVE_THRESHOLD_M,
    };

    const res = await autoPushSheet({ action: 'updateLiveGps', gps: gpsPayload });
    if (res && res.outsideWorkHours) {
      stopLiveGps('tamat_waktu_kerja', true);
      showToast(res.error || 'Di luar waktu bekerja — Live GPS dihentikan.', 'info');
      return;
    }
    gpsLastSentCoords = { lat: gpsLastCoords.lat, lng: gpsLastCoords.lng };
    gpsLastSentAt = now;
    renderLiveGpsPanel();
    if (currentView === 'locations' && mapViewMode === 'live') renderLocations();
  }

  function startLiveGps(fromAutoStart = false) {
    const sched = getMyWorkSchedule();
    if (!sched.active) {
      if (!fromAutoStart) showToast(sched.reason, 'error');
      renderLiveGpsPanel();
      return;
    }

    const nameInput = document.getElementById('gpsStaffName')?.value.trim();
    if (nameInput) gpsProfile.name = nameInput;
    if (!gpsProfile.name) {
      if (!fromAutoStart) {
        showToast('Sila masukkan Nama Staf / Juruteknik terlebih dahulu.', 'error');
        document.getElementById('gpsStaffName')?.focus();
      }
      return;
    }
    saveGpsProfile();

    if (!navigator.geolocation) {
      if (!fromAutoStart) showToast('Peranti atau browser ini tidak menyokong GPS.', 'error');
      return;
    }
    if (gpsActive) return;

    gpsActive = true;
    gpsLastSentAt = 0;
    requestGpsWakeLock();

    gpsWatchId = navigator.geolocation.watchPosition(
      (pos) => {
        gpsLastCoords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          speed: pos.coords.speed,
          ts: Date.now(),
        };
        updateGeofenceBanner(gpsLastCoords.lat, gpsLastCoords.lng);
        if (gpsLastSentAt === 0) {
          sendLiveGpsPing(true);
        } else {
          renderLiveGpsPanel();
          if (currentView === 'locations' && mapViewMode === 'live') renderLocations();
        }
      },
      (err) => {
        if (err.code === 1) {
          stopLiveGps('tiada_kebenaran', true);
          if (!fromAutoStart) showToast('Kebenaran lokasi ditolak oleh browser. Sila benarkan akses lokasi untuk guna Live GPS.', 'error');
        } else if (!fromAutoStart) {
          showToast('Isyarat GPS lemah — cuba bergerak ke kawasan terbuka.', 'info');
        }
      },
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 20000 }
    );

    if (gpsIntervalTimer) clearInterval(gpsIntervalTimer);
    gpsIntervalTimer = setInterval(() => {
      sendLiveGpsPing(false);
    }, GPS_CHECK_INTERVAL_MS);

    renderLiveGpsPanel();
    if (!fromAutoStart) {
      showToast('Live GPS diaktifkan (waktu kerja 8:30 pagi – 5:30 petang).', 'success');
    }
  }

  function stopLiveGps(reason = 'offline', silent = false) {
    if (gpsWatchId !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(gpsWatchId);
      gpsWatchId = null;
    }
    if (gpsIntervalTimer) {
      clearInterval(gpsIntervalTimer);
      gpsIntervalTimer = null;
    }
    const wasActive = gpsActive;
    gpsActive = false;
    releaseGpsWakeLock();
    if (wasActive && sheetConfig.url && gpsProfile.staffId) {
      autoPushSheet({ action: 'stopLiveGps', staffId: gpsProfile.staffId, reason });
    }
    renderLiveGpsPanel();
    if (currentView === 'locations') renderLocations();
    if (!silent && wasActive) showToast('Perkongsian Live GPS dihentikan.', 'info');
  }

  async function fetchLiveGps(silent = true) {
    if (!sheetConfig.url) return;
    try {
      const sep = sheetConfig.url.includes('?') ? '&' : '?';
      const tok = sheetConfig.token ? `&token=${encodeURIComponent(sheetConfig.token)}` : '';
      const res = await fetch(`${sheetConfig.url}${sep}action=getLiveGps${tok}`, { method: 'GET' });
      const data = await res.json();
      if (data && data.ok) {
        if (Array.isArray(data.liveStaff)) liveStaffList = data.liveStaff;
        if (data.workSchedule && Array.isArray(data.workSchedule.holidays)) {
          saveGpsHolidaysLocal(data.workSchedule.holidays);
        }
        renderLiveGpsPanel();
        if (currentView === 'locations') renderLocations();
        if (currentView === 'dashboard' && isAdminMode) renderDashboard();
        if (!silent) showToast(`Live GPS dikemaskini (${liveStaffList.filter(isStaffOnline).length} staf aktif).`, 'success');
      }
    } catch (err) {
      if (!silent) showToast(`Gagal muat Live GPS: ${err.message}`, 'error');
    }
  }

  async function fetchGpsHistory() {
    if (!isAdminMode) return;
    const staffId = document.getElementById('gpsHistoryStaffSelect')?.value;
    const dateVal = document.getElementById('gpsHistoryDateSelect')?.value;
    if (!staffId) {
      showToast('Sila pilih staf untuk paparkan sejarah laluan.', 'error');
      return;
    }
    if (!sheetConfig.url) {
      showToast('Sambungan Google Sheets diperlukan untuk sejarah laluan.', 'error');
      return;
    }
    const metaEl = document.getElementById('gpsHistoryMeta');
    if (metaEl) metaEl.textContent = 'Memuatkan sejarah laluan dari Google Sheets...';
    try {
      const sep = sheetConfig.url.includes('?') ? '&' : '?';
      const tok = sheetConfig.token ? `&token=${encodeURIComponent(sheetConfig.token)}` : '';
      const url = `${sheetConfig.url}${sep}action=getGpsHistory&staffId=${encodeURIComponent(staffId)}&date=${encodeURIComponent(dateVal || '')}${tok}`;
      const res = await fetch(url, { method: 'GET' });
      const data = await res.json();
      if (!data || !data.ok) throw new Error(data?.error || 'Gagal memuat sejarah GPS.');
      gpsHistoryRoute = Array.isArray(data.history) ? data.history : [];
      const clearBtn = document.getElementById('btnClearGpsHistory');
      if (clearBtn) clearBtn.hidden = gpsHistoryRoute.length === 0;
      if (metaEl) {
        metaEl.textContent = gpsHistoryRoute.length > 0
          ? `Dipaparkan: ${gpsHistoryRoute.length} titik laluan (${dateVal || '5 hari bekerja terkini'}) · Data sebelum ${data.cutoffDate || '—'} dipadam automatik.`
          : `Tiada rekod laluan GPS ditemui untuk tarikh ${dateVal || 'dipilih'} (simpanan 5 hari bekerja terkini sahaja).`;
      }
      if (gpsHistoryRoute.length > 0) {
        mapViewMode = 'live';
        leafletFittedOnce = false;
        renderLocations();
        showToast(`Sejarah laluan dimuat (${gpsHistoryRoute.length} titik).`, 'success');
      }
    } catch (err) {
      if (metaEl) metaEl.textContent = `Ralat: ${err.message}`;
      showToast(`Gagal muat sejarah GPS: ${err.message}`, 'error');
    }
  }

  function tryAutoStartLiveGps() {
    const sched = getMyWorkSchedule();
    if (!sched.active || gpsActive || !gpsProfile.autoStart || !gpsProfile.name) return;
    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: 'geolocation' }).then((status) => {
        if (status.state === 'granted') {
          startLiveGps(true);
        }
      }).catch(() => {});
    }
  }

  function startBackgroundTimers() {
    // 1. Semak waktu kerja MYT setiap 30 saat (auto-henti jam 17:30, auto-mula jam 08:30 jika dibenarkan)
    if (gpsScheduleTimer) clearInterval(gpsScheduleTimer);
    gpsScheduleTimer = setInterval(() => {
      const sched = getMyWorkSchedule();
      if (gpsActive && !sched.active) {
        stopLiveGps('tamat_waktu_kerja', false);
        showToast('Waktu kerja tamat (5:30 petang) — Live GPS dihentikan secara automatik.', 'info');
      } else if (!gpsActive && sched.active && gpsProfile.autoStart && gpsProfile.name) {
        tryAutoStartLiveGps();
      } else {
        updateLiveGpsGlobalBar();
        if (currentView === 'locations') renderLiveGpsPanel();
      }
    }, 30 * 1000);

    // 2. Auto-refresh Live GPS Admin dalam waktu kerja sahaja (jimat kuota)
    if (gpsAdminPollTimer) clearInterval(gpsAdminPollTimer);
    gpsAdminPollTimer = setInterval(() => {
      if (!isAdminMode || document.visibilityState !== 'visible') return;
      if (currentView !== 'locations' && currentView !== 'dashboard') return;
      if (getMyWorkSchedule().active) {
        fetchLiveGps(true);
      }
    }, GPS_ADMIN_POLL_MS);

    // 3. Auto-retry baris gilir luar talian setiap 30 saat
    if (gpsQueueRetryTimer) clearInterval(gpsQueueRetryTimer);
    gpsQueueRetryTimer = setInterval(() => {
      if (pendingSyncQueue.length > 0 && navigator.onLine !== false) {
        flushPendingQueue(true);
      }
    }, 30 * 1000);

    // 4. Semakan notifikasi pengambilan data logger setiap 30 saat (KHAS profil HARIZUL sahaja)
    if (harizulPollTimer) clearInterval(harizulPollTimer);
    harizulPollTimer = setInterval(() => {
      if (!isHarizulProfile() || !sheetConfig.url || document.visibilityState !== 'visible') return;
      if (pendingSyncQueue.length > 0) return;
      sheetPull(true);
    }, HARIZUL_POLL_MS);

    window.addEventListener('online', () => {
      if (pendingSyncQueue.length > 0) flushPendingQueue(false);
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        if (gpsActive) requestGpsWakeLock();
        if (isHarizulProfile() && sheetConfig.url) sheetPull(true);
      }
    });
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

  function parseDateTimeMs(val) {
    if (!val) return NaN;
    if (val instanceof Date) return val.getTime();
    const str = String(val).trim();
    if (!str) return NaN;
    // Parse date-only YYYY-MM-DD explicitly in local calendar date (elak anjakan UTC)
    const md = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (md) {
      return new Date(parseInt(md[1], 10), parseInt(md[2], 10) - 1, parseInt(md[3], 10), 0, 0, 0, 0).getTime();
    }
    // Parse YYYY-MM-DDTHH:mm(:ss)? or YYYY-MM-DD HH:mm(:ss)? explicitly in local time (no UTC shift!)
    const m = str.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/);
    if (m) {
      return new Date(
        parseInt(m[1], 10),
        parseInt(m[2], 10) - 1,
        parseInt(m[3], 10),
        parseInt(m[4], 10),
        parseInt(m[5], 10),
        m[6] ? parseInt(m[6], 10) : 0,
        0
      ).getTime();
    }
    return new Date(str).getTime();
  }

  function toLocalInputValue(val) {
    if (!val) return '';
    const str = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(str)) return str;
    if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?$/.test(str)) {
      return str.replace(' ', 'T').slice(0, 16);
    }
    const ms = parseDateTimeMs(str);
    if (Number.isNaN(ms)) return '';
    const d = new Date(ms);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function normalizeLoggersDates(loggers) {
    if (!Array.isArray(loggers)) return;
    loggers.forEach((l) => {
      if (!l) return;
      if (l.lastUpdated) {
        const normU = toLocalInputValue(l.lastUpdated);
        if (normU) l.lastUpdated = normU;
      }
      if (!Array.isArray(l.records)) return;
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
    const parts = [`${days} hari`];
    if (remHours) parts.push(`${remHours} jam`);
    if (remMin) parts.push(`${remMin} minit`);
    return parts.join(' ');
  }

  function calcRepairDuration(rec) {
    // Mula tepat pada tarikh & masa logger diambil (sandaran hanya jika rekod lama tiada retrievalDate)
    const startStr = rec.retrievalDate || rec.faultDate || rec.createdAt;
    if (!startStr) return { ms: null, label: 'Tiada tarikh pengambilan', shortLabel: '—', done: false, invalidOrder: false };
    const start = parseDateTimeMs(startStr);
    if (Number.isNaN(start)) return { ms: null, label: '—', shortLabel: '—', done: false, invalidOrder: false };

    const isDone = rec.status === 'selesai' || rec.status === 'selesai_pantau' || rec.postDataVerified === 'normal';
    const hasRepairDate = Boolean(rec.repairDate && String(rec.repairDate).trim());

    // Tamat tepat pada tarikh & masa siap pembaikan (jika diisi); hanya kira masa semasa jika belum siap & belum ada tarikh siap
    let end;
    let frozenAtRepair = false;
    if (hasRepairDate) {
      end = parseDateTimeMs(rec.repairDate);
      frozenAtRepair = true;
    } else if (isDone) {
      return { ms: null, label: 'Sila isi tarikh siap pembaikan', shortLabel: '—', done: true, invalidOrder: false };
    } else {
      end = Date.now();
    }

    if (Number.isNaN(end)) return { ms: null, label: '—', shortLabel: '—', done: isDone, invalidOrder: false };
    if (end < start) {
      return {
        ms: null,
        label: '⚠️ Tarikh siap lebih awal daripada tarikh diambil',
        shortLabel: '⚠️ Semak tarikh',
        done: isDone || frozenAtRepair,
        invalidOrder: true,
      };
    }

    const ms = end - start;
    const text = formatDurationMs(ms);
    const completed = isDone || frozenAtRepair;
    return {
      ms,
      done: completed,
      invalidOrder: false,
      label: completed ? text : `${text} (sedang berjalan)`,
      shortLabel: text,
    };
  }

  function getLatestCompletedRepair(logger) {
    const completed = (logger.records || []).filter((r) =>
      r.status === 'selesai' || r.status === 'selesai_pantau' || r.postDataVerified === 'normal'
    );
    if (!completed.length) return null;
    completed.sort((a, b) => String(b.repairDate || b.createdAt).localeCompare(String(a.repairDate || a.createdAt)));
    return completed[0];
  }

  /**
   * Kira statistik sejarah & kerosakan berulang bagi satu unit Data Logger (DMA):
   * - Bilangan kali masuk servis/kerosakan (totalCount, isRepeat)
   * - Jumlah keseluruhan masa pembaikan (totalRepairMs) & purata masa baik pulih (avgRepairMs)
   * - Selang masa antara kerosakan berturut-turut (avgGapMs, lastGapMs, gapFromPrevMs per kejadian)
   * - Punca kerosakan paling kerap berulang (topFaultType, topFaultCount)
   */
  function getLoggerFaultHistoryStats(logger) {
    const raw = Array.isArray(logger?.records) ? logger.records.filter(Boolean) : [];
    const chrono = [...raw].sort((a, b) => {
      const ma = parseDateTimeMs(a.retrievalDate || a.faultDate || a.createdAt) || 0;
      const mb = parseDateTimeMs(b.retrievalDate || b.faultDate || b.createdAt) || 0;
      return ma - mb;
    });

    let totalRepairMs = 0;
    let validRepairCount = 0;
    let completedRepairMs = 0;
    let completedCount = 0;
    let activeCount = 0;
    const gaps = [];
    const faultCounts = new Map();
    const byRecId = new Map();

    chrono.forEach((rec, idx) => {
      const dur = calcRepairDuration(rec);
      const isDone = rec.status === 'selesai' || rec.status === 'selesai_pantau' || rec.postDataVerified === 'normal';
      if (isDone) completedCount++;
      else activeCount++;

      if (Number.isFinite(dur.ms) && dur.ms >= 0) {
        totalRepairMs += dur.ms;
        validRepairCount++;
        if (dur.done) completedRepairMs += dur.ms;
      }

      const fType = String(rec.faultType || 'Lain-lain').trim();
      faultCounts.set(fType, (faultCounts.get(fType) || 0) + 1);

      let gapFromPrevMs = null;
      if (idx > 0) {
        const prev = chrono[idx - 1];
        const prevEndStr = prev.repairDate || prev.retrievalDate || prev.faultDate || prev.createdAt;
        const curStartStr = rec.retrievalDate || rec.faultDate || rec.createdAt;
        const prevEndMs = parseDateTimeMs(prevEndStr);
        const curStartMs = parseDateTimeMs(curStartStr);
        if (!Number.isNaN(prevEndMs) && !Number.isNaN(curStartMs) && curStartMs >= prevEndMs) {
          gapFromPrevMs = curStartMs - prevEndMs;
          gaps.push(gapFromPrevMs);
        }
      }

      byRecId.set(rec.id, {
        incidentNo: idx + 1,
        dur,
        gapFromPrevMs,
        prevIncidentNo: idx > 0 ? idx : null,
      });
    });

    const sortedFaults = [...faultCounts.entries()].sort((a, b) => b[1] - a[1]);
    const avgRepairMs = completedCount > 0 && completedRepairMs >= 0
      ? completedRepairMs / completedCount
      : (validRepairCount > 0 ? totalRepairMs / validRepairCount : null);
    const avgGapMs = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : null;
    const lastGapMs = gaps.length ? gaps[gaps.length - 1] : null;

    return {
      totalCount: chrono.length,
      isRepeat: chrono.length >= 2,
      completedCount,
      activeCount,
      totalRepairMs: validRepairCount > 0 ? totalRepairMs : null,
      avgRepairMs,
      avgGapMs,
      lastGapMs,
      topFaultType: sortedFaults.length ? sortedFaults[0][0] : '',
      topFaultCount: sortedFaults.length ? sortedFaults[0][1] : 0,
      faultBreakdown: sortedFaults,
      byRecId,
      latestRecord: chrono.length ? chrono[chrono.length - 1] : null,
    };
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
    if (id === 'techProfileModal' && !isProfileSet()) {
      showToast('Sila pilih atau masukkan profil juruteknik dahulu untuk meneruskan.', 'error');
      return;
    }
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
      if (saved && saved.trim().length >= 4 && saved.trim() !== '1234') return saved.trim();
    } catch (e) { /* ignore */ }
    return DEFAULT_ADMIN_PIN;
  }

  function setAdminMode() {
    // Mod Admin ditentukan secara automatik mengikut nama profil (HARIZUL & SYAZWAN sahaja, tanpa kata laluan)
    applyRoleUi();
  }

  function applyRoleUi() {
    isAdminMode = isAdminProfile();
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

    if (!isAdminMode && (currentView === 'reports' || currentView === 'inventory')) {
      switchView('dashboard');
    }
    if (!isAdminMode) {
      selectedStaffId = null;
      gpsHistoryRoute = [];
    } else if (sheetConfig.url) {
      fetchLiveGps(true);
    }
    renderLiveGpsPanel();
    if (currentView === 'locations') renderLocations();
    if (currentView === 'dashboard') renderDashboard();
  }

  function openAdminRoleModal() {
    const techPanel = document.getElementById('adminTechInfoPanel');
    const activePanel = document.getElementById('adminActivePanel');
    const titleEl = document.getElementById('adminRoleModalTitle');
    const subEl = document.getElementById('adminRoleModalSub');
    const nameEl = document.getElementById('adminActiveName');
    if (!techPanel || !activePanel) return;

    if (isAdminMode) {
      techPanel.hidden = true;
      activePanel.hidden = false;
      if (titleEl) titleEl.textContent = 'Mod Admin Aktif';
      if (subEl) subEl.textContent = 'Akses penuh automatik untuk profil HARIZUL & SYAZWAN (tanpa kata laluan)';
      if (nameEl) nameEl.textContent = gpsProfile?.name || 'Admin';
    } else {
      techPanel.hidden = false;
      activePanel.hidden = true;
      if (titleEl) titleEl.textContent = 'Mod Juruteknik';
      if (subEl) subEl.textContent = 'Hanya profil HARIZUL dan SYAZWAN mempunyai akses Mod Admin';
    }
    showModal('adminRoleModal');
  }

  function switchView(viewName) {
    if (!VIEW_META[viewName]) return;
    if ((viewName === 'reports' || viewName === 'inventory') && !isAdminMode) {
      showToast('Akses bahagian ini hanya dibenarkan untuk Mod Admin.', 'error');
      return;
    }
    currentView = viewName;
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    document.getElementById(`view-${viewName}`).classList.add('active');

    document.querySelectorAll('.nav-item, .bottom-nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });

    document.getElementById('pageTitle').textContent = VIEW_META[viewName].title;
    const subEl = document.getElementById('pageSubtitle');
    if (subEl) subEl.textContent = '';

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

    const pendingClaimCount = getAllClaimEntries({ monthKey: 'all', wilayahFilter: 'all' })
      .filter((e) => !isClaimConfirmedInCloud(e)).length;
    const claimBadge = document.getElementById('navClaimBadge');
    if (claimBadge) {
      claimBadge.textContent = pendingClaimCount;
      claimBadge.classList.toggle('zero', pendingClaimCount === 0);
    }

    const stockItemsList = normalizeStockItems(state.stockItems);
    const lowStockCount = stockItemsList.filter((s) => s.minQty > 0 && s.qty <= s.minQty).length;
    const stockBadge = document.getElementById('navStockBadge');
    if (stockBadge) {
      stockBadge.textContent = lowStockCount;
      stockBadge.classList.toggle('zero', lowStockCount === 0);
    }

    if (currentView === 'dashboard') renderDashboard();
    if (currentView === 'faults') renderFaults();
    if (currentView === 'claims') renderClaimsView();
    if (currentView === 'loggers') renderLoggers();
    if (currentView === 'locations') renderLocations();
    if (currentView === 'inventory' && isAdminMode) renderInventoryView();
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

    const completedList = allFaults.filter((x) => x.rec.status === 'selesai' || x.rec.status === 'selesai_pantau');
    const validDurs = completedList.map((x) => calcRepairDuration(x.rec).ms).filter((m) => Number.isFinite(m) && m >= 0);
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
        const nearTech = findNearestOnlineStaff(rec.lat || logger.location.lat, rec.lng || logger.location.lng);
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
                  ${nearTech ? `<span class="nearest-tech-chip">🚐 Terdekat: ${escapeHtml(nearTech.staff.name)} (${formatDistanceM(nearTech.distanceM)})</span>` : ''}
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
        [l.id, getSiteNameForDma(l.id), l.category, l.serialNo, l.location.name, l.location.accessNotes]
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
                <h3 class="logger-name">${escapeHtml(getSiteNameForDma(l.id) || `${l.category} — ${l.location.name}`)}</h3>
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
              ${(() => {
                const hStats = getLoggerFaultHistoryStats(l);
                if (hStats.isRepeat) {
                  return `<div class="info-row" style="flex-wrap:wrap;gap:6px;"><span class="chip chip-repeat">🔁 Berulang ${hStats.totalCount}×</span><span style="font-size:12px;color:#92400e;font-weight:600;">Jumlah: ${hStats.totalRepairMs !== null ? escapeHtml(formatDurationMs(hStats.totalRepairMs)) : '—'}${hStats.avgGapMs !== null ? ` · Selang: ${escapeHtml(formatDurationMs(hStats.avgGapMs))}` : ''}</span></div>`;
                }
                return '';
              })()}
              ${lastRepaired ? `<div class="info-row" style="color:#1d4ed8;font-weight:600;"><span>✓ Masa baik pulih terkini: ${escapeHtml(calcRepairDuration(lastRepaired).shortLabel)}</span></div>` : ''}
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
                      <td>${statusBadge(loggerDisplayStatus(l))}${(() => {
                        const hs = getLoggerFaultHistoryStats(l);
                        let extra = '';
                        if (hs.isRepeat) extra += `<div style="margin-top:4px;"><span class="chip chip-repeat" style="font-size:11px;padding:1px 7px;">🔁 Berulang ${hs.totalCount}×</span>${hs.totalRepairMs !== null ? `<span style="font-size:11px;color:#92400e;margin-left:5px;">Jumlah: ${escapeHtml(formatDurationMs(hs.totalRepairMs))}</span>` : ''}</div>`;
                        if (l.status === 'normal' && getLatestCompletedRepair(l)) extra += `<div style="font-size:11.5px;color:#1d4ed8;font-weight:600;margin-top:3px;">Masa baik pulih: ${escapeHtml(calcRepairDuration(getLatestCompletedRepair(l)).shortLabel)}</div>`;
                        return extra;
                      })()}</td>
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

  function destroyLeafletMap() {
    if (leafletMap) {
      try { leafletMap.remove(); } catch (e) { /* ignore */ }
      leafletMap = null;
      leafletLayerGroup = null;
      leafletGisLayer = null;
      leafletHistoryLayer = null;
      leafletFittedOnce = false;
    }
  }

  function renderLeafletLiveMap(mapWrap, withCoords, visibleStaff) {
    if (typeof window.L === 'undefined') {
      destroyLeafletMap();
      return false;
    }

    let container = document.getElementById('leafletLiveMap');
    if (!container || !leafletMap) {
      destroyLeafletMap();
      mapWrap.innerHTML = '<div id="leafletLiveMap" class="leaflet-live-map"></div>';
      container = document.getElementById('leafletLiveMap');
      leafletMap = window.L.map(container, { zoomControl: true, preferCanvas: true }).setView([4.5975, 101.0901], 9);
      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap',
      }).addTo(leafletMap);
      leafletGisLayer = window.L.layerGroup().addTo(leafletMap);
      leafletLayerGroup = window.L.layerGroup().addTo(leafletMap);
      leafletHistoryLayer = window.L.layerGroup().addTo(leafletMap);
      leafletFittedOnce = false;
    } else {
      leafletGisLayer.clearLayers();
      leafletLayerGroup.clearLayers();
      leafletHistoryLayer.clearLayers();
    }

    const boundsPts = [];
    const registeredCodes = new Set(withCoords.map((x) => normalizeDmaCode(x.logger.id)));

    // 0. Plot 795 Rujukan DMA GIS (Canvas ultra-pantas)
    if (showGisDmaLayer) {
      const db = getGisDmaDb();
      Object.keys(db).forEach((id) => {
        if (registeredCodes.has(id)) return;
        const g = db[id];
        const lat = parseFloat(g.lat);
        const lng = parseFloat(g.lng);
        if (Number.isNaN(lat) || Number.isNaN(lng)) return;
        const isSel = selectedGisDmaId === id;
        const cm = window.L.circleMarker([lat, lng], {
          radius: isSel ? 8 : 4.5,
          color: '#ffffff',
          weight: isSel ? 2.5 : 1,
          fillColor: isSel ? '#2563eb' : '#0ea5e9',
          fillOpacity: isSel ? 1 : 0.82,
        }).addTo(leafletGisLayer);
        cm.bindTooltip(g.name ? `${id} — ${g.name}` : id, { direction: 'top', offset: [0, -6] });
        cm.on('click', () => {
          selectedStaffId = null;
          selectedPinId = null;
          selectedGisDmaId = id;
          renderSelectedPinPanel();
        });
      });
    }

    // 1. Plot semua stesen Data Logger (DMA) berdaftar
    withCoords.forEach(({ logger, lat, lng }) => {
      const disp = loggerDisplayStatus(logger);
      const color = STATUS_META[disp]?.color || '#059669';
      const icon = window.L.divIcon({
        className: 'custom-dma-marker',
        html: `<div class="leaflet-dma-pin" style="background:${color};" title="${escapeHtml(logger.id)}">D</div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });
      const marker = window.L.marker([lat, lng], { icon, zIndexOffset: 200 }).addTo(leafletLayerGroup);
      const sNameMap = getSiteNameForDma(logger.id);
      marker.bindTooltip(`${logger.id}${sNameMap ? ` (${sNameMap})` : ''} · ${STATUS_META[disp]?.short || logger.status}`, { direction: 'top', offset: [0, -10] });
      marker.on('click', () => {
        selectedStaffId = null;
        selectedGisDmaId = null;
        selectedPinId = logger.id;
        renderSelectedPinPanel();
      });
      boundsPts.push([lat, lng]);
    });

    // 2. Plot lokasi Live GPS Staf (ikut peranan Admin / Juruteknik)
    visibleStaff.forEach((s) => {
      if (Number.isNaN(s.lat) || Number.isNaN(s.lng)) return;
      const online = isStaffOnline(s);
      const shortName = String(s.name || s.staffId).split(' ')[0].slice(0, 14);
      const icon = window.L.divIcon({
        className: 'custom-staff-marker',
        html: `<div class="leaflet-staff-pin ${online ? '' : 'staff-offline'}"><span class="staff-pin-dot"></span><span>${escapeHtml(shortName)}</span></div>`,
        iconSize: [null, 24],
        iconAnchor: [35, 12],
      });
      const marker = window.L.marker([s.lat, s.lng], { icon, zIndexOffset: 500 }).addTo(leafletLayerGroup);
      marker.bindTooltip(`${s.name} (${online ? 'Online' : 'Offline'}) · ${s.workStatus || ''}`, { direction: 'top', offset: [0, -10] });
      marker.on('click', () => {
        selectedGisDmaId = null;
        selectedStaffId = s.staffId;
        renderSelectedPinPanel();
      });
      boundsPts.push([s.lat, s.lng]);
    });

    // 3. Plot Sejarah Laluan 5 Hari Bekerja (Mod Admin)
    if (isAdminMode && gpsHistoryRoute.length > 0) {
      const latLngs = gpsHistoryRoute.map((p) => [p.lat, p.lng]);
      window.L.polyline(latLngs, { color: '#7c3aed', weight: 4, opacity: 0.85, dashArray: '8, 6' }).addTo(leafletHistoryLayer);
      gpsHistoryRoute.forEach((p, idx) => {
        const isEdge = idx === 0 || idx === gpsHistoryRoute.length - 1;
        window.L.circleMarker([p.lat, p.lng], {
          radius: isEdge ? 7 : 4,
          color: '#ffffff',
          weight: 2,
          fillColor: idx === 0 ? '#059669' : (idx === gpsHistoryRoute.length - 1 ? '#dc2626' : '#7c3aed'),
          fillOpacity: 1,
        }).bindTooltip(`${p.name} · ${p.dateMY} ${p.timeMY} (${p.workStatus || ''})`).addTo(leafletHistoryLayer);
        boundsPts.push([p.lat, p.lng]);
      });
    }

    if (!leafletFittedOnce && boundsPts.length > 0) {
      if (boundsPts.length === 1) leafletMap.setView(boundsPts[0], 15);
      else leafletMap.fitBounds(boundsPts, { padding: [36, 36], maxZoom: 16 });
      leafletFittedOnce = true;
    }
    setTimeout(() => { try { leafletMap?.invalidateSize(); } catch (e) {} }, 120);
    return true;
  }

  function renderSelectedPinPanel() {
    const panel = document.getElementById('selectedPinPanel');
    const heading = document.getElementById('selectedPinHeading');
    if (!panel) return;

    if (selectedStaffId) {
      const staff = getVisibleLiveStaff().find((s) => s.staffId === selectedStaffId);
      if (staff) {
        if (heading) heading.textContent = 'Staf Live GPS Dipilih';
        const online = isStaffOnline(staff);
        const gUrl = mapsUrl(staff.lat, staff.lng, staff.name);
        const wazeUrl = `https://waze.com/ul?ll=${encodeURIComponent(`${staff.lat},${staff.lng}`)}&navigate=yes`;
        const targetObj = staff.targetDma ? state.loggers.find((l) => l.id === staff.targetDma) : null;
        const distTarget = targetObj ? haversineMeters(staff.lat, staff.lng, targetObj.location.lat, targetObj.location.lng) : null;
        panel.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <span class="logger-code" style="background:#f5f3ff;color:#5b21b6;">LIVE GPS</span>
            <span class="badge ${online ? 'badge-normal' : 'badge-diambil'}"><span class="dot ${online ? 'dot-ok' : 'dot-amber'}"></span>${online ? 'Online' : 'Offline'}</span>
          </div>
          <h3 style="margin:4px 0;">${escapeHtml(staff.name)}</h3>
          <div class="meta-box">
            <div class="meta-label">STATUS KERJA &amp; ZON</div>
            <div class="meta-val">${escapeHtml(staff.workStatus || 'Aktif')} · <strong>${escapeHtml(staff.zone || '—')}</strong></div>
          </div>
          <div class="meta-box">
            <div class="meta-label">KOORDINAT &amp; KETEPATAN</div>
            <div class="meta-val"><code>${Number(staff.lat).toFixed(5)}, ${Number(staff.lng).toFixed(5)}</code>${staff.accuracy ? ` (±${Math.round(staff.accuracy)}m)` : ''}</div>
          </div>
          <div class="meta-box">
            <div class="meta-label">KEMASKINI TERAKHIR</div>
            <div class="meta-val">${escapeHtml(formatRelativeAge(staff.updatedAt))}${staff.battery !== null && staff.battery !== undefined ? ` · Bateri: 🔋${staff.battery}%` : ''}</div>
          </div>
          ${staff.targetDma ? `<div class="meta-box"><div class="meta-label">DMA SASARAN</div><div class="meta-val"><code>${escapeHtml(staff.targetDma)}</code>${distTarget !== null ? ` · Jarak: <strong>${formatDistanceM(distTarget)}</strong>` : ''}</div></div>` : ''}
          ${staff.nearbyDma ? `<div class="meta-box"><div class="meta-label">DI TAPAK DMA</div><div class="meta-val"><span class="chip chip-geofence">${escapeHtml(staff.nearbyDma)} (${staff.nearbyDistM || 0}m)</span></div></div>` : ''}
          <div class="btn-row">
            ${gUrl ? `<a class="btn btn-sm btn-primary" href="${gUrl}" target="_blank" rel="noopener">Google Maps ↗</a>` : ''}
            <a class="btn btn-sm btn-secondary" href="${wazeUrl}" target="_blank" rel="noopener">Waze ↗</a>
            <button class="btn btn-sm btn-secondary" data-copy-coords="${escapeHtml(`${staff.lat}, ${staff.lng}`)}" type="button">Salin GPS</button>
          </div>
        `;
        return;
      }
      selectedStaffId = null;
    }

    if (!selectedStaffId && selectedGisDmaId) {
      const g = lookupGisDma(selectedGisDmaId);
      if (g) {
        if (heading) heading.textContent = 'Rujukan DMA GIS Dipilih';
        const gUrl = mapsUrl(g.lat, g.lng, g.id);
        const wazeUrl = g.lat && g.lng ? `https://waze.com/ul?ll=${encodeURIComponent(`${g.lat},${g.lng}`)}&navigate=yes` : '';
        const nearTech = findNearestOnlineStaff(g.lat, g.lng);
        panel.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <span class="logger-code">${escapeHtml(g.id)}</span>
            <span class="badge badge-pembaikan"><span class="dot dot-gis-dma"></span>Rujukan GIS</span>
          </div>
          <h3 style="margin:4px 0;">${escapeHtml(g.name ? `${g.id} — ${g.name}` : `DMA — ${g.id}`)}</h3>
          ${g.wilayah ? `<div class="meta-box"><div class="meta-label">WILAYAH / DAERAH</div><div class="meta-val"><strong>${escapeHtml(g.wilayah)}</strong></div></div>` : ''}
          <div class="meta-box">
            <div class="meta-label">KOORDINAT GPS (WGS84)</div>
            <div class="meta-val"><code>${escapeHtml(g.lat || '—')}, ${escapeHtml(g.lng || '—')}</code></div>
          </div>
          ${g.make ? `<div class="meta-box"><div class="meta-label">JENAMA METER</div><div class="meta-val">${escapeHtml(g.make)}${g.serial ? ` · <code>${escapeHtml(g.serial)}</code>` : ''}</div></div>` : ''}
          ${(g.pipe || g.mdiam) ? `<div class="meta-box"><div class="meta-label">SAIZ PAIP / METER</div><div class="meta-val">${escapeHtml([g.pipe ? `Paip ${g.pipe}` : '', g.mdiam ? `Meter ${g.mdiam}` : ''].filter(Boolean).join(' · '))}</div></div>` : ''}
          ${nearTech ? `<div class="meta-box"><div class="meta-label">JURUTEKNIK AKTIF TERDEKAT</div><div class="meta-val"><span class="nearest-tech-chip">🚐 ${escapeHtml(nearTech.staff.name)} (${formatDistanceM(nearTech.distanceM)})</span></div></div>` : ''}
          <div class="btn-row">
            <button class="btn btn-sm btn-danger" data-gis-quick-fault="${escapeHtml(g.id)}" type="button">+ Rekod Pengambilan</button>
            ${gUrl ? `<a class="btn btn-sm btn-primary" href="${gUrl}" target="_blank" rel="noopener">Google Maps ↗</a>` : ''}
            ${wazeUrl ? `<a class="btn btn-sm btn-secondary" href="${wazeUrl}" target="_blank" rel="noopener">Waze ↗</a>` : ''}
            ${g.lat && g.lng ? `<button class="btn btn-sm btn-secondary" data-copy-coords="${escapeHtml(`${g.lat}, ${g.lng}`)}" type="button">Salin GPS</button>` : ''}
          </div>
        `;
        return;
      }
      selectedGisDmaId = null;
    }

    if (heading) heading.textContent = 'Stesen DMA Dipilih';
    const sel = state.loggers.find((l) => l.id === selectedPinId);
    if (!sel) {
      panel.innerHTML = '<div class="empty-state"><span>Pilih satu pin stesen DMA atau staf pada peta.</span></div>';
    } else {
      const gUrl = mapsUrl(sel.location.lat, sel.location.lng, sel.location.name);
      const wazeUrl = sel.location.lat && sel.location.lng ? `https://waze.com/ul?ll=${encodeURIComponent(`${sel.location.lat},${sel.location.lng}`)}&navigate=yes` : '';
      const nearTech = findNearestOnlineStaff(sel.location.lat, sel.location.lng);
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
        ${nearTech ? `<div class="meta-box"><div class="meta-label">JURUTEKNIK AKTIF TERDEKAT</div><div class="meta-val"><span class="nearest-tech-chip">🚐 ${escapeHtml(nearTech.staff.name)} (${formatDistanceM(nearTech.distanceM)})</span></div></div>` : ''}
        ${sel.location.accessNotes ? `<div class="meta-box"><div class="meta-label">Nota Akses / Mercu Tanda</div><div style="font-size:12.5px;margin-top:2px;">${escapeHtml(sel.location.accessNotes)}</div></div>` : ''}
        <div class="btn-row">
          ${gUrl ? `<a class="btn btn-sm btn-primary" href="${gUrl}" target="_blank" rel="noopener">Google Maps ↗</a>` : ''}
          ${wazeUrl ? `<a class="btn btn-sm btn-secondary" href="${wazeUrl}" target="_blank" rel="noopener">Waze ↗</a>` : ''}
          <button class="btn btn-sm btn-secondary" data-copy-coords="${escapeHtml(`${sel.location.lat}, ${sel.location.lng}`)}" type="button">Salin GPS</button>
          <button class="btn btn-sm btn-secondary" data-view-logger="${escapeHtml(sel.id)}" type="button">Butiran Penuh</button>
        </div>
      `;
    }
  }

  function renderLocations() {
    renderLiveGpsPanel();
    document.getElementById('btnMapLive')?.classList.toggle('active', mapViewMode === 'live');
    document.getElementById('btnMapGoogle')?.classList.toggle('active', mapViewMode === 'google');
    document.getElementById('btnMapPlot')?.classList.toggle('active', mapViewMode === 'plot');

    const withCoords = state.loggers
      .map((l) => ({ logger: l, lat: parseFloat(l.location.lat), lng: parseFloat(l.location.lng) }))
      .filter((x) => !Number.isNaN(x.lat) && !Number.isNaN(x.lng));
    const visibleStaff = getVisibleLiveStaff();

    const mapWrap = document.getElementById('coordMapWrap');
    const hasGisDb = Object.keys(getGisDmaDb()).length > 0;
    if (withCoords.length === 0 && visibleStaff.length === 0 && !hasGisDb) {
      destroyLeafletMap();
      mapWrap.innerHTML = `<div class="empty-state" style="padding-top:120px;"><strong>Tiada lokasi direkodkan</strong><span>Tambah lokasi pada DMA ID atau aktifkan Live GPS untuk paparan peta.</span></div>`;
      selectedPinId = null;
    } else {
      if (withCoords.length > 0 && (!selectedPinId || !withCoords.some((x) => x.logger.id === selectedPinId))) {
        const firstUrgent = withCoords.find((x) => x.logger.status === 'rosak' || x.logger.status === 'diambil');
        selectedPinId = (firstUrgent || withCoords[0]).logger.id;
      }

      if (mapViewMode === 'live' && renderLeafletLiveMap(mapWrap, withCoords, visibleStaff)) {
        // Leaflet live multi-pin rendered
      } else {
        destroyLeafletMap();
        const activePin = withCoords.find((x) => x.logger.id === selectedPinId) || withCoords[0];
        const embedUrl = activePin ? mapsEmbedUrl(activePin.lat, activePin.lng, 16) : '';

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
          const allPts = [
            ...withCoords.map((x) => ({ lat: x.lat, lng: x.lng })),
            ...visibleStaff.filter((s) => !Number.isNaN(s.lat) && !Number.isNaN(s.lng)).map((s) => ({ lat: s.lat, lng: s.lng })),
          ];
          const lats = allPts.map((x) => x.lat);
          const lngs = allPts.map((x) => x.lng);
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
            const isSel = logger.id === selectedPinId && !selectedStaffId;
            return `
              <g class="map-pin" data-pin-id="${escapeHtml(logger.id)}" transform="translate(${x.toFixed(1)}, ${y.toFixed(1)})">
                ${isSel ? `<circle r="22" fill="${color}" opacity="0.18"><animate attributeName="r" values="16;26;16" dur="2s" repeatCount="indefinite"/></circle>` : ''}
                <circle class="pin-core" r="${isSel ? 11 : 9}" fill="${color}" stroke="#ffffff" stroke-width="${isSel ? 3.5 : 2.5}" />
                <text class="map-pin-label" x="0" y="${isSel ? -16 : -14}" text-anchor="middle">${escapeHtml(logger.id)}</text>
              </g>
            `;
          }).join('');

          const staffSvg = visibleStaff.map((s) => {
            if (Number.isNaN(s.lat) || Number.isNaN(s.lng)) return '';
            const x = toX(s.lng);
            const y = toY(s.lat);
            const color = isStaffOnline(s) ? '#7c3aed' : '#64748b';
            return `
              <g class="map-pin" data-select-staff-pin="${escapeHtml(s.staffId)}" transform="translate(${x.toFixed(1)}, ${y.toFixed(1)})">
                <circle r="10" fill="${color}" stroke="#ffffff" stroke-width="2.5" />
                <text class="map-pin-label" x="0" y="-15" text-anchor="middle" fill="#5b21b6">${escapeHtml(s.name.split(' ')[0])}</text>
              </g>
            `;
          }).join('');

          mapWrap.innerHTML = `
            <svg class="coord-map-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
              <text x="14" y="22" font-size="11" fill="#64748b" font-weight="600">Utara ↑ · Lat ${maxLat.toFixed(2)}°</text>
              <text x="14" y="${H - 12}" font-size="11" fill="#64748b" font-weight="600">Lat ${minLat.toFixed(2)}° · Lng ${minLng.toFixed(2)}° – ${maxLng.toFixed(2)}°</text>
              ${pinsSvg}
              ${staffSvg}
            </svg>
          `;

          mapWrap.querySelectorAll('[data-pin-id]').forEach((pin) => {
            pin.addEventListener('click', () => {
              selectedStaffId = null;
              selectedPinId = pin.dataset.pinId;
              renderLocations();
            });
          });
        }
      }
    }

    renderSelectedPinPanel();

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
  let claimWilayahFilterVal = 'all';
  let claimViewMonthFilterVal = 'all';
  let claimViewWilayahFilterVal = 'all';
  let claimTabFilterVal = 'all';
  let claimLogoCacheBase64 = null;
  let pendingReminderMonthKey = '';
  let monthlyAutoDlTriggeredThisSession = false;
  let urlRequestedClaimDownloadMonth = '';

  function loadDownloadedClaimMonths() {
    try {
      const raw = localStorage.getItem(CLAIM_DL_MONTHS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return (parsed && typeof parsed === 'object') ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function markClaimMonthDownloaded(monthKey, entries = []) {
    const map = loadDownloadedClaimMonths();
    const nowIso = new Date().toISOString();
    if (monthKey && monthKey !== 'all') {
      map[monthKey] = nowIso;
    } else if (Array.isArray(entries)) {
      const keys = new Set(entries.map((e) => getDateMonthKey(e.dateRaw)).filter((k) => k && k !== 'lain'));
      keys.forEach((k) => { map[k] = nowIso; });
    }
    try {
      localStorage.setItem(CLAIM_DL_MONTHS_KEY, JSON.stringify(map));
    } catch (e) { /* ignore */ }
    checkMonthlyClaimReminder(false);
  }

  function isClaimAutoDownloadEnabled() {
    try {
      const raw = localStorage.getItem(CLAIM_AUTODL_KEY);
      if (raw === null) return true; // Aktif secara lalai untuk Admin
      return raw === '1';
    } catch (e) {
      return true;
    }
  }

  function setClaimAutoDownloadEnabled(enabled) {
    try {
      localStorage.setItem(CLAIM_AUTODL_KEY, enabled ? '1' : '0');
    } catch (e) { /* ignore */ }
  }

  function getMalaysiaPrevAndCurrentMonth() {
    const parts = getMalaysiaNowParts();
    const [yStr, mStr, dStr] = String(parts.dateStr || '').split('-');
    const y = parseInt(yStr, 10) || new Date().getFullYear();
    const m = parseInt(mStr, 10) || (new Date().getMonth() + 1);
    const day = parseInt(dStr, 10) || new Date().getDate();
    const curKey = `${y}-${String(m).padStart(2, '0')}`;
    const prevY = m === 1 ? y - 1 : y;
    const prevM = m === 1 ? 12 : m - 1;
    const prevKey = `${prevY}-${String(prevM).padStart(2, '0')}`;
    return { curKey, prevKey, day };
  }

  function checkMonthlyClaimReminder(allowAutoDownload = false) {
    const banner = document.getElementById('claimMonthlyReminderBanner');
    const textEl = document.getElementById('claimMonthlyReminderText');
    const chkEl = document.getElementById('chkClaimAutoDownload');
    const metaEl = document.getElementById('claimLastDownloadMeta');
    const autoOn = isClaimAutoDownloadEnabled();
    if (chkEl) chkEl.checked = autoOn;

    const dlMap = loadDownloadedClaimMonths();
    if (metaEl) {
      const latestKeys = Object.keys(dlMap).sort((a, b) => String(dlMap[b]).localeCompare(String(dlMap[a])));
      metaEl.textContent = latestKeys.length
        ? `Muat turun terakhir: ${formatMonthKey(latestKeys[0])} · Rekod claim kekal tersimpan (tidak auto-padam).`
        : 'Rekod claim disimpan kekal di Google Sheets (tidak auto-padam).';
    }

    if (!isAdminMode) {
      if (banner) banner.hidden = true;
      return;
    }

    const { curKey, prevKey, day } = getMalaysiaPrevAndCurrentMonth();
    const prevEntries = getAllClaimEntries({ monthKey: prevKey, wilayahFilter: 'all' });
    const curEntries = getAllClaimEntries({ monthKey: curKey, wilayahFilter: 'all' });

    let targetMonth = '';
    let targetEntries = [];
    let isPrevMonthOverdue = false;

    if (prevEntries.length > 0 && !dlMap[prevKey]) {
      targetMonth = prevKey;
      targetEntries = prevEntries;
      isPrevMonthOverdue = true;
    } else if (day >= 28 && curEntries.length > 0 && !dlMap[curKey]) {
      targetMonth = curKey;
      targetEntries = curEntries;
    }

    pendingReminderMonthKey = targetMonth;
    if (!targetMonth) {
      if (banner) banner.hidden = true;
      return;
    }

    if (banner && textEl) {
      const label = formatMonthKey(targetMonth);
      textEl.textContent = isPrevMonthOverdue
        ? `Fail Claim bulan lepas (${label} · ${targetEntries.length} item) belum dimuat turun untuk Unit Kontrak.`
        : `Hujung bulan! Fail Claim ${label} (${targetEntries.length} item) sedia dimuat turun untuk Unit Kontrak.`;
      banner.hidden = false;
    }

    // Jika bulan lepas tertinggal & suis auto-muat turun aktif, muat turun automatik sekali pada sesi ini
    if (allowAutoDownload && isPrevMonthOverdue && autoOn && !monthlyAutoDlTriggeredThisSession && typeof window.ExcelJS !== 'undefined') {
      monthlyAutoDlTriggeredThisSession = true;
      showToast(`📥 Auto-Muat Turun: Menjana Fail Claim bulan lepas (${formatMonthKey(targetMonth)}) secara automatik...`, 'info');
      exportClaimWorkbookXlsx({
        monthKey: targetMonth,
        wilayahFilter: 'all',
        interimText: '',
        triggerBtnId: 'btnClaimReminderDownload',
      });
    }
  }

  function renderClaimItemsPickerInto(gridId, selectedIds = []) {
    const grid = document.getElementById(gridId);
    if (!grid) return;
    const selSet = new Set(normalizeClaimItems(selectedIds));
    grid.innerHTML = BQ_CLAIM_ITEMS.map((item) => {
      const checked = selSet.has(item.id);
      return `
        <label class="claim-bq-opt${checked ? ' is-checked' : ''}">
          <input type="checkbox" class="claim-bq-checkbox" value="${escapeHtml(item.id)}" ${checked ? 'checked' : ''} />
          <span>
            <span class="claim-bq-code">BQ ${escapeHtml(item.bqCode)}</span>
            <span class="claim-bq-name">${escapeHtml(item.label)}</span>
          </span>
        </label>
      `;
    }).join('');
  }

  function renderClaimItemsPicker(selectedIds = []) {
    renderClaimItemsPickerInto('fClaimItemsGrid', selectedIds);
  }

  function getSelectedClaimItemIds(gridId = 'fClaimItemsGrid') {
    return Array.from(document.querySelectorAll(`#${gridId} .claim-bq-checkbox:checked`))
      .map((cb) => cb.value)
      .filter((id) => Boolean(BQ_CLAIM_BY_ID[id]));
  }

  function syncPartsReplacedFromClaimItems() {
    const selected = getSelectedClaimItemIds('fClaimItemsGrid');
    const partsEl = document.getElementById('fPartsReplaced');
    if (!partsEl) return;
    const labels = selected.map((id) => BQ_CLAIM_BY_ID[id].sheetName);
    partsEl.value = labels.join(', ');
  }

  function getDateMonthKey(rawDate) {
    if (!rawDate) return 'lain';
    const ms = parseDateTimeMs(rawDate);
    if (Number.isNaN(ms)) return 'lain';
    const d = new Date(ms);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  function getAllClaimEntries({ monthKey = 'all', wilayahFilter = 'all', scopedFaultList = null } = {}) {
    const entries = [];
    const faultList = scopedFaultList || getAllFaultRecords();

    // 1. Rekod daripada Borang Pembaikan (Langkah 2) yang menandakan komponen BQ
    faultList.forEach(({ logger, rec }) => {
      const items = normalizeClaimItems(rec.claimItems);
      if (!items.length) return;
      const dateRaw = rec.repairDate || rec.retrievalDate || rec.faultDate || rec.createdAt || '';
      if (monthKey !== 'all' && getDateMonthKey(dateRaw) !== monthKey) return;
      const regionName = (rec.locationName || logger.location?.name || '').trim();
      if (wilayahFilter !== 'all') {
        const regUp = regionName.toUpperCase();
        const loggerRegUp = String(logger.location?.name || '').trim().toUpperCase();
        const targetUp = wilayahFilter.toUpperCase();
        if (regUp !== targetUp && loggerRegUp !== targetUp) return;
      }
      const dateMs = parseDateTimeMs(dateRaw);
      const dateObj = Number.isNaN(dateMs) ? null : new Date(dateMs);
      const dmaCode = (rec.dmaId || logger.id || '').trim().toUpperCase();
      const matchedSiteName = getSiteNameForDma(dmaCode).toUpperCase();
      const zoneExtra = (rec.claimZoneName || matchedSiteName || '').trim().toUpperCase();
      const fallbackLoc = regionName && regionName.toUpperCase() !== dmaCode ? regionName.toUpperCase() : '';
      const zoneText = zoneExtra
        ? (zoneExtra.startsWith(dmaCode) ? zoneExtra : `${dmaCode} ${zoneExtra}`.trim())
        : (fallbackLoc ? `${dmaCode} ${fallbackLoc}`.trim() : dmaCode);
      const sn = (rec.loggerUnitId || logger.serialNo || '').trim();
      const beforePhotoLocal = (Array.isArray(rec.faultPhotos) && rec.faultPhotos[0])
        ? rec.faultPhotos[0]
        : (photoVaultCache.get(`fault:${rec.id}:0`) || '');
      const afterPhotoLocal = (Array.isArray(rec.repairPhotos) && rec.repairPhotos[0])
        ? rec.repairPhotos[0]
        : (photoVaultCache.get(`repair:${rec.id}:0`) || '');

      items.forEach((bqId) => {
        const bq = BQ_CLAIM_BY_ID[bqId];
        if (!bq) return;
        entries.push({
          source: 'repair',
          entryId: rec.id,
          loggerId: logger.id,
          logger,
          rec,
          bqId,
          bq,
          wilayah: logger.location?.name || regionName || 'WTGH1',
          dateRaw,
          dateMs: Number.isNaN(dateMs) ? 0 : dateMs,
          dateObj,
          dmaCode,
          zoneText,
          sn,
          damageText: bq.defaultFaultLabel || (rec.faultType || bq.sheetName).toUpperCase(),
          beforePhotoLocal,
          afterPhotoLocal,
          beforePhotoDriveId: rec.beforePhotoDriveId || '',
          afterPhotoDriveId: rec.afterPhotoDriveId || '',
          submittedBy: rec.repairedBy || rec.reportedBy || '',
        });
      });
    });

    // 2. Rekod daripada Borang Tuntutan Khusus (#claimModal -> state.claimEntries)
    const standalone = Array.isArray(state.claimEntries) ? state.claimEntries : [];
    standalone.forEach((ce) => {
      const items = normalizeClaimItems(ce.claimItems);
      if (!items.length) return;
      const dateRaw = ce.date || ce.createdAt || '';
      if (monthKey !== 'all' && getDateMonthKey(dateRaw) !== monthKey) return;
      const regionName = (ce.wilayah || 'WTGH1').trim();
      if (wilayahFilter !== 'all' && regionName.toUpperCase() !== wilayahFilter.toUpperCase()) return;
      const dateMs = parseDateTimeMs(dateRaw);
      const dateObj = Number.isNaN(dateMs) ? null : new Date(dateMs);
      const dmaCode = (ce.dmaId || '').trim().toUpperCase();
      const matchedSiteName = getSiteNameForDma(dmaCode).toUpperCase();
      const zoneExtra = (ce.zoneName || matchedSiteName || '').trim().toUpperCase();
      const zoneText = zoneExtra
        ? (zoneExtra.startsWith(dmaCode) ? zoneExtra : `${dmaCode} ${zoneExtra}`.trim())
        : dmaCode;
      const sn = (ce.serialNo || '').trim();
      const customDamage = (ce.damageText || '').trim().toUpperCase();

      items.forEach((bqId) => {
        const bq = BQ_CLAIM_BY_ID[bqId];
        if (!bq) return;
        entries.push({
          source: 'standalone',
          entryId: ce.id,
          claimEntry: ce,
          bqId,
          bq,
          wilayah: regionName,
          dateRaw,
          dateMs: Number.isNaN(dateMs) ? 0 : dateMs,
          dateObj,
          dmaCode,
          zoneText,
          sn,
          damageText: customDamage || bq.defaultFaultLabel || bq.sheetName.toUpperCase(),
          beforePhotoLocal: ce.beforePhoto || photoVaultCache.get(`claim:${ce.id}:before`) || '',
          afterPhotoLocal: ce.afterPhoto || photoVaultCache.get(`claim:${ce.id}:after`) || '',
          beforePhotoDriveId: ce.beforePhotoDriveId || '',
          afterPhotoDriveId: ce.afterPhotoDriveId || '',
          submittedBy: ce.submittedBy || '',
        });
      });
    });

    entries.sort((a, b) => a.dateMs - b.dateMs);
    return entries;
  }

  function getClaimEntriesForScope(scopedList) {
    return getAllClaimEntries({
      monthKey: reportMonthFilter,
      wilayahFilter: claimWilayahFilterVal,
      scopedFaultList: scopedList,
    });
  }

  function hydrateDrivePhotoForEntry(ent, side) {
    const driveId = side === 'before' ? ent.beforePhotoDriveId : ent.afterPhotoDriveId;
    if (!driveId || !sheetConfig.url) return;
    const cacheKey = ent.source === 'standalone'
      ? `claim:${ent.entryId}:${side}`
      : (side === 'before' ? `fault:${ent.entryId}:0` : `repair:${ent.entryId}:0`);
    if (photoVaultCache.has(cacheKey) || drivePhotoFetchInFlight.has(cacheKey)) return;
    drivePhotoFetchInFlight.add(cacheKey);
    resolveClaimPhotoDataUrl('', driveId).then((dataUrl) => {
      drivePhotoFetchInFlight.delete(cacheKey);
      if (!dataUrl) return;
      idbPutPhoto(cacheKey, dataUrl);
      if (ent.source === 'standalone') {
        const live = (state.claimEntries || []).find((c) => c.id === ent.entryId);
        if (live) {
          if (side === 'before') live.beforePhoto = dataUrl;
          else live.afterPhoto = dataUrl;
        }
      } else if (ent.loggerId) {
        const lg = (state.loggers || []).find((l) => l.id === ent.loggerId);
        const rec = lg ? (lg.records || []).find((r) => r.id === ent.entryId) : null;
        if (rec) {
          if (side === 'before' && (!rec.faultPhotos || !rec.faultPhotos.length)) rec.faultPhotos = [dataUrl];
          if (side === 'after' && (!rec.repairPhotos || !rec.repairPhotos.length)) rec.repairPhotos = [dataUrl];
        }
      }
      if (currentView === 'claims') renderClaimsView();
    }).catch(() => {
      drivePhotoFetchInFlight.delete(cacheKey);
    });
  }

  function isClaimConfirmedInCloud(ent) {
    if (!ent) return false;
    const hasAnyBefore = Boolean(ent.beforePhotoLocal || ent.beforePhotoDriveId);
    const hasAnyAfter = Boolean(ent.afterPhotoLocal || ent.afterPhotoDriveId);
    // Laporan bergambar claim perlu sekurang-kurangnya gambar Sebelum/Selepas disahkan di Google Sheets/Drive
    if (!hasAnyBefore && !hasAnyAfter) return false;
    if (ent.source === 'standalone') {
      const ce = ent.claimEntry;
      if (!ce || ce._localOnly || ce._uploadingPhotos || ce._photoSyncFailed) return false;
      const needsBefore = Boolean(ent.beforePhotoLocal) && !ent.beforePhotoDriveId;
      const needsAfter = Boolean(ent.afterPhotoLocal) && !ent.afterPhotoDriveId;
      if (needsBefore || needsAfter) return false;
      return Boolean(ent.beforePhotoDriveId || ent.afterPhotoDriveId);
    }
    const needsBefore = Boolean(ent.beforePhotoLocal) && !ent.beforePhotoDriveId;
    const needsAfter = Boolean(ent.afterPhotoLocal) && !ent.afterPhotoDriveId;
    return !needsBefore && !needsAfter && Boolean(ent.beforePhotoDriveId || ent.afterPhotoDriveId);
  }

  function syncStandaloneClaimEntryToCloud(entryId, showFeedback = false) {
    const target = (state.claimEntries || []).find((c) => c.id === entryId);
    if (!target) return;
    if (!sheetConfig.url) {
      if (showFeedback) showToast('Sambungan Google Sheets belum aktif.', 'error');
      return;
    }
    const savedBefore = target.beforePhoto || photoVaultCache.get(`claim:${entryId}:before`) || '';
    const savedAfter = target.afterPhoto || photoVaultCache.get(`claim:${entryId}:after`) || '';
    const hasPhotosToUpload = (Boolean(savedBefore) && !target.beforePhotoDriveId) || (Boolean(savedAfter) && !target.afterPhotoDriveId);

    target._uploadingPhotos = hasPhotosToUpload;
    target._photoSyncFailed = false;
    saveState();
    if (currentView === 'claims') renderClaimsView();

    const cleanEntry = { ...target, beforePhoto: '', afterPhoto: '' };
    delete cleanEntry._localOnly;
    delete cleanEntry._uploadingPhotos;
    delete cleanEntry._photoSyncFailed;

    autoPushSheet({ action: 'upsertClaimEntry', entry: cleanEntry }, { confirmToast: false }).then((pushed) => {
      const liveEnt = (state.claimEntries || []).find((c) => c.id === entryId);
      if (!liveEnt) return;
      if (pushed !== true) {
        liveEnt._uploadingPhotos = false;
        liveEnt._photoSyncFailed = true;
        saveState();
        renderAll();
        if (showFeedback) showToast('Gagal sahkan ke Google Sheets. Sila pastikan talian internet aktif.', 'error');
        return;
      }
      liveEnt._localOnly = false;
      if (!hasPhotosToUpload) {
        liveEnt._uploadingPhotos = false;
        liveEnt._photoSyncFailed = false;
        saveState();
        renderAll();
        showToast('✓ Rekod tuntutan disahkan tersimpan di Google Sheets — sedia untuk Muat Turun Excel!', 'success');
        return;
      }
      if (navigator.onLine === false) {
        liveEnt._uploadingPhotos = false;
        liveEnt._photoSyncFailed = true;
        saveState();
        renderAll();
        return;
      }
      fetch(sheetConfig.url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'uploadStandaloneClaimPhotos',
          token: sheetConfig.token || '',
          entryId: entryId,
          dmaId: liveEnt.dmaId,
          beforePhotoBase64: (!liveEnt.beforePhotoDriveId && savedBefore) ? savedBefore : '',
          afterPhotoBase64: (!liveEnt.afterPhotoDriveId && savedAfter) ? savedAfter : '',
        }),
      })
        .then((r) => r.json())
        .then((resp) => {
          const cur = (state.claimEntries || []).find((c) => c.id === entryId);
          if (!cur) return;
          cur._uploadingPhotos = false;
          if (resp && resp.ok) {
            if (resp.beforePhotoDriveId) cur.beforePhotoDriveId = resp.beforePhotoDriveId;
            if (resp.afterPhotoDriveId) cur.afterPhotoDriveId = resp.afterPhotoDriveId;
            const beforeOk = !savedBefore || Boolean(cur.beforePhotoDriveId);
            const afterOk = !savedAfter || Boolean(cur.afterPhotoDriveId);
            cur._photoSyncFailed = !(beforeOk && afterOk);
            saveState();
            renderAll();
            if (!cur._photoSyncFailed) {
              showToast('✓ Rekod & gambar disahkan tersimpan di Google Sheets! Klik Muat Turun bila-bila masa untuk Excel.', 'success');
            } else if (showFeedback) {
              showToast('Gambar belum dapat disimpan ke Drive. Sila pastikan Apps Script telah dikemaskini & dibenarkan akses Drive.', 'error');
            }
          } else {
            cur._photoSyncFailed = true;
            saveState();
            renderAll();
            if (showFeedback) showToast(`Gagal muat naik gambar: ${resp?.error || 'Sila cuba semula.'}`, 'error');
          }
        })
        .catch(() => {
          const cur = (state.claimEntries || []).find((c) => c.id === entryId);
          if (!cur) return;
          cur._uploadingPhotos = false;
          cur._photoSyncFailed = true;
          saveState();
          renderAll();
          if (showFeedback) showToast('Gagal muat naik gambar kerana masalah talian.', 'error');
        });
    });
  }

  function renderClaimsView() {
    const allEntries = getAllClaimEntries({ monthKey: 'all', wilayahFilter: 'all' });
    const monthKeys = [...new Set(allEntries.map((e) => getDateMonthKey(e.dateRaw)))]
      .filter((k) => k && k !== 'lain')
      .sort((a, b) => b.localeCompare(a));

    const monthSel = document.getElementById('claimViewMonthFilter');
    if (monthSel) {
      if (claimViewMonthFilterVal !== 'all' && !monthKeys.includes(claimViewMonthFilterVal)) {
        claimViewMonthFilterVal = 'all';
      }
      monthSel.innerHTML = `<option value="all">Semua Bulan</option>` +
        monthKeys.map((k) => `<option value="${escapeHtml(k)}">${escapeHtml(formatMonthKey(k))}</option>`).join('');
      monthSel.value = claimViewMonthFilterVal;
    }

    const wilSel = document.getElementById('claimViewWilayahFilter');
    if (wilSel && wilSel.value !== claimViewWilayahFilterVal) {
      wilSel.value = claimViewWilayahFilterVal;
    }
    checkMonthlyClaimReminder(false);

    const scoped = getAllClaimEntries({
      monthKey: claimViewMonthFilterVal,
      wilayahFilter: claimViewWilayahFilterVal,
    });
    const confirmedEntries = scoped.filter((e) => isClaimConfirmedInCloud(e));
    const pendingEntries = scoped.filter((e) => !isClaimConfirmedInCloud(e));

    // Status kesediaan hantar bulanan kepada Unit Kontrak (TIADA harga RM dipaparkan di sini)
    const activeTabs = new Set(scoped.map((e) => e.bqId)).size;
    const strip = document.getElementById('claimReadinessStrip');
    if (strip) {
      const scopeTxt = claimViewMonthFilterVal === 'all' ? 'Semua Bulan' : formatMonthKey(claimViewMonthFilterVal);
      const statusBadgeHtml = scoped.length === 0
        ? '<span class="badge badge-diambil">Belum ada rekod tuntutan bagi tempoh ini</span>'
        : (pendingEntries.length === 0
          ? `<span class="badge badge-normal">✓ ${confirmedEntries.length} item disahkan di Google Sheets — sedia Muat Turun Excel (.xlsx)</span>`
          : `<span class="badge badge-diambil">⏳ ${pendingEntries.length} item menunggu pengesahan gambar ke Google Sheets · ${confirmedEntries.length} telah disahkan</span>`);
      strip.innerHTML = `
        <div><strong>Skop:</strong> ${escapeHtml(scopeTxt)} · <strong>${scoped.length} item</strong> merentasi <strong>${activeTabs}/12 tab BQ</strong></div>
        <div>${statusBadgeHtml}</div>
      `;
    }

    // Rekod yang telah disahkan tersimpan di Google Sheets TIDAK dipaparkan lagi — hanya tunjuk rekod menunggu pengesahan (jika ada)
    const filterToolbar = document.getElementById('claimFilterToolbar');
    const listWrap = document.getElementById('claimsListWrap');
    if (!listWrap) return;

    if (pendingEntries.length === 0) {
      if (filterToolbar) filterToolbar.hidden = true;
      if (confirmedEntries.length > 0) {
        const scopeTxt = claimViewMonthFilterVal === 'all' ? 'Semua Bulan' : formatMonthKey(claimViewMonthFilterVal);
        listWrap.innerHTML = `
          <div class="card empty-state" style="grid-column:1 / -1;border-color:#86efac;background:#f0fdf4;">
            <strong style="color:#065f46;">✓ ${confirmedEntries.length} Rekod Tuntutan (${escapeHtml(scopeTxt)}) Disahkan Tersimpan di Google Sheets</strong>
            <p style="margin:6px 0 0;color:#047857;">Semua rekod &amp; gambar yang telah disahkan tidak dipaparkan lagi di sini. Klik butang <strong>Auto-Fill &amp; Muat Turun Fail Claim (.xlsx)</strong> atau <strong>Auto-Fill Terus ke Fail Excel Sedia Ada (.xlsx)</strong> di atas bila-bila masa untuk jana fail Excel bulanan kepada Unit Kontrak.</p>
          </div>
        `;
      } else {
        listWrap.innerHTML = `
          <div class="card empty-state" style="grid-column:1 / -1;">
            <strong>Tiada rekod tuntutan bagi tempoh ini</strong>
            <p style="margin:6px 0 12px;">Klik butang <strong>+ Isi Borang Tuntutan</strong> untuk masukkan tarikh, zon, SN, komponen BQ &amp; gambar Sebelum/Selepas. Selepas disahkan tersimpan di Google Sheets, anda hanya perlu klik <strong>Muat Turun</strong> hujung bulan.</p>
            <button class="btn btn-primary btn-sm" id="btnEmptyNewClaim" type="button">+ Isi Borang Tuntutan</button>
          </div>
        `;
        document.getElementById('btnEmptyNewClaim')?.addEventListener('click', () => openClaimModal());
      }
      return;
    }

    // Ada rekod yang masih belum disahkan tersimpan ke Google Sheets — paparkan sementara dengan butang Cuba Semula
    if (filterToolbar) filterToolbar.hidden = false;
    const countsByTab = new Map(BQ_CLAIM_ITEMS.map((item) => [item.id, 0]));
    pendingEntries.forEach((e) => countsByTab.set(e.bqId, (countsByTab.get(e.bqId) || 0) + 1));
    const pillsWrap = document.getElementById('claimTabFilterPills');
    if (pillsWrap) {
      const pills = [`<button class="pill${claimTabFilterVal === 'all' ? ' active' : ''}" data-claim-tab-filter="all" type="button">Menunggu Pengesahan (${pendingEntries.length})</button>`];
      BQ_CLAIM_ITEMS.forEach((item) => {
        const cnt = countsByTab.get(item.id) || 0;
        if (cnt > 0 || claimTabFilterVal === item.id) {
          pills.push(`<button class="pill${claimTabFilterVal === item.id ? ' active' : ''}" data-claim-tab-filter="${escapeHtml(item.id)}" type="button">${escapeHtml(item.sheetName)} (${cnt})</button>`);
        }
      });
      pillsWrap.innerHTML = pills.join('');
    }

    const q = (document.getElementById('claimSearchInput')?.value || '').trim().toLowerCase();
    const visible = pendingEntries.filter((e) => {
      if (claimTabFilterVal !== 'all' && e.bqId !== claimTabFilterVal) return false;
      if (!q) return true;
      return `${e.dmaCode} ${e.zoneText} ${e.sn} ${e.bq.sheetName} ${e.bq.bqCode} ${e.damageText} ${e.wilayah}`.toLowerCase().includes(q);
    });

    listWrap.innerHTML = visible.map((ent) => {
      const dStr = ent.dateObj
        ? `${String(ent.dateObj.getDate()).padStart(2, '0')}/${String(ent.dateObj.getMonth() + 1).padStart(2, '0')}/${String(ent.dateObj.getFullYear()).slice(-2)}`
        : '—';
      const beforeHtml = ent.beforePhotoLocal
        ? `<img src="${ent.beforePhotoLocal}" alt="Foto Sebelum" data-open-lightbox="${escapeHtml(ent.beforePhotoLocal)}" data-lightbox-cap="SEBELUM — ${escapeHtml(ent.zoneText)} (${escapeHtml(ent.bq.sheetName)})" />`
        : `<div class="claim-photo-empty">${ent.beforePhotoDriveId ? '✓ Di Drive' : 'Tiada gambar'}</div>`;
      const afterHtml = ent.afterPhotoLocal
        ? `<img src="${ent.afterPhotoLocal}" alt="Foto Selepas" data-open-lightbox="${escapeHtml(ent.afterPhotoLocal)}" data-lightbox-cap="SELEPAS — ${escapeHtml(ent.zoneText)} (${escapeHtml(ent.bq.sheetName)})" />`
        : `<div class="claim-photo-empty">${ent.afterPhotoDriveId ? '✓ Di Drive' : 'Tiada gambar'}</div>`;

      const isUploading = Boolean(ent.claimEntry?._uploadingPhotos);
      const hasNoPhotosAtAll = !ent.beforePhotoLocal && !ent.beforePhotoDriveId && !ent.afterPhotoLocal && !ent.afterPhotoDriveId;
      const syncLabel = isUploading
        ? '⏳ Sedang mengesahkan gambar ke Google Sheets...'
        : (hasNoPhotosAtAll
          ? '⚠️ Tiada gambar tersimpan — klik Edit / Foto untuk muat naik gambar'
          : '⚠️ Gambar belum disahkan di Google Sheets — klik Sahkan ke Sheets');

      const retryBtn = (ent.source === 'standalone' && !isUploading && !hasNoPhotosAtAll)
        ? `<button class="btn btn-xs btn-primary" data-retry-claim-sync="${escapeHtml(ent.entryId)}" type="button">↻ Sahkan ke Sheets</button>`
        : '';
      const editBtn = ent.source === 'standalone'
        ? `<button class="btn btn-xs btn-secondary" data-edit-claim="${escapeHtml(ent.entryId)}" type="button">Edit / Foto</button>`
        : `<button class="btn btn-xs btn-secondary" data-edit-fault="${escapeHtml(ent.entryId)}" data-logger-id="${escapeHtml(ent.loggerId)}" data-open-tab="1" type="button">Edit</button>`;
      const delBtn = ent.source === 'standalone'
        ? `<button class="btn btn-xs btn-ghost text-danger" data-delete-claim="${escapeHtml(ent.entryId)}" type="button">Padam</button>`
        : '';

      return `
        <div class="claim-entry-card" style="border-left-color:#d97706;">
          <div class="claim-entry-head">
            <div>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span class="chip chip-info">Tab: ${escapeHtml(ent.bq.sheetName)}</span>
                <span class="logger-code">BQ ${escapeHtml(ent.bq.bqCode)}</span>
              </div>
              <div style="font-weight:800;font-size:14.5px;margin-top:5px;">${escapeHtml(ent.zoneText)}</div>
            </div>
            <span class="badge badge-diambil">${escapeHtml(dStr)}</span>
          </div>

          <div class="claim-entry-meta">
            <span><strong>SN:</strong> ${escapeHtml(ent.sn || '—')}</span>
            <span>·</span>
            <span><strong>Kerosakan:</strong> ${escapeHtml(ent.damageText)}</span>
            <span>·</span>
            <span><strong>Wilayah:</strong> ${escapeHtml(ent.wilayah)}</span>
          </div>

          <div class="claim-photo-pair">
            <div class="claim-photo-slot">
              <div class="claim-photo-slot-label">SEBELUM</div>
              ${beforeHtml}
            </div>
            <div class="claim-photo-slot">
              <div class="claim-photo-slot-label">SELEPAS</div>
              ${afterHtml}
            </div>
          </div>

          <div class="claim-entry-actions">
            <span style="font-size:11.5px;color:#b45309;font-weight:600;">${syncLabel}</span>
            <div class="btn-row">${retryBtn}${editBtn}${delBtn}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  function openClaimModal(editId = null) {
    const form = document.getElementById('claimForm');
    if (!form) return;
    form.reset();
    document.getElementById('cEntryId').value = '';
    const menu = document.getElementById('cDmaComboMenu');
    if (menu) menu.hidden = true;
    pendingPhotos.claimBeforePhotos = [];
    pendingPhotos.claimAfterPhotos = [];

    const existing = editId
      ? (state.claimEntries || []).find((c) => c.id === editId)
      : null;

    if (existing) {
      document.getElementById('claimModalTitle').textContent = `Kemaskini Rekod Tuntutan — ${existing.dmaId || ''}`;
      document.getElementById('cEntryId').value = existing.id;
      document.getElementById('cDate').value = String(existing.date || '').slice(0, 10) || nowLocalInput().slice(0, 10);
      document.getElementById('cWilayah').value = existing.wilayah || 'WTGH1';
      document.getElementById('cDmaComboInput').value = existing.dmaId || '';
      document.getElementById('cZoneName').value = existing.zoneName || '';
      document.getElementById('cSerialNo').value = existing.serialNo || '';
      document.getElementById('cDamageText').value = existing.damageText || '';
      renderClaimItemsPickerInto('cClaimItemsGrid', existing.claimItems || []);
      const bLocal = existing.beforePhoto || photoVaultCache.get(`claim:${existing.id}:before`) || '';
      const aLocal = existing.afterPhoto || photoVaultCache.get(`claim:${existing.id}:after`) || '';
      if (bLocal) pendingPhotos.claimBeforePhotos = [bLocal];
      else if (existing.beforePhotoDriveId) {
        resolveClaimPhotoDataUrl('', existing.beforePhotoDriveId).then((url) => {
          if (url && document.getElementById('cEntryId')?.value === existing.id && !pendingPhotos.claimBeforePhotos.length) {
            idbPutPhoto(`claim:${existing.id}:before`, url);
            existing.beforePhoto = url;
            pendingPhotos.claimBeforePhotos = [url];
            renderPhotoPreviews('claimBeforePhotos', 'cBeforePhotoPreview');
          }
        });
      }
      if (aLocal) pendingPhotos.claimAfterPhotos = [aLocal];
      else if (existing.afterPhotoDriveId) {
        resolveClaimPhotoDataUrl('', existing.afterPhotoDriveId).then((url) => {
          if (url && document.getElementById('cEntryId')?.value === existing.id && !pendingPhotos.claimAfterPhotos.length) {
            idbPutPhoto(`claim:${existing.id}:after`, url);
            existing.afterPhoto = url;
            pendingPhotos.claimAfterPhotos = [url];
            renderPhotoPreviews('claimAfterPhotos', 'cAfterPhotoPreview');
          }
        });
      }
    } else {
      document.getElementById('claimModalTitle').textContent = 'Isi Borang Tuntutan Claim Instrumen';
      document.getElementById('cDate').value = nowLocalInput().slice(0, 10);
      const defaultWil = (gpsProfile.zone && ['WTGH1', 'WTGH2', 'W.Barat', 'W.Selatan', 'W.Utara'].includes(gpsProfile.zone))
        ? gpsProfile.zone
        : 'WTGH1';
      document.getElementById('cWilayah').value = defaultWil;
      renderClaimItemsPickerInto('cClaimItemsGrid', []);
    }

    renderPhotoPreviews('claimBeforePhotos', 'cBeforePhotoPreview');
    renderPhotoPreviews('claimAfterPhotos', 'cAfterPhotoPreview');
    showModal('claimModal');
  }

  function handleClaimSubmit(e) {
    e.preventDefault();
    if (activePhotoLoads > 0) {
      showToast('⏳ Gambar masih sedang diproses, sila tunggu 1 saat dan tekan Simpan semula.', 'info');
      return;
    }
    const dateVal = document.getElementById('cDate').value.trim();
    const wilayahVal = document.getElementById('cWilayah').value.trim() || 'WTGH1';
    const rawDma = document.getElementById('cDmaComboInput').value.trim();
    const dmaId = normalizeDmaCode(rawDma) || rawDma.toUpperCase();
    const zoneName = document.getElementById('cZoneName').value.trim();
    const serialNo = document.getElementById('cSerialNo').value.trim();
    const damageText = document.getElementById('cDamageText').value.trim();
    const claimItems = getSelectedClaimItemIds('cClaimItemsGrid');

    if (!dateVal) {
      showToast('Sila pilih tarikh penggantian.', 'error');
      document.getElementById('cDate')?.focus();
      return;
    }
    if (!dmaId) {
      showToast('Sila pilih atau taip DMA ID.', 'error');
      document.getElementById('cDmaComboInput')?.focus();
      return;
    }
    if (!claimItems.length) {
      showToast('Sila tandakan sekurang-kurangnya satu komponen BQ yang diganti.', 'error');
      return;
    }

    if (!Array.isArray(state.claimEntries)) state.claimEntries = [];
    const editId = document.getElementById('cEntryId').value.trim();
    const existingIdx = editId ? state.claimEntries.findIndex((c) => c.id === editId) : -1;
    const prev = existingIdx >= 0 ? state.claimEntries[existingIdx] : null;

    const newBeforePhoto = pendingPhotos.claimBeforePhotos[0] || '';
    const newAfterPhoto = pendingPhotos.claimAfterPhotos[0] || '';
    const beforeChanged = Boolean(newBeforePhoto) && newBeforePhoto !== (prev?.beforePhoto || '');
    const afterChanged = Boolean(newAfterPhoto) && newAfterPhoto !== (prev?.afterPhoto || '');
    const entry = {
      id: editId || `CLM-${Date.now()}`,
      createdAt: prev?.createdAt || new Date().toISOString(),
      date: dateVal,
      wilayah: wilayahVal,
      dmaId,
      zoneName,
      serialNo,
      damageText,
      claimItems,
      beforePhoto: newBeforePhoto,
      afterPhoto: newAfterPhoto,
      beforePhotoDriveId: beforeChanged ? '' : (prev?.beforePhotoDriveId || ''),
      afterPhotoDriveId: afterChanged ? '' : (prev?.afterPhotoDriveId || ''),
      submittedBy: prev?.submittedBy || gpsProfile.name || '',
      _localOnly: true,
    };

    if (existingIdx >= 0) {
      state.claimEntries[existingIdx] = entry;
    } else {
      state.claimEntries.unshift(entry);
    }

    recentlySavedClaims.set(entry.id, Date.now());
    idbPutPhoto(`claim:${entry.id}:before`, entry.beforePhoto);
    idbPutPhoto(`claim:${entry.id}:after`, entry.afterPhoto);

    // Pastikan bulan baharu automatik kelihatan jika sedang tapis bulan lain
    const entMonth = getDateMonthKey(entry.date);
    if (claimViewMonthFilterVal !== 'all' && claimViewMonthFilterVal !== entMonth) {
      claimViewMonthFilterVal = entMonth;
    }

    // Auto-tolak stok alat ganti secara tempatan (dilindungi dedupKey supaya edit tidak tolak 2 kali)
    applyLocalStockDeduction(
      entry.id,
      'Tuntutan Claim',
      `${entry.dmaId}${entry.zoneName ? ` ${entry.zoneName}` : ''}`,
      entry.claimItems,
      entry.submittedBy || gpsProfile?.name || ''
    );

    saveState();
    hideModal('claimModal');
    renderAll();
    showToast(
      existingIdx >= 0
        ? '⏳ Mengemas kini & mengesahkan rekod ke Google Sheets...'
        : `⏳ Menghantar rekod ${dmaId} & gambar ke Google Sheets untuk pengesahan...`,
      'info'
    );
    syncStandaloneClaimEntryToCloud(entry.id, true);
  }

  function deleteStandaloneClaim(entryId) {
    const entry = (state.claimEntries || []).find((c) => c.id === entryId);
    if (!entry) return;
    openConfirm(
      'Padam Rekod Tuntutan?',
      `Rekod tuntutan untuk ${entry.dmaId} (${entry.date}) akan dipadam daripada senarai claim.`,
      () => {
        state.claimEntries = (state.claimEntries || []).filter((c) => c.id !== entryId);
        idbDeletePhoto(`claim:${entryId}:before`);
        idbDeletePhoto(`claim:${entryId}:after`);
        saveState();
        autoPushSheet({ action: 'deleteClaimEntry', entryId });
        renderAll();
        showToast('Rekod tuntutan dipadam.', 'success');
      }
    );
  }

  function renderClaimReportSection(scopedList) {
    const tableWrap = document.getElementById('claimTotalsTableWrap');
    const previewWrap = document.getElementById('claimEntriesPreviewWrap');
    const summaryEl = document.getElementById('claimEntriesSummary');
    const badgeEl = document.getElementById('claimGrandTotalBadge');
    const wilayahSel = document.getElementById('claimWilayahFilter');
    if (wilayahSel && wilayahSel.value !== claimWilayahFilterVal) {
      wilayahSel.value = claimWilayahFilterVal;
    }
    if (!tableWrap) return;

    const entries = getClaimEntriesForScope(scopedList);
    const countsByBq = new Map(BQ_CLAIM_ITEMS.map((item) => [item.id, 0]));
    entries.forEach((e) => {
      countsByBq.set(e.bqId, (countsByBq.get(e.bqId) || 0) + 1);
    });

    let grandTotal = 0;
    let totalQty = 0;
    const rowsHtml = BQ_CLAIM_ITEMS.map((item) => {
      const qty = countsByBq.get(item.id) || 0;
      const subtotal = qty * item.unitPrice;
      grandTotal += subtotal;
      totalQty += qty;
      return `
        <tr>
          <td><span class="logger-code">${escapeHtml(item.bqCode)}</span></td>
          <td><strong>${escapeHtml(item.sheetName)}</strong></td>
          <td style="text-align:right;">${escapeHtml(formatRm(item.unitPrice))}</td>
          <td style="text-align:center;"><span class="claim-qty-pill${qty > 0 ? ' has-qty' : ''}">${qty}</span></td>
          <td style="text-align:right;font-weight:${qty > 0 ? '700' : '500'};color:${qty > 0 ? '#1d4ed8' : 'var(--text-subtle)'};">${escapeHtml(formatRm(subtotal))}</td>
        </tr>
      `;
    }).join('');

    tableWrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Bil. BQ</th>
            <th>Tab / Komponen Claim</th>
            <th style="text-align:right;">Harga Unit (RM)</th>
            <th style="text-align:center;">Kuantiti</th>
            <th style="text-align:right;">Jumlah (RM)</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
          <tr class="claim-total-row">
            <td colspan="3">JUMLAH KESELURUHAN TUNTUTAN (${totalQty} item)</td>
            <td style="text-align:center;">${totalQty}</td>
            <td style="text-align:right;">${escapeHtml(formatRm(grandTotal))}</td>
          </tr>
        </tbody>
      </table>
    `;

    if (badgeEl) {
      badgeEl.textContent = `${formatRm(grandTotal)} (${totalQty} item)`;
    }
    if (summaryEl) {
      summaryEl.textContent = `Senarai Rekod Sedia Auto-Fill ke Borang Claim (${entries.length} item)`;
    }
    if (previewWrap) {
      if (entries.length === 0) {
        previewWrap.innerHTML = '<div class="empty-state" style="padding:16px;"><span>Tiada rekod dengan komponen BQ ditandakan dalam tempoh/wilayah ini. Tandakan komponen diganti pada Langkah 2 borang pembaikan untuk auto-fill ke Borang Claim.</span></div>';
      } else {
        previewWrap.innerHTML = `
          <table class="data-table">
            <thead>
              <tr>
                <th>Tarikh</th>
                <th>Zon / DMA</th>
                <th>SN</th>
                <th>Tab BQ</th>
                <th>Jenis Kerosakan</th>
                <th style="text-align:center;">Foto Sebelum</th>
                <th style="text-align:center;">Foto Selepas</th>
                <th class="no-print">Tindakan</th>
              </tr>
            </thead>
            <tbody>
              ${entries.map((ent) => {
                const dStr = ent.dateObj
                  ? `${String(ent.dateObj.getDate()).padStart(2, '0')}/${String(ent.dateObj.getMonth() + 1).padStart(2, '0')}/${String(ent.dateObj.getFullYear()).slice(-2)}`
                  : '—';
                const hasBefore = Boolean(ent.beforePhotoLocal || ent.beforePhotoDriveId);
                const hasAfter = Boolean(ent.afterPhotoLocal || ent.afterPhotoDriveId);
                return `
                  <tr>
                    <td>${escapeHtml(dStr)}</td>
                    <td><strong>${escapeHtml(ent.zoneText)}</strong></td>
                    <td>${escapeHtml(ent.sn || '—')}</td>
                    <td><span class="chip chip-info">${escapeHtml(ent.bq.sheetName)}</span></td>
                    <td>${escapeHtml(ent.damageText)}</td>
                    <td style="text-align:center;font-weight:700;color:${hasBefore ? '#047857' : '#94a3b8'};">${hasBefore ? '✓ Ada' : '—'}</td>
                    <td style="text-align:center;font-weight:700;color:${hasAfter ? '#047857' : '#94a3b8'};">${hasAfter ? '✓ Ada' : '—'}</td>
                    <td class="no-print">
                      ${ent.source === 'standalone'
                        ? `<button class="btn btn-xs btn-secondary" data-edit-claim="${escapeHtml(ent.entryId)}" type="button">Edit / Foto</button>`
                        : `<button class="btn btn-xs btn-secondary" data-edit-fault="${escapeHtml(ent.entryId)}" data-logger-id="${escapeHtml(ent.loggerId)}" data-open-tab="1" type="button">Edit / Foto</button>`}
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        `;
      }
    }
  }

  async function loadClaimLogoBase64() {
    if (claimLogoCacheBase64) return claimLogoCacheBase64;
    try {
      const res = await fetch('./logo-mas.jpeg');
      if (!res.ok) return null;
      const blob = await res.blob();
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      claimLogoCacheBase64 = String(dataUrl || '');
      return claimLogoCacheBase64;
    } catch (err) {
      return null;
    }
  }

  async function resolveClaimPhotoDataUrl(localDataUrl, driveFileId) {
    if (localDataUrl && String(localDataUrl).startsWith('data:image/')) {
      return localDataUrl;
    }
    if (!driveFileId || !sheetConfig.url) return null;
    try {
      const sep = sheetConfig.url.includes('?') ? '&' : '?';
      const tok = sheetConfig.token ? `&token=${encodeURIComponent(sheetConfig.token)}` : '';
      const url = `${sheetConfig.url}${sep}action=getPhotoBase64&fileId=${encodeURIComponent(driveFileId)}${tok}`;
      const res = await fetch(url, { method: 'GET' });
      const data = await res.json();
      if (data && data.ok && data.dataUrl) return data.dataUrl;
    } catch (err) { /* ignore */ }
    return null;
  }

  function parseDataUrlExtension(dataUrl) {
    if (!dataUrl) return 'jpeg';
    if (dataUrl.startsWith('data:image/png')) return 'png';
    return 'jpeg';
  }

  async function preloadClaimPhotosMap(entries) {
    const photoCache = new Map();
    for (const ent of entries) {
      const bKey = `b:${ent.entryId}`;
      if (!photoCache.has(bKey)) {
        photoCache.set(bKey, await resolveClaimPhotoDataUrl(ent.beforePhotoLocal, ent.beforePhotoDriveId));
      }
      const aKey = `a:${ent.entryId}`;
      if (!photoCache.has(aKey)) {
        photoCache.set(aKey, await resolveClaimPhotoDataUrl(ent.afterPhotoLocal, ent.afterPhotoDriveId));
      }
    }
    return photoCache;
  }

  function downloadXlsxBuffer(buffer, filename) {
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  async function exportClaimWorkbookXlsx(opts = {}) {
    if (typeof window.ExcelJS === 'undefined') {
      showToast('Pustaka ExcelJS belum dimuatkan. Sila pastikan sambungan internet aktif dan segar semula halaman.', 'error');
      return;
    }

    const monthKey = opts.monthKey !== undefined ? opts.monthKey : reportMonthFilter;
    const wilayahFilter = opts.wilayahFilter !== undefined ? opts.wilayahFilter : claimWilayahFilterVal;
    const interimText = opts.interimText !== undefined
      ? opts.interimText
      : (document.getElementById('claimInterimInput')?.value || '').trim();
    const btn = document.getElementById(opts.triggerBtnId || 'btnDownloadClaimXlsx');
    const origText = btn ? btn.textContent : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = '⏳ Menjana Fail Claim Excel...';
    }

    try {
      const entries = getAllClaimEntries({ monthKey, wilayahFilter });
      const wilayahTitle = CLAIM_WILAYAH_TITLES[wilayahFilter] || 'WILAYAH TENGAH 1';

      const wb = new window.ExcelJS.Workbook();
      wb.creator = 'LoggerTrack MY — Millenia Aqua Services Sdn. Bhd.';
      wb.created = new Date();

      const logoDataUrl = await loadClaimLogoBase64();
      const logoImgId = logoDataUrl
        ? wb.addImage({ base64: logoDataUrl, extension: 'jpeg' })
        : null;

      const photoCache = await preloadClaimPhotosMap(entries);
      let embeddedPhotoCount = 0;

      const colWidths = [11.6, 8.7, 3.3, 9.7, 25.4, 8.7, 8.7, 12.4, 9.0, 13.7, 13.7, 9.7, 10.3, 8.7, 8.7];
      const thinSide = { style: 'thin', color: { argb: 'FF000000' } };
      const allThin = { top: thinSide, left: thinSide, bottom: thinSide, right: thinSide };

      const applyBoxBorder = (ws, r1, c1, r2, c2) => {
        for (let r = r1; r <= r2; r++) {
          for (let c = c1; c <= c2; c++) {
            const cell = ws.getCell(r, c);
            const cur = cell.border ? { ...cell.border } : {};
            if (r === r1) cur.top = thinSide;
            if (r === r2) cur.bottom = thinSide;
            if (c === c1) cur.left = thinSide;
            if (c === c2) cur.right = thinSide;
            cell.border = cur;
          }
        }
      };

      BQ_CLAIM_ITEMS.forEach((bq) => {
        const ws = wb.addWorksheet(bq.sheetName, {
          pageSetup: {
            paperSize: 9,
            orientation: 'portrait',
            fitToPage: true,
            fitToWidth: 1,
            fitToHeight: 0,
            margins: { left: 0.3, right: 0.3, top: 0.35, bottom: 0.35, header: 0.2, footer: 0.2 },
          },
        });

        colWidths.forEach((w, idx) => { ws.getColumn(idx + 1).width = w; });

        // Header Rasmi (Baris 1 - 15)
        for (let r = 1; r <= 7; r++) ws.getRow(r).height = 13;
        ws.getRow(8).height = 34.15;
        ws.getRow(9).height = 16.5;
        ws.getRow(10).height = 14;
        ws.getRow(11).height = 20;
        ws.getRow(12).height = 14;
        ws.getRow(13).height = 19;
        ws.getRow(14).height = 22;
        ws.getRow(15).height = 12;

        if (logoImgId !== null) {
          ws.addImage(logoImgId, {
            tl: { col: 5.5, row: 0.1 },
            ext: { width: 175, height: 84 },
          });
        }

        ws.mergeCells('A6:O7');
        const cComp = ws.getCell('A6');
        cComp.value = 'MILLENIA AQUA SERVICES SDN. BHD.';
        cComp.font = { name: 'Calibri', size: 14, bold: true };
        cComp.alignment = { horizontal: 'center', vertical: 'middle' };

        ws.mergeCells('A8:O8');
        const cProj = ws.getCell('A8');
        cProj.value = 'MELAKSANAKAN PROJEK MENGAWAL DAN MENGURANGKAN KADAR KEHILANGAN AIR TIDAK BERHASIL (NRW) DI LEMBAGA AIR PERAK UNTUK TEMPOH DUA (2) TAHUN';
        cProj.font = { name: 'Calibri', size: 11, bold: true };
        cProj.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };

        ws.mergeCells('A9:O9');
        const cContract = ws.getCell('A9');
        cContract.value = 'LAP/01/008/2024';
        cContract.font = { name: 'Calibri', size: 11, bold: true };
        cContract.alignment = { horizontal: 'center', vertical: 'middle' };

        ws.mergeCells('A11:O11');
        const cTitle = ws.getCell('A11');
        cTitle.value = `LAPORAN BERGAMBAR KERJA PENGGANTIAN INSTRUMENT - ${wilayahTitle}`;
        cTitle.font = { name: 'Calibri', size: 11, bold: true };
        cTitle.alignment = { horizontal: 'center', vertical: 'middle' };
        cTitle.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF9DC3E6' } };
        applyBoxBorder(ws, 11, 1, 11, 15);

        ws.mergeCells('A13:B13');
        const cIntLbl = ws.getCell('A13');
        cIntLbl.value = 'BIL - INTERIM:';
        cIntLbl.font = { name: 'Calibri', size: 11, bold: true };
        cIntLbl.alignment = { horizontal: 'left', vertical: 'middle' };

        ws.mergeCells('C13:F13');
        const cIntVal = ws.getCell('C13');
        cIntVal.value = interimText;
        cIntVal.font = { name: 'Calibri', size: 11, bold: true };
        cIntVal.alignment = { horizontal: 'left', vertical: 'middle' };

        ws.mergeCells('A14:O14');
        const cBq = ws.getCell('A14');
        cBq.value = bq.bqRef;
        cBq.font = { name: 'Calibri', size: 11, bold: true };
        cBq.alignment = { horizontal: 'left', vertical: 'middle' };

        // Blok 11 Baris Berulang (Mula Baris 16: 1 baris header + 10 baris data/foto)
        const sheetEntries = entries.filter((e) => e.bqId === bq.id);
        const totalBlocks = Math.max(sheetEntries.length, 3);

        for (let bIdx = 0; bIdx < totalBlocks; bIdx++) {
          const r = 16 + bIdx * 11;
          const ent = sheetEntries[bIdx] || null;

          ws.getRow(r).height = 24;
          for (let dr = 1; dr <= 10; dr++) {
            ws.getRow(r + dr).height = dr <= 2 ? 22.9 : 19.2;
          }

          // Baris Header Blok
          ws.mergeCells(r, 2, r, 5);
          ws.mergeCells(r, 6, r, 10);
          ws.mergeCells(r, 11, r, 15);
          const hdrCells = [
            { col: 1, text: 'TARIKH' },
            { col: 2, text: 'KETERANGAN' },
            { col: 6, text: 'SEBELUM' },
            { col: 11, text: 'SELEPAS' },
          ];
          hdrCells.forEach((h) => {
            const cell = ws.getCell(r, h.col);
            cell.value = h.text;
            cell.font = { name: 'Calibri', size: 11, bold: true };
            cell.alignment = { horizontal: 'center', vertical: 'middle' };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFB4C7E7' } };
          });
          for (let c = 1; c <= 15; c++) {
            const cell = ws.getCell(r, c);
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFB4C7E7' } };
            cell.border = allThin;
          }

          // Panel TARIKH (A{r+1}:A{r+10}) — guna Date.UTC supaya ExcelJS tulis tarikh tepat tanpa anjakan -8 jam MYT!
          ws.mergeCells(r + 1, 1, r + 10, 1);
          const cDate = ws.getCell(r + 1, 1);
          if (ent && ent.dateObj) {
            cDate.value = new Date(Date.UTC(ent.dateObj.getFullYear(), ent.dateObj.getMonth(), ent.dateObj.getDate()));
            cDate.numFmt = 'dd/mm/yy';
          }
          cDate.font = { name: 'Calibri', size: 11, bold: true };
          cDate.alignment = { horizontal: 'center', vertical: 'middle' };

          // Panel KETERANGAN (B{r+1}:E{r+10})
          ws.getCell(r + 1, 2).value = 'ZON:';
          ws.getCell(r + 1, 2).font = { name: 'Calibri', size: 11, bold: true };
          ws.getCell(r + 1, 2).alignment = { horizontal: 'left', vertical: 'top' };

          ws.mergeCells(r + 1, 4, r + 2, 5);
          const cZone = ws.getCell(r + 1, 4);
          cZone.value = ent ? ent.zoneText : '';
          cZone.font = { name: 'Calibri', size: 11, bold: true };
          cZone.alignment = { horizontal: 'left', vertical: 'top', wrapText: true };

          ws.getCell(r + 3, 2).value = 'SN :';
          ws.getCell(r + 3, 2).font = { name: 'Calibri', size: 11, bold: true };
          ws.getCell(r + 3, 2).alignment = { horizontal: 'left', vertical: 'middle' };

          ws.mergeCells(r + 3, 4, r + 3, 5);
          const cSn = ws.getCell(r + 3, 4);
          cSn.value = ent ? ent.sn : '';
          cSn.font = { name: 'Calibri', size: 11, bold: true };
          cSn.alignment = { horizontal: 'left', vertical: 'middle' };

          ws.mergeCells(r + 5, 2, r + 5, 5);
          const cDmgLbl = ws.getCell(r + 5, 2);
          cDmgLbl.value = 'JENIS KEROSAKAN:';
          cDmgLbl.font = { name: 'Calibri', size: 11, bold: true };
          cDmgLbl.alignment = { horizontal: 'left', vertical: 'middle' };

          ws.mergeCells(r + 6, 4, r + 8, 5);
          const cDmgVal = ws.getCell(r + 6, 4);
          cDmgVal.value = ent ? ent.damageText : '';
          cDmgVal.font = { name: 'Calibri', size: 11, bold: true };
          cDmgVal.alignment = { horizontal: 'left', vertical: 'top', wrapText: true };

          // Panel SEBELUM (F{r+1}:J{r+10}) & SELEPAS (K{r+1}:O{r+10})
          ws.mergeCells(r + 1, 6, r + 10, 10);
          ws.mergeCells(r + 1, 11, r + 10, 15);

          applyBoxBorder(ws, r + 1, 1, r + 10, 1);
          applyBoxBorder(ws, r + 1, 2, r + 10, 5);
          applyBoxBorder(ws, r + 1, 6, r + 10, 10);
          applyBoxBorder(ws, r + 1, 11, r + 10, 15);

          if (ent) {
            const bData = photoCache.get(`b:${ent.entryId}`);
            if (bData) {
              const imgId = wb.addImage({ base64: bData, extension: parseDataUrlExtension(bData) });
              ws.addImage(imgId, {
                tl: { col: 5.12, row: r + 0.15 },
                br: { col: 9.88, row: r + 9.85 },
                editAs: 'twoCell',
              });
              embeddedPhotoCount++;
            }
            const aData = photoCache.get(`a:${ent.entryId}`);
            if (aData) {
              const imgId = wb.addImage({ base64: aData, extension: parseDataUrlExtension(aData) });
              ws.addImage(imgId, {
                tl: { col: 10.12, row: r + 0.15 },
                br: { col: 14.88, row: r + 9.85 },
                editAs: 'twoCell',
              });
              embeddedPhotoCount++;
            }
          }
        }
      });

      const buffer = await wb.xlsx.writeBuffer();
      const monthSlug = monthKey === 'all' ? 'SEMUA' : monthKey;
      const interimSlug = interimText ? interimText.replace(/[^A-Za-z0-9_-]+/g, '_') : 'BULANAN';
      downloadXlsxBuffer(buffer, `FOTO_CLAIM_INSTRUMEN_${interimSlug}_${monthSlug}.xlsx`);
      if (entries.length > 0) {
        markClaimMonthDownloaded(monthKey, entries);
      }

      if (entries.length > 0 && embeddedPhotoCount === 0) {
        showToast(
          `⚠️ ${entries.length} item diisi, tetapi 0 gambar ditemui dalam rekod! Pastikan Apps Script terkini sudah di-Deploy & gambar dimuat naik pada rekod tuntutan.`,
          'error'
        );
      } else {
        showToast(
          entries.length
            ? `✓ Fail Claim Excel dimuat turun (${entries.length} item · ${embeddedPhotoCount} gambar SEBELUM/SELEPAS dimasukkan)!`
            : '✓ Templat Fail Claim Excel 12 tab dimuat turun (tiada rekod tuntutan bagi tempoh ini).',
          'success'
        );
      }
    } catch (err) {
      showToast(`Gagal menjana Fail Claim Excel: ${err.message}`, 'error');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = origText;
      }
    }
  }

  // Auto-Fill Terus ke dalam Fail Excel Claim Sedia Ada (.xlsx) tanpa ubah format/logo/rekod lama
  async function autoFillExistingClaimWorkbookXlsx(file, opts = {}) {
    if (!file) return;
    if (typeof window.ExcelJS === 'undefined') {
      showToast('Pustaka ExcelJS belum dimuatkan. Sila pastikan sambungan internet aktif dan segar semula halaman.', 'error');
      return;
    }

    const monthKey = opts.monthKey !== undefined ? opts.monthKey : claimViewMonthFilterVal;
    const wilayahFilter = opts.wilayahFilter !== undefined ? opts.wilayahFilter : claimViewWilayahFilterVal;
    const interimText = opts.interimText !== undefined
      ? opts.interimText
      : (document.getElementById('claimViewInterimInput')?.value || document.getElementById('claimInterimInput')?.value || '').trim();

    const entries = getAllClaimEntries({ monthKey, wilayahFilter });
    if (entries.length === 0) {
      showToast('Tiada rekod tuntutan dalam aplikasi untuk diisi ke dalam fail Excel bagi bulan/wilayah dipilih.', 'error');
      return;
    }

    showToast('⏳ Membaca fail Excel & mengisi rekod tuntutan secara automatik...', 'info');

    try {
      const arrayBuf = await file.arrayBuffer();
      const wb = new window.ExcelJS.Workbook();
      await wb.xlsx.load(arrayBuf);

      const photoCache = await preloadClaimPhotosMap(entries);
      let embeddedPhotoCount = 0;
      const thinSide = { style: 'thin', color: { argb: 'FF000000' } };
      const allThin = { top: thinSide, left: thinSide, bottom: thinSide, right: thinSide };

      const cellText = (ws, r, c) => {
        const v = ws.getCell(r, c).value;
        if (v === null || v === undefined) return '';
        if (v instanceof Date) return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`;
        if (typeof v === 'object' && v.richText) return v.richText.map((x) => x.text || '').join('').trim();
        if (typeof v === 'object' && v.result !== undefined) return String(v.result).trim();
        return String(v).trim();
      };

      const applyBoxBorder = (ws, r1, c1, r2, c2) => {
        for (let r = r1; r <= r2; r++) {
          for (let c = c1; c <= c2; c++) {
            const cell = ws.getCell(r, c);
            const cur = cell.border ? { ...cell.border } : {};
            if (r === r1) cur.top = thinSide;
            if (r === r2) cur.bottom = thinSide;
            if (c === c1) cur.left = thinSide;
            if (c === c2) cur.right = thinSide;
            cell.border = cur;
          }
        }
      };

      const ensureBlockStructure = (ws, r) => {
        // Jika baris header r sudah mengandungi 'TARIKH', blok templat sudah wujud — jangan merge semula
        if (cellText(ws, r, 1).toUpperCase().includes('TARIKH')) return;
        ws.getRow(r).height = 24;
        for (let dr = 1; dr <= 10; dr++) {
          ws.getRow(r + dr).height = dr <= 2 ? 22.9 : 19.2;
        }
        try { ws.mergeCells(r, 2, r, 5); } catch (e) {}
        try { ws.mergeCells(r, 6, r, 10); } catch (e) {}
        try { ws.mergeCells(r, 11, r, 15); } catch (e) {}
        [
          { col: 1, text: 'TARIKH' },
          { col: 2, text: 'KETERANGAN' },
          { col: 6, text: 'SEBELUM' },
          { col: 11, text: 'SELEPAS' },
        ].forEach((h) => {
          const cell = ws.getCell(r, h.col);
          cell.value = h.text;
          cell.font = { name: 'Calibri', size: 11, bold: true };
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
        });
        for (let c = 1; c <= 15; c++) {
          const cell = ws.getCell(r, c);
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFB4C7E7' } };
          cell.border = allThin;
        }
        try { ws.mergeCells(r + 1, 1, r + 10, 1); } catch (e) {}
        try { ws.mergeCells(r + 1, 4, r + 1, 5); } catch (e) {}
        try { ws.mergeCells(r + 3, 4, r + 3, 5); } catch (e) {}
        try { ws.mergeCells(r + 6, 4, r + 6, 5); } catch (e) {}
        try { ws.mergeCells(r + 1, 6, r + 10, 10); } catch (e) {}
        try { ws.mergeCells(r + 1, 11, r + 10, 15); } catch (e) {}

        ws.getCell(r + 1, 2).value = 'ZON:';
        ws.getCell(r + 1, 2).font = { name: 'Calibri', size: 11, bold: true };
        ws.getCell(r + 3, 2).value = 'SN : ';
        ws.getCell(r + 3, 2).font = { name: 'Calibri', size: 11, bold: true };
        ws.getCell(r + 5, 2).value = 'JENIS KEROSAKAN:';
        ws.getCell(r + 5, 2).font = { name: 'Calibri', size: 11, bold: true };

        applyBoxBorder(ws, r + 1, 1, r + 10, 1);
        applyBoxBorder(ws, r + 1, 2, r + 10, 5);
        applyBoxBorder(ws, r + 1, 6, r + 10, 10);
        applyBoxBorder(ws, r + 1, 11, r + 10, 15);
      };

      let filledCount = 0;
      let skippedDupCount = 0;

      BQ_CLAIM_ITEMS.forEach((bq) => {
        const sheetEntries = entries.filter((e) => e.bqId === bq.id);
        if (!sheetEntries.length) return;

        let ws = wb.getWorksheet(bq.sheetName);
        if (!ws) {
          const targetLower = bq.sheetName.toLowerCase().trim();
          ws = wb.worksheets.find((s) => String(s.name || '').toLowerCase().trim() === targetLower);
        }
        if (!ws) return;

        if (interimText) {
          ws.getCell('C13').value = interimText;
        }

        // Imbas blok 11-baris sedia ada (bermula baris 16) untuk kesan blok terisi & elak duplikasi
        const existingKeys = new Set();
        const occupiedBlocks = new Set();
        const maxScan = Math.max(ws.rowCount + 33, 250);
        for (let r = 16; r <= maxScan; r += 11) {
          const dVal = cellText(ws, r + 1, 1);
          const zVal = cellText(ws, r + 1, 4);
          const sVal = cellText(ws, r + 3, 4);
          if (dVal || zVal || sVal) {
            occupiedBlocks.add(r);
            existingKeys.add(`${zVal.toUpperCase()}|${sVal.toUpperCase()}|${dVal}`);
          }
        }

        let nextRow = 16;
        let lastFilledEnd = 0;

        sheetEntries.forEach((ent) => {
          const entDateIso = ent.dateObj
            ? `${ent.dateObj.getFullYear()}-${String(ent.dateObj.getMonth() + 1).padStart(2, '0')}-${String(ent.dateObj.getDate()).padStart(2, '0')}`
            : '';
          const dupKey = `${ent.zoneText.toUpperCase()}|${ent.sn.toUpperCase()}|${entDateIso}`;
          if (existingKeys.has(dupKey)) {
            skippedDupCount++;
            return;
          }

          while (occupiedBlocks.has(nextRow)) {
            nextRow += 11;
          }
          const r = nextRow;
          occupiedBlocks.add(r);
          existingKeys.add(dupKey);
          nextRow += 11;
          lastFilledEnd = Math.max(lastFilledEnd, r + 10);

          ensureBlockStructure(ws, r);

          const cDate = ws.getCell(r + 1, 1);
          if (ent.dateObj) {
            cDate.value = new Date(Date.UTC(ent.dateObj.getFullYear(), ent.dateObj.getMonth(), ent.dateObj.getDate()));
            cDate.numFmt = 'dd/mm/yy';
          }
          cDate.font = { name: 'Calibri', size: 11, bold: true };
          cDate.alignment = { horizontal: 'center', vertical: 'middle' };

          const cZone = ws.getCell(r + 1, 4);
          cZone.value = ent.zoneText;
          cZone.font = { name: 'Calibri', size: 11, bold: true };
          cZone.alignment = { horizontal: 'left', vertical: 'top', wrapText: true };

          const cSn = ws.getCell(r + 3, 4);
          cSn.value = ent.sn;
          cSn.font = { name: 'Calibri', size: 11, bold: true };
          cSn.alignment = { horizontal: 'left', vertical: 'middle' };

          const cDmg = ws.getCell(r + 6, 4);
          cDmg.value = ent.damageText;
          cDmg.font = { name: 'Calibri', size: 11, bold: true };
          cDmg.alignment = { horizontal: 'left', vertical: 'top', wrapText: true };

          const bData = photoCache.get(`b:${ent.entryId}`);
          if (bData) {
            const imgId = wb.addImage({ base64: bData, extension: parseDataUrlExtension(bData) });
            ws.addImage(imgId, {
              tl: { col: 5.12, row: r + 0.15 },
              br: { col: 9.88, row: r + 9.85 },
              editAs: 'twoCell',
            });
          }
          const aData = photoCache.get(`a:${ent.entryId}`);
          if (aData) {
            const imgId = wb.addImage({ base64: aData, extension: parseDataUrlExtension(aData) });
            ws.addImage(imgId, {
              tl: { col: 10.12, row: r + 0.15 },
              br: { col: 14.88, row: r + 9.85 },
              editAs: 'twoCell',
            });
          }
          filledCount++;
        });

        if (lastFilledEnd > 0 && ws.pageSetup && ws.pageSetup.printArea) {
          const m = String(ws.pageSetup.printArea).match(/O\$?(\d+)/i);
          const curMax = m ? parseInt(m[1], 10) : 70;
          if (lastFilledEnd > curMax) {
            ws.pageSetup.printArea = `A1:O${lastFilledEnd}`;
          }
        }
      });

      const outBuf = await wb.xlsx.writeBuffer();
      const baseName = file.name.replace(/\.xlsx$/i, '');
      downloadXlsxBuffer(outBuf, `${baseName}_AUTOFILL.xlsx`);
      if (entries.length > 0) {
        markClaimMonthDownloaded(monthKey, entries);
      }

      showToast(
        filledCount > 0
          ? `✓ Berjaya auto-fill ${filledCount} item baharu ke dalam "${file.name}"${skippedDupCount ? ` (${skippedDupCount} item sedia ada dilangkau)` : ''}!`
          : `Semua ${skippedDupCount} item telah pun wujud dalam "${file.name}". Fail disimpan semula tanpa duplikasi.`,
        'success'
      );
    } catch (err) {
      showToast(`Gagal auto-fill fail Excel: ${err.message}`, 'error');
    }
  }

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

    // Populate month filter dropdown dynamically (termasuk bulan daripada Borang Tuntutan Claim)
    const claimMonthKeys = (Array.isArray(state.claimEntries) ? state.claimEntries : [])
      .map((ce) => getDateMonthKey(ce.date || ce.createdAt))
      .filter((k) => k && k !== 'lain');
    const monthKeys = [...new Set([...allList.map(({ rec }) => getRecordMonthKey(rec)), ...claimMonthKeys])]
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

    // 3. Repeat-Fault Loggers Table (DMA yang berulang masuk servis >= 2 kali)
    const repWrap = document.getElementById('repeatLoggersTable');
    const repBadge = document.getElementById('repeatLoggersBadge');
    if (repWrap) {
      const repeatItems = state.loggers
        .map((l) => ({ logger: l, stats: getLoggerFaultHistoryStats(l) }))
        .filter((x) => x.stats.isRepeat)
        .sort((a, b) => (b.stats.totalCount - a.stats.totalCount) || ((b.stats.totalRepairMs || 0) - (a.stats.totalRepairMs || 0)));
      if (repBadge) repBadge.textContent = `${repeatItems.length} unit berulang`;
      if (repeatItems.length === 0) {
        repWrap.innerHTML = '<div class="empty-state" style="padding:18px;"><span>Tiada data logger yang mengalami kerosakan berulang (&ge; 2 kali) setakat ini.</span></div>';
      } else {
        repWrap.innerHTML = `
          <table class="data-table">
            <thead>
              <tr>
                <th>DMA ID</th>
                <th>Brand / Jenis</th>
                <th>Wilayah</th>
                <th style="text-align:center;">Kekerapan</th>
                <th>Jumlah Masa Pembaikan</th>
                <th>Purata Masa Baik Pulih</th>
                <th>Selang Purata Antara Kerosakan</th>
                <th>Sejarah Punca Kerosakan</th>
              </tr>
            </thead>
            <tbody>
              ${repeatItems.map(({ logger, stats }) => `
                <tr>
                  <td><button class="btn btn-xs btn-ghost" data-view-logger="${escapeHtml(logger.id)}" type="button"><span class="logger-code">${escapeHtml(logger.id)}</span></button></td>
                  <td><strong>${escapeHtml(logger.category)}</strong></td>
                  <td>${escapeHtml(logger.location.name)}</td>
                  <td style="text-align:center;"><span class="chip chip-repeat">🔁 ${stats.totalCount} kali</span></td>
                  <td><strong>${stats.totalRepairMs !== null ? escapeHtml(formatDurationMs(stats.totalRepairMs)) : '—'}</strong></td>
                  <td>${stats.avgRepairMs !== null ? escapeHtml(formatDurationMs(stats.avgRepairMs)) : '—'}</td>
                  <td>${stats.avgGapMs !== null ? escapeHtml(formatDurationMs(stats.avgGapMs)) : '—'}</td>
                  <td>${stats.faultBreakdown.map(([ft, cnt]) => `${escapeHtml(ft)} (${cnt}×)`).join(', ')}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        `;
      }
    }

    // 4. BQ Claim Totals & 1-Click Auto-Fill Excel Claim Form (Reports Only - Admin)
    renderClaimReportSection(scopedList);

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

    const detailSiteName = getSiteNameForDma(logger.id);
    document.getElementById('detailModalTitle').textContent = detailSiteName
      ? `${logger.id} — ${detailSiteName}`
      : `${logger.id} — ${logger.category}`;
    document.getElementById('detailModalSubtitle').textContent = `${logger.category} · ${logger.location.name}${logger.serialNo ? ` · LOGGER ID: ${logger.serialNo}` : ''}`;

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

      ${(() => {
        const hStats = getLoggerFaultHistoryStats(logger);
        if (hStats.totalCount === 0) return '';
        return `
          <div class="repeat-summary-card ${hStats.isRepeat ? 'is-repeat' : ''}">
            <div class="repeat-summary-head">
              <strong>${hStats.isRepeat ? `🔁 Analisis Kerosakan Berulang (${hStats.totalCount} Kali Masuk Servis)` : '📊 Ringkasan Masa &amp; Rekod Kerosakan'}</strong>
              ${hStats.isRepeat ? `<span class="chip chip-repeat">Kerosakan Berulang ${hStats.totalCount}×</span>` : `<span class="chip chip-info">1 Kejadian</span>`}
            </div>
            <div class="repeat-kpi-grid">
              <div class="repeat-kpi-box">
                <div class="repeat-kpi-label">Kekerapan Masuk</div>
                <div class="repeat-kpi-val">${hStats.totalCount} kali (${hStats.completedCount} siap · ${hStats.activeCount} aktif)</div>
              </div>
              <div class="repeat-kpi-box">
                <div class="repeat-kpi-label">Jumlah Masa Pembaikan</div>
                <div class="repeat-kpi-val">${hStats.totalRepairMs !== null ? escapeHtml(formatDurationMs(hStats.totalRepairMs)) : '—'}</div>
              </div>
              <div class="repeat-kpi-box">
                <div class="repeat-kpi-label">Purata Masa Baik Pulih</div>
                <div class="repeat-kpi-val">${hStats.avgRepairMs !== null ? escapeHtml(formatDurationMs(hStats.avgRepairMs)) : '—'}</div>
              </div>
              <div class="repeat-kpi-box">
                <div class="repeat-kpi-label">Selang Antara Kerosakan</div>
                <div class="repeat-kpi-val">${hStats.avgGapMs !== null ? escapeHtml(formatDurationMs(hStats.avgGapMs)) : (hStats.isRepeat ? 'Kurang 1 minit' : '—')}</div>
              </div>
              ${hStats.topFaultType ? `
                <div class="repeat-kpi-box">
                  <div class="repeat-kpi-label">Punca Paling Kerap</div>
                  <div class="repeat-kpi-val" style="font-size:12.5px;">${escapeHtml(hStats.topFaultType)} (${hStats.topFaultCount}×)</div>
                </div>
              ` : ''}
            </div>
          </div>
        `;
      })()}

      <div class="section-divider" style="margin-bottom:12px;">Sejarah Kerosakan, Pengambilan Data &amp; Pembaikan (${records.length})</div>

      ${records.length === 0
        ? '<div class="empty-state"><strong>Tiada rekod kerosakan</strong><span>Unit ini beroperasi normal tanpa laporan gangguan.</span></div>'
        : `<div class="timeline">${(() => {
            const hStats = getLoggerFaultHistoryStats(logger);
            return records.map((rec) => {
            const recMeta = hStats.byRecId.get(rec.id) || { incidentNo: 1, gapFromPrevMs: null, prevIncidentNo: null };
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
                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                      <span class="chip ${recMeta.incidentNo >= 2 ? 'chip-repeat' : 'chip-info'}" style="font-size:11px;padding:1px 7px;">Kejadian #${recMeta.incidentNo}</span>
                      <strong>${escapeHtml(rec.faultType)}</strong>
                    </div>
                    <div class="priority-meta">
                      <span>🕒 Diambil: ${formatDateTime(rec.retrievalDate || rec.faultDate)}</span>
                      ${rec.repairDate ? `<span>✅ Siap: ${formatDateTime(rec.repairDate)}</span>` : ''}
                      ${rec.reportedBy ? `<span>👤 ${escapeHtml(rec.reportedBy)}</span>` : ''}
                    </div>
                    ${recMeta.gapFromPrevMs !== null ? `<div class="repeat-gap-pill">⏱️ Berulang ${escapeHtml(formatDurationMs(recMeta.gapFromPrevMs))} selepas Kejadian #${recMeta.prevIncidentNo}</div>` : ''}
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
          }).join('');
        })()}</div>`
      }
    `;

    showModal('detailModal');
  }

  // Fault Form Modal
  function setFaultModalTab(idx) {
    // Tab 2 (Laporan Kerosakan & Pembaikan) hanya dibenarkan untuk Mod Admin (HARIZUL & SYAZWAN)
    const allowedMax = isAdminMode ? (TAB_IDS.length - 1) : 0;
    currentTabIndex = Math.max(0, Math.min(allowedMax, idx));
    const tab2Btn = document.querySelector('.modal-tab[data-tab="tab-fault"]');
    if (tab2Btn) tab2Btn.hidden = !isAdminMode;
    document.querySelectorAll('.modal-tab').forEach((t, i) => t.classList.toggle('active', i === currentTabIndex));
    document.querySelectorAll('.tab-panel').forEach((p, i) => p.classList.toggle('active', i === currentTabIndex));
    document.getElementById('btnPrevTab').hidden = !isAdminMode || currentTabIndex === 0;
    document.getElementById('btnNextTab').hidden = !isAdminMode || currentTabIndex === TAB_IDS.length - 1;
    const formEl = document.getElementById('faultForm');
    if (formEl) formEl.scrollTop = 0;
  }

  function populateLoggerSelect(selectedId) {
    const hiddenEl = document.getElementById('fLoggerId');
    const comboInput = document.getElementById('fLoggerComboInput');
    if (!hiddenEl || !comboInput) return;

    let chosen = String(selectedId || '').trim();
    if (!chosen) {
      if (state.loggers.length > 0) chosen = state.loggers[0].id;
      else {
        const gisIds = Object.keys(getGisDmaDb()).sort();
        chosen = gisIds[0] || '';
      }
    }
    hiddenEl.value = chosen;
    comboInput.value = chosen;
    updateFaultLoggerLocationPreview(false);
  }

  function updateFaultLoggerLocationPreview(overwriteInputs) {
    const id = document.getElementById('fLoggerId').value;
    const logger = state.loggers.find((l) => l.id === id);
    const hint = document.getElementById('fLoggerLocationPreview');
    if (!logger) {
      const hit = lookupGisDma(id);
      if (hit) {
        const coordTxt = hit.lat && hit.lng ? `${hit.lat}, ${hit.lng}` : 'Tiada GPS dalam GIS';
        const siteLabel = hit.name ? `${hit.id} — ${hit.name}` : hit.id;
        hint.textContent = `📍 ${siteLabel}${hit.wilayah ? ` (${hit.wilayah})` : ''} · ${coordTxt}`;
        if (overwriteInputs || !document.getElementById('fLocationOverride').value) {
          document.getElementById('fLocationOverride').value = hit.wilayah || gpsProfile.zone || 'WTGH1';
          document.getElementById('fLat').value = hit.lat || '';
          document.getElementById('fLng').value = hit.lng || '';
          document.getElementById('fRetrievalLat').value = hit.lat || '';
          document.getElementById('fRetrievalLng').value = hit.lng || '';
        }
        const czEl = document.getElementById('fClaimZoneName');
        if (czEl && hit.name && (overwriteInputs || !czEl.value)) czEl.value = hit.name;
        const dmaEl = document.getElementById('fDmaId');
        if (dmaEl) dmaEl.value = hit.id;
        const unitEl = document.getElementById('fLoggerUnitId');
        if (unitEl && (overwriteInputs || !unitEl.value)) unitEl.value = hit.serial || '';
      } else {
        hint.textContent = '';
      }
      const repHint = document.getElementById('fRepeatHistoryHint');
      if (repHint) { repHint.hidden = true; repHint.innerHTML = ''; }
      return;
    }
    const loggerSiteName = getSiteNameForDma(logger.id);
    hint.textContent = loggerSiteName
      ? `📍 ${loggerSiteName} · Wilayah: ${logger.location.name}`
      : `Wilayah berdaftar: ${logger.location.name}`;
    const czEl2 = document.getElementById('fClaimZoneName');
    if (czEl2 && loggerSiteName && (overwriteInputs || !czEl2.value)) {
      czEl2.value = loggerSiteName;
    }
    if (overwriteInputs || !document.getElementById('fLocationOverride').value) {
      document.getElementById('fLocationOverride').value = logger.location.name;
      document.getElementById('fLat').value = logger.location.lat || '';
      document.getElementById('fLng').value = logger.location.lng || '';
      document.getElementById('fRetrievalLat').value = logger.location.lat || '';
      document.getElementById('fRetrievalLng').value = logger.location.lng || '';
    }
    const knownTypes = ['Xilog+', 'Xilog 4G', 'Cello', 'i20', 'Lain-lain'];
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
    const repHint = document.getElementById('fRepeatHistoryHint');
    if (repHint) {
      const hs = getLoggerFaultHistoryStats(logger);
      if (hs.totalCount > 0) {
        const lastRec = hs.latestRecord;
        const lastDateTxt = lastRec ? formatDateTime(lastRec.repairDate || lastRec.retrievalDate || lastRec.faultDate) : '—';
        repHint.innerHTML = `<strong>🔁 Sejarah Kerosakan (${hs.totalCount} rekod terdahulu):</strong> Jumlah masa baik pulih: <strong>${hs.totalRepairMs !== null ? escapeHtml(formatDurationMs(hs.totalRepairMs)) : '—'}</strong>${hs.avgGapMs !== null ? ` · Selang purata: <strong>${escapeHtml(formatDurationMs(hs.avgGapMs))}</strong>` : ''}<br/>Terkini: <strong>${escapeHtml(lastRec?.faultType || '—')}</strong> (${escapeHtml(lastDateTxt)})`;
        repHint.hidden = false;
      } else {
        repHint.hidden = true;
        repHint.innerHTML = '';
      }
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
    const hasGisDb = Object.keys(getGisDmaDb()).length > 0;
    if (state.loggers.length === 0 && !hasGisDb) {
      showToast('Sila daftar sekurang-kurangnya satu data logger terlebih dahulu.', 'error');
      openLoggerModal();
      return;
    }

    document.getElementById('faultForm').reset();
    document.getElementById('fRecordId').value = '';
    const comboMenu = document.getElementById('fLoggerComboMenu');
    if (comboMenu) comboMenu.hidden = true;
    pendingPhotos.faultPhotos = [];
    pendingPhotos.repairPhotos = [];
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
      const comboIn = document.getElementById('fLoggerComboInput');
      if (comboIn) comboIn.disabled = Boolean(recordId);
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

      document.getElementById('fRetrievalDate').value = toLocalInputValue(existing.retrievalDate || existing.faultDate || logger.lastUpdated);
      document.getElementById('fUnitRemoved').value = existing.unitRemoved || 'kekal';
      document.getElementById('fLoggerType').value = existing.loggerType || '';
      document.getElementById('fDmaId').value = existing.dmaId || '';
      document.getElementById('fLoggerUnitId').value = existing.loggerUnitId || logger.serialNo || '';
      const dfEl = document.getElementById('fDataFormat');
      if (dfEl) dfEl.value = existing.dataFormat || '';
      document.getElementById('fRetrievalLat').value = existing.retrievalLat || '';
      document.getElementById('fRetrievalLng').value = existing.retrievalLng || '';

      document.getElementById('fPostVerified').value = existing.postDataVerified || 'belum';
      document.getElementById('fRepairDate').value = toLocalInputValue(existing.repairDate);
      document.getElementById('fRepairedBy').value = existing.repairedBy || '';
      document.getElementById('fRepairAction').value = existing.repairAction || '';
      renderClaimItemsPicker(existing.claimItems || []);
      const czEl = document.getElementById('fClaimZoneName');
      if (czEl) czEl.value = existing.claimZoneName || '';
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
      renderClaimItemsPicker([]);
      const czEl = document.getElementById('fClaimZoneName');
      if (czEl) czEl.value = '';
      const comboIn = document.getElementById('fLoggerComboInput');
      if (comboIn) comboIn.disabled = false;
      document.getElementById('fUnitRemoved').value = 'diambil';
      // Jika logger sudah berstatus Diambil / Rosak / Pembaikan (cth. direkod pada 31 Dis), kekalkan tarikh & masa diambil asal
      const isAlreadyOutForService = logger && ['diambil', 'rosak', 'pembaikan'].includes(logger.status);
      const inheritedStart = isAlreadyOutForService ? toLocalInputValue(logger.lastUpdated) : '';
      const defaultStart = inheritedStart || nowLocalInput();
      document.getElementById('fRetrievalDate').value = defaultStart;
      document.getElementById('fFaultDate').value = defaultStart;
      document.getElementById('fRecordStatus').value = isAlreadyOutForService ? logger.status : 'diambil';
      document.getElementById('fSeverity').value = 'Tinggi';
      // Auto-isi nama pegawai daripada Profil Juruteknik supaya tidak perlu taip berulang kali
      if (gpsProfile.name) {
        const repEl = document.getElementById('fReportedBy');
        if (repEl) {
          if (!Array.from(repEl.options).some((o) => o.value === gpsProfile.name)) {
            const opt = document.createElement('option');
            opt.value = gpsProfile.name;
            opt.textContent = gpsProfile.name;
            repEl.appendChild(opt);
          }
          repEl.value = gpsProfile.name;
        }
      }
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
    const typedId = document.getElementById('fLoggerComboInput')?.value.trim() || '';
    const rawId = typedId || document.getElementById('fLoggerId').value.trim();
    const normId = normalizeDmaCode(rawId);
    document.getElementById('fLoggerId').value = rawId;
    let logger = state.loggers.find((l) => l.id === rawId || normalizeDmaCode(l.id) === normId);
    if (!logger && lookupGisDma(rawId)) {
      logger = ensureLoggerFromGisDma(rawId);
    }
    if (!logger && normId) {
      logger = ensureLoggerFromGisDma(normId);
    }
    if (!logger) {
      showToast('Sila pilih atau taip DMA ID data logger.', 'error');
      document.getElementById('fLoggerComboInput')?.focus();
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
      || nowLocalInput();
    const faultDateVal = document.getElementById('fFaultDate').value
      || (existingRecordForStatus && toLocalInputValue(existingRecordForStatus.faultDate))
      || retrievalDateVal
      || nowLocalInput();
    const repairDateVal = document.getElementById('fRepairDate').value
      || (isDoneStatus ? ((existingRecordForStatus && toLocalInputValue(existingRecordForStatus.repairDate)) || nowLocalInput()) : '');

    if (repairDateVal && retrievalDateVal) {
      const startMs = parseDateTimeMs(retrievalDateVal);
      const endMs = parseDateTimeMs(repairDateVal);
      if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs < startMs) {
        showToast('Tarikh & masa siap pembaikan tidak boleh lebih awal daripada tarikh & masa logger diambil.', 'error');
        setFaultModalTab(1);
        document.getElementById('fRepairDate')?.focus();
        return;
      }
    }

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
      dataFormat: document.getElementById('fDataFormat')?.value || existingRecordForStatus?.dataFormat || '',
      retrievalLat: document.getElementById('fRetrievalLat').value.trim(),
      retrievalLng: document.getElementById('fRetrievalLng').value.trim(),

      postDataVerified: verifiedVal,
      repairDate: repairDateVal,
      repairedBy: document.getElementById('fRepairedBy').value.trim(),
      repairAction: document.getElementById('fRepairAction').value.trim(),
      claimItems: getSelectedClaimItemIds(),
      claimZoneName: (document.getElementById('fClaimZoneName')?.value || '').trim(),
      partsReplaced: document.getElementById('fPartsReplaced').value.trim(),
      postReadingValue: document.getElementById('fPostReading').value.trim(),
      postInterval: document.getElementById('fPostInterval').value.trim(),
      repairNotes: document.getElementById('fRepairNotes').value.trim(),
      beforePhotoDriveId: existingRecordForStatus?.beforePhotoDriveId || '',
      afterPhotoDriveId: existingRecordForStatus?.afterPhotoDriveId || '',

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
    if (recordData.loggerType) {
      logger.category = recordData.loggerType;
      logger.name = `${recordData.loggerType} — ${logger.location?.name || logger.id}`;
    }
    if (recordData.loggerUnitId) {
      logger.serialNo = recordData.loggerUnitId;
    }
    syncLoggerStatus(logger);
    if (recordData.claimItems && recordData.claimItems.length > 0) {
      applyLocalStockDeduction(
        recordData.id,
        'Pembaikan Logger',
        `${logger.id}${recordData.claimZoneName ? ` ${recordData.claimZoneName}` : ''}`,
        recordData.claimItems,
        recordData.repairedBy || recordData.reportedBy || gpsProfile?.name || ''
      );
    }
    saveState();
    if (isHarizulProfile() && existingIdx < 0 && recordData.retrieved !== 'belum') {
      pushHarizulRetrievalAlerts([{ logger, rec: recordData }]);
    } else {
      checkNewRetrievalsForHarizul(state.loggers, false);
    }
    const syncPayload = {
      action: 'upsertRecord',
      dmaId: logger.id,
      logger: stripPhotosForSheet(logger),
      record: stripPhotosForSheet(recordData),
    };
    autoPushSheet(syncPayload, { confirmToast: true }).then((pushed) => {
      // Jika ada komponen claim + foto Sebelum/Selepas & dalam talian, muat naik foto secara latar ke Google Drive (untuk eksport Excel lintas peranti)
      const hasClaimPhotos = recordData.claimItems.length > 0 && (recordData.faultPhotos.length > 0 || recordData.repairPhotos.length > 0);
      if (pushed === true && hasClaimPhotos && sheetConfig.url && navigator.onLine !== false) {
        fetch(sheetConfig.url, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'uploadClaimPhotos',
            token: sheetConfig.token || '',
            dmaId: logger.id,
            recordId: recordData.id,
            beforePhotoBase64: recordData.faultPhotos[0] || '',
            afterPhotoBase64: recordData.repairPhotos[0] || '',
          }),
        })
          .then((r) => r.json())
          .then((resp) => {
            if (resp && resp.ok && (resp.beforePhotoDriveId || resp.afterPhotoDriveId)) {
              if (resp.beforePhotoDriveId) recordData.beforePhotoDriveId = resp.beforePhotoDriveId;
              if (resp.afterPhotoDriveId) recordData.afterPhotoDriveId = resp.afterPhotoDriveId;
              saveState();
            }
          })
          .catch(() => { /* fallback tempatan kekal selamat */ });
      }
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
      const stEl = document.getElementById('lGisCoordStatus');
      if (stEl) stEl.textContent = (l.location.lat && l.location.lng) ? '✓ Lokasi peta sedia dipadankan secara automatik.' : '';
    } else {
      document.getElementById('loggerModalTitle').textContent = 'Tambah Data Logger Terkini';
      idInput.disabled = false;
      idInput.value = '';
      document.getElementById('lLat').value = '';
      document.getElementById('lLng').value = '';
      const stEl = document.getElementById('lGisCoordStatus');
      if (stEl) stEl.textContent = 'Lokasi peta akan dikemaskini automatik mengikut DMA ID (GIS).';
    }

    showModal('loggerModal');
  }

  function handleLoggerSubmit(e) {
    e.preventDefault();
    const originalId = document.getElementById('lOriginalId').value;
    const rawId = document.getElementById('lId').value.trim();
    const id = normalizeDmaCode(rawId) || rawId.toUpperCase();
    const locName = document.getElementById('lLocationName').value.trim();

    if (!id || !locName) {
      showToast('Sila lengkapkan semua medan wajib bertanda *.', 'error');
      return;
    }

    if (!originalId && state.loggers.some((l) => l.id.toUpperCase() === id)) {
      showToast(`DMA ID "${id}" telah wujud. Gunakan DMA ID lain.`, 'error');
      return;
    }

    // Auto-padan koordinat peta terus daripada pangkalan data DMA GIS
    const gisHit = lookupGisDma(id);
    const resolvedLat = (gisHit && gisHit.lat) ? gisHit.lat : document.getElementById('lLat').value.trim();
    const resolvedLng = (gisHit && gisHit.lng) ? gisHit.lng : document.getElementById('lLng').value.trim();

    const payload = {
      id,
      category: document.getElementById('lCategory').value,
      serialNo: document.getElementById('lSerial').value.trim(),
      status: document.getElementById('lStatus').value,
      location: {
        name: locName,
        lat: resolvedLat,
        lng: resolvedLng,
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
    const targetId = originalId || id;
    selectedPinId = targetId;
    selectedStaffId = null;
    selectedGisDmaId = null;
    leafletFittedOnce = false;
    const savedLogger = state.loggers.find((l) => l.id === targetId);
    if (savedLogger) autoPushSheet({ action: 'upsertLogger', logger: stripPhotosForSheet(savedLogger) }, { confirmToast: true });
    hideModal('loggerModal');
    renderAll();
    if (!document.getElementById('detailModal').hidden && originalId) openLoggerDetail(originalId);
    showToast(
      originalId
        ? 'Maklumat data logger dikemaskini.'
        : (resolvedLat && resolvedLng ? `Data logger ${id} berjaya ditambah & auto-dikemaskini pada peta!` : `Data logger ${id} berjaya ditambah.`),
      'success'
    );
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
    if (!Array.isArray(pendingPhotos[targetKey])) pendingPhotos[targetKey] = [];
    files.forEach((file) => {
      if (!file.type.startsWith('image/')) return;
      if ((pendingPhotos[targetKey]?.length || 0) >= 4) {
        showToast('Maksimum 4 foto bagi setiap bahagian.', 'error');
        return;
      }
      activePhotoLoads++;
      const finishOne = () => { activePhotoLoads = Math.max(0, activePhotoLoads - 1); };
      const reader = new FileReader();
      reader.onerror = finishOne;
      reader.onload = (ev) => {
        const img = new Image();
        img.onerror = finishOne;
        img.onload = () => {
          try {
            const maxDim = (targetKey === 'claimBeforePhotos' || targetKey === 'claimAfterPhotos') ? 760 : 900;
            const jpgQuality = (targetKey === 'claimBeforePhotos' || targetKey === 'claimAfterPhotos') ? 0.68 : 0.72;
            let { width, height } = img;
            if (width > maxDim || height > maxDim) {
              if (width >= height) { height = Math.round((height * maxDim) / width); width = maxDim; }
              else { width = Math.round((width * maxDim) / height); height = maxDim; }
            }
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            canvas.getContext('2d').drawImage(img, 0, 0, width, height);
            const dataUrl = canvas.toDataURL('image/jpeg', jpgQuality);
            pendingPhotos[targetKey].push(dataUrl);
            renderPhotoPreviews(targetKey, previewElId);
          } finally {
            finishOne();
          }
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
    inputEl.value = '';
  }

  // ==========================================
  // PENGURUSAN STOK ALAT GANTI (12 ITEM BQ — ADMIN ONLY)
  // ==========================================
  function getStockItemObj(bqId) {
    state.stockItems = normalizeStockItems(state.stockItems);
    return state.stockItems.find((s) => s.bqId === bqId) || null;
  }

  function applyLocalStockDeduction(refId, sourceLabel, dmaLabel, bqIds, byUser) {
    const cleanIds = normalizeClaimItems(bqIds);
    if (!cleanIds.length || !refId) return [];
    state.stockItems = normalizeStockItems(state.stockItems);
    if (!Array.isArray(state.stockLogs)) state.stockLogs = [];
    const existingKeys = new Set(state.stockLogs.map((l) => String(l.dedupKey || '').trim()).filter(Boolean));
    const now = new Date();
    const nowIso = now.toISOString();
    const dateMY = nowLocalInput().slice(0, 10);
    const timeMY = nowLocalInput().slice(11, 16);
    const lowAlerts = [];

    cleanIds.forEach((bqId) => {
      const dedupKey = `${refId}__${bqId}`;
      if (existingKeys.has(dedupKey)) return;
      const item = state.stockItems.find((s) => s.bqId === bqId);
      const meta = BQ_CLAIM_BY_ID[bqId];
      if (!item || !meta) return;
      item.qty = Math.max(0, (parseInt(item.qty, 10) || 0) - 1);
      item.updatedAt = nowIso;
      state.stockLogs.unshift({
        logId: `STK-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        dateMY,
        timeMY,
        bqId,
        label: meta.sheetName,
        type: 'auto_out',
        delta: -1,
        balanceAfter: item.qty,
        refNote: `${sourceLabel} · ${dmaLabel || refId}`,
        byUser: byUser || gpsProfile?.name || '-',
        dedupKey,
      });
      existingKeys.add(dedupKey);
      if (item.minQty > 0 && item.qty <= item.minQty) {
        lowAlerts.push(`${meta.sheetName} (${item.qty} unit)`);
      }
    });

    if (state.stockLogs.length > 150) {
      state.stockLogs = state.stockLogs.slice(0, 150);
    }
    if (isAdminMode && lowAlerts.length > 0) {
      showToast(`⚠️ Stok rendah: ${lowAlerts.join(', ')}`, 'info');
    }
    return lowAlerts;
  }

  function renderInventoryView() {
    if (!isAdminMode) return;
    state.stockItems = normalizeStockItems(state.stockItems);
    if (!Array.isArray(state.stockLogs)) state.stockLogs = [];

    const items = state.stockItems;
    const totalUnits = items.reduce((sum, s) => sum + (parseInt(s.qty, 10) || 0), 0);
    const outItems = items.filter((s) => s.qty === 0 && s.minQty > 0);
    const lowOnlyItems = items.filter((s) => s.qty > 0 && s.minQty > 0 && s.qty <= s.minQty);
    const alertItems = [...outItems, ...lowOnlyItems];

    const kpiEl = document.getElementById('stockKpiGrid');
    if (kpiEl) {
      kpiEl.innerHTML = `
        <div class="stock-kpi-card">
          <div class="stock-kpi-label">Komponen BQ</div>
          <div class="stock-kpi-val">${items.length}</div>
          <div class="stock-kpi-sub">Item rasmi LAP/01/008/2024</div>
        </div>
        <div class="stock-kpi-card">
          <div class="stock-kpi-label">Jumlah Unit Di Stor</div>
          <div class="stock-kpi-val" style="color: var(--primary);">${totalUnits}</div>
          <div class="stock-kpi-sub">Keseluruhan baki semasa</div>
        </div>
        <div class="stock-kpi-card ${lowOnlyItems.length > 0 ? 'is-warn' : ''}">
          <div class="stock-kpi-label">Stok Rendah</div>
          <div class="stock-kpi-val" style="color: ${lowOnlyItems.length > 0 ? '#b45309' : 'var(--text)'};">${lowOnlyItems.length}</div>
          <div class="stock-kpi-sub">Baki &le; had minimum</div>
        </div>
        <div class="stock-kpi-card ${outItems.length > 0 ? 'is-danger' : ''}">
          <div class="stock-kpi-label">Stok Habis (0 Unit)</div>
          <div class="stock-kpi-val" style="color: ${outItems.length > 0 ? '#dc2626' : 'var(--text)'};">${outItems.length}</div>
          <div class="stock-kpi-sub">Perlu tempahan segera</div>
        </div>
      `;
    }

    const alertEl = document.getElementById('stockAlertBanner');
    if (alertEl) {
      if (alertItems.length > 0) {
        const listStr = alertItems
          .map((s) => `<strong>${escapeHtml(BQ_CLAIM_BY_ID[s.bqId]?.sheetName || s.bqId)}</strong> (${s.qty}/${s.minQty})`)
          .join(' · ');
        alertEl.hidden = false;
        alertEl.innerHTML = `⚠️ <strong>${alertItems.length} komponen perlu perhatian / restock:</strong> ${listStr}. <span style="opacity:.85;">Amaran Telegram dihantar automatik apabila stok susut ke had minimum.</span>`;
      } else {
        alertEl.hidden = true;
      }
    }

    const filterSel = document.getElementById('stockStatusFilter');
    if (filterSel) filterSel.value = stockStatusFilterVal;

    const filtered = items.filter((s) => {
      const isAlert = s.minQty > 0 && s.qty <= s.minQty;
      if (stockStatusFilterVal === 'alert') return isAlert;
      if (stockStatusFilterVal === 'ok') return !isAlert;
      return true;
    });

    const tableEl = document.getElementById('stockTableWrap');
    if (tableEl) {
      if (!filtered.length) {
        tableEl.innerHTML = '<div class="empty-state"><p>Tiada komponen dalam tapisan ini.</p></div>';
      } else {
        tableEl.innerHTML = `
          <table class="data-table">
            <thead>
              <tr>
                <th>Bil. BQ</th>
                <th>Komponen Alat Ganti</th>
                <th style="text-align:center;">Baki Semasa</th>
                <th style="text-align:center;">Had Min.</th>
                <th>Status</th>
                <th>Kemaskini Terakhir</th>
                <th class="no-print">Tindakan Pantas</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.map((s) => {
                const meta = BQ_CLAIM_BY_ID[s.bqId] || { bqCode: '-', sheetName: s.bqId, label: s.bqId };
                let statusHtml = '<span class="stock-status-ok">● Mencukupi</span>';
                if (s.minQty > 0 && s.qty === 0) {
                  statusHtml = '<span class="stock-status-out">🚨 Habis (0)</span>';
                } else if (s.minQty > 0 && s.qty <= s.minQty) {
                  statusHtml = '<span class="stock-status-low">⚠️ Stok Rendah</span>';
                }
                const updText = s.updatedAt ? formatDateTime(s.updatedAt) : '—';
                return `
                  <tr>
                    <td><strong>${escapeHtml(meta.bqCode)}</strong></td>
                    <td>
                      <div style="font-weight:700;color:var(--text);">${escapeHtml(meta.sheetName)}</div>
                      <div style="font-size:11.5px;color:var(--text-subtle);">${escapeHtml(meta.label)}</div>
                    </td>
                    <td style="text-align:center;font-size:16px;font-weight:800;color:${s.qty === 0 && s.minQty > 0 ? '#dc2626' : (s.minQty > 0 && s.qty <= s.minQty ? '#b45309' : 'var(--text)')};">${s.qty}</td>
                    <td style="text-align:center;color:var(--text-muted);font-weight:600;">${s.minQty}</td>
                    <td>${statusHtml}</td>
                    <td style="font-size:12px;color:var(--text-muted);">${escapeHtml(updText)}</td>
                    <td class="no-print">
                      <div class="stock-quick-btns">
                        <button class="btn btn-xs btn-primary" type="button" data-stock-quick-in="${escapeHtml(s.bqId)}">+ Masuk</button>
                        <button class="btn btn-xs btn-secondary" type="button" data-stock-quick-out="${escapeHtml(s.bqId)}">− Keluar</button>
                        <button class="btn btn-xs btn-ghost" type="button" data-stock-quick-set="${escapeHtml(s.bqId)}" title="Tetap Baki &amp; Had Minimum">⚙</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        `;
      }
    }

    const logsEl = document.getElementById('stockLogsTableWrap');
    if (logsEl) {
      const recentLogs = (state.stockLogs || []).slice(0, 30);
      if (!recentLogs.length) {
        logsEl.innerHTML = '<div class="empty-state"><p>Belum ada rekod pergerakan stok. Stok akan ditolak automatik apabila Tuntutan Claim atau Pembaikan disimpan, atau apabila anda tambah stok masuk.</p></div>';
      } else {
        const typeLabels = {
          in: 'Stok Masuk',
          out: 'Keluar Manual',
          auto_out: 'Auto-Tolak',
          set: 'Pelarasan / Audit',
        };
        logsEl.innerHTML = `
          <table class="data-table">
            <thead>
              <tr>
                <th>Tarikh &amp; Masa</th>
                <th>Komponen</th>
                <th>Jenis</th>
                <th style="text-align:center;">Perubahan</th>
                <th style="text-align:center;">Baki Selepas</th>
                <th>Rujukan / DMA</th>
                <th>Oleh</th>
              </tr>
            </thead>
            <tbody>
              ${recentLogs.map((l) => {
                const delta = parseInt(l.delta, 10) || 0;
                const deltaStr = delta > 0 ? `+${delta}` : String(delta);
                const deltaCls = delta > 0 ? 'stock-delta-in' : (delta < 0 ? 'stock-delta-out' : '');
                const compName = l.label || BQ_CLAIM_BY_ID[l.bqId]?.sheetName || l.bqId || '-';
                return `
                  <tr>
                    <td style="white-space:nowrap;font-size:12px;">${escapeHtml(`${l.dateMY || ''} ${l.timeMY || ''}`.trim() || '—')}</td>
                    <td><strong>${escapeHtml(compName)}</strong></td>
                    <td><span class="chip">${escapeHtml(typeLabels[l.type] || l.type || '-')}</span></td>
                    <td style="text-align:center;" class="${deltaCls}">${escapeHtml(deltaStr)}</td>
                    <td style="text-align:center;font-weight:700;">${escapeHtml(String(l.balanceAfter ?? '-'))}</td>
                    <td style="font-size:12.5px;">${escapeHtml(l.refNote || '-')}</td>
                    <td style="font-size:12px;color:var(--text-muted);">${escapeHtml(l.byUser || '-')}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        `;
      }
    }
  }

  function updateStockModalPreview() {
    const bqId = document.getElementById('stBqId')?.value || BQ_CLAIM_ITEMS[0].id;
    const mode = document.getElementById('stActionType')?.value || 'in';
    const qtyInput = Math.max(0, parseInt(document.getElementById('stQty')?.value || '0', 10) || 0);
    const minInput = Math.max(0, parseInt(document.getElementById('stMinQty')?.value || '0', 10) || 0);
    const item = getStockItemObj(bqId) || { qty: 0, minQty: 5 };
    const qtyLabel = document.getElementById('stQtyLabel');
    if (qtyLabel) {
      if (mode === 'in') qtyLabel.innerHTML = 'Kuantiti Masuk (Unit) <span class="req">*</span>';
      else if (mode === 'out') qtyLabel.innerHTML = 'Kuantiti Dikeluarkan (Unit) <span class="req">*</span>';
      else qtyLabel.innerHTML = 'Baki Semasa Baharu (Unit) <span class="req">*</span>';
    }
    let nextQty = item.qty;
    if (mode === 'in') nextQty = item.qty + qtyInput;
    else if (mode === 'out') nextQty = Math.max(0, item.qty - qtyInput);
    else nextQty = qtyInput;

    const prevEl = document.getElementById('stCurrentPreview');
    if (prevEl) {
      const warnTag = (minInput > 0 && nextQty <= minInput)
        ? ' · <strong style="color:#dc2626;">⚠️ Bawah / Sama Had Min. (Amaran Telegram)</strong>'
        : ' · <strong style="color:#047857;">✓ Mencukupi</strong>';
      prevEl.innerHTML = `Baki semasa: <strong>${item.qty} unit</strong> → Baki selepas simpan: <strong>${nextQty} unit</strong> (Had min: ${minInput})${warnTag}`;
    }
  }

  function openStockAdjustModal(presetBqId = '', presetMode = 'in') {
    if (!isAdminMode) {
      showToast('Akses pengurusan stok hanya dibenarkan untuk Mod Admin.', 'error');
      return;
    }
    const sel = document.getElementById('stBqId');
    if (sel) {
      sel.innerHTML = BQ_CLAIM_ITEMS.map((bq) => {
        const cur = getStockItemObj(bq.id);
        return `<option value="${escapeHtml(bq.id)}">${escapeHtml(bq.bqCode)} — ${escapeHtml(bq.sheetName)} (Baki: ${cur ? cur.qty : 0})</option>`;
      }).join('');
      if (presetBqId && BQ_CLAIM_BY_ID[presetBqId]) sel.value = presetBqId;
    }
    const chosenId = sel?.value || BQ_CLAIM_ITEMS[0].id;
    const curItem = getStockItemObj(chosenId) || { qty: 0, minQty: 5 };
    const modeEl = document.getElementById('stActionType');
    const qtyEl = document.getElementById('stQty');
    const minEl = document.getElementById('stMinQty');
    const refEl = document.getElementById('stRefNote');
    if (modeEl) modeEl.value = presetMode || 'in';
    if (qtyEl) qtyEl.value = presetMode === 'set' ? String(curItem.qty) : '1';
    if (minEl) minEl.value = String(curItem.minQty);
    if (refEl) refEl.value = '';
    updateStockModalPreview();
    showModal('stockAdjustModal');
  }

  function handleStockAdjustSubmit(e) {
    e.preventDefault();
    if (!isAdminMode) return;
    const bqId = document.getElementById('stBqId')?.value || '';
    const mode = document.getElementById('stActionType')?.value || 'in';
    const qtyVal = Math.max(0, parseInt(document.getElementById('stQty')?.value || '0', 10) || 0);
    const minVal = Math.max(0, parseInt(document.getElementById('stMinQty')?.value || '0', 10) || 0);
    const refNote = (document.getElementById('stRefNote')?.value || '').trim();
    const meta = BQ_CLAIM_BY_ID[bqId];
    const item = getStockItemObj(bqId);
    if (!meta || !item) {
      showToast('Sila pilih komponen alat ganti yang sah.', 'error');
      return;
    }
    if ((mode === 'in' || mode === 'out') && qtyVal <= 0) {
      showToast('Kuantiti mesti sekurang-kurangnya 1 unit.', 'error');
      document.getElementById('stQty')?.focus();
      return;
    }

    const oldQty = item.qty;
    let newQty = oldQty;
    if (mode === 'in') newQty = oldQty + qtyVal;
    else if (mode === 'out') newQty = Math.max(0, oldQty - qtyVal);
    else newQty = qtyVal;

    const delta = newQty - oldQty;
    const nowIso = new Date().toISOString();
    item.qty = newQty;
    item.minQty = minVal;
    item.updatedAt = nowIso;

    if (!Array.isArray(state.stockLogs)) state.stockLogs = [];
    const byUser = gpsProfile?.name || 'Admin';
    const defaultNote = mode === 'in' ? 'Stok Masuk (Stor)' : (mode === 'out' ? 'Pengeluaran Manual' : 'Pelarasan Baki / Had Min.');
    state.stockLogs.unshift({
      logId: `STK-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      dateMY: nowLocalInput().slice(0, 10),
      timeMY: nowLocalInput().slice(11, 16),
      bqId,
      label: meta.sheetName,
      type: mode,
      delta,
      balanceAfter: newQty,
      refNote: refNote || defaultNote,
      byUser,
      dedupKey: '',
    });
    if (state.stockLogs.length > 150) state.stockLogs = state.stockLogs.slice(0, 150);

    saveState();
    hideModal('stockAdjustModal');
    renderAll();

    autoPushSheet({
      action: 'adjustStock',
      bqId,
      mode,
      qty: qtyVal,
      minQty: minVal,
      refNote: refNote || defaultNote,
      byUser,
    }, { confirmToast: true });

    showToast(`✓ Stok ${meta.sheetName} dikemaskini: ${oldQty} → ${newQty} unit.`, 'success');
  }

  function exportStockCsv() {
    if (!isAdminMode) return;
    const items = normalizeStockItems(state.stockItems);
    const header = ['Bil. BQ', 'ID Komponen', 'Komponen Alat Ganti', 'Baki Semasa', 'Had Minimum', 'Status', 'Kemaskini Terakhir'];
    const rows = items.map((s) => {
      const meta = BQ_CLAIM_BY_ID[s.bqId] || { bqCode: '-', sheetName: s.bqId };
      const status = (s.minQty > 0 && s.qty === 0) ? 'Habis (0)' : ((s.minQty > 0 && s.qty <= s.minQty) ? 'Stok Rendah' : 'Mencukupi');
      return [meta.bqCode, s.bqId, meta.sheetName, s.qty, s.minQty, status, s.updatedAt || ''];
    });
    const csv = '\uFEFF' + [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
    downloadFile(csv, `stok_alat_ganti_bq_${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8;');
    showToast('Fail CSV stok alat ganti dimuat turun.', 'success');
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
    document.getElementById('btnQuickClaimTop')?.addEventListener('click', () => openClaimModal());
    document.getElementById('btnNewClaimEntry')?.addEventListener('click', () => openClaimModal());
    ['btnAddLoggerTop', 'btnAddLoggerLoc'].forEach((id) => {
      document.getElementById(id)?.addEventListener('click', () => openLoggerModal());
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
    document.getElementById('adminChangePinForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!isAdminMode) {
        showToast('Hanya Admin disahkan boleh menukar PIN.', 'error');
        return;
      }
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
      if (sheetConfig.url) {
        sheetPost({ action: 'saveAdminPin', adminPin: newPin }, true, true).catch(() => {});
      }
      e.target.reset();
      showToast('✓ PIN Pengesahan Admin berjaya dikemaskini!', 'success');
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
          state = { isDemo: false, lastSaved: new Date().toISOString(), loggers: [], claimEntries: state.claimEntries || [] };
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
    document.getElementById('btnSwitchProfileFromRole')?.addEventListener('click', () => {
      hideModal('adminRoleModal');
      openTechProfileModal();
    });
    document.getElementById('btnSwitchProfileFromAdmin')?.addEventListener('click', () => {
      hideModal('adminRoleModal');
      openTechProfileModal();
    });
    document.getElementById('btnDeleteAllLoggers')?.addEventListener('click', () => {
      if (!isAdminMode) {
        showToast('Tindakan ini hanya dibenarkan untuk Admin (HARIZUL / SYAZWAN).', 'error');
        return;
      }
      if (state.loggers.length === 0) {
        showToast('Tiada rekod data logger untuk dipadam.', 'info');
        return;
      }
      const totalLoggers = state.loggers.length;
      const totalRecords = getAllFaultRecords().length;
      openConfirm(
        'Padam Semua Maklumat Data Logger?',
        `AMARAN: Kesemua ${totalLoggers} data logger dan ${totalRecords} rekod pengambilan/kerosakan akan dipadam daripada aplikasi dan Google Sheets. (Senarai 803 rujukan DMA GIS kekal selamat). Tindakan ini tidak boleh diundur!`,
        async () => {
          state = { isDemo: false, lastSaved: new Date().toISOString(), loggers: [], claimEntries: state.claimEntries || [] };
          selectedPinId = null;
          selectedStaffId = null;
          pendingSyncQueue = pendingSyncQueue.filter((q) => q.action === 'updateLiveGps' || q.action === 'stopLiveGps');
          savePendingQueue();
          saveState();
          renderAll();
          if (sheetConfig.url) {
            const ok = await sheetPost({ action: 'syncAll', loggers: [] }, false);
            if (ok) showToast('Semua maklumat data logger berjaya dipadam daripada aplikasi & Google Sheets.', 'success');
          } else {
            showToast('Semua maklumat data logger berjaya dipadam.', 'success');
          }
        }
      );
    });
    document.getElementById('btnViewCards').addEventListener('click', () => { loggerViewMode = 'cards'; renderLoggers(); });
    document.getElementById('btnViewTable').addEventListener('click', () => { loggerViewMode = 'table'; renderLoggers(); });
    document.getElementById('btnMapLive')?.addEventListener('click', () => { mapViewMode = 'live'; leafletFittedOnce = false; renderLocations(); });
    document.getElementById('btnMapGoogle')?.addEventListener('click', () => { mapViewMode = 'google'; renderLocations(); });
    document.getElementById('btnMapPlot')?.addEventListener('click', () => { mapViewMode = 'plot'; renderLocations(); });

    // Live GPS & Offline Queue Controls
    document.getElementById('gpsStaffName')?.addEventListener('input', (e) => {
      gpsProfile.name = e.target.value.trim();
      saveGpsProfile();
    });
    document.getElementById('gpsStaffZone')?.addEventListener('change', (e) => {
      gpsProfile.zone = e.target.value;
      saveGpsProfile();
      if (gpsActive) sendLiveGpsPing(true);
    });
    document.getElementById('gpsTargetDma')?.addEventListener('change', (e) => {
      gpsProfile.targetDma = e.target.value;
      saveGpsProfile();
      if (gpsActive) sendLiveGpsPing(true);
    });
    document.getElementById('gpsWorkStatus')?.addEventListener('change', (e) => {
      gpsProfile.workStatus = e.target.value;
      saveGpsProfile();
      if (gpsActive) sendLiveGpsPing(true);
    });
    document.getElementById('gpsAutoStartCheck')?.addEventListener('change', (e) => {
      gpsProfile.autoStart = e.target.checked;
      saveGpsProfile();
      updateLiveGpsGlobalBar();
      if (gpsProfile.autoStart && getMyWorkSchedule().active && !gpsActive && gpsProfile.name) {
        startLiveGps(false);
      }
    });
    document.getElementById('btnStartLiveGps')?.addEventListener('click', () => startLiveGps(false));
    document.getElementById('btnStopLiveGps')?.addEventListener('click', () => stopLiveGps('offline', false));
    document.getElementById('btnStopLiveFromBar')?.addEventListener('click', () => stopLiveGps('offline', false));
    document.getElementById('btnOpenLiveMapFromBar')?.addEventListener('click', () => {
      mapViewMode = 'live';
      switchView('locations');
    });
    document.getElementById('btnForceGpsPing')?.addEventListener('click', async () => {
      await sendLiveGpsPing(true);
      showToast('Lokasi GPS semasa dikemaskini ke Google Sheets.', 'success');
    });
    document.getElementById('btnRefreshLiveGps')?.addEventListener('click', () => fetchLiveGps(false));
    document.getElementById('gpsZoneFilter')?.addEventListener('change', (e) => {
      gpsZoneFilterVal = e.target.value || 'all';
      leafletFittedOnce = false;
      renderLocations();
    });
    document.getElementById('btnLoadGpsHistory')?.addEventListener('click', fetchGpsHistory);
    document.getElementById('btnClearGpsHistory')?.addEventListener('click', () => {
      gpsHistoryRoute = [];
      const clearBtn = document.getElementById('btnClearGpsHistory');
      if (clearBtn) clearBtn.hidden = true;
      const metaEl = document.getElementById('gpsHistoryMeta');
      if (metaEl) metaEl.textContent = 'Paparan laluan ditutup. Data sejarah dipadam automatik selepas 5 hari bekerja.';
      renderLocations();
    });
    document.getElementById('btnSaveGpsHolidays')?.addEventListener('click', async () => {
      if (!isAdminMode) return;
      const raw = document.getElementById('gpsHolidaysInput')?.value || '';
      const parsed = raw.split(/[\s,;]+/).map((s) => s.trim()).filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s));
      saveGpsHolidaysLocal(parsed);
      if (sheetConfig.url) {
        const ok = await sheetPost({ action: 'saveGpsSettings', holidays: gpsHolidays }, false);
        if (ok) showToast(`Senarai cuti umum disimpan (${gpsHolidays.length} tarikh).`, 'success');
      } else {
        showToast(`Senarai cuti umum disimpan tempatan (${gpsHolidays.length} tarikh).`, 'success');
      }
      renderLiveGpsPanel();
    });
    document.getElementById('btnCleanupGpsNow')?.addEventListener('click', async () => {
      if (!isAdminMode) return;
      if (!sheetConfig.url) {
        showToast('Sambungan Google Sheets diperlukan.', 'error');
        return;
      }
      try {
        const res = await fetch(sheetConfig.url, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: 'cleanupGpsNow', token: sheetConfig.token || '' }),
        });
        const data = await res.json();
        if (data && data.ok && data.result) {
          showToast(`Pembersihan selesai! ${data.result.deletedHistory} sejarah & ${data.result.deletedLive} sesi > 5 hari bekerja dipadam (tarikh potong: ${data.result.cutoffDate}).`, 'success');
          fetchLiveGps(true);
        } else {
          throw new Error(data?.error || 'Sila kemaskini kod google-apps-script.gs v46 dahulu.');
        }
      } catch (err) {
        showToast(`Gagal bersih data: ${err.message}`, 'error');
      }
    });
    document.getElementById('btnGeofenceQuickRecord')?.addEventListener('click', () => {
      if (!gpsNearbyDma?.logger) return;
      const targetLogger = gpsNearbyDma.isGisOnly
        ? ensureLoggerFromGisDma(gpsNearbyDma.logger.id)
        : gpsNearbyDma.logger;
      openFaultModal(targetLogger.id, null, 0);
      if (gpsLastCoords) {
        document.getElementById('fRetrievalLat').value = gpsLastCoords.lat.toFixed(6);
        document.getElementById('fRetrievalLng').value = gpsLastCoords.lng.toFixed(6);
        updateRetrievalMapPreview();
      }
    });
    document.getElementById('chkShowGisDma')?.addEventListener('change', (e) => {
      showGisDmaLayer = e.target.checked;
      renderLocations();
    });
    const jumpToGisDma = () => {
      const raw = document.getElementById('gisDmaJumpInput')?.value || '';
      const code = normalizeDmaCode(raw);
      if (!code) return;
      const reg = state.loggers.find((l) => normalizeDmaCode(l.id) === code);
      const gis = lookupGisDma(code);
      if (!reg && !gis) {
        showToast(`Kod DMA "${raw.trim()}" tidak ditemui dalam senarai GIS.`, 'error');
        return;
      }
      mapViewMode = 'live';
      selectedStaffId = null;
      if (reg && reg.location.lat && reg.location.lng) {
        selectedPinId = reg.id;
        selectedGisDmaId = null;
        renderLocations();
        if (leafletMap) leafletMap.setView([parseFloat(reg.location.lat), parseFloat(reg.location.lng)], 17);
      } else if (gis && gis.lat && gis.lng) {
        selectedPinId = null;
        selectedGisDmaId = gis.id;
        showGisDmaLayer = true;
        const chk = document.getElementById('chkShowGisDma');
        if (chk) chk.checked = true;
        renderLocations();
        if (leafletMap) leafletMap.setView([parseFloat(gis.lat), parseFloat(gis.lng)], 17);
      } else {
        showToast(`Kod DMA "${code}" dijumpai tetapi tiada koordinat GPS dalam GIS.`, 'info');
      }
    };
    document.getElementById('btnGisDmaJump')?.addEventListener('click', jumpToGisDma);
    document.getElementById('gisDmaJumpInput')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); jumpToGisDma(); }
    });
    // Auto-isi koordinat GPS apabila juruteknik menaip/memilih DMA ID pada Borang Tambah Logger & Pengambilan
    const autoFillLoggerGisCoords = () => {
      const val = document.getElementById('lId')?.value || '';
      const hit = lookupGisDma(val);
      if (!hit || !hit.lat || !hit.lng) return;
      const latEl = document.getElementById('lLat');
      const lngEl = document.getElementById('lLng');
      if (latEl && lngEl && (latEl.value !== hit.lat || lngEl.value !== hit.lng)) {
        latEl.value = hit.lat;
        lngEl.value = hit.lng;
        const stEl = document.getElementById('lGisCoordStatus');
        if (stEl) stEl.textContent = `✓ Lokasi peta ${hit.id} sedia dikemaskini secara automatik.`;
      }
    };
    document.getElementById('lId')?.addEventListener('change', autoFillLoggerGisCoords);
    document.getElementById('fDmaId')?.addEventListener('change', () => {
      const val = document.getElementById('fDmaId')?.value || '';
      const hit = lookupGisDma(val);
      if (!hit || !hit.lat || !hit.lng) return;
      document.getElementById('fRetrievalLat').value = hit.lat;
      document.getElementById('fRetrievalLng').value = hit.lng;
      updateRetrievalMapPreview();
      showToast(`✓ Koordinat GIS auto-diisi untuk ${hit.id}`, 'success');
    });
    document.getElementById('btnRetryQueueNow')?.addEventListener('click', () => flushPendingQueue(false));
    document.getElementById('btnTechProfileSidebar')?.addEventListener('click', () => openTechProfileModal());
    document.getElementById('btnTechProfileTop')?.addEventListener('click', () => openTechProfileModal());
    document.getElementById('techProfileForm')?.addEventListener('submit', handleTechProfileSubmit);
    document.getElementById('tpName')?.addEventListener('input', updateTechProfileAdminPinVisibility);
    document.getElementById('tpSavedProfileSelect')?.addEventListener('change', (e) => {
      const key = e.target.value;
      const nameEl = document.getElementById('tpName');
      const codeEl = document.getElementById('tpStaffCode');
      const zoneEl = document.getElementById('tpZone');
      if (!key) {
        if (nameEl) { nameEl.value = ''; nameEl.focus(); }
        if (codeEl) codeEl.value = '';
        updateTechProfileAdminPinVisibility();
        return;
      }
      const found = savedProfiles.find((p) => p.name.toUpperCase() === key);
      if (found) {
        if (nameEl) nameEl.value = found.name;
        if (codeEl) codeEl.value = found.staffCode || '';
        if (zoneEl && found.zone) zoneEl.value = found.zone;
      }
      updateTechProfileAdminPinVisibility();
    });
    document.getElementById('btnTechProfileLater')?.addEventListener('click', () => {
      hideModal('techProfileModal');
    });

    // HARIZUL-Only Notification Controls
    document.getElementById('btnHarizulNotif')?.addEventListener('click', () => {
      if (!isHarizulProfile()) return;
      renderHarizulNotifUi();
      showModal('harizulNotifModal');
    });
    document.getElementById('btnEnableBrowserNotif')?.addEventListener('click', requestHarizulNotifPermission);
    document.getElementById('btnHarizulCheckNow')?.addEventListener('click', async () => {
      if (!isHarizulProfile()) return;
      await sheetPull(true);
      renderHarizulNotifUi();
      showToast('Semakan rekod pengambilan selesai.', 'success');
    });
    document.getElementById('btnHarizulTestNotif')?.addEventListener('click', () => {
      if (!isHarizulProfile()) return;
      if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
        requestHarizulNotifPermission();
      }
      playHarizulChime();
      sendHarizulOsNotification('Ujian Notifikasi — LoggerTrack MY', 'Notifikasi pengambilan data logger untuk HARIZUL berfungsi dengan baik!', '');
      showToast('🔔 Ujian notifikasi dihantar kepada HARIZUL!', 'success');
    });
    document.getElementById('btnHarizulMarkRead')?.addEventListener('click', () => {
      harizulNotifs.forEach((n) => { n.unread = false; });
      saveHarizulNotifs();
      const banner = document.getElementById('harizulAlertBanner');
      if (banner) banner.hidden = true;
      renderHarizulNotifUi();
    });
    document.getElementById('btnHarizulAlertView')?.addEventListener('click', () => {
      const banner = document.getElementById('harizulAlertBanner');
      if (banner) banner.hidden = true;
      if (latestHarizulAlertLoggerId) openLoggerDetail(latestHarizulAlertLoggerId);
    });
    document.getElementById('btnHarizulAlertDismiss')?.addEventListener('click', () => {
      const banner = document.getElementById('harizulAlertBanner');
      if (banner) banner.hidden = true;
    });

    // Modal tabs & controls
    document.querySelectorAll('.modal-tab').forEach((tab, idx) => {
      tab.addEventListener('click', () => setFaultModalTab(idx));
    });
    document.getElementById('btnPrevTab').addEventListener('click', () => setFaultModalTab(currentTabIndex - 1));
    document.getElementById('btnNextTab').addEventListener('click', () => setFaultModalTab(currentTabIndex + 1));

    // Unified Searchable DMA Combobox — Borang Pengambilan
    bindDmaCombobox({
      inputId: 'fLoggerComboInput',
      toggleId: 'fLoggerComboToggle',
      menuId: 'fLoggerComboMenu',
      includeRegistered: true,
      onPick: (val) => {
        document.getElementById('fLoggerId').value = val;
        openFaultModal(val, null, currentTabIndex);
      },
    });
    document.getElementById('fLoggerComboInput')?.addEventListener('change', (e) => {
      const val = normalizeDmaCode(e.target.value);
      if (!val) return;
      document.getElementById('fLoggerId').value = val;
      if (state.loggers.some((l) => normalizeDmaCode(l.id) === val) || lookupGisDma(val)) {
        openFaultModal(val, null, currentTabIndex);
      } else {
        updateFaultLoggerLocationPreview(true);
        updateRetrievalMapPreview();
      }
    });

    // Unified Searchable DMA Combobox — Borang Tambah Logger
    const applyGisToLoggerForm = (val) => {
      const hit = lookupGisDma(val);
      if (!hit) return;
      const idEl = document.getElementById('lId');
      const latEl = document.getElementById('lLat');
      const lngEl = document.getElementById('lLng');
      const serEl = document.getElementById('lSerial');
      const locEl = document.getElementById('lLocationName');
      const notesEl = document.getElementById('lAccessNotes');
      if (idEl) idEl.value = hit.id;
      if (latEl && hit.lat) latEl.value = hit.lat;
      if (lngEl && hit.lng) lngEl.value = hit.lng;
      if (locEl && hit.wilayah && Array.from(locEl.options).some((o) => o.value === hit.wilayah)) {
        locEl.value = hit.wilayah;
      }
      const stEl = document.getElementById('lGisCoordStatus');
      if (stEl) {
        const siteDesc = hit.name ? `${hit.id} — ${hit.name}` : hit.id;
        stEl.textContent = (hit.lat && hit.lng)
          ? `✓ ${siteDesc}${hit.wilayah ? ` (${hit.wilayah})` : ''} · Lokasi peta auto-dipadankan.`
          : `✓ ${siteDesc} (tiada koordinat GPS dalam GIS).`;
      }
      if (serEl && !serEl.value && hit.serial) serEl.value = hit.serial;
      if (notesEl && !notesEl.value) {
        const parts = [];
        if (hit.name) parts.push(`Tapak: ${hit.name}`);
        if (hit.make) parts.push(`Meter: ${hit.make}`);
        if (hit.pipe) parts.push(`Paip: ${hit.pipe}`);
        if (hit.mdiam) parts.push(`Diam. Meter: ${hit.mdiam}`);
        notesEl.value = parts.join(' · ');
      }
      showToast(`✓ ${hit.id}${hit.name ? ` (${hit.name})` : ''} auto-dipadankan.`, 'success');
    };
    bindDmaCombobox({
      inputId: 'lId',
      toggleId: 'lIdComboToggle',
      menuId: 'lIdComboMenu',
      includeRegistered: false,
      onPick: applyGisToLoggerForm,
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
      if ((e.target.value === 'selesai' || e.target.value === 'selesai_pantau' || e.target.value === 'pantau') && !document.getElementById('fRepairDate').value) {
        document.getElementById('fRepairDate').value = nowLocalInput();
      }
      updateRepairDurationPreview();
    });
    document.getElementById('fPostVerified').addEventListener('change', (e) => {
      if ((e.target.value === 'normal' || e.target.value === 'pantau') && !document.getElementById('fRepairDate').value) {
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
    document.getElementById('btnGetLoggerGps')?.addEventListener('click', (e) => captureGps('lLat', 'lLng', e.currentTarget));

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

    // Spare-Parts Inventory (Stok Alat Ganti — Admin Only)
    document.getElementById('btnOpenStockModal')?.addEventListener('click', () => {
      openStockAdjustModal('', 'in');
    });
    document.getElementById('btnExportStockCsv')?.addEventListener('click', exportStockCsv);
    document.getElementById('stockStatusFilter')?.addEventListener('change', (e) => {
      stockStatusFilterVal = e.target.value || 'all';
      renderInventoryView();
    });
    document.getElementById('stockTableWrap')?.addEventListener('click', (e) => {
      const btnIn = e.target.closest('[data-stock-quick-in]');
      if (btnIn) {
        openStockAdjustModal(btnIn.dataset.stockQuickIn, 'in');
        return;
      }
      const btnOut = e.target.closest('[data-stock-quick-out]');
      if (btnOut) {
        openStockAdjustModal(btnOut.dataset.stockQuickOut, 'out');
        return;
      }
      const btnSet = e.target.closest('[data-stock-quick-set]');
      if (btnSet) {
        openStockAdjustModal(btnSet.dataset.stockQuickSet, 'set');
      }
    });
    document.getElementById('stBqId')?.addEventListener('change', () => {
      const item = getStockItemObj(document.getElementById('stBqId').value);
      const minEl = document.getElementById('stMinQty');
      const qtyEl = document.getElementById('stQty');
      const mode = document.getElementById('stActionType')?.value || 'in';
      if (item && minEl) minEl.value = String(item.minQty);
      if (item && qtyEl && mode === 'set') qtyEl.value = String(item.qty);
      updateStockModalPreview();
    });
    document.getElementById('stActionType')?.addEventListener('change', () => {
      const item = getStockItemObj(document.getElementById('stBqId')?.value || '');
      const qtyEl = document.getElementById('stQty');
      const mode = document.getElementById('stActionType').value;
      if (qtyEl) qtyEl.value = mode === 'set' ? String(item ? item.qty : 0) : '1';
      updateStockModalPreview();
    });
    ['stQty', 'stMinQty'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', updateStockModalPreview);
      document.getElementById(id)?.addEventListener('change', updateStockModalPreview);
    });
    document.getElementById('stockAdjustForm')?.addEventListener('submit', handleStockAdjustSubmit);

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
      sheetConfig.disconnected = false;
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
          sheetConfig = { url: '', token: '', autoSync: true, lastSync: '', sheetName: '', disconnected: true };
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
    document.getElementById('claimWilayahFilter')?.addEventListener('change', (e) => {
      claimWilayahFilterVal = e.target.value || 'all';
      renderReports();
    });
    document.getElementById('btnDownloadClaimXlsx')?.addEventListener('click', () => {
      exportClaimWorkbookXlsx({
        monthKey: reportMonthFilter,
        wilayahFilter: claimWilayahFilterVal,
        interimText: (document.getElementById('claimInterimInput')?.value || '').trim(),
        triggerBtnId: 'btnDownloadClaimXlsx',
      });
    });
    document.getElementById('inputReportClaimExistingXlsx')?.addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (f) {
        autoFillExistingClaimWorkbookXlsx(f, {
          monthKey: reportMonthFilter,
          wilayahFilter: claimWilayahFilterVal,
          interimText: (document.getElementById('claimInterimInput')?.value || '').trim(),
        });
      }
      e.target.value = '';
    });

    // Dedicated Tuntutan Claim View & Form Controls
    document.getElementById('claimViewMonthFilter')?.addEventListener('change', (e) => {
      claimViewMonthFilterVal = e.target.value || 'all';
      renderClaimsView();
    });
    document.getElementById('claimViewWilayahFilter')?.addEventListener('change', (e) => {
      claimViewWilayahFilterVal = e.target.value || 'all';
      renderClaimsView();
    });
    document.getElementById('claimSearchInput')?.addEventListener('input', renderClaimsView);
    document.getElementById('chkClaimAutoDownload')?.addEventListener('change', (e) => {
      setClaimAutoDownloadEnabled(e.target.checked);
      showToast(
        e.target.checked
          ? '✓ Auto-muat turun bulanan diaktifkan untuk Admin.'
          : 'Auto-muat turun bulanan dimatikan (sepanduk peringatan kekal aktif).',
        'success'
      );
    });
    document.getElementById('btnClaimReminderDownload')?.addEventListener('click', () => {
      if (!pendingReminderMonthKey) return;
      exportClaimWorkbookXlsx({
        monthKey: pendingReminderMonthKey,
        wilayahFilter: 'all',
        interimText: (document.getElementById('claimViewInterimInput')?.value || document.getElementById('claimInterimInput')?.value || '').trim(),
        triggerBtnId: 'btnClaimReminderDownload',
      });
    });
    document.getElementById('btnClaimReminderMarkDone')?.addEventListener('click', () => {
      if (!pendingReminderMonthKey) return;
      const label = formatMonthKey(pendingReminderMonthKey);
      markClaimMonthDownloaded(pendingReminderMonthKey);
      showToast(`✓ Tuntutan ${label} ditandakan telah dihantar.`, 'success');
    });
    document.getElementById('btnClaimReminderDismiss')?.addEventListener('click', () => {
      const b = document.getElementById('claimMonthlyReminderBanner');
      if (b) b.hidden = true;
    });
    document.getElementById('btnDeleteAllClaims')?.addEventListener('click', () => {
      if (!isAdminMode) {
        showToast('Tindakan ini hanya dibenarkan untuk Mod Admin (HARIZUL / SYAZWAN).', 'error');
        return;
      }
      const allClaims = getAllClaimEntries({ monthKey: 'all', wilayahFilter: 'all' });
      if (allClaims.length === 0 && !(state.claimEntries || []).length) {
        showToast('Tiada rekod tuntutan claim untuk dipadam.', 'info');
        return;
      }
      openConfirm(
        'Padam Semua Maklumat Tuntutan Claim?',
        `AMARAN: Kesemua ${allClaims.length} item tuntutan claim (termasuk gambar claim) akan dipadam daripada aplikasi dan Google Sheets (BorangClaim, TuntutanClaim & FotoClaimData). Rekod Data Logger & pengambilan kekal selamat. Tindakan ini tidak boleh diundur!`,
        async () => {
          // Padam semua foto claim dalam IndexedDB & cache
          (state.claimEntries || []).forEach((ce) => {
            if (ce && ce.id) {
              idbDeletePhoto(`claim:${ce.id}:before`);
              idbDeletePhoto(`claim:${ce.id}:after`);
            }
          });
          state.claimEntries = [];
          (state.loggers || []).forEach((l) => {
            (l.records || []).forEach((r) => {
              if (r) {
                r.claimItems = [];
                r.claimZoneName = '';
                r.beforePhotoDriveId = '';
                r.afterPhotoDriveId = '';
              }
            });
          });
          recentlySavedClaims.clear();
          pendingSyncQueue = pendingSyncQueue.filter((q) => q.action !== 'upsertClaimEntry' && q.action !== 'deleteClaimEntry');
          savePendingQueue();
          saveState();
          renderAll();
          checkMonthlyClaimReminder(false);
          if (sheetConfig.url) {
            const ok = await sheetPost({ action: 'deleteAllClaims' }, false);
            if (ok) showToast('✓ Semua maklumat tuntutan claim berjaya dipadam daripada aplikasi & Google Sheets.', 'success');
          } else {
            showToast('✓ Semua maklumat tuntutan claim berjaya dipadam.', 'success');
          }
        }
      );
    });
    document.getElementById('btnClaimAutofillDownload')?.addEventListener('click', () => {
      exportClaimWorkbookXlsx({
        monthKey: claimViewMonthFilterVal,
        wilayahFilter: claimViewWilayahFilterVal,
        interimText: (document.getElementById('claimViewInterimInput')?.value || '').trim(),
        triggerBtnId: 'btnClaimAutofillDownload',
      });
    });
    document.getElementById('inputClaimExistingXlsx')?.addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (f) {
        autoFillExistingClaimWorkbookXlsx(f, {
          monthKey: claimViewMonthFilterVal,
          wilayahFilter: claimViewWilayahFilterVal,
          interimText: (document.getElementById('claimViewInterimInput')?.value || '').trim(),
        });
      }
      e.target.value = '';
    });
    document.getElementById('claimForm')?.addEventListener('submit', handleClaimSubmit);
    document.getElementById('cBeforePhotoInput')?.addEventListener('change', (e) => {
      pendingPhotos.claimBeforePhotos = [];
      handlePhotoInput(e.target, 'claimBeforePhotos', 'cBeforePhotoPreview');
    });
    document.getElementById('cAfterPhotoInput')?.addEventListener('change', (e) => {
      pendingPhotos.claimAfterPhotos = [];
      handlePhotoInput(e.target, 'claimAfterPhotos', 'cAfterPhotoPreview');
    });
    document.getElementById('cClaimItemsGrid')?.addEventListener('change', (e) => {
      if (!e.target.classList.contains('claim-bq-checkbox')) return;
      const lbl = e.target.closest('.claim-bq-opt');
      if (lbl) lbl.classList.toggle('is-checked', e.target.checked);
    });
    const applySiteInfoToClaimForm = (val, forceZone = false) => {
      const gis = lookupGisDma(val);
      const code = gis ? gis.id : (normalizeDmaCode(val) || String(val || '').trim().toUpperCase());
      const reg = state.loggers.find((l) => normalizeDmaCode(l.id) === code);
      const snEl = document.getElementById('cSerialNo');
      const wilEl = document.getElementById('cWilayah');
      const zoneEl = document.getElementById('cZoneName');
      if (zoneEl && gis?.name && (forceZone || !zoneEl.value.trim())) {
        zoneEl.value = gis.name;
      }
      if (snEl && !snEl.value) {
        snEl.value = reg?.serialNo || gis?.serial || '';
      }
      const targetWil = gis?.wilayah || reg?.location?.name || '';
      if (wilEl && targetWil && Array.from(wilEl.options).some((o) => o.value === targetWil)) {
        wilEl.value = targetWil;
      }
    };
    bindDmaCombobox({
      inputId: 'cDmaComboInput',
      toggleId: 'cDmaComboToggle',
      menuId: 'cDmaComboMenu',
      includeRegistered: true,
      onPick: (val) => applySiteInfoToClaimForm(val, true),
    });
    document.getElementById('cDmaComboInput')?.addEventListener('change', (e) => {
      applySiteInfoToClaimForm(e.target.value, true);
    });
    document.getElementById('fClaimItemsGrid')?.addEventListener('change', (e) => {
      if (!e.target.classList.contains('claim-bq-checkbox')) return;
      const lbl = e.target.closest('.claim-bq-opt');
      if (lbl) lbl.classList.toggle('is-checked', e.target.checked);
      syncPartsReplacedFromClaimItems();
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
        selectedStaffId = null;
        selectedPinId = pinSel.dataset.selectMapPin;
        renderLocations();
        if (mapViewMode === 'live' && leafletMap) {
          const targetL = state.loggers.find((l) => l.id === selectedPinId);
          if (targetL && targetL.location.lat && targetL.location.lng) {
            leafletMap.setView([parseFloat(targetL.location.lat), parseFloat(targetL.location.lng)], 16);
          }
        }
        document.getElementById('coordMapWrap')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }

      const staffSel = e.target.closest('[data-select-staff-pin]');
      if (staffSel) {
        selectedGisDmaId = null;
        selectedStaffId = staffSel.dataset.selectStaffPin;
        renderSelectedPinPanel();
        if (mapViewMode === 'live' && leafletMap) {
          const st = getVisibleLiveStaff().find((s) => s.staffId === selectedStaffId);
          if (st && !Number.isNaN(st.lat) && !Number.isNaN(st.lng)) {
            leafletMap.setView([st.lat, st.lng], 16);
          }
        }
        document.getElementById('coordMapWrap')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }

      const gisQuick = e.target.closest('[data-gis-quick-fault]');
      if (gisQuick) {
        const logger = ensureLoggerFromGisDma(gisQuick.dataset.gisQuickFault);
        openFaultModal(logger.id, null, 0);
        return;
      }

      const hOpen = e.target.closest('[data-harizul-open-logger]');
      if (hOpen) {
        const lid = hOpen.dataset.harizulOpenLogger;
        harizulNotifs.forEach((n) => { if (n.loggerId === lid) n.unread = false; });
        saveHarizulNotifs();
        renderHarizulNotifUi();
        hideModal('harizulNotifModal');
        openLoggerDetail(lid);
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

      const claimTabPill = e.target.closest('[data-claim-tab-filter]');
      if (claimTabPill) {
        claimTabFilterVal = claimTabPill.dataset.claimTabFilter || 'all';
        renderClaimsView();
        return;
      }

      const retryClaimBtn = e.target.closest('[data-retry-claim-sync]');
      if (retryClaimBtn) {
        syncStandaloneClaimEntryToCloud(retryClaimBtn.dataset.retryClaimSync, true);
        return;
      }

      const editClaimBtn = e.target.closest('[data-edit-claim]');
      if (editClaimBtn) {
        openClaimModal(editClaimBtn.dataset.editClaim);
        return;
      }

      const delClaimBtn = e.target.closest('[data-delete-claim]');
      if (delClaimBtn) {
        deleteStandaloneClaim(delClaimBtn.dataset.deleteClaim);
        return;
      }

      const remPhoto = e.target.closest('[data-remove-photo]');
      if (remPhoto) {
        const key = remPhoto.dataset.removePhoto;
        const idx = parseInt(remPhoto.dataset.photoIdx, 10);
        pendingPhotos[key].splice(idx, 1);
        const mapId = {
          faultPhotos: 'fFaultPhotoPreview',
          repairPhotos: 'fRepairPhotoPreview',
          claimBeforePhotos: 'cBeforePhotoPreview',
          claimAfterPhotos: 'cAfterPhotoPreview',
        };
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

  populateDmaAutocomplete();
  enrichLoggersFromGisDb();
  hydratePhotoVault();
  harvestKnownStaffNames();
  bindEvents();
  initBatteryMonitor();
  renderTechProfileButtons();
  enforceProfileGate();
  if (isHarizulProfile() && harizulSeenIds === null) {
    checkNewRetrievalsForHarizul(state.loggers, true);
  }
  renderHarizulNotifUi();
  applyRoleUi();
  renderAll();
  renderSheetConfigInputs();
  renderOfflineQueueBanner();
  startBackgroundTimers();
  tryAutoStartLiveGps();

  // Sokongan pautan terus ke Live GPS (?live=1) & wajib isi/pilih profil sebelum menggunakan aplikasi
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('live') === '1') {
      mapViewMode = 'live';
      switchView('locations');
    }
    const reqClaimDl = (params.get('claimDownload') || '').trim();
    if (/^\d{4}-\d{2}$/.test(reqClaimDl)) {
      urlRequestedClaimDownloadMonth = reqClaimDl;
      claimViewMonthFilterVal = reqClaimDl;
      switchView('claims');
    }
    const presetNama = (params.get('nama') || '').trim();
    const presetZon = (params.get('zon') || '').trim();
    const presetKod = (params.get('kod') || '').trim();
    if (!isProfileSet()) {
      openTechProfileModal({ nama: presetNama, zon: presetZon, kod: presetKod });
    }
  } catch (e) { /* ignore */ }

  if (sheetConfig.url && sheetConfig.autoSync !== false) {
    sheetPull(true).then(() => {
      if (pendingSyncQueue.length > 0) flushPendingQueue(true);
      if (urlRequestedClaimDownloadMonth) {
        const m = urlRequestedClaimDownloadMonth;
        urlRequestedClaimDownloadMonth = '';
        claimViewMonthFilterVal = m;
        renderClaimsView();
        exportClaimWorkbookXlsx({ monthKey: m, wilayahFilter: 'all', triggerBtnId: 'btnClaimAutofillDownload' });
      } else {
        checkMonthlyClaimReminder(true);
      }
    });
  } else {
    checkMonthlyClaimReminder(true);
  }
})();
