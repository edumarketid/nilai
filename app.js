// app.js - Logika Utama Aplikasi E-Nilai / E-Rapor Kurikulum Merdeka SMKN 1 Wakatobi
const state = {
  user: null,
  siswa: [],
  guru: [],
  mapel: [],
  admin: [],
  hasilUjian: [],
  absensiHarian: [],
  raporNilai: {},
  raporNilaiList: [],
  raporWaliKelas: {},
  raporSettingMapel: {},
  raporPelengkap: {},
  jumlahTP: 3,
  bobotSumatif: 70,
  bobotSAS: 30,
  kepalaSekolah: { nama: 'NUDDIN MAJIDO, S.Pd., M.Pd.', nip: '197712092005021005' }
};

function bersihkanNamaMapel(nama) {
  return String(nama || '')
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/\s+kelas\s+(X|XI|XII|10|11|12)\b.*$/i, '')
    .trim() || String(nama || '').trim();
}

function normStr(val) {
  return String(val || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function normNISN(val) {
  return String(val || '').trim().replace(/^0+/, '').toLowerCase();
}

function isTeksTemplateOtomatis(teks) {
  const t = String(teks || '').trim();
  if (!t) return true;
  return (
    t.startsWith('Menunjukkan penguasaan yang sangat baik dalam memahami, menganalisis, dan menerapkan konsep serta keterampilan pada mata pelajaran ') ||
    t.startsWith('Menunjukkan penguasaan yang baik dalam memahami materi dan menyelesaikan tugas pada mata pelajaran ') ||
    t.startsWith('Menunjukkan penguasaan yang cukup baik pada mata pelajaran ') ||
    t.startsWith('Perlu bimbingan dan pendampingan lebih lanjut dalam memahami konsep dasar pada mata pelajaran ')
  );
}

function selaraskanCapaianKompetensi(teksTersimpan, namaMapel, nilaiBulat) {
  const mapelBersih = bersihkanNamaMapel(namaMapel);
  const t = String(teksTersimpan || '').trim();
  if (!t || isTeksTemplateOtomatis(t)) {
    return nilaiBulat > 0 ? Utils.generateCapaianOtomatis(mapelBersih, nilaiBulat) : '';
  }
  return t.replace(/\s*\([^)]*\)/g, '').trim();
}

// ================= SINKRONISASI & CACHE LOKAL =================
async function syncAllFromServer(notify = false) {
  const statusEl = document.getElementById('serverConnStatus');
  if (statusEl) {
    statusEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span> Menghubungkan ke Server...`;
  }
  try {
    const src = await DBService.fetchAllSourceTables();
    state.siswa = src.siswa.filter(s => Utils.getSiswaNama(s));
    state.guru = src.guru;
    state.mapel = src.mapel;
    state.admin = src.admin;
    state.hasilUjian = src.hasilUjian;
    state.absensiHarian = src.absensiHarian;

    const kepsek = state.guru.find(g => {
      const jab = String(g.jabatan || g.JABATAN || g.tugas_tambahan || g.role || '').toLowerCase();
      return jab.includes('kepala sekolah') || jab.includes('penanggung jawab');
    });
    if (kepsek) {
      state.kepalaSekolah = { nama: Utils.getGuruNama(kepsek), nip: Utils.getGuruNIP(kepsek) };
    }

    const rData = await DBService.fetchAllRaporTables();
    state.raporNilai = {};
    state.raporNilaiList = rData.raporNilai || [];
    state.raporNilaiList.forEach(row => {
      const key = `${String(row.tahun_pelajaran || '').trim()}|${String(row.semester || '').trim()}|${String(row.kelas || '').trim()}|${String(row.nisn || '').trim()}|${String(row.kode_mapel || '').trim()}`;
      state.raporNilai[key] = row;
    });

    state.raporWaliKelas = {};
    rData.raporWaliKelas.forEach(row => {
      state.raporWaliKelas[`${String(row.tahun_pelajaran || '').trim()}|${String(row.kelas || '').trim()}`] = row;
    });

    if (rData.raporSettingMapel.length > 0) {
      state.raporSettingMapel = {};
      rData.raporSettingMapel
        .sort((a, b) => (a.urutan || 0) - (b.urutan || 0))
        .forEach(row => {
          const key = String(row.fase_key || '').trim();
          if (!state.raporSettingMapel[key]) state.raporSettingMapel[key] = [];
          state.raporSettingMapel[key].push(row);
        });
    }
    initDefaultSettingMapelPerKelas();

    state.raporPelengkap = {};
    rData.raporPelengkap.forEach(row => {
      state.raporPelengkap[`${String(row.tahun_pelajaran || '').trim()}|${String(row.semester || '').trim()}|${String(row.kelas || '').trim()}|${String(row.nisn || '').trim()}`] = row;
    });

    saveLocalCache();
    if (statusEl) {
      statusEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-500"></span> Terhubung (${state.siswa.length} siswa, ${state.raporNilaiList.length} data nilai)`;
    }
    if (notify) Utils.showToast(`Tersinkron: ${state.siswa.length} siswa & ${state.raporNilaiList.length} baris nilai dari Server.`);
    if (state.user) {
      populateAllDropdowns();
      refreshActiveView();
    }
  } catch (err) {
    console.error('Detail error sinkronisasi:', err);
    loadLocalCache();
    const errMsg = err?.message || 'Gagal memuat data server';
    if (statusEl) {
      statusEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-rose-500"></span> Offline: ${errMsg}`;
    }
    if (notify) Utils.showToast(`Offline: ${errMsg}`, true);
  }
}

function saveLocalCache() {
  try {
    localStorage.setItem(APP_CONFIG.CACHE_KEY, JSON.stringify({
      raporNilai: state.raporNilai,
      raporWaliKelas: state.raporWaliKelas,
      raporSettingMapel: state.raporSettingMapel,
      raporPelengkap: state.raporPelengkap,
      bobotSumatif: state.bobotSumatif,
      bobotSAS: state.bobotSAS
    }));
  } catch (e) {}
}

function loadLocalCache() {
  try {
    const raw = localStorage.getItem(APP_CONFIG.CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed.raporNilai) {
      state.raporNilai = { ...parsed.raporNilai, ...state.raporNilai };
      state.raporNilaiList = Object.values(state.raporNilai);
    }
    if (parsed.raporWaliKelas) state.raporWaliKelas = { ...parsed.raporWaliKelas, ...state.raporWaliKelas };
    if (parsed.raporSettingMapel) state.raporSettingMapel = { ...parsed.raporSettingMapel, ...state.raporSettingMapel };
    if (parsed.raporPelengkap) state.raporPelengkap = { ...parsed.raporPelengkap, ...state.raporPelengkap };
    if (typeof parsed.bobotSumatif === 'number') state.bobotSumatif = parsed.bobotSumatif;
    if (typeof parsed.bobotSAS === 'number') state.bobotSAS = parsed.bobotSAS;
  } catch (e) {}
}

function buildDefaultMapelArrayForKelas(kelas) {
  const fk = Utils.deteksiFaseKelompok(kelas);
  if (state.raporSettingMapel[fk] && state.raporSettingMapel[fk].length > 0) {
    return JSON.parse(JSON.stringify(state.raporSettingMapel[fk])).map((m, i) => ({
      ...m,
      fase_key: kelas,
      urutan: i + 1
    }));
  }

  const mapelCocok = getFilteredMapelForKelas(kelas);
  return mapelCocok.map((m, idx) => {
    const namaBersih = bersihkanNamaMapel(Utils.getMapelNama(m));
    const isUmum = /agama|pancasila|indonesia|jasmani|pjok|sejarah|muatan lokal|mulok|matematika|inggris|seni|informatika|ipas/i.test(namaBersih);
    return {
      fase_key: kelas,
      urutan: idx + 1,
      kelompok: isUmum ? 'A' : 'B',
      kode_mapel: Utils.getMapelKode(m),
      nama_mapel_cetak: namaBersih,
      aktif: true
    };
  });
}

function initDefaultSettingMapelPerKelas() {
  const kelasList = getUniqueKelasList();
  kelasList.forEach(kelas => {
    if (!state.raporSettingMapel[kelas] || state.raporSettingMapel[kelas].length === 0) {
      state.raporSettingMapel[kelas] = buildDefaultMapelArrayForKelas(kelas);
    }
  });
}

function getFilteredMapelForKelas(kelas) {
  const allKelasLower = getUniqueKelasList().map(k => normStr(k));
  const targetLower = normStr(kelas);

  const filtered = state.mapel.filter(m => {
    const nama = normStr(Utils.getMapelNama(m));
    const mapelKelasKolom = normStr(m.kelas || m.KELAS || '');
    if (mapelKelasKolom) return mapelKelasKolom === targetLower;

    const matchedKelasInName = allKelasLower.find(k => nama.includes(`(${k})`) || nama.endsWith(` ${k}`));
    if (matchedKelasInName) {
      return matchedKelasInName === targetLower;
    }
    return true;
  });

  return filtered.length > 0 ? filtered : state.mapel;
}

// ================= AUTENTIKASI 3 PERAN =================
function setupLoginHandlers() {
  document.getElementById('loginRole').addEventListener('change', (e) => {
    const role = e.target.value;
    const label = document.getElementById('loginUserLabel');
    const input = document.getElementById('loginUsername');

    if (role === 'ADMIN') {
      label.textContent = 'Username Admin';
      input.placeholder = 'Masukkan username admin';
    } else if (role === 'WALI_KELAS') {
      label.textContent = 'Nomor HP Wali Kelas';
      input.placeholder = 'Contoh: 085298875399';
    } else {
      label.textContent = 'Nomor HP Guru';
      input.placeholder = 'Contoh: 085298875399';
    }
  });

  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const role = document.getElementById('loginRole').value;
    const userRaw = document.getElementById('loginUsername').value.trim();
    const passRaw = document.getElementById('loginPassword').value.trim();
    const alertBox = document.getElementById('loginAlert');
    alertBox.classList.add('hidden');

    if (state.guru.length === 0 && state.admin.length === 0) {
      await syncAllFromServer(false);
    }

    if (role === 'ADMIN') {
      const foundAdmin = state.admin.find(a => {
        const u = String(a.username || a.USERNAME || a.user || a.email || '').trim().toLowerCase();
        const p = String(a.password || a.PASSWORD || a.pass || a.sandi || '').trim();
        return u === userRaw.toLowerCase() && p === passRaw;
      });
      if (!foundAdmin) {
        alertBox.textContent = 'Username atau kata sandi Admin tidak sesuai.';
        alertBox.classList.remove('hidden');
        return;
      }
      state.user = {
        role: 'ADMIN',
        nama: foundAdmin.nama || foundAdmin.NAMA || foundAdmin.nama_admin || 'Admin Kurikulum',
        nip: '-',
        no_hp: userRaw,
        mapelList: [],
        kelasBinaan: ''
      };
    } else {
      const hpInput = Utils.normalizePhone(userRaw);
      const foundGuru = state.guru.find(g => Utils.getGuruHP(g) === hpInput);
      if (!foundGuru) {
        alertBox.textContent = 'Nomor HP tidak ditemukan pada data guru di Server.';
        alertBox.classList.remove('hidden');
        return;
      }

      const validPass = String(foundGuru.password || foundGuru.PASSWORD || '123456').trim();
      if (passRaw !== validPass && passRaw !== '123456') {
        alertBox.textContent = 'Kata sandi salah. Gunakan sandi default 123456.';
        alertBox.classList.remove('hidden');
        return;
      }

      if (role === 'WALI_KELAS') {
        const tahun = document.getElementById('globalTahun').value;
        const walasEntries = Object.values(state.raporWaliKelas).filter(w =>
          w.tahun_pelajaran === tahun &&
          (Utils.normalizePhone(w.no_hp_wali_kelas) === hpInput || normStr(w.nama_wali_kelas) === normStr(Utils.getGuruNama(foundGuru)))
        );

        if (walasEntries.length === 0) {
          alertBox.textContent = 'Akun Anda belum ditetapkan sebagai Wali Kelas oleh Admin pada Tahun Pelajaran ini.';
          alertBox.classList.remove('hidden');
          return;
        }

        state.user = {
          role: 'WALI_KELAS',
          nama: Utils.getGuruNama(foundGuru),
          nip: Utils.getGuruNIP(foundGuru),
          no_hp: hpInput,
          mapelList: Utils.getGuruMapelArray(foundGuru),
          kelasBinaan: walasEntries[0].kelas
        };
      } else {
        state.user = {
          role: 'GURU',
          nama: Utils.getGuruNama(foundGuru),
          nip: Utils.getGuruNIP(foundGuru),
          no_hp: hpInput,
          mapelList: Utils.getGuruMapelArray(foundGuru),
          kelasBinaan: ''
        };
      }
    }

    masukKeDashboard();
  });
}

function masukKeDashboard() {
  document.getElementById('loginScreen').classList.add('hidden');
  document.getElementById('mainApp').classList.remove('hidden');

  const roleLabels = {
    GURU: 'GURU MAPEL',
    WALI_KELAS: `WALI KELAS (${state.user.kelasBinaan})`,
    ADMIN: 'ADMIN KURIKULUM'
  };
  document.getElementById('roleBadge').textContent = roleLabels[state.user.role];
  document.getElementById('userInfoSubtitle').textContent = `${state.user.nama} • ${APP_CONFIG.NAMA_SEKOLAH}`;

  buildNavigationByRole();
  populateAllDropdowns();
}

function logout() {
  state.user = null;
  document.getElementById('mainApp').classList.add('hidden');
  document.getElementById('loginScreen').classList.remove('hidden');
  document.getElementById('loginPassword').value = '';
}

function buildNavigationByRole() {
  const nav = document.getElementById('navTabs');
  let tabs = [];

  if (state.user.role === 'GURU') {
    tabs = [{ id: 'nilai', label: '1. Input & Pengolahan Nilai Mapel' }];
  } else if (state.user.role === 'WALI_KELAS') {
    tabs = [
      { id: 'rekap', label: '1. Rekap Nilai Semua Mapel' },
      { id: 'pelengkap', label: '2. Data Pelengkap (PKL, Ekskul, Absensi)' },
      { id: 'cetak', label: '3. Pratinjau & Cetak Rapor F4' }
    ];
  } else if (state.user.role === 'ADMIN') {
    tabs = [
      { id: 'admin-walas', label: '1. Penetapan Wali Kelas' },
      { id: 'admin-mapel', label: '2. Susunan Mapel per Kelas' },
      { id: 'rekap', label: '3. Pantau Rekap Nilai' },
      { id: 'cetak', label: '4. Pratinjau Cetak Rapor F4' }
    ];
  }

  nav.innerHTML = tabs.map((t, idx) => `
    <button onclick="switchTab('${t.id}')" id="navbtn-${t.id}"
      class="nav-tab-btn px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition ${idx === 0 ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-700'}">
      ${t.label}
    </button>
  `).join('');

  if (tabs.length > 0) switchTab(tabs[0].id);
}

function switchTab(tabId) {
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));
  document.querySelectorAll('.nav-tab-btn').forEach(b => {
    b.classList.remove('bg-blue-600', 'text-white');
    b.classList.add('text-slate-300');
  });

  const panel = document.getElementById(`tab-${tabId}`);
  const btn = document.getElementById(`navbtn-${tabId}`);
  if (panel) panel.classList.remove('hidden');
  if (btn) {
    btn.classList.add('bg-blue-600', 'text-white');
    btn.classList.remove('text-slate-300');
  }
  refreshActiveView(tabId);
}

function refreshActiveView(activeTabId) {
  const visiblePanel = activeTabId || Array.from(document.querySelectorAll('.tab-panel')).find(p => !p.classList.contains('hidden'))?.id.replace('tab-', '');
  if (visiblePanel === 'nilai') renderTabelNilai();
  if (visiblePanel === 'rekap') renderRekapWaliKelas();
  if (visiblePanel === 'pelengkap') loadFormPelengkapSiswa();
  if (visiblePanel === 'cetak') renderPreviewRapor();
  if (visiblePanel === 'admin-walas') renderAdminWalas();
  if (visiblePanel === 'admin-mapel') renderAdminSettingMapel();
}

// ================= POPULATE DROPDOWNS =================
function getUniqueKelasList() {
  const set = new Set();
  state.siswa.forEach(s => {
    const k = String(Utils.getSiswaKelas(s) || '').trim();
    if (k) set.add(k);
  });
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
}

function updateDropdownMapelUntukKelas(kelasAktif) {
  const selMapelNilai = document.getElementById('filterMapelNilai');
  const badgesContainer = document.getElementById('mapelQuickBadges');
  if (!selMapelNilai) return;

  const prevMapelNama = bersihkanNamaMapel(selMapelNilai.options[selMapelNilai.selectedIndex]?.text || '');
  const prevMapelKode = selMapelNilai.value;
  const guruMapels = state.user?.mapelList || [];
  const mapelSesuaiKelas = getFilteredMapelForKelas(kelasAktif);

  let mapelOptions = [];
  if (state.user?.role === 'GURU' && guruMapels.length > 0) {
    guruMapels.forEach(gm => {
      const gmBersih = normStr(bersihkanNamaMapel(gm));
      const match = mapelSesuaiKelas.find(m =>
        normStr(bersihkanNamaMapel(Utils.getMapelNama(m))) === gmBersih ||
        normStr(Utils.getMapelNama(m)) === normStr(gm) ||
        normStr(Utils.getMapelKode(m)) === normStr(gm)
      );
      if (match) {
        mapelOptions.push({ kode: Utils.getMapelKode(match), nama: bersihkanNamaMapel(Utils.getMapelNama(match)) });
      } else {
        mapelOptions.push({ kode: gm, nama: bersihkanNamaMapel(gm) });
      }
    });
  } else {
    mapelOptions = mapelSesuaiKelas.map(m => ({
      kode: Utils.getMapelKode(m),
      nama: bersihkanNamaMapel(Utils.getMapelNama(m))
    }));
  }

  const seen = new Set();
  mapelOptions = mapelOptions.filter(item => {
    const k = normStr(item.nama);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  selMapelNilai.innerHTML = mapelOptions.map(m => `<option value="${m.kode}">${m.nama}</option>`).join('');

  const matchPrev = mapelOptions.find(m => m.kode === prevMapelKode || m.nama === prevMapelNama);
  if (matchPrev) {
    selMapelNilai.value = matchPrev.kode;
  }

  if (badgesContainer) {
    if (guruMapels.length > 0 && state.user?.role === 'GURU') {
      badgesContainer.innerHTML = `<span class="text-[11px] text-slate-500 py-1">Mapel Anda:</span>` +
        mapelOptions.map(m => `
          <button type="button" onclick="pilihMapelCepat('${m.kode}')"
            class="text-[11px] px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 font-semibold">
            ★ ${m.nama}
          </button>
        `).join('');
    } else {
      badgesContainer.innerHTML = '';
    }
  }
}

function populateAllDropdowns() {
  const kelasList = getUniqueKelasList();
  const selKelasNilai = document.getElementById('filterKelasNilai');
  if (selKelasNilai) {
    const prevKelas = selKelasNilai.value;
    const faseFilter = document.getElementById('filterFaseNilai')?.value || 'ALL';
    const filteredKelas = faseFilter === 'ALL'
      ? kelasList
      : kelasList.filter(k => Utils.deteksiFaseKelompok(k) === faseFilter);

    selKelasNilai.innerHTML = filteredKelas.map(k => `<option value="${k}">${k}</option>`).join('');
    if (prevKelas && filteredKelas.includes(prevKelas)) {
      selKelasNilai.value = prevKelas;
    }
    updateDropdownMapelUntukKelas(selKelasNilai.value);
  }

  const targetKelasWalas = (state.user?.role === 'WALI_KELAS' && state.user.kelasBinaan)
    ? [state.user.kelasBinaan]
    : kelasList;

  ['filterKelasRekap', 'filterKelasPelengkap', 'filterKelasCetak'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const prevVal = el.value;
    el.innerHTML = targetKelasWalas.map(k => `<option value="${k}">${k}</option>`).join('');
    if (prevVal && targetKelasWalas.includes(prevVal)) el.value = prevVal;
    el.disabled = (state.user?.role === 'WALI_KELAS');
  });

  const selAdminKelasMapel = document.getElementById('adminKelasMapelSelect');
  if (selAdminKelasMapel) {
    const prevVal = selAdminKelasMapel.value;
    selAdminKelasMapel.innerHTML = kelasList.map(k => `<option value="${k}">${k}</option>`).join('');
    if (prevVal && kelasList.includes(prevVal)) selAdminKelasMapel.value = prevVal;
  }

  const selAdminMapel = document.getElementById('adminTambahMapelSelect');
  if (selAdminMapel) {
    const prevVal = selAdminMapel.value;
    selAdminMapel.innerHTML = state.mapel.map(m => `<option value="${Utils.getMapelKode(m)}">${Utils.getMapelNama(m)}</option>`).join('');
    if (prevVal) selAdminMapel.value = prevVal;
  }

  onKelasPelengkapChange();
  onKelasCetakChange();
}

function pilihMapelCepat(kode) {
  document.getElementById('filterMapelNilai').value = kode;
  renderTabelNilai();
}

function onFaseNilaiChange() {
  const faseFilter = document.getElementById('filterFaseNilai').value;
  const allKelas = getUniqueKelasList();
  const selKelas = document.getElementById('filterKelasNilai');
  const prevKelas = selKelas.value;
  const filtered = faseFilter === 'ALL' ? allKelas : allKelas.filter(k => Utils.deteksiFaseKelompok(k) === faseFilter);
  selKelas.innerHTML = filtered.map(k => `<option value="${k}">${k}</option>`).join('');
  if (prevKelas && filtered.includes(prevKelas)) selKelas.value = prevKelas;
  updateDropdownMapelUntukKelas(selKelas.value);
  renderTabelNilai();
}

// ================= PENGATURAN BOBOT PERSENTASE NILAI RAPOR =================
function pastikanPanelBobotPersentase() {
  const judulEl = document.getElementById('judulTabelNilai');
  if (!judulEl) return;

  const parentHeader = judulEl.parentElement;
  if (parentHeader) {
    Array.from(parentHeader.querySelectorAll('p, span, div')).forEach(el => {
      if (el.id !== 'rumusAktifTeks' && el.textContent && el.textContent.includes('Rumus Nilai Rapor:')) {
        el.id = 'rumusAktifTeks';
      }
    });
  }

  if (!document.getElementById('panelBobotPersentase')) {
    const bar = document.createElement('div');
    bar.id = 'panelBobotPersentase';
    bar.className = 'mt-2 flex flex-wrap items-center gap-3 bg-blue-50/80 border border-blue-200 rounded-lg px-3 py-2 text-xs';
    bar.innerHTML = `
      <span class="font-bold text-blue-900">Bobot Nilai Rapor:</span>
      <label class="flex items-center gap-1.5 text-slate-700 font-medium">
        <span>Rata-Rata Sumatif:</span>
        <input type="number" id="inputPersenSumatif" min="0" max="100" step="1" value="${state.bobotSumatif}"
          oninput="ubahBobotPersentase('sumatif')"
          class="w-14 text-center border border-blue-300 bg-white rounded px-1.5 py-0.5 font-bold text-blue-900 focus:ring-2 focus:ring-blue-500 focus:outline-none" />
        <span>%</span>
      </label>
      <label class="flex items-center gap-1.5 text-slate-700 font-medium">
        <span>Sumatif Akhir (SAS):</span>
        <input type="number" id="inputPersenSAS" min="0" max="100" step="1" value="${state.bobotSAS}"
          oninput="ubahBobotPersentase('sas')"
          class="w-14 text-center border border-amber-300 bg-white rounded px-1.5 py-0.5 font-bold text-amber-900 focus:ring-2 focus:ring-amber-500 focus:outline-none" />
        <span>%</span>
      </label>
      <span id="infoRumusPersentase" class="text-[11px] text-slate-600">
        Rumus aktif: <b>(${state.bobotSumatif}% × Rata-Rata Sumatif) + (${state.bobotSAS}% × SAS)</b>
      </span>
    `;
    if (parentHeader) {
      parentHeader.appendChild(bar);
    }
  } else {
    const inpSum = document.getElementById('inputPersenSumatif');
    const inpSas = document.getElementById('inputPersenSAS');
    if (inpSum && document.activeElement !== inpSum) inpSum.value = state.bobotSumatif;
    if (inpSas && document.activeElement !== inpSas) inpSas.value = state.bobotSAS;
  }
  perbaruiTeksRumusAktif();
}

function perbaruiTeksRumusAktif() {
  const teks = `Rumus Nilai Rapor: (${state.bobotSumatif}% × Rata-Rata Sumatif) + (${state.bobotSAS}% × SAS) (Pembulatan Matematika)`;
  const infoEl = document.getElementById('infoRumusPersentase');
  if (infoEl) {
    infoEl.innerHTML = `Rumus aktif: <b>(${state.bobotSumatif}% × Rata-Rata Sumatif) + (${state.bobotSAS}% × SAS)</b>`;
  }
  const rumusLamaEl = document.getElementById('rumusAktifTeks');
  if (rumusLamaEl) {
    rumusLamaEl.textContent = teks;
  }
}

function ubahBobotPersentase(sumber) {
  const inpSum = document.getElementById('inputPersenSumatif');
  const inpSas = document.getElementById('inputPersenSAS');
  if (!inpSum || !inpSas) return;

  let pSum = parseFloat(inpSum.value);
  let pSas = parseFloat(inpSas.value);

  if (sumber === 'sumatif') {
    if (isNaN(pSum)) pSum = 0;
    pSum = Math.max(0, Math.min(100, pSum));
    pSas = 100 - pSum;
    inpSas.value = pSas;
  } else {
    if (isNaN(pSas)) pSas = 0;
    pSas = Math.max(0, Math.min(100, pSas));
    pSum = 100 - pSas;
    inpSum.value = pSum;
  }

  state.bobotSumatif = pSum;
  state.bobotSAS = pSas;
  saveLocalCache();
  perbaruiTeksRumusAktif();

  document.querySelectorAll('#tbodyNilai tr[data-row-nisn]').forEach(tr => {
    hitungBarisNilai(tr.dataset.rowNisn);
  });
}

// ================= TAB 1: INPUT & PENGOLAHAN NILAI GURU =================
function tambahKolomTP() {
  if (state.jumlahTP < 10) {
    state.jumlahTP++;
    renderTabelNilai();
  }
}

function hapusKolomTP() {
  if (state.jumlahTP > 1) {
    state.jumlahTP--;
    renderTabelNilai();
  }
}

function cariNilaiSASServer(siswa, kodeMapel, namaMapel) {
  const nisn = normNISN(Utils.getSiswaNISN(siswa));
  const nis = normNISN(Utils.getSiswaNIS(siswa));
  const namaS = normStr(Utils.getSiswaNama(siswa));
  const km = normStr(kodeMapel);
  const nm = normStr(bersihkanNamaMapel(namaMapel));

  const match = state.hasilUjian.find(h => {
    const hNisn = normNISN(h.nisn || h.NISN || h.nis || h.NIS || '');
    const hNama = normStr(h.nama_siswa || h.NAMA_SISWA || h.nama || h.NAMA || '');
    const hMapel = normStr(bersihkanNamaMapel(h.kode_mapel || h.KODE_MAPEL || h.mapel || h.MAPEL || h.nama_mapel || ''));
    const siswaCocok = (nisn && hNisn === nisn) || (nis && hNisn === nis) || (namaS && hNama === namaS);
    const mapelCocok = hMapel === km || hMapel === nm || hMapel.includes(nm) || nm.includes(hMapel);
    return siswaCocok && mapelCocok;
  });

  if (!match) return '';
  const skor = match.nilai ?? match.NILAI ?? match.skor ?? match.SKOR ?? match.nilai_akhir ?? match.hasil ?? '';
  return skor !== '' && !isNaN(Number(skor)) ? Number(skor) : '';
}

function renderTabelNilai() {
  const tahun = document.getElementById('globalTahun').value;
  const semester = document.getElementById('globalSemester').value;
  const selKelas = document.getElementById('filterKelasNilai');
  const kelas = selKelas.options[selKelas.selectedIndex]?.value || selKelas.value;

  updateDropdownMapelUntukKelas(kelas);
  pastikanPanelBobotPersentase();

  const selMapel = document.getElementById('filterMapelNilai');
  const kodeMapel = selMapel.value;
  const namaMapel = bersihkanNamaMapel(selMapel.options[selMapel.selectedIndex]?.text || kodeMapel);

  document.getElementById('judulTabelNilai').textContent = `Pengolahan Nilai: ${namaMapel} — Kelas ${kelas || '-'}`;

  const siswaKelas = state.siswa
    .filter(s => normStr(Utils.getSiswaKelas(s)) === normStr(kelas))
    .sort((a, b) => Utils.getSiswaNama(a).localeCompare(Utils.getSiswaNama(b), 'id'));

  siswaKelas.forEach(s => {
    const saved = cariNilaiSiswaUntukMapel(tahun, semester, kelas, Utils.getSiswaNISN(s), kodeMapel, namaMapel, Utils.getSiswaNama(s));
    if (saved && Array.isArray(saved.nilai_sumatif) && saved.nilai_sumatif.length > state.jumlahTP) {
      state.jumlahTP = saved.nilai_sumatif.length;
    }
  });

  let tpHeaders = '';
  for (let i = 1; i <= state.jumlahTP; i++) {
    tpHeaders += `<th class="p-2.5 text-center border-r border-b border-slate-300 min-w-[78px] w-[78px]">Sumatif ${i}<br><span class="text-[10px] font-normal text-slate-500">(TP ${i})</span></th>`;
  }

  document.getElementById('theadNilai').innerHTML = `
    <tr>
      <th class="sticky-col-no p-2.5 text-center border-r border-b border-slate-300">No</th>
      <th class="sticky-col-nama p-2.5 text-left border-r border-b border-slate-300">Nama Siswa</th>
      ${tpHeaders}
      <th class="p-2.5 text-center border-r border-b border-slate-300 bg-blue-50 text-blue-900 min-w-[88px] w-[88px]">Rata-Rata<br>Sumatif (${state.bobotSumatif}%)</th>
      <th class="p-2.5 text-center border-r border-b border-slate-300 bg-amber-50 text-amber-900 min-w-[96px] w-[96px]">Sumatif Akhir<br>Semester (${state.bobotSAS}%)</th>
      <th class="p-2.5 text-center border-r border-b border-slate-300 bg-emerald-50 text-emerald-900 min-w-[104px] w-[104px]">Nilai Rapor</th>
      <th class="col-capaian p-2.5 text-left border-b border-slate-300">Capaian Kompetensi</th>
    </tr>
  `;

  const tbody = document.getElementById('tbodyNilai');
  if (siswaKelas.length === 0) {
    tbody.innerHTML = `<tr><td colspan="${6 + state.jumlahTP}" class="p-6 text-center text-slate-500">Tidak ada data siswa pada kelas ${kelas}.</td></tr>`;
    return;
  }

  tbody.innerHTML = siswaKelas.map((s, idx) => {
    const nisn = Utils.getSiswaNISN(s);
    const nama = Utils.getSiswaNama(s);
    const saved = cariNilaiSiswaUntukMapel(tahun, semester, kelas, nisn, kodeMapel, namaMapel, nama) || {};
    const tpArr = Array.isArray(saved.nilai_sumatif) ? saved.nilai_sumatif : [];

    let sasVal = (saved.nilai_sas !== undefined && saved.nilai_sas !== null && saved.nilai_sas !== '')
      ? saved.nilai_sas
      : cariNilaiSASServer(s, kodeMapel, namaMapel);

    let tpInputs = '';
    for (let t = 0; t < state.jumlahTP; t++) {
      const val = tpArr[t] !== undefined && tpArr[t] !== null ? tpArr[t] : '';
      tpInputs += `
        <td class="p-1.5 text-center border-r border-b border-slate-200">
          <input type="number" min="0" max="100" step="0.1" value="${val}"
            data-nisn="${nisn}" data-tp="${t}"
            oninput="hitungBarisNilai('${nisn}')"
            class="inp-tp-${nisn} w-16 text-center border border-slate-300 rounded px-1.5 py-1 text-xs font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none" />
        </td>
      `;
    }

    const calc = Utils.hitungAngkaRapor(tpArr, sasVal, state.bobotSumatif, state.bobotSAS);
    const capaianText = selaraskanCapaianKompetensi(saved.capaian_kompetensi, namaMapel, calc.bulat);
    const isAutoFlag = (!saved.capaian_kompetensi || isTeksTemplateOtomatis(saved.capaian_kompetensi)) ? '1' : '0';

    return `
      <tr class="hover:bg-slate-50" data-row-nisn="${nisn}" data-row-nama="${nama}">
        <td class="sticky-col-no p-2 text-center border-r border-b border-slate-200 text-slate-500">${idx + 1}</td>
        <td class="sticky-col-nama p-2 border-r border-b border-slate-200 font-semibold text-slate-800">
          <div class="truncate" title="${nama}">${nama}</div>
          <div class="text-[10px] font-normal text-slate-400">NISN: ${nisn}</div>
        </td>
        ${tpInputs}
        <td class="p-2 text-center border-r border-b border-slate-200 bg-blue-50/40 font-semibold text-blue-900" id="rata-${nisn}">
          ${calc.rataStr}
        </td>
        <td class="p-1.5 text-center border-r border-b border-slate-200 bg-amber-50/40">
          <input type="number" min="0" max="100" step="0.1" value="${sasVal}"
            id="sas-${nisn}" oninput="hitungBarisNilai('${nisn}')"
            class="w-16 text-center border border-amber-300 bg-white rounded px-1.5 py-1 text-xs font-bold text-amber-900 focus:ring-2 focus:ring-amber-500 focus:outline-none" />
        </td>
        <td class="p-2 text-center border-r border-b border-slate-200 bg-emerald-50/40 font-bold text-emerald-900" id="rapor-${nisn}">
          ${calc.raporStr}
        </td>
        <td class="col-capaian p-1.5 border-b border-slate-200">
          <textarea rows="2" id="capaian-${nisn}" data-auto="${isAutoFlag}"
            oninput="this.dataset.auto='0'"
            class="textarea-capaian border border-slate-300 rounded px-2.5 py-1.5 text-[11px] focus:ring-2 focus:ring-blue-500 focus:outline-none">${capaianText}</textarea>
        </td>
      </tr>
    `;
  }).join('');
}

function hitungBarisNilai(nisn) {
  const selMapel = document.getElementById('filterMapelNilai');
  const namaMapel = bersihkanNamaMapel(selMapel.options[selMapel.selectedIndex]?.text || '');
  const tpInputs = document.querySelectorAll(`.inp-tp-${nisn}`);
  const tpVals = Array.from(tpInputs).map(inp => inp.value);
  const sasVal = document.getElementById(`sas-${nisn}`).value;

  const calc = Utils.hitungAngkaRapor(tpVals, sasVal, state.bobotSumatif, state.bobotSAS);
  document.getElementById(`rata-${nisn}`).textContent = calc.rataStr;
  document.getElementById(`rapor-${nisn}`).textContent = calc.raporStr;

  const capEl = document.getElementById(`capaian-${nisn}`);
  if (capEl && (!capEl.value.trim() || capEl.dataset.auto === '1' || isTeksTemplateOtomatis(capEl.value))) {
    capEl.value = calc.bulat > 0 ? Utils.generateCapaianOtomatis(namaMapel, calc.bulat) : '';
    capEl.dataset.auto = '1';
  }
}

async function tarikNilaiSASDariServer() {
  const selKelas = document.getElementById('filterKelasNilai');
  const kelasTerpilih = selKelas.value;
  await syncAllFromServer(false);
  if (kelasTerpilih) selKelas.value = kelasTerpilih;

  const kelas = selKelas.value;
  const selMapel = document.getElementById('filterMapelNilai');
  const kodeMapel = selMapel.value;
  const namaMapel = bersihkanNamaMapel(selMapel.options[selMapel.selectedIndex]?.text || kodeMapel);

  const siswaKelas = state.siswa.filter(s => normStr(Utils.getSiswaKelas(s)) === normStr(kelas));
  let terisi = 0;

  siswaKelas.forEach(s => {
    const nisn = Utils.getSiswaNISN(s);
    const sasServer = cariNilaiSASServer(s, kodeMapel, namaMapel);
    if (sasServer !== '') {
      const inp = document.getElementById(`sas-${nisn}`);
      if (inp) {
        inp.value = sasServer;
        hitungBarisNilai(nisn);
        terisi++;
      }
    }
  });

  Utils.showToast(`Berhasil menarik ${terisi} nilai SAS kelas ${kelas} dari hasil ujian.`);
}

async function simpanNilaiMapelKeServer() {
  const tahun = document.getElementById('globalTahun').value;
  const semester = document.getElementById('globalSemester').value;
  const selKelas = document.getElementById('filterKelasNilai');
  const kelas = selKelas.options[selKelas.selectedIndex]?.value || selKelas.value;
  const selMapel = document.getElementById('filterMapelNilai');
  const kodeMapel = selMapel.value;
  const namaMapel = bersihkanNamaMapel(selMapel.options[selMapel.selectedIndex]?.text || kodeMapel);

  if (!kelas) {
    Utils.showToast('Pilih kelas terlebih dahulu sebelum menyimpan.', true);
    return;
  }

  const rows = document.querySelectorAll('#tbodyNilai tr[data-row-nisn]');
  if (rows.length === 0) {
    Utils.showToast(`Tidak ada baris siswa pada kelas ${kelas}.`, true);
    return;
  }

  const payload = [];

  rows.forEach(tr => {
    const nisn = tr.dataset.rowNisn;
    const namaSiswa = tr.dataset.rowNama;
    const tpInputs = tr.querySelectorAll(`.inp-tp-${nisn}`);
    const tpArr = Array.from(tpInputs).map(i => i.value === '' ? null : parseFloat(i.value));
    const sasRaw = document.getElementById(`sas-${nisn}`).value;
    const sasNum = sasRaw === '' ? 0 : parseFloat(sasRaw);
    const calc = Utils.hitungAngkaRapor(tpArr, sasRaw, state.bobotSumatif, state.bobotSAS);

    const rawCapaian = document.getElementById(`capaian-${nisn}`).value.trim();
    const capaian = selaraskanCapaianKompetensi(rawCapaian, namaMapel, calc.bulat);
    const key = `${tahun}|${semester}|${kelas}|${nisn}|${kodeMapel}`;

    const record = {
      tahun_pelajaran: tahun,
      semester: semester,
      kelas: kelas,
      nisn: nisn,
      nama_siswa: namaSiswa,
      kode_mapel: kodeMapel,
      nama_mapel: namaMapel,
      nilai_sumatif: tpArr,
      rata_sumatif: Number(calc.rata.toFixed(2)),
      nilai_sas: Number(sasNum.toFixed(2)),
      nilai_akhir_desimal: Number(calc.desimal.toFixed(2)),
      nilai_akhir_bulat: calc.bulat,
      capaian_kompetensi: capaian,
      guru_penginput: state.user?.nama || ''
    };

    state.raporNilai[key] = record;
    payload.push(record);
  });

  state.raporNilaiList = Object.values(state.raporNilai);
  saveLocalCache();

  try {
    const { error } = await DBService.upsertRaporNilai(payload);
    if (error) throw error;
    Utils.showToast(`Tersimpan ${payload.length} nilai ${namaMapel} (${state.bobotSumatif}% Sumatif : ${state.bobotSAS}% SAS) ke Server.`);
  } catch (err) {
    console.error('Gagal simpan nilai ke server:', err);
    Utils.showToast(`Gagal kirim ke server (${err.message || 'cek tabel rapor_nilai'}), data disimpan lokal.`, true);
  }
}

// ================= TAB 2: REKAP NILAI WALI KELAS & ADMIN =================
function getMapelSusunanByKelas(kelas) {
  let dasar = [];
  if (state.raporSettingMapel[kelas] && state.raporSettingMapel[kelas].length > 0) {
    dasar = state.raporSettingMapel[kelas].filter(m => m.aktif !== false);
  } else {
    const fk = Utils.deteksiFaseKelompok(kelas);
    const listFase = state.raporSettingMapel[fk] || [];
    if (listFase.length > 0) {
      dasar = listFase.filter(m => m.aktif !== false);
    } else {
      dasar = getFilteredMapelForKelas(kelas).map((m, i) => ({
        urutan: i + 1,
        kelompok: 'A',
        kode_mapel: Utils.getMapelKode(m),
        nama_mapel_cetak: bersihkanNamaMapel(Utils.getMapelNama(m)),
        aktif: true
      }));
    }
  }

  const hasil = [...dasar];
  const kelasNorm = normStr(kelas);
  const existingNames = new Set(hasil.map(m => normStr(bersihkanNamaMapel(m.nama_mapel_cetak))));
  const existingCodes = new Set(hasil.map(m => normStr(m.kode_mapel)));

  state.raporNilaiList.forEach(row => {
    if (normStr(row.kelas) !== kelasNorm) return;
    if (!(row.nilai_akhir_bulat > 0)) return;
    const namaBersih = bersihkanNamaMapel(row.nama_mapel || row.kode_mapel);
    const namaNorm = normStr(namaBersih);
    const kodeNorm = normStr(row.kode_mapel);

    if (!existingNames.has(namaNorm) && !existingCodes.has(kodeNorm)) {
      existingNames.add(namaNorm);
      existingCodes.add(kodeNorm);
      hasil.push({
        urutan: hasil.length + 1,
        kelompok: 'B',
        kode_mapel: row.kode_mapel,
        nama_mapel_cetak: namaBersih,
        aktif: true
      });
    }
  });

  return hasil;
}

function cariNilaiSiswaUntukMapel(tahun, semester, kelas, nisn, kodeMapel, namaMapel, namaSiswa = '') {
  const tahunClean = normStr(tahun);
  const semClean = normStr(semester);
  const kelasClean = normStr(kelas);
  const nisnClean = normNISN(nisn);
  const siswaClean = normStr(namaSiswa);
  const kodeClean = normStr(kodeMapel);
  const targetNamaBersih = normStr(bersihkanNamaMapel(namaMapel));

  const candidates = state.raporNilaiList.filter(item => {
    const tOk = !tahunClean || normStr(item.tahun_pelajaran) === tahunClean;
    const sOk = !semClean || normStr(item.semester) === semClean;
    const kOk = normStr(item.kelas) === kelasClean;
    if (!tOk || !sOk || !kOk) return false;

    const itemNisn = normNISN(item.nisn);
    const itemNama = normStr(item.nama_siswa);
    return (nisnClean && itemNisn === nisnClean) || (siswaClean && itemNama === siswaClean);
  });

  if (candidates.length === 0) return null;

  let found = candidates.find(item => normStr(item.kode_mapel) === kodeClean);
  if (!found) {
    found = candidates.find(item => normStr(bersihkanNamaMapel(item.nama_mapel)) === targetNamaBersih);
  }
  if (!found) {
    found = candidates.find(item => {
      const itemNama = normStr(bersihkanNamaMapel(item.nama_mapel));
      return (targetNamaBersih.length >= 6 && itemNama.includes(targetNamaBersih)) ||
        (itemNama.length >= 6 && targetNamaBersih.includes(itemNama));
    });
  }

  if (!found) return null;

  return {
    ...found,
    capaian_kompetensi: selaraskanCapaianKompetensi(
      found.capaian_kompetensi,
      namaMapel || found.nama_mapel,
      found.nilai_akhir_bulat
    )
  };
}

function pastikanTombolAdminTarikSASRekap() {
  const selKelas = document.getElementById('filterKelasRekap');
  if (!selKelas) return;

  let btn = document.getElementById('btnAdminTarikSASRekap');
  if (state.user?.role !== 'ADMIN') {
    if (btn) btn.remove();
    return;
  }

  if (!btn) {
    const container = selKelas.closest('.flex') || selKelas.parentElement;
    if (!container) return;

    btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'btnAdminTarikSASRekap';
    btn.onclick = tarikNilaiSASKelasUntukAdmin;
    btn.className = 'px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shadow-sm transition flex items-center gap-1.5';
    btn.title = 'Tarik nilai hasil ujian SAS untuk mapel yang belum diinput oleh guru mapel';
    btn.innerHTML = `<span>⚡ Tarik Nilai SAS (Mapel Kosong)</span>`;
    container.appendChild(btn);
  }
}

async function tarikNilaiSASKelasUntukAdmin() {
  if (state.user?.role !== 'ADMIN') return;

  const selKelas = document.getElementById('filterKelasRekap');
  const kelas = selKelas ? selKelas.value : '';
  if (!kelas) {
    Utils.showToast('Pilih kelas terlebih dahulu.', true);
    return;
  }

  const tahun = document.getElementById('globalTahun').value;
  const semester = document.getElementById('globalSemester').value;
  const btn = document.getElementById('btnAdminTarikSASRekap');
  const labelAsli = btn ? btn.innerHTML : '';

  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<span>⏳ Menarik & Menyimpan SAS...</span>`;
  }

  try {
    await syncAllFromServer(false);
    if (selKelas) selKelas.value = kelas;

    const mapelSusunan = getMapelSusunanByKelas(kelas);
    const siswaKelas = state.siswa
      .filter(s => normStr(Utils.getSiswaKelas(s)) === normStr(kelas))
      .sort((a, b) => Utils.getSiswaNama(a).localeCompare(Utils.getSiswaNama(b), 'id'));

    if (siswaKelas.length === 0 || mapelSusunan.length === 0) {
      Utils.showToast(`Data siswa atau susunan mapel kelas ${kelas} belum tersedia.`, true);
      return;
    }

    const payload = [];
    const mapelTerisiSet = new Set();

    siswaKelas.forEach(s => {
      const nisn = Utils.getSiswaNISN(s);
      const namaSiswa = Utils.getSiswaNama(s);

      mapelSusunan.forEach(m => {
        const kodeMapel = m.kode_mapel;
        const namaMapel = bersihkanNamaMapel(m.nama_mapel_cetak || kodeMapel);

        const existing = cariNilaiSiswaUntukMapel(tahun, semester, kelas, nisn, kodeMapel, namaMapel, namaSiswa);
        // Lewati jika guru mapel sudah mengisi nilai akhir > 0
        if (existing && Number(existing.nilai_akhir_bulat) > 0) return;

        const sasServer = cariNilaiSASServer(s, kodeMapel, namaMapel);
        if (sasServer === '' || Number(sasServer) <= 0) return;

        const sasNum = Number(sasServer);
        const bulat = Math.round(sasNum);
        const capaian = Utils.generateCapaianOtomatis(namaMapel, bulat);
        const key = `${tahun}|${semester}|${kelas}|${nisn}|${kodeMapel}`;

        const record = {
          tahun_pelajaran: tahun,
          semester: semester,
          kelas: kelas,
          nisn: nisn,
          nama_siswa: namaSiswa,
          kode_mapel: kodeMapel,
          nama_mapel: namaMapel,
          nilai_sumatif: existing?.nilai_sumatif || [],
          rata_sumatif: Number(sasNum.toFixed(2)),
          nilai_sas: Number(sasNum.toFixed(2)),
          nilai_akhir_desimal: Number(sasNum.toFixed(2)),
          nilai_akhir_bulat: bulat,
          capaian_kompetensi: capaian,
          guru_penginput: `${state.user?.nama || 'Admin'} (Tarik SAS)`
        };

        state.raporNilai[key] = record;
        payload.push(record);
        mapelTerisiSet.add(namaMapel);
      });
    });

    if (payload.length === 0) {
      Utils.showToast(`Tidak ada nilai SAS baru untuk diisi pada kelas ${kelas} (semua sudah terisi atau belum ada data ujian SAS).`);
      renderRekapWaliKelas();
      return;
    }

    state.raporNilaiList = Object.values(state.raporNilai);
    saveLocalCache();

    const { error } = await DBService.upsertRaporNilai(payload);
    if (error) throw error;

    renderRekapWaliKelas();
    Utils.showToast(`Berhasil menarik ${payload.length} nilai SAS (${mapelTerisiSet.size} mapel) kelas ${kelas} & tersimpan ke Server.`);
  } catch (err) {
    console.error('Gagal tarik SAS Admin:', err);
    renderRekapWaliKelas();
    Utils.showToast(`Nilai SAS ditarik ke lokal, namun gagal kirim ke server: ${err?.message || 'cek koneksi'}`, true);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = labelAsli || `<span>⚡ Tarik Nilai SAS (Mapel Kosong)</span>`;
    }
  }
}

async function tarikUlangRekapDariServer() {
  const selKelas = document.getElementById('filterKelasRekap');
  const kelasAktif = selKelas ? selKelas.value : '';
  await syncAllFromServer(true);
  if (selKelas && kelasAktif) selKelas.value = kelasAktif;
  renderRekapWaliKelas();
}

function renderRekapWaliKelas() {
  pastikanTombolAdminTarikSASRekap();

  const tahun = document.getElementById('globalTahun').value;
  const semester = document.getElementById('globalSemester').value;
  const kelas = document.getElementById('filterKelasRekap').value;
  const walas = state.raporWaliKelas[`${tahun}|${kelas}`];

  document.getElementById('infoWaliKelasRekap').textContent = walas?.nama_wali_kelas || 'Belum ditetapkan Admin';
  document.getElementById('infoFaseRekap').textContent = `${kelas} (${Utils.getLabelFase(Utils.deteksiFaseKelompok(kelas))})`;

  const mapelSusunan = getMapelSusunanByKelas(kelas);
  const siswaKelas = state.siswa
    .filter(s => normStr(Utils.getSiswaKelas(s)) === normStr(kelas))
    .sort((a, b) => Utils.getSiswaNama(a).localeCompare(Utils.getSiswaNama(b), 'id'));

  document.getElementById('theadRekap').innerHTML = `
    <tr>
      <th class="p-2.5 text-center border-r border-slate-300 w-10">No</th>
      <th class="p-2.5 text-left border-r border-slate-300 min-w-[180px]">Nama Peserta Didik</th>
      ${mapelSusunan.map((m, idx) => `
        <th class="p-2 text-center border-r border-slate-300 min-w-[90px]" title="${m.nama_mapel_cetak}">
          ${idx + 1}. ${m.nama_mapel_cetak}
        </th>
      `).join('')}
      <th class="p-2.5 text-center bg-blue-50 text-blue-900 min-w-[85px]">Rata-Rata</th>
    </tr>
  `;

  document.getElementById('tbodyRekap').innerHTML = siswaKelas.map((s, idx) => {
    const nisn = Utils.getSiswaNISN(s);
    const namaSiswa = Utils.getSiswaNama(s);
    let sum = 0;
    let count = 0;

    const cells = mapelSusunan.map(m => {
      const nObj = cariNilaiSiswaUntukMapel(tahun, semester, kelas, nisn, m.kode_mapel, m.nama_mapel_cetak, namaSiswa);
      const val = nObj?.nilai_akhir_bulat || 0;
      if (val > 0) {
        sum += val;
        count++;
      }
      return `<td class="p-2 text-center border-r border-slate-200 font-semibold ${val > 0 ? 'text-slate-800' : 'text-rose-400'}">${val > 0 ? val : '-'}</td>`;
    }).join('');

    const avg = count > 0 ? (sum / count).toFixed(1).replace('.', ',') : '-';
    return `
      <tr class="hover:bg-slate-50">
        <td class="p-2 text-center border-r border-slate-200">${idx + 1}</td>
        <td class="p-2 border-r border-slate-200 font-semibold text-slate-800">${namaSiswa}</td>
        ${cells}
        <td class="p-2 text-center bg-blue-50/50 font-bold text-blue-900">${avg}</td>
      </tr>
    `;
  }).join('');
}

function exportLegerCSV() {
  const tahun = document.getElementById('globalTahun').value;
  const semester = document.getElementById('globalSemester').value;
  const kelas = document.getElementById('filterKelasRekap').value;
  const mapelSusunan = getMapelSusunanByKelas(kelas);
  const siswaKelas = state.siswa.filter(s => normStr(Utils.getSiswaKelas(s)) === normStr(kelas));

  const headers = ['No', 'NISN', 'Nama Siswa', ...mapelSusunan.map(m => m.nama_mapel_cetak)];
  const lines = [headers.join(';')];

  siswaKelas.forEach((s, idx) => {
    const nisn = Utils.getSiswaNISN(s);
    const namaSiswa = Utils.getSiswaNama(s);
    const vals = mapelSusunan.map(m => {
      const nObj = cariNilaiSiswaUntukMapel(tahun, semester, kelas, nisn, m.kode_mapel, m.nama_mapel_cetak, namaSiswa);
      return nObj?.nilai_akhir_bulat || '';
    });
    lines.push([idx + 1, nisn, `"${namaSiswa}"`, ...vals].join(';'));
  });

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `Leger_Nilai_${kelas.replace(/\s+/g, '_')}_${semester}_${tahun.replace('/', '-')}.csv`;
  link.click();
}

// ================= TAB 3: DATA PELENGKAP RAPOR =================
function onKelasPelengkapChange() {
  const elKelas = document.getElementById('filterKelasPelengkap');
  if (!elKelas) return;
  const kelas = elKelas.value;
  const siswaKelas = state.siswa
    .filter(s => normStr(Utils.getSiswaKelas(s)) === normStr(kelas))
    .sort((a, b) => Utils.getSiswaNama(a).localeCompare(Utils.getSiswaNama(b), 'id'));

  const elSiswa = document.getElementById('filterSiswaPelengkap');
  if (elSiswa) {
    elSiswa.innerHTML = siswaKelas
      .map(s => `<option value="${Utils.getSiswaNISN(s)}">${Utils.getSiswaNama(s)} (${Utils.getSiswaNISN(s)})</option>`)
      .join('');
  }
  loadFormPelengkapSiswa();
}

function hitungAbsensiDariServer(siswa) {
  const nisn = normNISN(Utils.getSiswaNISN(siswa));
  const nis = normNISN(Utils.getSiswaNIS(siswa));
  const namaS = normStr(Utils.getSiswaNama(siswa));
  let sakit = 0, izin = 0, alpa = 0;

  state.absensiHarian.forEach(row => {
    const rNisn = normNISN(row.nisn || row.NISN || row.nis || row.NIS || '');
    const rNama = normStr(row.nama_siswa || row.NAMA_SISWA || row.nama || row.NAMA || '');
    const cocok = (nisn && rNisn === nisn) || (nis && rNisn === nis) || (namaS && rNama === namaS);
    if (!cocok) return;

    const rawStatus = row.STATUS_AKHIR ?? row.status_akhir ?? row.status ?? row.keterangan ?? row.kehadiran ?? '';
    const st = normStr(rawStatus);

    if (st === 'sakit' || st === 's') sakit++;
    else if (st === 'izin' || st === 'i') izin++;
    else if (st === 'alpa' || st === 'alpha' || st === 'a' || st === 'tanpa keterangan') alpa++;
  });

  return { sakit, izin, alpa };
}

function loadFormPelengkapSiswa() {
  const tahun = document.getElementById('globalTahun')?.value;
  const semester = document.getElementById('globalSemester')?.value;
  const kelas = document.getElementById('filterKelasPelengkap')?.value;
  const nisn = document.getElementById('filterSiswaPelengkap')?.value;
  if (!nisn) return;

  const saved = state.raporPelengkap[`${tahun}|${semester}|${kelas}|${nisn}`];
  const siswaObj = state.siswa.find(s => Utils.getSiswaNISN(s) === nisn);

  renderListPKL(saved?.data_pkl?.length ? saved.data_pkl : [{ mitra: '', lokasi: '', lamanya: '', keterangan: '' }]);
  renderListEkskul(saved?.data_ekskul?.length ? saved.data_ekskul : [{ kegiatan: '', keterangan: '' }]);

  if (saved) {
    document.getElementById('inputSakit').value = saved.sakit ?? 0;
    document.getElementById('inputIzin').value = saved.izin ?? 0;
    document.getElementById('inputAlpa').value = saved.tanpa_keterangan ?? 0;
    if (saved.tanggal_cetak) document.getElementById('inputTanggalCetak').value = saved.tanggal_cetak;
  } else if (siswaObj) {
    const abs = hitungAbsensiDariServer(siswaObj);
    document.getElementById('inputSakit').value = abs.sakit;
    document.getElementById('inputIzin').value = abs.izin;
    document.getElementById('inputAlpa').value = abs.alpa;
  }
}

function hitungUlangAbsensiSiswa() {
  const nisn = document.getElementById('filterSiswaPelengkap').value;
  const siswaObj = state.siswa.find(s => Utils.getSiswaNISN(s) === nisn);
  if (!siswaObj) return;
  const abs = hitungAbsensiDariServer(siswaObj);
  document.getElementById('inputSakit').value = abs.sakit;
  document.getElementById('inputIzin').value = abs.izin;
  document.getElementById('inputAlpa').value = abs.alpa;
  Utils.showToast('Rekap ketidakhadiran diperbarui dari tabel absensi_harian (STATUS_AKHIR).');
}

function renderListPKL(list) {
  document.getElementById('listPKLContainer').innerHTML = list.map(item => `
    <div class="pkl-item grid grid-cols-1 sm:grid-cols-4 gap-2 p-2.5 bg-slate-50 rounded-lg border border-slate-200">
      <input type="text" placeholder="Mitra DU/DI" value="${item.mitra || ''}" class="pkl-mitra border border-slate-300 rounded px-2 py-1.5 text-xs bg-white" />
      <input type="text" placeholder="Lokasi" value="${item.lokasi || ''}" class="pkl-lokasi border border-slate-300 rounded px-2 py-1.5 text-xs bg-white" />
      <input type="text" placeholder="Lamanya" value="${item.lamanya || ''}" class="pkl-lamanya border border-slate-300 rounded px-2 py-1.5 text-xs bg-white" />
      <div class="flex gap-1">
        <input type="text" placeholder="Keterangan" value="${item.keterangan || ''}" class="pkl-ket w-full border border-slate-300 rounded px-2 py-1.5 text-xs bg-white" />
        <button type="button" onclick="this.closest('.pkl-item').remove()" class="px-2 text-rose-600 font-bold">×</button>
      </div>
    </div>
  `).join('');
}

function tambahBarisPKL() {
  const div = document.createElement('div');
  div.className = 'pkl-item grid grid-cols-1 sm:grid-cols-4 gap-2 p-2.5 bg-slate-50 rounded-lg border border-slate-200';
  div.innerHTML = `
    <input type="text" placeholder="Mitra DU/DI" class="pkl-mitra border border-slate-300 rounded px-2 py-1.5 text-xs bg-white" />
    <input type="text" placeholder="Lokasi" class="pkl-lokasi border border-slate-300 rounded px-2 py-1.5 text-xs bg-white" />
    <input type="text" placeholder="Lamanya" class="pkl-lamanya border border-slate-300 rounded px-2 py-1.5 text-xs bg-white" />
    <div class="flex gap-1">
      <input type="text" placeholder="Keterangan" class="pkl-ket w-full border border-slate-300 rounded px-2 py-1.5 text-xs bg-white" />
      <button type="button" onclick="this.closest('.pkl-item').remove()" class="px-2 text-rose-600 font-bold">×</button>
    </div>
  `;
  document.getElementById('listPKLContainer').appendChild(div);
}

function renderListEkskul(list) {
  document.getElementById('listEkskulContainer').innerHTML = list.map(item => `
    <div class="ekskul-item grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 bg-slate-50 rounded-lg border border-slate-200">
      <input type="text" placeholder="Kegiatan Ekstrakurikuler" value="${item.kegiatan || ''}" class="eks-nama border border-slate-300 rounded px-2 py-1.5 text-xs bg-white" />
      <div class="flex gap-1">
        <input type="text" placeholder="Keterangan" value="${item.keterangan || ''}" class="eks-ket w-full border border-slate-300 rounded px-2 py-1.5 text-xs bg-white" />
        <button type="button" onclick="this.closest('.ekskul-item').remove()" class="px-2 text-rose-600 font-bold">×</button>
      </div>
    </div>
  `).join('');
}

function tambahBarisEkskul() {
  const div = document.createElement('div');
  div.className = 'ekskul-item grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 bg-slate-50 rounded-lg border border-slate-200';
  div.innerHTML = `
    <input type="text" placeholder="Kegiatan Ekstrakurikuler" class="eks-nama border border-slate-300 rounded px-2 py-1.5 text-xs bg-white" />
    <div class="flex gap-1">
      <input type="text" placeholder="Keterangan" class="eks-ket w-full border border-slate-300 rounded px-2 py-1.5 text-xs bg-white" />
      <button type="button" onclick="this.closest('.ekskul-item').remove()" class="px-2 text-rose-600 font-bold">×</button>
    </div>
  `;
  document.getElementById('listEkskulContainer').appendChild(div);
}

async function simpanPelengkapKeServer() {
  const tahun = document.getElementById('globalTahun').value;
  const semester = document.getElementById('globalSemester').value;
  const kelas = document.getElementById('filterKelasPelengkap').value;
  const nisn = document.getElementById('filterSiswaPelengkap').value;
  if (!nisn) return;

  const dataPkl = Array.from(document.querySelectorAll('.pkl-item')).map(el => ({
    mitra: el.querySelector('.pkl-mitra').value.trim(),
    lokasi: el.querySelector('.pkl-lokasi').value.trim(),
    lamanya: el.querySelector('.pkl-lamanya').value.trim(),
    keterangan: el.querySelector('.pkl-ket').value.trim()
  })).filter(x => x.mitra || x.lokasi || x.lamanya);

  const dataEkskul = Array.from(document.querySelectorAll('.ekskul-item')).map(el => ({
    kegiatan: el.querySelector('.eks-nama').value.trim(),
    keterangan: el.querySelector('.eks-ket').value.trim()
  })).filter(x => x.kegiatan);

  const record = {
    tahun_pelajaran: tahun,
    semester: semester,
    kelas: kelas,
    nisn: nisn,
    data_pkl: dataPkl,
    data_ekskul: dataEkskul,
    sakit: parseInt(document.getElementById('inputSakit').value || '0', 10),
    izin: parseInt(document.getElementById('inputIzin').value || '0', 10),
    tanpa_keterangan: parseInt(document.getElementById('inputAlpa').value || '0', 10),
    tanggal_cetak: document.getElementById('inputTanggalCetak').value.trim()
  };

  state.raporPelengkap[`${tahun}|${semester}|${kelas}|${nisn}`] = record;
  saveLocalCache();

  try {
    const { error } = await DBService.upsertPelengkap(record);
    if (error) throw error;
    Utils.showToast('Data pelengkap rapor berhasil disimpan ke Server.');
  } catch (err) {
    Utils.showToast('Data pelengkap tersimpan di perangkat lokal.', true);
  }
}

// ================= TAB 4: PRATINJAU & CETAK RAPOR F4 =================
function onKelasCetakChange() {
  const elKelas = document.getElementById('filterKelasCetak');
  if (!elKelas) return;
  const kelas = elKelas.value;
  const siswaKelas = state.siswa
    .filter(s => normStr(Utils.getSiswaKelas(s)) === normStr(kelas))
    .sort((a, b) => Utils.getSiswaNama(a).localeCompare(Utils.getSiswaNama(b), 'id'));

  const elSiswa = document.getElementById('filterSiswaCetak');
  if (elSiswa) {
    elSiswa.innerHTML = siswaKelas
      .map(s => `<option value="${Utils.getSiswaNISN(s)}">${Utils.getSiswaNama(s)} (${Utils.getSiswaNISN(s)})</option>`)
      .join('');
  }
  renderPreviewRapor();
}

function getPrintContextForSiswa(siswa) {
  const tahun = document.getElementById('globalTahun').value;
  const semester = document.getElementById('globalSemester').value;
  const kelas = Utils.getSiswaKelas(siswa);
  const nisn = Utils.getSiswaNISN(siswa);
  const pelengkap = state.raporPelengkap[`${tahun}|${semester}|${kelas}|${nisn}`];
  const absAuto = pelengkap ? {
    sakit: pelengkap.sakit ?? 0,
    izin: pelengkap.izin ?? 0,
    alpa: pelengkap.tanpa_keterangan ?? 0
  } : hitungAbsensiDariServer(siswa);

  return {
    tahun,
    semester,
    alamatSekolah: document.getElementById('inputAlamatSekolah')?.value || APP_CONFIG.ALAMAT_DEFAULT,
    mapelSusunan: getMapelSusunanByKelas(kelas),
    pelengkap,
    absAuto,
    walasObj: state.raporWaliKelas[`${tahun}|${kelas}`],
    kepalaSekolah: state.kepalaSekolah,
    tglCetakDefault: document.getElementById('inputTanggalCetak')?.value || 'Wakatobi, 19 Desember 2026',
    getNilaiFn: (t, s, k, n, km, nm) => cariNilaiSiswaUntukMapel(t, s, k, n, km, nm, Utils.getSiswaNama(siswa))
  };
}

function renderPreviewRapor() {
  const nisn = document.getElementById('filterSiswaCetak')?.value;
  const siswa = state.siswa.find(s => Utils.getSiswaNISN(s) === nisn);
  const container = document.getElementById('printAreaContainer');
  if (!container) return;

  if (!siswa) {
    container.innerHTML = `<div class="bg-white p-8 rounded-xl text-center text-slate-500">Pilih peserta didik untuk melihat pratinjau rapor F4.</div>`;
    return;
  }

  if (typeof RaporPrinter === 'undefined' || typeof RaporPrinter.buildRaporDuaHalamanHTML !== 'function') {
    container.innerHTML = `<div class="bg-amber-50 border border-amber-300 text-amber-800 p-6 rounded-xl text-center text-xs font-medium">Modul cetak <b>rapor-print.js</b> belum dimuat oleh browser. Pastikan file <b>rapor-print.js</b> berada satu folder dengan <b>index.html</b> lalu tekan <b>Ctrl + Shift + R</b>.</div>`;
    return;
  }

  container.innerHTML = RaporPrinter.buildRaporDuaHalamanHTML(siswa, getPrintContextForSiswa(siswa));
}

function cetakSatuSiswa() {
  renderPreviewRapor();
  setTimeout(() => window.print(), 150);
}

function cetakSemuaSatuKelas() {
  if (typeof RaporPrinter === 'undefined' || typeof RaporPrinter.buildRaporDuaHalamanHTML !== 'function') {
    Utils.showToast('File rapor-print.js belum dimuat. Tekan Ctrl + Shift + R.', true);
    return;
  }

  const kelas = document.getElementById('filterKelasCetak').value;
  const siswaKelas = state.siswa
    .filter(s => normStr(Utils.getSiswaKelas(s)) === normStr(kelas))
    .sort((a, b) => Utils.getSiswaNama(a).localeCompare(Utils.getSiswaNama(b), 'id'));

  if (siswaKelas.length === 0) return;
  const container = document.getElementById('printAreaContainer');
  container.innerHTML = siswaKelas.map(s => RaporPrinter.buildRaporDuaHalamanHTML(s, getPrintContextForSiswa(s))).join('');
  setTimeout(() => {
    window.print();
    renderPreviewRapor();
  }, 250);
}

// ================= TAB 5: ADMIN - PENETAPAN WALI KELAS =================
function renderAdminWalas() {
  const tahun = document.getElementById('globalTahun').value;
  const kelasList = getUniqueKelasList();
  const tbody = document.getElementById('tbodyAdminWalas');

  tbody.innerHTML = kelasList.map((kelas, idx) => {
    const jmlSiswa = state.siswa.filter(s => normStr(Utils.getSiswaKelas(s)) === normStr(kelas)).length;
    const saved = state.raporWaliKelas[`${tahun}|${kelas}`];
    const fk = Utils.deteksiFaseKelompok(kelas);

    const guruOpts = `<option value="">-- Pilih Wali Kelas --</option>` +
      state.guru.map(g => {
        const nama = Utils.getGuruNama(g);
        const hp = Utils.getGuruHP(g);
        const nip = Utils.getGuruNIP(g);
        const selected = saved && (saved.nama_wali_kelas === nama || Utils.normalizePhone(saved.no_hp_wali_kelas) === hp) ? 'selected' : '';
        return `<option value="${nama}|${nip}|${hp}" ${selected}>${nama} (${hp || 'Tanpa HP'})</option>`;
      }).join('');

    return `
      <tr class="hover:bg-slate-50" data-walas-kelas="${kelas}">
        <td class="p-2.5 text-center">${idx + 1}</td>
        <td class="p-2.5 font-bold text-slate-800">${kelas}</td>
        <td class="p-2.5 text-slate-600">${Utils.getLabelFase(fk)}</td>
        <td class="p-2.5 text-center">${jmlSiswa} siswa</td>
        <td class="p-2.5">
          <select onchange="onSelectWalasRow(this)" class="sel-walas w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white">
            ${guruOpts}
          </select>
        </td>
        <td class="p-2.5 text-slate-500 hp-walas-cell">${saved?.no_hp_wali_kelas || '-'}</td>
      </tr>
    `;
  }).join('');
}

function onSelectWalasRow(selectEl) {
  const val = selectEl.value;
  const hpCell = selectEl.closest('tr').querySelector('.hp-walas-cell');
  hpCell.textContent = val ? (val.split('|')[2] || '-') : '-';
}

async function simpanWaliKelasKeServer() {
  const tahun = document.getElementById('globalTahun').value;
  const rows = document.querySelectorAll('#tbodyAdminWalas tr[data-walas-kelas]');
  const payload = [];

  rows.forEach(tr => {
    const kelas = tr.dataset.walasKelas;
    const val = tr.querySelector('.sel-walas').value;
    if (!val) return;
    const [nama, nip, hp] = val.split('|');

    const record = {
      tahun_pelajaran: tahun,
      kelas: kelas,
      nama_wali_kelas: nama,
      nip_wali_kelas: nip || '-',
      no_hp_wali_kelas: hp || ''
    };
    state.raporWaliKelas[`${tahun}|${kelas}`] = record;
    payload.push(record);
  });

  saveLocalCache();

  try {
    if (payload.length > 0) {
      const { error } = await DBService.upsertWaliKelas(payload);
      if (error) throw error;
    }
    Utils.showToast('Penetapan Wali Kelas berhasil disimpan ke Server.');
  } catch (err) {
    Utils.showToast('Penetapan Wali Kelas tersimpan di cache lokal.', true);
  }
}

// ================= TAB 6: ADMIN - SUSUNAN MAPEL PER KELAS =================
function renderAdminSettingMapel() {
  const kelas = document.getElementById('adminKelasMapelSelect')?.value;
  const tbody = document.getElementById('tbodyAdminMapel');
  if (!kelas) {
    tbody.innerHTML = `<tr><td colspan="5" class="p-6 text-center text-slate-500">Data kelas dari tabel siswa belum tersedia.</td></tr>`;
    return;
  }

  if (!state.raporSettingMapel[kelas] || state.raporSettingMapel[kelas].length === 0) {
    state.raporSettingMapel[kelas] = buildDefaultMapelArrayForKelas(kelas);
  }

  const fk = Utils.deteksiFaseKelompok(kelas);
  const judulEl = document.getElementById('judulSettingMapelKelas');
  const badgeEl = document.getElementById('badgeFaseSettingMapel');
  if (judulEl) judulEl.textContent = `Urutan & Pengelompokan Mata Pelajaran Rapor — Kelas ${kelas}`;
  if (badgeEl) badgeEl.textContent = Utils.getLabelFase(fk);

  const list = state.raporSettingMapel[kelas];
  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" class="p-6 text-center text-slate-500">Belum ada mata pelajaran untuk kelas ${kelas}.</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map((item, idx) => `
    <tr class="hover:bg-slate-50">
      <td class="p-2.5 text-center font-bold">${idx + 1}</td>
      <td class="p-2.5">
        <select onchange="ubahKelompokMapelKelas('${kelas}', ${idx}, this.value)" class="border border-slate-300 rounded px-2 py-1 text-xs bg-white w-full">
          <option value="A" ${item.kelompok === 'A' ? 'selected' : ''}>A. Kelompok Umum</option>
          <option value="B" ${item.kelompok === 'B' ? 'selected' : ''}>B. Kelompok Kejuruan</option>
        </select>
      </td>
      <td class="p-2.5 text-slate-500">${item.kode_mapel}</td>
      <td class="p-2.5">
        <input type="text" value="${item.nama_mapel_cetak}" onchange="ubahNamaCetakMapelKelas('${kelas}', ${idx}, this.value)"
          class="w-full border border-slate-300 rounded px-2.5 py-1 text-xs font-medium" />
      </td>
      <td class="p-2.5 text-center space-x-1">
        <button type="button" onclick="geserUrutanMapel('${kelas}', ${idx}, -1)" class="px-2 py-1 bg-slate-200 hover:bg-slate-300 rounded font-bold">↑</button>
        <button type="button" onclick="geserUrutanMapel('${kelas}', ${idx}, 1)" class="px-2 py-1 bg-slate-200 hover:bg-slate-300 rounded font-bold">↓</button>
        <button type="button" onclick="hapusMapelDariKelas('${kelas}', ${idx})" class="px-2 py-1 bg-rose-100 text-rose-700 hover:bg-rose-200 rounded font-bold">×</button>
      </td>
    </tr>
  `).join('');
}

function tambahMapelKeKelas() {
  const kelas = document.getElementById('adminKelasMapelSelect').value;
  if (!kelas) return;
  const sel = document.getElementById('adminTambahMapelSelect');
  const kode = sel.value;
  const namaRaw = sel.options[sel.selectedIndex]?.text || kode;
  const namaBersih = bersihkanNamaMapel(namaRaw);

  const list = state.raporSettingMapel[kelas] || [];
  if (list.some(x => x.kode_mapel === kode || normStr(bersihkanNamaMapel(x.nama_mapel_cetak)) === normStr(namaBersih))) {
    Utils.showToast(`Mata pelajaran tersebut sudah ada di kelas ${kelas}.`, true);
    return;
  }

  list.push({
    fase_key: kelas,
    urutan: list.length + 1,
    kelompok: 'A',
    kode_mapel: kode,
    nama_mapel_cetak: namaBersih,
    aktif: true
  });
  state.raporSettingMapel[kelas] = list;
  renderAdminSettingMapel();
}

function ubahKelompokMapelKelas(kelas, idx, val) {
  state.raporSettingMapel[kelas][idx].kelompok = val;
}

function ubahNamaCetakMapelKelas(kelas, idx, val) {
  state.raporSettingMapel[kelas][idx].nama_mapel_cetak = val.trim();
}

function geserUrutanMapel(kelas, idx, arah) {
  const list = state.raporSettingMapel[kelas];
  const target = idx + arah;
  if (target < 0 || target >= list.length) return;
  const temp = list[idx];
  list[idx] = list[target];
  list[target] = temp;
  list.forEach((item, i) => item.urutan = i + 1);
  renderAdminSettingMapel();
}

function hapusMapelDariKelas(kelas, idx) {
  state.raporSettingMapel[kelas].splice(idx, 1);
  state.raporSettingMapel[kelas].forEach((item, i) => item.urutan = i + 1);
  renderAdminSettingMapel();
}

function salinMapelKeKelasLain() {
  const sumberKelas = document.getElementById('adminKelasMapelSelect').value;
  if (!sumberKelas) return;
  const kelasList = getUniqueKelasList().filter(k => k !== sumberKelas);
  if (kelasList.length === 0) return;

  const tujuan = prompt(`Salin susunan mapel dari ${sumberKelas} ke kelas mana?\nPilihan kelas tersedia:\n${kelasList.join(', ')}`);
  if (!tujuan) return;
  const targetKelas = kelasList.find(k => normStr(k) === normStr(tujuan));
  if (!targetKelas) {
    Utils.showToast('Nama kelas tujuan tidak ditemukan di daftar kelas.', true);
    return;
  }

  state.raporSettingMapel[targetKelas] = JSON.parse(JSON.stringify(state.raporSettingMapel[sumberKelas])).map((m, idx) => ({
    ...m,
    fase_key: targetKelas,
    urutan: idx + 1
  }));
  saveLocalCache();
  Utils.showToast(`Susunan mapel ${sumberKelas} disalin ke ${targetKelas}. Jangan lupa simpan ${targetKelas}.`);
}

async function simpanSettingMapelKeServer() {
  const kelas = document.getElementById('adminKelasMapelSelect').value;
  if (!kelas) return;
  const list = state.raporSettingMapel[kelas] || [];
  const payload = list.map((item, idx) => ({
    fase_key: kelas,
    urutan: idx + 1,
    kelompok: item.kelompok,
    kode_mapel: item.kode_mapel,
    nama_mapel_cetak: item.nama_mapel_cetak,
    aktif: true
  }));

  saveLocalCache();

  try {
    const { error } = await DBService.replaceSettingMapel(kelas, payload);
    if (error) throw error;
    Utils.showToast(`Susunan mapel kelas ${kelas} berhasil disimpan ke Server.`);
  } catch (err) {
    Utils.showToast(`Susunan mapel kelas ${kelas} tersimpan di cache lokal.`, true);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  setupLoginHandlers();
  loadLocalCache();
  syncAllFromServer(false);
});
// ================= INTEGRASI TABEL DAPODIK_SISWA & CETAK 3 HALAMAN PELENGKAP =================
state.dapodikMap = {};

function perbaruiMapDapodik(list) {
  state.dapodikMap = {};
  (list || []).forEach(row => {
    const k = normNISN(row.nisn);
    if (k) state.dapodikMap[k] = row;
  });
  const infoEl = document.getElementById('infoJumlahDapodik');
  if (infoEl) {
    infoEl.textContent = `(${Object.keys(state.dapodikMap).length} data siswa tersimpan di dapodik_siswa)`;
  }
}

const _origFetchAllRaporTables = DBService.fetchAllRaporTables.bind(DBService);
DBService.fetchAllRaporTables = async function () {
  const res = await _origFetchAllRaporTables();
  perbaruiMapDapodik(res.dapodikSiswa || []);
  return res;
};

async function importExcelDapodikKeSupabase(fileInput) {
  const file = fileInput?.files?.[0];
  if (!file) return;

  if (typeof XLSX === 'undefined') {
    Utils.showToast('Library Excel belum termuat. Segarkan halaman (Ctrl + Shift + R).', true);
    return;
  }

  try {
    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(buffer, { type: 'array' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });

    const clean = (v) => String(v ?? '').trim();
    const formatTgl = (v) => {
      if (typeof v === 'number' && v > 20000) {
        const d = XLSX.SSF.parse_date_code(v);
        if (d) return `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`;
      }
      return clean(v);
    };

    const payloadMap = new Map();
    for (let i = 6; i < rows.length; i++) {
      const r = rows[i];
      const nama = clean(r[1]);
      let nisn = clean(r[4]).replace(/[^0-9]/g, '');
      if (!nama || !nisn) continue;
      if (nisn.length < 10) nisn = nisn.padStart(10, '0');

      const alamatLengkap = [
        clean(r[9]),
        (clean(r[10]) || clean(r[11])) ? `RT ${clean(r[10]) || '0'} / RW ${clean(r[11]) || '0'}` : '',
        clean(r[13]),
        clean(r[14]),
        clean(r[15])
      ].filter(Boolean).join(', ');

      const rombel = clean(r[42]);
      const tingkat = rombel.split(/\s+/)[0] || 'X';

      payloadMap.set(nisn, {
        nisn,
        nipd: clean(r[2]),
        nama,
        jk: clean(r[3]) === 'L' ? 'Laki-laki' : (clean(r[3]) === 'P' ? 'Perempuan' : clean(r[3])),
        tempat_lahir: clean(r[5]),
        tanggal_lahir: formatTgl(r[6]),
        nik: clean(r[7]),
        agama: clean(r[8]),
        status_keluarga: 'Anak Kandung',
        anak_ke: clean(r[57]) || '1',
        alamat: clean(r[9]),
        rt: clean(r[10]),
        rw: clean(r[11]),
        dusun: clean(r[12]),
        kelurahan: clean(r[13]),
        kecamatan: clean(r[14]),
        kode_pos: clean(r[15]),
        telepon: clean(r[18]),
        hp: clean(r[19]),
        sekolah_asal: clean(r[56]),
        rombel,
        diterima_kelas: `${tingkat} ${rombel.replace(/^(X|XI|XII)\s+/i, '')}`.trim(),
        nama_ayah: clean(r[24]),
        pekerjaan_ayah: clean(r[27]),
        nama_ibu: clean(r[30]),
        pekerjaan_ibu: clean(r[33]),
        alamat_ortu: alamatLengkap,
        hp_ortu: clean(r[19]) || clean(r[18]),
        nama_wali: clean(r[36]) || '-',
        pekerjaan_wali: clean(r[39]) || '-',
        alamat_wali: clean(r[36]) ? alamatLengkap : '-',
        hp_wali: clean(r[36]) ? (clean(r[19]) || '-') : '-'
      });
    }

    const payload = Array.from(payloadMap.values());
    if (payload.length === 0) {
      Utils.showToast('Tidak ditemukan baris data siswa pada file Excel Dapodik.', true);
      return;
    }

    const { error } = await DBService.upsertDapodikSiswa(payload);
    if (error) throw error;

    perbaruiMapDapodik(payload);
    Utils.showToast(`Berhasil mengimpor ${payload.length} biodata siswa ke tabel dapodik_siswa.`);
  } catch (err) {
    console.error('Error impor Excel Dapodik:', err);
    Utils.showToast(`Gagal impor Dapodik: ${err?.message || 'pastikan tabel dapodik_siswa sudah dibuat'}`, true);
  } finally {
    fileInput.value = '';
  }
}

function previewDokumenPelengkapSiswa() {
  const nisn = document.getElementById('filterSiswaCetak')?.value;
  const siswa = state.siswa.find(s => Utils.getSiswaNISN(s) === nisn);
  const container = document.getElementById('printAreaContainer');
  if (!siswa || !container) return;

  const dapo = state.dapodikMap[normNISN(nisn)] || {};
  container.innerHTML = RaporPrinter.buildDokumenPelengkapTigaHalamanHTML(siswa, dapo, state.kepalaSekolah);
}
// ================= FITUR EDIT IDENTITAS & ALAMAT SISWA (TABEL DAPODIK_SISWA) UNTUK WALI KELAS =================
function pastikanFormEditDapodikWaliKelas() {
  const tabPelengkap = document.getElementById('tab-pelengkap');
  if (!tabPelengkap || document.getElementById('cardEditDapodikWalas')) return;

  const card = document.createElement('div');
  card.id = 'cardEditDapodikWalas';
  card.className = 'bg-white rounded-xl shadow-sm border border-slate-200 p-4 space-y-3';
  card.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
      <div>
        <h3 class="font-bold text-sm text-slate-800">4. Edit Biodata &amp; Alamat Peserta Didik (Dokumen Sampul &amp; Keterangan Diri Rapor)</h3>
        <p class="text-[11px] text-slate-500">Perubahan di sini langsung menimpa data pada tabel <b>dapodik_siswa</b> tanpa mengubah tabel siswa utama.</p>
      </div>
      <button type="button" onclick="simpanEditDapodikWaliKelas()"
        class="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-lg shadow">
        Simpan Biodata ke dapodik_siswa
      </button>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
      <div class="sm:col-span-2">
        <label class="block font-semibold text-slate-600 mb-1">Nama Peserta Didik (Lengkap)</label>
        <input type="text" id="dapoNama" class="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 font-semibold" />
      </div>
      <div>
        <label class="block font-semibold text-slate-600 mb-1">NIPD / Nomor Induk</label>
        <input type="text" id="dapoNipd" class="w-full border border-slate-300 rounded-lg px-2.5 py-1.5" />
      </div>
      <div>
        <label class="block font-semibold text-slate-600 mb-1">NISN (Kunci Data)</label>
        <input type="text" id="dapoNisn" readonly class="w-full border border-slate-200 bg-slate-100 text-slate-600 rounded-lg px-2.5 py-1.5 font-mono" />
      </div>

      <div>
        <label class="block font-semibold text-slate-600 mb-1">Tempat Lahir</label>
        <input type="text" id="dapoTempatLahir" class="w-full border border-slate-300 rounded-lg px-2.5 py-1.5" />
      </div>
      <div>
        <label class="block font-semibold text-slate-600 mb-1">Tanggal Lahir (YYYY-MM-DD / Teks)</label>
        <input type="text" id="dapoTanggalLahir" placeholder="Contoh: 2008-10-15" class="w-full border border-slate-300 rounded-lg px-2.5 py-1.5" />
      </div>
      <div>
        <label class="block font-semibold text-slate-600 mb-1">Jenis Kelamin</label>
        <select id="dapoJk" class="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white">
          <option value="Laki-laki">Laki-laki</option>
          <option value="Perempuan">Perempuan</option>
        </select>
      </div>
      <div>
        <label class="block font-semibold text-slate-600 mb-1">Agama</label>
        <input type="text" id="dapoAgama" value="Islam" class="w-full border border-slate-300 rounded-lg px-2.5 py-1.5" />
      </div>

      <div>
        <label class="block font-semibold text-slate-600 mb-1">Status dalam Keluarga</label>
        <input type="text" id="dapoStatusKel" value="Anak Kandung" class="w-full border border-slate-300 rounded-lg px-2.5 py-1.5" />
      </div>
      <div>
        <label class="block font-semibold text-slate-600 mb-1">Anak Ke</label>
        <input type="text" id="dapoAnakKe" value="1" class="w-full border border-slate-300 rounded-lg px-2.5 py-1.5" />
      </div>
      <div>
        <label class="block font-semibold text-slate-600 mb-1">Nomor Telepon / HP Siswa</label>
        <input type="text" id="dapoHp" class="w-full border border-slate-300 rounded-lg px-2.5 py-1.5" />
      </div>
      <div>
        <label class="block font-semibold text-slate-600 mb-1">Sekolah Asal (SMP/MTs)</label>
        <input type="text" id="dapoSekolahAsal" class="w-full border border-slate-300 rounded-lg px-2.5 py-1.5" />
      </div>

      <!-- BAGIAN ALAMAT PESERTA DIDIK -->
      <div class="sm:col-span-2">
        <label class="block font-semibold text-blue-800 mb-1">Alamat Peserta Didik (Jalan / Lingkungan / Dusun)</label>
        <input type="text" id="dapoAlamat" placeholder="Contoh: Jl. Poros Waha / Lingk. Wandoka" class="w-full border border-blue-300 bg-blue-50/30 rounded-lg px-2.5 py-1.5" />
      </div>
      <div class="grid grid-cols-2 gap-2">
        <div>
          <label class="block font-semibold text-blue-800 mb-1">RT</label>
          <input type="text" id="dapoRt" placeholder="0" class="w-full border border-blue-300 bg-blue-50/30 rounded-lg px-2.5 py-1.5 text-center" />
        </div>
        <div>
          <label class="block font-semibold text-blue-800 mb-1">RW</label>
          <input type="text" id="dapoRw" placeholder="0" class="w-full border border-blue-300 bg-blue-50/30 rounded-lg px-2.5 py-1.5 text-center" />
        </div>
      </div>
      <div>
        <label class="block font-semibold text-blue-800 mb-1">Kelurahan / Desa</label>
        <input type="text" id="dapoKelurahan" placeholder="Contoh: Waha" class="w-full border border-blue-300 bg-blue-50/30 rounded-lg px-2.5 py-1.5" />
      </div>

      <div>
        <label class="block font-semibold text-blue-800 mb-1">Kecamatan</label>
        <input type="text" id="dapoKecamatan" placeholder="Contoh: Kec. Wangi-Wangi" class="w-full border border-blue-300 bg-blue-50/30 rounded-lg px-2.5 py-1.5" />
      </div>
      <div>
        <label class="block font-semibold text-blue-800 mb-1">Kode Pos</label>
        <input type="text" id="dapoKodePos" placeholder="93791" class="w-full border border-blue-300 bg-blue-50/30 rounded-lg px-2.5 py-1.5" />
      </div>
      <div>
        <label class="block font-semibold text-slate-600 mb-1">Diterima di Kelas</label>
        <input type="text" id="dapoDiterimaKelas" class="w-full border border-slate-300 rounded-lg px-2.5 py-1.5" />
      </div>
      <div>
        <label class="block font-semibold text-slate-600 mb-1">Tanggal Diterima</label>
        <input type="text" id="dapoTglDiterima" placeholder="01 Juli 2026" class="w-full border border-slate-300 rounded-lg px-2.5 py-1.5" />
      </div>

      <!-- DATA ORANG TUA & WALI -->
      <div>
        <label class="block font-semibold text-slate-600 mb-1">Nama Ayah</label>
        <input type="text" id="dapoNamaAyah" class="w-full border border-slate-300 rounded-lg px-2.5 py-1.5" />
      </div>
      <div>
        <label class="block font-semibold text-slate-600 mb-1">Pekerjaan Ayah</label>
        <input type="text" id="dapoPekAyah" class="w-full border border-slate-300 rounded-lg px-2.5 py-1.5" />
      </div>
      <div>
        <label class="block font-semibold text-slate-600 mb-1">Nama Ibu</label>
        <input type="text" id="dapoNamaIbu" class="w-full border border-slate-300 rounded-lg px-2.5 py-1.5" />
      </div>
      <div>
        <label class="block font-semibold text-slate-600 mb-1">Pekerjaan Ibu</label>
        <input type="text" id="dapoPekIbu" class="w-full border border-slate-300 rounded-lg px-2.5 py-1.5" />
      </div>

      <div class="sm:col-span-3">
        <div class="flex items-center justify-between mb-1">
          <label class="font-semibold text-blue-800">Alamat Orang Tua</label>
          <button type="button" onclick="salinAlamatSiswaKeOrtu()" class="text-[11px] text-blue-700 hover:underline font-semibold">
            ↳ Samakan dengan Alamat Peserta Didik
          </button>
        </div>
        <input type="text" id="dapoAlamatOrtu" class="w-full border border-blue-300 bg-blue-50/30 rounded-lg px-2.5 py-1.5" />
      </div>
      <div>
        <label class="block font-semibold text-slate-600 mb-1">Nomor HP Orang Tua</label>
        <input type="text" id="dapoHpOrtu" class="w-full border border-slate-300 rounded-lg px-2.5 py-1.5" />
      </div>

      <div>
        <label class="block font-semibold text-slate-600 mb-1">Nama Wali (Isi '-' jika tidak ada)</label>
        <input type="text" id="dapoNamaWali" value="-" class="w-full border border-slate-300 rounded-lg px-2.5 py-1.5" />
      </div>
      <div>
        <label class="block font-semibold text-slate-600 mb-1">Pekerjaan Wali</label>
        <input type="text" id="dapoPekWali" value="-" class="w-full border border-slate-300 rounded-lg px-2.5 py-1.5" />
      </div>
      <div>
        <label class="block font-semibold text-slate-600 mb-1">Alamat Wali</label>
        <input type="text" id="dapoAlamatWali" value="-" class="w-full border border-slate-300 rounded-lg px-2.5 py-1.5" />
      </div>
      <div>
        <label class="block font-semibold text-slate-600 mb-1">Nomor HP Wali</label>
        <input type="text" id="dapoHpWali" value="-" class="w-full border border-slate-300 rounded-lg px-2.5 py-1.5" />
      </div>
    </div>
  `;

  tabPelengkap.appendChild(card);
}

function susunAlamatGabunganDapodik() {
  const jln = document.getElementById('dapoAlamat')?.value.trim() || '';
  const rt = document.getElementById('dapoRt')?.value.trim() || '';
  const rw = document.getElementById('dapoRw')?.value.trim() || '';
  const kel = document.getElementById('dapoKelurahan')?.value.trim() || '';
  const kec = document.getElementById('dapoKecamatan')?.value.trim() || '';
  const pos = document.getElementById('dapoKodePos')?.value.trim() || '';

  return [
    jln,
    (rt || rw) ? `RT ${rt || '0'} / RW ${rw || '0'}` : '',
    kel,
    kec,
    pos ? `Kab. Wakatobi ${pos}` : ''
  ].filter(Boolean).join(', ');
}

function salinAlamatSiswaKeOrtu() {
  const gabungan = susunAlamatGabunganDapodik();
  const el = document.getElementById('dapoAlamatOrtu');
  if (el) el.value = gabungan;
}

function isiFormEditDapodikSiswa(nisn) {
  pastikanFormEditDapodikWaliKelas();
  if (!nisn) return;

  const siswaObj = state.siswa.find(s => Utils.getSiswaNISN(s) === nisn) || {};
  const d = state.dapodikMap[normNISN(nisn)] || {};
  const kelas = d.rombel || Utils.getSiswaKelas(siswaObj) || '';

  const setVal = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.value = val ?? '';
  };

  setVal('dapoNama', d.nama || Utils.getSiswaNama(siswaObj) || '');
  setVal('dapoNipd', d.nipd || Utils.getSiswaNIS(siswaObj) || '');
  setVal('dapoNisn', d.nisn || nisn);
  setVal('dapoTempatLahir', d.tempat_lahir || '');
  setVal('dapoTanggalLahir', d.tanggal_lahir || '');
  setVal('dapoJk', d.jk === 'Perempuan' ? 'Perempuan' : 'Laki-laki');
  setVal('dapoAgama', d.agama || 'Islam');
  setVal('dapoStatusKel', d.status_keluarga || 'Anak Kandung');
  setVal('dapoAnakKe', d.anak_ke || '1');
  setVal('dapoHp', d.hp || d.telepon || '');
  setVal('dapoSekolahAsal', d.sekolah_asal || '');

  setVal('dapoAlamat', d.alamat || '');
  setVal('dapoRt', d.rt || '0');
  setVal('dapoRw', d.rw || '0');
  setVal('dapoKelurahan', d.kelurahan || '');
  setVal('dapoKecamatan', d.kecamatan || '');
  setVal('dapoKodePos', d.kode_pos || '93791');

  setVal('dapoDiterimaKelas', d.diterima_kelas || kelas);
  setVal('dapoTglDiterima', d.tanggal_diterima || '01 Juli 2026');

  setVal('dapoNamaAyah', d.nama_ayah || '');
  setVal('dapoPekAyah', d.pekerjaan_ayah || '');
  setVal('dapoNamaIbu', d.nama_ibu || '');
  setVal('dapoPekIbu', d.pekerjaan_ibu || '');
  setVal('dapoAlamatOrtu', d.alamat_ortu || '');
  setVal('dapoHpOrtu', d.hp_ortu || d.hp || '');

  setVal('dapoNamaWali', d.nama_wali || '-');
  setVal('dapoPekWali', d.pekerjaan_wali || '-');
  setVal('dapoAlamatWali', d.alamat_wali || '-');
  setVal('dapoHpWali', d.hp_wali || '-');
}

// Kaitkan pemuatan otomatis form edit dapodik setiap kali dropdown siswa di tab Pelengkap berganti
const _origLoadFormPelengkapSiswa = loadFormPelengkapSiswa;
loadFormPelengkapSiswa = function () {
  _origLoadFormPelengkapSiswa();
  const nisn = document.getElementById('filterSiswaPelengkap')?.value;
  if (nisn) isiFormEditDapodikSiswa(nisn);
};

async function simpanEditDapodikWaliKelas() {
  const nisn = document.getElementById('dapoNisn')?.value.trim();
  const nama = document.getElementById('dapoNama')?.value.trim();
  if (!nisn || !nama) {
    Utils.showToast('Nama dan NISN peserta didik wajib terisi.', true);
    return;
  }

  const kelas = document.getElementById('filterKelasPelengkap')?.value || '';
  const lama = state.dapodikMap[normNISN(nisn)] || {};
  const alamatOrtuInput = document.getElementById('dapoAlamatOrtu')?.value.trim();

  const record = {
    ...lama,
    nisn,
    nipd: document.getElementById('dapoNipd')?.value.trim() || '',
    nama,
    jk: document.getElementById('dapoJk')?.value || 'Laki-laki',
    tempat_lahir: document.getElementById('dapoTempatLahir')?.value.trim() || '',
    tanggal_lahir: document.getElementById('dapoTanggalLahir')?.value.trim() || '',
    agama: document.getElementById('dapoAgama')?.value.trim() || 'Islam',
    status_keluarga: document.getElementById('dapoStatusKel')?.value.trim() || 'Anak Kandung',
    anak_ke: document.getElementById('dapoAnakKe')?.value.trim() || '1',
    alamat: document.getElementById('dapoAlamat')?.value.trim() || '',
    rt: document.getElementById('dapoRt')?.value.trim() || '0',
    rw: document.getElementById('dapoRw')?.value.trim() || '0',
    kelurahan: document.getElementById('dapoKelurahan')?.value.trim() || '',
    kecamatan: document.getElementById('dapoKecamatan')?.value.trim() || '',
    kode_pos: document.getElementById('dapoKodePos')?.value.trim() || '',
    hp: document.getElementById('dapoHp')?.value.trim() || '',
    sekolah_asal: document.getElementById('dapoSekolahAsal')?.value.trim() || '',
    rombel: lama.rombel || kelas,
    diterima_kelas: document.getElementById('dapoDiterimaKelas')?.value.trim() || kelas,
    tanggal_diterima: document.getElementById('dapoTglDiterima')?.value.trim() || '01 Juli 2026',
    nama_ayah: document.getElementById('dapoNamaAyah')?.value.trim() || '',
    pekerjaan_ayah: document.getElementById('dapoPekAyah')?.value.trim() || '',
    nama_ibu: document.getElementById('dapoNamaIbu')?.value.trim() || '',
    pekerjaan_ibu: document.getElementById('dapoPekIbu')?.value.trim() || '',
    alamat_ortu: alamatOrtuInput || susunAlamatGabunganDapodik(),
    hp_ortu: document.getElementById('dapoHpOrtu')?.value.trim() || '',
    nama_wali: document.getElementById('dapoNamaWali')?.value.trim() || '-',
    pekerjaan_wali: document.getElementById('dapoPekWali')?.value.trim() || '-',
    alamat_wali: document.getElementById('dapoAlamatWali')?.value.trim() || '-',
    hp_wali: document.getElementById('dapoHpWali')?.value.trim() || '-',
    updated_at: new Date().toISOString()
  };

  delete record.id;

  try {
    const { error } = await DBService.upsertDapodikSiswa([record]);
    if (error) throw error;

    state.dapodikMap[normNISN(nisn)] = record;
    Utils.showToast(`Biodata & alamat ${nama} berhasil diperbarui di tabel dapodik_siswa.`);
  } catch (err) {
    console.error('Gagal update dapodik_siswa:', err);
    Utils.showToast(`Gagal menyimpan biodata: ${err?.message || 'periksa koneksi server'}`, true);
  }
}
// ================= FITUR CETAK PIAGAM PENGHARGAAN JUARA KELAS (WALI KELAS & ADMIN) =================
function hitungPeringkatNilaiKelas(kelas) {
  const tahun = document.getElementById('globalTahun')?.value || '2026/2027';
  const semester = document.getElementById('globalSemester')?.value || 'Ganjil';
  const mapelSusunan = getMapelSusunanByKelas(kelas);
  const siswaKelas = state.siswa.filter(s => normStr(Utils.getSiswaKelas(s)) === normStr(kelas));

  const daftar = siswaKelas.map(s => {
    const nisn = Utils.getSiswaNISN(s);
    const nama = Utils.getSiswaNama(s);
    let total = 0;
    let count = 0;

    mapelSusunan.forEach(m => {
      const nObj = cariNilaiSiswaUntukMapel(tahun, semester, kelas, nisn, m.kode_mapel, m.nama_mapel_cetak, nama);
      const val = Number(nObj?.nilai_akhir_bulat || 0);
      if (val > 0) {
        total += val;
        count++;
      }
    });

    const rata = count > 0 ? total / count : 0;
    return { siswa: s, nisn, nama, total, count, rata };
  });

  // Urutkan berdasarkan total nilai akhir tertinggi, lalu rata-rata tertinggi
  daftar.sort((a, b) => (b.total - a.total) || (b.rata - a.rata) || a.nama.localeCompare(b.nama, 'id'));
  return daftar;
}

function pastikanKontrolPiagamDiTabCetak() {
  const tabCetak = document.getElementById('tab-cetak');
  const printArea = document.getElementById('printAreaContainer');
  if (!tabCetak || !printArea) return;

  // Tambahkan tombol "Piagam Juara (A4)" di bar aksi atas jika belum ada
  const btnCetakSatu = tabCetak.querySelector('button[onclick="cetakSatuSiswa()"]');
  if (btnCetakSatu && !document.getElementById('btnModePiagamA4')) {
    const btnPiagam = document.createElement('button');
    btnPiagam.type = 'button';
    btnPiagam.id = 'btnModePiagamA4';
    btnPiagam.onclick = () => bukaPreviewPiagamJuaraKelas(1);
    btnPiagam.className = 'flex-1 sm:flex-initial px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold rounded-lg';
    btnPiagam.innerHTML = '🏆 Piagam Juara (A4)';
    btnCetakSatu.parentElement.insertBefore(btnPiagam, btnCetakSatu);
  }

  // Buat panel kontrol khusus piagam (disembunyikan saat mode rapor/biodata F4)
  if (!document.getElementById('panelKontrolPiagam')) {
    const panel = document.createElement('div');
    panel.id = 'panelKontrolPiagam';
    panel.className = 'no-print hidden bg-amber-50/90 border border-amber-300 rounded-xl p-3.5 shadow-sm';
    panel.innerHTML = `
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div class="flex flex-wrap items-end gap-3">
          <div>
            <label class="block text-[11px] font-bold text-amber-950 mb-1">Peringkat Juara</label>
            <select id="selectPeringkatPiagam" onchange="onUbahPeringkatPiagam()"
              class="border border-amber-300 bg-white rounded-lg px-3 py-1.5 text-xs font-bold text-amber-900">
              <option value="1">Juara 1 (Nilai Tertinggi)</option>
              <option value="2">Juara 2</option>
              <option value="3">Juara 3</option>
            </select>
          </div>
          <div>
            <label class="block text-[11px] font-bold text-amber-950 mb-1">Penerima Piagam (Otomatis Urutan Nilai)</label>
            <select id="selectSiswaPiagam" onchange="renderPiagamJuaraDariPanel()"
              class="border border-amber-300 bg-white rounded-lg px-3 py-1.5 text-xs font-semibold min-w-[220px]"></select>
          </div>
          <div>
            <label class="block text-[11px] font-bold text-amber-950 mb-1">Tempat &amp; Tanggal Piagam</label>
            <input type="text" id="inputTanggalPiagam" value="Wakatobi, 19 Desember 2026" oninput="renderPiagamJuaraDariPanel()"
              class="border border-amber-300 bg-white rounded-lg px-3 py-1.5 text-xs font-medium min-w-[195px]" />
          </div>
          <div>
            <label class="block text-[11px] font-bold text-amber-950 mb-1">Nomor Sertifikat</label>
            <input type="text" id="inputNomorPiagam" value="421.5/100/SMKN.1-WKTB/XII/2026" oninput="renderPiagamJuaraDariPanel()"
              class="border border-amber-300 bg-white rounded-lg px-3 py-1.5 text-xs font-medium min-w-[215px]" />
          </div>
          <div class="flex items-center gap-2">
            <button type="button" id="btnUnduhPiagamPng" onclick="unduhPiagamSebagaiGambar('png')"
              class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm flex items-center gap-1.5">
              <span>🖼️ Unduh PNG</span>
            </button>
            <button type="button" id="btnUnduhPiagamJpg" onclick="unduhPiagamSebagaiGambar('jpeg')"
              class="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm flex items-center gap-1.5">
              <span>📷 Unduh JPG</span>
            </button>
          </div>
        </div>
        <div class="text-[11px] text-amber-900 font-medium" id="infoSkorJuaraPiagam"></div>
      </div>
    `;
    tabCetak.insertBefore(panel, printArea);
  }
}

function pastikanHtml2CanvasSiap() {
  return new Promise((resolve, reject) => {
    if (typeof window.html2canvas === 'function') {
      resolve(window.html2canvas);
      return;
    }
    const existing = document.getElementById('cdnHtml2Canvas');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.html2canvas));
      existing.addEventListener('error', reject);
      return;
    }
    const script = document.createElement('script');
    script.id = 'cdnHtml2Canvas';
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
    script.onload = () => resolve(window.html2canvas);
    script.onerror = () => reject(new Error('Gagal memuat modul html2canvas. Periksa koneksi internet.'));
    document.head.appendChild(script);
  });
}

async function unduhPiagamSebagaiGambar(format = 'png') {
  const piagamEl = document.querySelector('#printAreaContainer .piagam-a4-page');
  if (!piagamEl) {
    alert('Pratinjau piagam belum tampil. Klik tombol "Piagam Juara (A4)" terlebih dahulu.');
    return;
  }

  const btnPng = document.getElementById('btnUnduhPiagamPng');
  const btnJpg = document.getElementById('btnUnduhPiagamJpg');
  const labelPngAsli = btnPng ? btnPng.innerHTML : '';
  const labelJpgAsli = btnJpg ? btnJpg.innerHTML : '';

  try {
    if (btnPng) { btnPng.disabled = true; btnPng.innerHTML = '⏳ Memproses...'; }
    if (btnJpg) { btnJpg.disabled = true; btnJpg.innerHTML = '⏳ Memproses...'; }

    const html2canvasFn = await pastikanHtml2CanvasSiap();

    // Tunggu seluruh gambar (ornamen sudut, logo daerah, logo sekolah, logo juara) selesai dimuat
    const imgs = Array.from(piagamEl.querySelectorAll('img'));
    await Promise.all(imgs.map(img => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise(res => {
        img.onload = res;
        img.onerror = res;
      });
    }));

    const prevShadow = piagamEl.style.boxShadow;
    const prevMargin = piagamEl.style.margin;
    piagamEl.style.boxShadow = 'none';
    piagamEl.style.margin = '0';

    const canvas = await html2canvasFn(piagamEl, {
      scale: 2.5,
      useCORS: true,
      allowTaint: true,
      backgroundColor: '#fdfcf8',
      scrollX: 0,
      scrollY: 0,
      width: piagamEl.offsetWidth,
      height: piagamEl.offsetHeight,
      logging: false
    });

    piagamEl.style.boxShadow = prevShadow;
    piagamEl.style.margin = prevMargin;

    const peringkat = document.getElementById('selectPeringkatPiagam')?.value || '1';
    const selSiswa = document.getElementById('selectSiswaPiagam');
    const teksOpsi = selSiswa?.options[selSiswa.selectedIndex]?.text || 'Siswa';
    const namaBersih = teksOpsi
      .replace(/^\d+\.\s*/, '')
      .split('[')[0]
      .split('—')[0]
      .trim()
      .replace(/[^a-zA-Z0-9\s]/g, '')
      .replace(/\s+/g, '_');

    const ekstensi = format === 'jpeg' ? 'jpg' : 'png';
    const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const dataUrl = canvas.toDataURL(mimeType, 0.96);

    const link = document.createElement('a');
    link.download = `Piagam_Juara_${peringkat}_${namaBersih || 'Siswa'}.${ekstensi}`;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch (err) {
    console.error(err);
    alert('Gagal mengunduh gambar piagam: ' + (err.message || err));
  } finally {
    if (btnPng) { btnPng.disabled = false; btnPng.innerHTML = labelPngAsli; }
    if (btnJpg) { btnJpg.disabled = false; btnJpg.innerHTML = labelJpgAsli; }
  }
}

function bukaPreviewPiagamJuaraKelas(peringkatDefault = 1) {
  pastikanKontrolPiagamDiTabCetak();
  const kelas = document.getElementById('filterKelasCetak')?.value;
  if (!kelas) return;

  const ranking = hitungPeringkatNilaiKelas(kelas);
  const selSiswa = document.getElementById('selectSiswaPiagam');
  const selRank = document.getElementById('selectPeringkatPiagam');
  const panel = document.getElementById('panelKontrolPiagam');

  if (panel) panel.classList.remove('hidden');
  if (selRank) selRank.value = String(peringkatDefault);

  if (selSiswa) {
    selSiswa.innerHTML = ranking.map((r, idx) => {
      const labelJuara = idx < 3 ? ` [Peringkat ${idx + 1}]` : '';
      return `<option value="${r.nisn}">${idx + 1}. ${r.nama}${labelJuara} — Total: ${r.total} (Rata: ${r.rata.toFixed(2)})</option>`;
    }).join('');

    const targetIdx = Math.min(Math.max(0, peringkatDefault - 1), ranking.length - 1);
    if (ranking[targetIdx]) {
      selSiswa.value = ranking[targetIdx].nisn;
    }
  }

  renderPiagamJuaraDariPanel();
}

function onUbahPeringkatPiagam() {
  const kelas = document.getElementById('filterKelasCetak')?.value;
  const rank = parseInt(document.getElementById('selectPeringkatPiagam')?.value || '1', 10);
  const ranking = hitungPeringkatNilaiKelas(kelas);
  const selSiswa = document.getElementById('selectSiswaPiagam');
  const idx = Math.min(Math.max(0, rank - 1), ranking.length - 1);
  if (selSiswa && ranking[idx]) {
    selSiswa.value = ranking[idx].nisn;
  }
  renderPiagamJuaraDariPanel();
}

function renderPiagamJuaraDariPanel() {
  const kelas = document.getElementById('filterKelasCetak')?.value;
  const tahun = document.getElementById('globalTahun')?.value || '2026/2027';
  const semester = document.getElementById('globalSemester')?.value || 'Ganjil';
  const nisn = document.getElementById('selectSiswaPiagam')?.value;
  const peringkat = parseInt(document.getElementById('selectPeringkatPiagam')?.value || '1', 10);
  const nomorSurat = document.getElementById('inputNomorPiagam')?.value || '421.5/100/SMKN.1-WKTB/XII/2026';
  const tanggalPiagam = document.getElementById('inputTanggalPiagam')?.value || 'Wakatobi, 19 Desember 2026';

  const ranking = hitungPeringkatNilaiKelas(kelas);
  const kandidat = ranking.find(r => r.nisn === nisn) || ranking[0];
  const container = document.getElementById('printAreaContainer');
  if (!kandidat || !container) return;

  const infoEl = document.getElementById('infoSkorJuaraPiagam');
  if (infoEl) {
    infoEl.innerHTML = `Total Nilai Akhir: <b>${kandidat.total}</b> (${kandidat.count} mapel) • Rata-rata: <b>${kandidat.rata.toFixed(2)}</b>`;
  }

  const walasObj = state.raporWaliKelas[`${tahun}|${kelas}`] || {
    nama_wali_kelas: state.user?.role === 'WALI_KELAS' ? state.user.nama : '........................................',
    nip_wali_kelas: state.user?.role === 'WALI_KELAS' ? state.user.nip : '-'
  };

  container.innerHTML = RaporPrinter.buildPiagamPenghargaanA4HTML({
    namaSiswa: kandidat.nama,
    nisn: kandidat.nisn,
    kelas,
    semester,
    tahunAjaran: tahun,
    peringkat,
    totalNilai: kandidat.total,
    rataNilai: kandidat.rata,
    tanggalPiagam,
    kepalaSekolah: state.kepalaSekolah,
    waliKelas: walasObj,
    nomorSurat
  });
}

// Sembunyikan panel piagam saat kembali ke pratinjau Nilai Rapor F4 atau Sampul & Biodata F4
const _origRenderPreviewRapor = renderPreviewRapor;
renderPreviewRapor = function () {
  pastikanKontrolPiagamDiTabCetak();
  const panel = document.getElementById('panelKontrolPiagam');
  if (panel) panel.classList.add('hidden');
  _origRenderPreviewRapor();
};

const _origPreviewDokumenPelengkapSiswa = previewDokumenPelengkapSiswa;
previewDokumenPelengkapSiswa = function () {
  pastikanKontrolPiagamDiTabCetak();
  const panel = document.getElementById('panelKontrolPiagam');
  if (panel) panel.classList.add('hidden');
  _origPreviewDokumenPelengkapSiswa();
};
// ================= FITUR CETAK LEGER NILAI KOLEKTIF PDF (F4 LANDSCAPE BERKOP SEKOLAH) =================
function pastikanTombolCetakLegerPDF() {
  const btnCsv = document.querySelector('#tab-rekap button[onclick="exportLegerCSV()"]');
  if (!btnCsv || document.getElementById('btnCetakLegerPDF')) return;

  const btnPdf = document.createElement('button');
  btnPdf.type = 'button';
  btnPdf.id = 'btnCetakLegerPDF';
  btnPdf.onclick = cetakLegerKolektifPDF;
  btnPdf.className = 'flex-1 sm:flex-initial px-3.5 py-2 bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold rounded-lg shadow-sm flex items-center justify-center gap-1.5';
  btnPdf.innerHTML = '<span>🖨️ Cetak Leger PDF (F4)</span>';
  btnCsv.parentElement.appendChild(btnPdf);
}

const _origRenderRekapWaliKelas = renderRekapWaliKelas;
renderRekapWaliKelas = function () {
  _origRenderRekapWaliKelas();
  pastikanTombolCetakLegerPDF();
};

function cetakLegerKolektifPDF() {
  if (typeof RaporPrinter === 'undefined' || typeof RaporPrinter.buildLegerNilaiKolektifF4HTML !== 'function') {
    Utils.showToast('Modul cetak print_rapor.js belum termuat terbaru. Tekan Ctrl + Shift + R.', true);
    return;
  }

  const tahun = document.getElementById('globalTahun')?.value || '2026/2027';
  const semester = document.getElementById('globalSemester')?.value || 'Ganjil';
  const kelas = document.getElementById('filterKelasRekap')?.value;
  if (!kelas) {
    Utils.showToast('Pilih kelas terlebih dahulu.', true);
    return;
  }

  const mapelSusunan = getMapelSusunanByKelas(kelas);
  const siswaKelas = state.siswa
    .filter(s => normStr(Utils.getSiswaKelas(s)) === normStr(kelas))
    .sort((a, b) => Utils.getSiswaNama(a).localeCompare(Utils.getSiswaNama(b), 'id'));

  if (siswaKelas.length === 0) {
    Utils.showToast(`Tidak ada data siswa pada kelas ${kelas}.`, true);
    return;
  }

  // Susun baris nilai + ketidakhadiran setiap siswa
  const rowsData = siswaKelas.map((s, idx) => {
    const nisn = Utils.getSiswaNISN(s);
    const nama = Utils.getSiswaNama(s);
    const nilaiMapel = {};
    let jumlah = 0;
    let count = 0;

    mapelSusunan.forEach(m => {
      const nObj = cariNilaiSiswaUntukMapel(tahun, semester, kelas, nisn, m.kode_mapel, m.nama_mapel_cetak, nama);
      const val = Number(nObj?.nilai_akhir_bulat || 0);
      nilaiMapel[m.kode_mapel] = val;
      if (val > 0) {
        jumlah += val;
        count++;
      }
    });

    const pelengkap = state.raporPelengkap[`${tahun}|${semester}|${kelas}|${nisn}`];
    const abs = pelengkap
      ? { sakit: pelengkap.sakit ?? 0, izin: pelengkap.izin ?? 0, alpa: pelengkap.tanpa_keterangan ?? 0 }
      : hitungAbsensiDariServer(s);

    return {
      noUrut: idx + 1,
      nisn,
      nama,
      nilaiMapel,
      jumlah,
      count,
      rata: count > 0 ? jumlah / count : 0,
      peringkat: 0,
      sakit: abs.sakit,
      izin: abs.izin,
      alpa: abs.alpa
    };
  });

  // Hitung peringkat kelas berdasarkan jumlah nilai tertinggi lalu rata-rata
  const sortedForRank = [...rowsData].sort((a, b) => (b.jumlah - a.jumlah) || (b.rata - a.rata));
  sortedForRank.forEach((item, rankIdx) => {
    item.peringkat = rankIdx + 1;
  });

  const printArea = document.getElementById('printAreaContainer');
  if (!printArea) return;

  // Pastikan wadah print terlihat sementara saat dialog cetak PDF dibuka
  const tabCetak = document.getElementById('tab-cetak');
  const tabCetakWasHidden = tabCetak ? tabCetak.classList.contains('hidden') : false;
  const prevPrintHTML = printArea.innerHTML;

  const walasObj = state.raporWaliKelas[`${tahun}|${kelas}`];
  const tglCetak = document.getElementById('inputTanggalCetak')?.value || 'Wakatobi, 19 Desember 2026';

  printArea.innerHTML = RaporPrinter.buildLegerNilaiKolektifF4HTML({
    kelas,
    faseLabel: Utils.getLabelFase(Utils.deteksiFaseKelompok(kelas)),
    semester,
    tahun,
    mapelSusunan,
    rowsData,
    walasObj,
    kepalaSekolah: state.kepalaSekolah,
    tglCetak
  });

if (tabCetakWasHidden) tabCetak.classList.remove('hidden');
  document.body.classList.add('printing-leger');

  setTimeout(() => {
    window.print();
    document.body.classList.remove('printing-leger');
    if (tabCetakWasHidden) tabCetak.classList.add('hidden');
    printArea.innerHTML = prevPrintHTML;
    RaporPrinter.setPageOrientationMode('F4');
  }, 220);
}
// ================= FILTER KETAT KELAS & MAPEL LANGSUNG DARI KOLOM MAPEL_DIAMPU =================
function ambilRawMapelDiampuGuruLogin() {
  if (state.user?.role !== 'GURU') return '';
  const hpUser = Utils.normalizePhone(state.user.no_hp || '');
  const namaUser = normStr(state.user.nama || '');

  const guruObj = state.guru.find(
    (g) =>
      (hpUser && Utils.getGuruHP(g) === hpUser) ||
      (namaUser && normStr(Utils.getGuruNama(g)) === namaUser)
  );

  if (guruObj) {
    const raw = guruObj.mapel_diampu ?? guruObj.MAPEL_DIAMPU ?? '';
    if (String(raw).trim()) return String(raw).trim();
  }

  return Array.isArray(state.user.mapelList) ? state.user.mapelList.join(', ') : '';
}

function ekstrakPasanganMapelKelasGuru() {
  const pasangan = [];
  if (state.user?.role !== 'GURU') return pasangan;

  const rawString = ambilRawMapelDiampuGuruLogin();
  if (!rawString) return pasangan;

  const allKelas = getUniqueKelasList();
  // Pecah berdasarkan koma yang diikuti spasi/huruf (aman untuk format "Mapel A (X TKJ), Mapel B (XI TKJ)")
  const items = rawString
    .split(/\s*,\s*(?![^()]*\))/)
    .map((s) => s.trim())
    .filter(Boolean);

  items.forEach((teks) => {
    // Ambil tanda kurung PALING BELAKANG sebagai nama kelas, misal:
    // "Bahasa Indonesia Tingkat Lanjut (Pilihan) (XII TKR)" -> mapel: "Bahasa Indonesia Tingkat Lanjut (Pilihan)", kelas: "XII TKR"
    const matchAkhir = teks.match(/^(.+?)\s*\(([^()]+)\)\s*$/);
    if (matchAkhir) {
      const namaMapelUtuh = matchAkhir[1].trim();
      const kelasKandidat = matchAkhir[2].trim();
      const kelasCocok = allKelas.find((ak) => normStr(ak) === normStr(kelasKandidat));

      if (kelasCocok) {
        pasangan.push({
          mapel: namaMapelUtuh,
          mapelBersih: bersihkanNamaMapel(namaMapelUtuh),
          kelas: kelasCocok,
          raw: teks
        });
        return;
      }
    }

    // Fallback jika entri tidak mencantumkan nama kelas di akhir (contoh: "Bimbingan dan Konseling")
    pasangan.push({
      mapel: teks,
      mapelBersih: bersihkanNamaMapel(teks),
      kelas: '',
      raw: teks
    });
  });

  return pasangan;
}

function getKelasAmpuGuruAktif() {
  const allKelas = getUniqueKelasList();
  if (state.user?.role !== 'GURU') return allKelas;

  const pasangan = ekstrakPasanganMapelKelasGuru();
  const kelasSet = new Set(pasangan.filter((p) => p.kelas).map((p) => p.kelas));

  // Jika ditemukan pasangan kelas pada mapel_diampu, kunci HANYA ke kelas tersebut
  if (kelasSet.size > 0) {
    return allKelas.filter((k) => kelasSet.has(k));
  }

  return allKelas;
}

function perbaruiDropdownFaseUntukGuru() {
  const selFase = document.getElementById('filterFaseNilai');
  if (!selFase) return;

  const prevFase = selFase.value;
  const kelasDiizinkan = getKelasAmpuGuruAktif();

  if (state.user?.role !== 'GURU') {
    selFase.innerHTML = `
      <option value="ALL">Semua Fase (X, XI, XII)</option>
      <option value="FASE_E_X">Fase E - Kelas X</option>
      <option value="FASE_F_XI">Fase F - Kelas XI</option>
      <option value="FASE_F_XII">Fase F - Kelas XII</option>
    `;
    if (prevFase) selFase.value = prevFase;
    return;
  }

  const faseSet = new Set(kelasDiizinkan.map((k) => Utils.deteksiFaseKelompok(k)));
  const opsi = [`<option value="ALL">Semua Kelas Ampu (${kelasDiizinkan.length} Kelas)</option>`];
  if (faseSet.has('FASE_E_X')) opsi.push(`<option value="FASE_E_X">Fase E - Kelas X</option>`);
  if (faseSet.has('FASE_F_XI')) opsi.push(`<option value="FASE_F_XI">Fase F - Kelas XI</option>`);
  if (faseSet.has('FASE_F_XII')) opsi.push(`<option value="FASE_F_XII">Fase F - Kelas XII</option>`);

  selFase.innerHTML = opsi.join('');
  if (prevFase && Array.from(selFase.options).some((o) => o.value === prevFase)) {
    selFase.value = prevFase;
  }
}

function terapkanFilterKelasGuruKeDropdown() {
  if (state.user?.role !== 'GURU') return;

  perbaruiDropdownFaseUntukGuru();

  const selKelasNilai = document.getElementById('filterKelasNilai');
  if (!selKelasNilai) return;

  const prevKelas = selKelasNilai.value;
  const faseFilter = document.getElementById('filterFaseNilai')?.value || 'ALL';
  const kelasDiizinkan = getKelasAmpuGuruAktif();
  const filteredKelas =
    faseFilter === 'ALL'
      ? kelasDiizinkan
      : kelasDiizinkan.filter((k) => Utils.deteksiFaseKelompok(k) === faseFilter);

  selKelasNilai.innerHTML = filteredKelas.map((k) => `<option value="${k}">${k}</option>`).join('');
  if (prevKelas && filteredKelas.includes(prevKelas)) {
    selKelasNilai.value = prevKelas;
  }
}

const _origUpdateDropdownMapelUntukKelas = updateDropdownMapelUntukKelas;
updateDropdownMapelUntukKelas = function (kelasAktif) {
  if (state.user?.role !== 'GURU') {
    return _origUpdateDropdownMapelUntukKelas(kelasAktif);
  }

  const selMapelNilai = document.getElementById('filterMapelNilai');
  const badgesContainer = document.getElementById('mapelQuickBadges');
  if (!selMapelNilai) return;

  const prevMapelNama = selMapelNilai.options[selMapelNilai.selectedIndex]?.text || '';
  const prevMapelKode = selMapelNilai.value;

  const pasangan = ekstrakPasanganMapelKelasGuru();
  const mapelSesuaiKelasMaster = getFilteredMapelForKelas(kelasAktif);

  // Filter hanya mapel yang dipasangkan dengan kelasAktif
  const pasanganKelasIni = pasangan.filter(
    (p) => !p.kelas || normStr(p.kelas) === normStr(kelasAktif)
  );
  const sumberMapel = pasanganKelasIni.length > 0 ? pasanganKelasIni : pasangan;

  let mapelOptions = [];
  sumberMapel.forEach((p) => {
    const targetUtuh = normStr(p.mapel);
    const targetBersih = normStr(p.mapelBersih);

    const match =
      mapelSesuaiKelasMaster.find((m) => {
        const mNama = normStr(Utils.getMapelNama(m));
        const mBersih = normStr(bersihkanNamaMapel(Utils.getMapelNama(m)));
        return mNama === targetUtuh || mBersih === targetUtuh || mBersih === targetBersih;
      }) ||
      state.mapel.find((m) => {
        const mNama = normStr(Utils.getMapelNama(m));
        const mBersih = normStr(bersihkanNamaMapel(Utils.getMapelNama(m)));
        return mNama === targetUtuh || mBersih === targetUtuh || mBersih === targetBersih;
      });

    if (match) {
      mapelOptions.push({
        kode: Utils.getMapelKode(match),
        nama: p.mapel // Pertahankan keterangan seperti "(Pilihan)" atau "(Mengulang)" jika ada
      });
    } else {
      mapelOptions.push({
        kode: p.mapel,
        nama: p.mapel
      });
    }
  });

  const seen = new Set();
  mapelOptions = mapelOptions.filter((item) => {
    const k = normStr(item.nama);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  selMapelNilai.innerHTML = mapelOptions
    .map((m) => `<option value="${m.kode}">${m.nama}</option>`)
    .join('');

  const matchPrev = mapelOptions.find(
    (m) => m.kode === prevMapelKode || normStr(m.nama) === normStr(prevMapelNama)
  );
  if (matchPrev) {
    selMapelNilai.value = matchPrev.kode;
  }

  if (badgesContainer) {
    const kelasList = getKelasAmpuGuruAktif();
    const infoKelasBadge =
      kelasList.length > 0
        ? `<span class="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full font-semibold">Kelas Ampu (${kelasList.length}): ${kelasList.join(', ')}</span>`
        : '';
    const mapelBadges = mapelOptions
      .map(
        (m) => `
        <button type="button" onclick="pilihMapelCepat('${m.kode}')"
          class="text-[11px] px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 font-semibold">
          ★ ${m.nama}
        </button>`
      )
      .join('');
    badgesContainer.innerHTML = `${infoKelasBadge} ${mapelBadges}`;
  }
};

const _origPopulateAllDropdowns = populateAllDropdowns;
populateAllDropdowns = function () {
  _origPopulateAllDropdowns();
  if (state.user?.role === 'GURU') {
    terapkanFilterKelasGuruKeDropdown();
    const selKelas = document.getElementById('filterKelasNilai');
    if (selKelas) {
      updateDropdownMapelUntukKelas(selKelas.value);
      renderTabelNilai();
    }
  }
};

const _origOnFaseNilaiChange = onFaseNilaiChange;
onFaseNilaiChange = function () {
  if (state.user?.role !== 'GURU') {
    return _origOnFaseNilaiChange();
  }
  terapkanFilterKelasGuruKeDropdown();
  const selKelas = document.getElementById('filterKelasNilai');
  if (selKelas) {
    updateDropdownMapelUntukKelas(selKelas.value);
    renderTabelNilai();
  }
};
// ================= PENYEMPURNAAN: INPUT MATERI 1..N, SIMPAN EDITAN DESKRIPSI MANUAL, & KUNCI SUSUNAN MAPEL ADMIN =================
state.materiMapelMap = {};
state.jumlahMateriAktif = 3;

(function muatCacheMateriMapel() {
  try {
    const raw = localStorage.getItem('enilai_materi_mapel_v1');
    if (raw) state.materiMapelMap = JSON.parse(raw) || {};
  } catch (e) {}
})();

function simpanCacheMateriMapel() {
  try {
    localStorage.setItem('enilai_materi_mapel_v1', JSON.stringify(state.materiMapelMap));
  } catch (e) {}
}

function getKunciMateriAktif() {
  const tahun = document.getElementById('globalTahun')?.value || '2026/2027';
  const semester = document.getElementById('globalSemester')?.value || 'Ganjil';
  const selKelas = document.getElementById('filterKelasNilai');
  const kelas = selKelas?.options[selKelas.selectedIndex]?.value || selKelas?.value || '';
  const selMapel = document.getElementById('filterMapelNilai');
  const kodeMapel = selMapel?.value || '';
  return `${tahun}|${semester}|${kelas}|${kodeMapel}`;
}

function formatDaftarMateriKalimat(materiArr) {
  const bersih = (materiArr || []).map(m => String(m || '').trim()).filter(Boolean);
  if (bersih.length === 0) return '';
  if (bersih.length === 1) return bersih[0];
  if (bersih.length === 2) return `${bersih[0]} dan ${bersih[1]}`;
  return `${bersih.slice(0, -1).join(', ')}, serta ${bersih[bersih.length - 1]}`;
}

function bangunKalimatCapaianDenganMateri(namaMapel, nilaiBulat, materiArr) {
  const nilai = Number(nilaiBulat);
  if (!nilai || nilai <= 0) return '';

  const dasar = Utils.generateCapaianOtomatis(namaMapel, nilai);
  const daftarMateri = formatDaftarMateriKalimat(materiArr);
  if (!daftarMateri) return dasar;

  const dasarTanpaTitik = dasar.replace(/\.+$/, '');
  if (nilai >= 90) {
    return `${dasarTanpaTitik}, khususnya dalam memahami, menerapkan, dan menganalisis materi ${daftarMateri}.`;
  } else if (nilai >= 80) {
    return `${dasarTanpaTitik}, khususnya dalam memahami, menerapkan, dan menganalisis materi ${daftarMateri}.`;
  } else if (nilai >= 75) {
    return `${dasarTanpaTitik}, terutama dalam memahami, menerapkan, dan menganalisis materi ${daftarMateri}.`;
  }
  return `${dasarTanpaTitik}, terutama dalam memahami, menerapkan, dan menganalisis materi ${daftarMateri}.`;
}

// 1. Pastikan editan manual guru pada kolom Capaian Kompetensi selalu dipertahankan utuh (tidak dihapus kurungnya & tidak ditimpa template)
const _baseIsTeksTemplateOtomatis = isTeksTemplateOtomatis;
isTeksTemplateOtomatis = function (teks) {
  const t = String(teks || '').trim();
  if (!t) return true;
  // Jika sudah memuat tambahan materi atau kalimat custom guru, jangan dianggap template polosan
  if (t.includes('khususnya dalam memahami, menerapkan, dan menganalisis materi ') ||
      t.includes('terutama dalam memahami, menerapkan, dan menganalisis materi ')) {
    return false;
  }
  return _baseIsTeksTemplateOtomatis(t);
};

selaraskanCapaianKompetensi = function (teksTersimpan, namaMapel, nilaiBulat) {
  const mapelBersih = bersihkanNamaMapel(namaMapel);
  const t = String(teksTersimpan || '').trim();
  if (!t || isTeksTemplateOtomatis(t)) {
    const materiSaatIni = state.materiMapelMap[getKunciMateriAktif()] || [];
    return nilaiBulat > 0 ? bangunKalimatCapaianDenganMateri(mapelBersih, nilaiBulat, materiSaatIni) : '';
  }
  // Pertahankan kalimat editan guru apa adanya (termasuk jika guru menulis keterangan dalam kurung)
  return t;
};

// 2. Panel Input Materi 1, Materi 2, Materi 3, dst. (+ Tambah Materi) untuk Guru Mapel
function muatMateriUntukKonteksSaatIni() {
  const key = getKunciMateriAktif();
  let daftar = Array.isArray(state.materiMapelMap[key]) ? [...state.materiMapelMap[key]] : null;

  // Jika belum ada di cache lokal, coba ekstrak otomatis dari deskripsi tersimpan di tabel rapor_nilai
  if (!daftar || daftar.every(x => !x)) {
    const tahun = document.getElementById('globalTahun')?.value || '';
    const semester = document.getElementById('globalSemester')?.value || '';
    const kelas = document.getElementById('filterKelasNilai')?.value || '';
    const kodeMapel = document.getElementById('filterMapelNilai')?.value || '';

    const sampleRow = state.raporNilaiList.find(r =>
      normStr(r.tahun_pelajaran) === normStr(tahun) &&
      normStr(r.semester) === normStr(semester) &&
      normStr(r.kelas) === normStr(kelas) &&
      normStr(r.kode_mapel) === normStr(kodeMapel) &&
      String(r.capaian_kompetensi || '').includes('menganalisis materi ')
    );

    if (sampleRow) {
      const m = String(sampleRow.capaian_kompetensi).match(/menganalisis materi\s+(.+?)\.$/);
      if (m && m[1]) {
        const pecahan = m[1]
          .replace(/,\s*serta\s+/g, ', ')
          .replace(/\s+dan\s+/g, ', ')
          .split(',')
          .map(s => s.trim())
          .filter(Boolean);
        if (pecahan.length > 0) {
          daftar = pecahan;
          state.materiMapelMap[key] = daftar;
          simpanCacheMateriMapel();
        }
      }
    }
  }

  if (!daftar) daftar = ['', '', ''];
  state.jumlahMateriAktif = Math.max(3, daftar.length);
  while (daftar.length < state.jumlahMateriAktif) daftar.push('');
  return daftar;
}

function pastikanPanelInputMateriGuru() {
  const judulEl = document.getElementById('judulTabelNilai');
  if (!judulEl) return;
  const parentHeader = judulEl.parentElement;
  if (!parentHeader) return;

  const daftarMateri = muatMateriUntukKonteksSaatIni();
  let panel = document.getElementById('panelInputMateriGuru');

  if (!panel) {
    panel = document.createElement('div');
    panel.id = 'panelInputMateriGuru';
    panel.className = 'mt-2.5 bg-emerald-50/80 border border-emerald-200 rounded-lg p-3 text-xs space-y-2';
    parentHeader.appendChild(panel);
  }

  const inputsHTML = daftarMateri.map((val, idx) => `
    <div class="flex items-center gap-1.5 bg-white border border-emerald-300 rounded-lg px-2 py-1">
      <span class="text-[11px] font-bold text-emerald-800 whitespace-nowrap">Materi ${idx + 1}:</span>
      <input type="text" value="${String(val || '').replace(/"/g, '&quot;')}"
        data-materi-idx="${idx}"
        oninput="onInputMateriBerubah()"
        placeholder="Isi pokok materi ${idx + 1}..."
        class="inp-materi-mapel w-44 sm:w-52 text-xs text-slate-800 focus:outline-none" />
      ${idx >= 3 ? `<button type="button" onclick="hapusSlotMateri(${idx})" class="text-rose-600 hover:text-rose-800 font-bold px-1" title="Hapus materi ini">×</button>` : ''}
    </div>
  `).join('');

  panel.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <span class="font-bold text-emerald-950">Materi Pembelajaran (Otomatis Menyambung ke Deskripsi Capaian Kompetensi):</span>
        <span class="text-[11px] text-slate-600 ml-1">Kosongkan jika ingin memakai deskripsi standar saja.</span>
      </div>
      <div class="flex items-center gap-1.5">
        <button type="button" onclick="tambahSlotMateri()"
          class="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold rounded-md shadow-sm">
          + Tambah Materi
        </button>
        <button type="button" onclick="terapkanMateriKeSemuaBaris(true)"
          class="px-2.5 py-1 bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-[11px] font-semibold rounded-md"
          title="Perbarui deskripsi seluruh siswa mengikuti susunan materi di atas">
          ↻ Segarkan Deskripsi Semua Siswa
        </button>
      </div>
    </div>
    <div class="flex flex-wrap items-center gap-2" id="containerSlotMateri">
      ${inputsHTML}
    </div>
  `;
}

function tambahSlotMateri() {
  const key = getKunciMateriAktif();
  const daftar = muatMateriUntukKonteksSaatIni();
  daftar.push('');
  state.jumlahMateriAktif = daftar.length;
  state.materiMapelMap[key] = daftar;
  simpanCacheMateriMapel();
  pastikanPanelInputMateriGuru();
}

function hapusSlotMateri(idx) {
  const key = getKunciMateriAktif();
  const daftar = muatMateriUntukKonteksSaatIni();
  daftar.splice(idx, 1);
  state.jumlahMateriAktif = Math.max(3, daftar.length);
  state.materiMapelMap[key] = daftar;
  simpanCacheMateriMapel();
  pastikanPanelInputMateriGuru();
  terapkanMateriKeSemuaBaris(false);
}

function onInputMateriBerubah() {
  const key = getKunciMateriAktif();
  const inputs = document.querySelectorAll('#containerSlotMateri .inp-materi-mapel');
  const daftar = Array.from(inputs).map(inp => inp.value);
  state.materiMapelMap[key] = daftar;
  simpanCacheMateriMapel();
  terapkanMateriKeSemuaBaris(false);
}

function terapkanMateriKeSemuaBaris(paksaSemua = false) {
  const selMapel = document.getElementById('filterMapelNilai');
  const namaMapel = bersihkanNamaMapel(selMapel?.options[selMapel.selectedIndex]?.text || '');
  const materiArr = state.materiMapelMap[getKunciMateriAktif()] || [];

  document.querySelectorAll('#tbodyNilai tr[data-row-nisn]').forEach(tr => {
    const nisn = tr.dataset.rowNisn;
    const tpInputs = tr.querySelectorAll(`.inp-tp-${nisn}`);
    const tpVals = Array.from(tpInputs).map(inp => inp.value);
    const sasVal = document.getElementById(`sas-${nisn}`)?.value || '';
    const calc = Utils.hitungAngkaRapor(tpVals, sasVal, state.bobotSumatif, state.bobotSAS);

    const capEl = document.getElementById(`capaian-${nisn}`);
    if (!capEl) return;

    // Jika paksaSemua = true (tombol Segarkan diklik), atau baris masih berstatus otomatis (belum diedit manual oleh guru)
    if (paksaSemua || capEl.dataset.auto === '1' || !capEl.value.trim()) {
      capEl.value = calc.bulat > 0 ? bangunKalimatCapaianDenganMateri(namaMapel, calc.bulat, materiArr) : '';
      capEl.dataset.auto = '1';
    }
  });
}

// Kaitkan dengan renderTabelNilai dan hitungBarisNilai tanpa merusak logika aslinya
const _origRenderTabelNilai = renderTabelNilai;
renderTabelNilai = function () {
  _origRenderTabelNilai();
  pastikanPanelInputMateriGuru();

  // Pastikan baris yang sudah diedit manual guru tetap berstatus data-auto="0" dan tidak tertimpa
  const tahun = document.getElementById('globalTahun')?.value || '';
  const semester = document.getElementById('globalSemester')?.value || '';
  const kelas = document.getElementById('filterKelasNilai')?.value || '';
  const selMapel = document.getElementById('filterMapelNilai');
  const kodeMapel = selMapel?.value || '';
  const namaMapel = bersihkanNamaMapel(selMapel?.options[selMapel.selectedIndex]?.text || kodeMapel);
  const materiArr = state.materiMapelMap[getKunciMateriAktif()] || [];

  document.querySelectorAll('#tbodyNilai tr[data-row-nisn]').forEach(tr => {
    const nisn = tr.dataset.rowNisn;
    const nama = tr.dataset.rowNama;
    const saved = cariNilaiSiswaUntukMapel(tahun, semester, kelas, nisn, kodeMapel, namaMapel, nama) || {};
    const capEl = document.getElementById(`capaian-${nisn}`);
    if (!capEl) return;

    const teksAsliTersimpan = String(saved.capaian_kompetensi || '').trim();
    const isStandarTemplate = _baseIsTeksTemplateOtomatis(teksAsliTersimpan);

    if (teksAsliTersimpan && !isStandarTemplate) {
      // Ini adalah teks hasil editan manual guru atau teks dengan materi -> pertahankan utuh!
      capEl.value = teksAsliTersimpan;
      // Tandai auto='1' hanya jika formatnya persis hasil generator materi agar bisa ikut update saat materi diubah,
      // sedangkan jika guru mengedit bebas, kunci di auto='0' agar tidak pernah tertimpa.
      const isGeneratedMateri =
        teksAsliTersimpan.includes('khususnya dalam memahami, menerapkan, dan menganalisis materi ') ||
        teksAsliTersimpan.includes('terutama dalam memahami, menerapkan, dan menganalisis materi ');
      capEl.dataset.auto = isGeneratedMateri ? '1' : '0';
    } else if (materiArr.some(m => String(m || '').trim())) {
      const tpInputs = tr.querySelectorAll(`.inp-tp-${nisn}`);
      const tpVals = Array.from(tpInputs).map(inp => inp.value);
      const sasVal = document.getElementById(`sas-${nisn}`)?.value || '';
      const calc = Utils.hitungAngkaRapor(tpVals, sasVal, state.bobotSumatif, state.bobotSAS);
      if (calc.bulat > 0) {
        capEl.value = bangunKalimatCapaianDenganMateri(namaMapel, calc.bulat, materiArr);
        capEl.dataset.auto = '1';
      }
    }
  });
};

const _origHitungBarisNilai = hitungBarisNilai;
hitungBarisNilai = function (nisn) {
  const capEl = document.getElementById(`capaian-${nisn}`);
  const wasManual = capEl && capEl.dataset.auto === '0' && capEl.value.trim() !== '';
  const manualTextBackup = wasManual ? capEl.value : '';

  _origHitungBarisNilai(nisn);

  if (wasManual && capEl) {
    // Kembalikan editan manual guru jika ada perubahan angka nilai
    capEl.value = manualTextBackup;
    capEl.dataset.auto = '0';
  } else if (capEl && capEl.dataset.auto === '1') {
    const selMapel = document.getElementById('filterMapelNilai');
    const namaMapel = bersihkanNamaMapel(selMapel?.options[selMapel.selectedIndex]?.text || '');
    const tpInputs = document.querySelectorAll(`.inp-tp-${nisn}`);
    const tpVals = Array.from(tpInputs).map(inp => inp.value);
    const sasVal = document.getElementById(`sas-${nisn}`)?.value || '';
    const calc = Utils.hitungAngkaRapor(tpVals, sasVal, state.bobotSumatif, state.bobotSAS);
    const materiArr = state.materiMapelMap[getKunciMateriAktif()] || [];
    capEl.value = calc.bulat > 0 ? bangunKalimatCapaianDenganMateri(namaMapel, calc.bulat, materiArr) : '';
  }
};

// Pastikan saat tombol Simpan ke Server diklik, teks pada textarea (termasuk editan manual) langsung dikirim tanpa dipotong
const _origSimpanNilaiMapelKeServer = simpanNilaiMapelKeServer;
simpanNilaiMapelKeServer = async function () {
  // Simpan dulu snapshot teks manual di setiap baris sebelum fungsi simpan berjalan
  const snapshotManual = {};
  document.querySelectorAll('#tbodyNilai tr[data-row-nisn]').forEach(tr => {
    const nisn = tr.dataset.rowNisn;
    const capEl = document.getElementById(`capaian-${nisn}`);
    if (capEl) {
      snapshotManual[nisn] = {
        teks: capEl.value.trim(),
        isAuto: capEl.dataset.auto === '1'
      };
    }
  });

  await _origSimpanNilaiMapelKeServer();

  // Pastikan state lokal & payload membawa teks manual persis seperti di textarea
  const tahun = document.getElementById('globalTahun')?.value || '';
  const semester = document.getElementById('globalSemester')?.value || '';
  const selKelas = document.getElementById('filterKelasNilai');
  const kelas = selKelas?.options[selKelas.selectedIndex]?.value || selKelas?.value || '';
  const selMapel = document.getElementById('filterMapelNilai');
  const kodeMapel = selMapel?.value || '';

  const fixPayload = [];
  Object.entries(snapshotManual).forEach(([nisn, info]) => {
    if (!info.isAuto && info.teks) {
      const key = `${tahun}|${semester}|${kelas}|${nisn}|${kodeMapel}`;
      if (state.raporNilai[key]) {
        state.raporNilai[key].capaian_kompetensi = info.teks;
        fixPayload.push(state.raporNilai[key]);
      }
    }
  });

  if (fixPayload.length > 0) {
    state.raporNilaiList = Object.values(state.raporNilai);
    saveLocalCache();
    try {
      await DBService.upsertRaporNilai(fixPayload);
    } catch (e) {}
  }
};

// 3. Kunci Susunan Mapel per Kelas agar 100% mengikuti pengaturan Admin (tidak menyisipkan mapel ekstra dari rapor_nilai)
getMapelSusunanByKelas = function (kelas) {
  if (state.raporSettingMapel[kelas] && state.raporSettingMapel[kelas].length > 0) {
    return state.raporSettingMapel[kelas]
      .filter(m => m.aktif !== false)
      .sort((a, b) => (a.urutan || 0) - (b.urutan || 0));
  }

  const fk = Utils.deteksiFaseKelompok(kelas);
  const listFase = state.raporSettingMapel[fk] || [];
  if (listFase.length > 0) {
    return listFase
      .filter(m => m.aktif !== false)
      .sort((a, b) => (a.urutan || 0) - (b.urutan || 0));
  }

  return getFilteredMapelForKelas(kelas).map((m, i) => ({
    urutan: i + 1,
    kelompok: 'A',
    kode_mapel: Utils.getMapelKode(m),
    nama_mapel_cetak: bersihkanNamaMapel(Utils.getMapelNama(m)),
    aktif: true
  }));
};
// ================= PERBAIKAN ISOLASI DESKRIPSI PER MAPEL SAAT LOGIN SEBAGAI WALI KELAS =================
selaraskanCapaianKompetensi = function (teksTersimpan, namaMapel, nilaiBulat) {
  const mapelBersih = bersihkanNamaMapel(namaMapel);
  const t = String(teksTersimpan || '').trim();

  // Jika sudah ada teks tersimpan di database (baik hasil materi maupun editan manual guru),
  // kembalikan APA ADANYA tanpa pernah mengambil state materi dari dropdown sesi login sebelumnya!
  if (t && !_baseIsTeksTemplateOtomatis(t)) {
    return t;
  }

  // Hanya jika kosong atau masih template bawaan murni, hasilkan deskripsi standar sesuai masing-masing mapel
  return Number(nilaiBulat) > 0 ? Utils.generateCapaianOtomatis(mapelBersih, nilaiBulat) : '';
};

// Pastikan saat logout / berganti peran ke Wali Kelas, state input materi guru tidak ikut terbawa ke sesi Wali Kelas
const _origMasukKeDashboard = masukKeDashboard;
masukKeDashboard = function () {
  _origMasukKeDashboard();
  if (state.user?.role !== 'GURU') {
    const panelMateri = document.getElementById('panelInputMateriGuru');
    if (panelMateri) panelMateri.remove();
  }
};
// ================= PRIORITASKAN DESKRIPSI TERBARU / KUSTOM SAAT PENCARIAN NILAI RAPOR =================
const _origCariNilaiSiswaUntukMapel = cariNilaiSiswaUntukMapel;
cariNilaiSiswaUntukMapel = function (tahun, semester, kelas, nisn, kodeMapel, namaMapel, namaSiswa = '') {
  const resUtama = _origCariNilaiSiswaUntukMapel(tahun, semester, kelas, nisn, kodeMapel, namaMapel, namaSiswa);

  const tahunClean = normStr(tahun);
  const semClean = normStr(semester);
  const kelasClean = normStr(kelas);
  const nisnClean = normNISN(nisn);
  const siswaClean = normStr(namaSiswa);
  const kodeClean = normStr(kodeMapel);
  const targetNamaBersih = normStr(bersihkanNamaMapel(namaMapel));

  // Cari semua baris kandidat untuk siswa & mapel yang sama (baik cocok kode maupun cocok nama mapel)
  const semuaKandidatMapelIni = state.raporNilaiList.filter(item => {
    const tOk = !tahunClean || normStr(item.tahun_pelajaran) === tahunClean;
    const sOk = !semClean || normStr(item.semester) === semClean;
    const kOk = normStr(item.kelas) === kelasClean;
    if (!tOk || !sOk || !kOk) return false;

    const itemNisn = normNISN(item.nisn);
    const itemNama = normStr(item.nama_siswa);
    const siswaCocok = (nisnClean && itemNisn === nisnClean) || (siswaClean && itemNama === siswaClean);
    if (!siswaCocok) return false;

    const itemKode = normStr(item.kode_mapel);
    const itemNamaMapel = normStr(bersihkanNamaMapel(item.nama_mapel));
    return (kodeClean && itemKode === kodeClean) || (targetNamaBersih && itemNamaMapel === targetNamaBersih);
  });

  if (semuaKandidatMapelIni.length === 0) return resUtama;

  // Jika ada baris milik mapel ini yang sudah memiliki deskripsi kustom / materi (bukan template standar),
  // pastikan baris tersebut yang dipakai!
  const kandidatDenganDeskripsiKustom = [...semuaKandidatMapelIni]
    .reverse()
    .find(item => {
      const cap = String(item.capaian_kompetensi || '').trim();
      return cap && !_baseIsTeksTemplateOtomatis(cap);
    });

  if (kandidatDenganDeskripsiKustom) {
    const baseObj = resUtama || kandidatDenganDeskripsiKustom;
    return {
      ...baseObj,
      nilai_akhir_bulat: kandidatDenganDeskripsiKustom.nilai_akhir_bulat || baseObj.nilai_akhir_bulat,
      nilai_akhir_desimal: kandidatDenganDeskripsiKustom.nilai_akhir_desimal || baseObj.nilai_akhir_desimal,
      capaian_kompetensi: String(kandidatDenganDeskripsiKustom.capaian_kompetensi).trim()
    };
  }

  return resUtama;
};
// ================= PERBAIKAN PASTI SIMPAN DESKRIPSI MANUAL & MATERI KE SUPABASE =================
simpanNilaiMapelKeServer = async function () {
  const tahun = document.getElementById('globalTahun')?.value || '';
  const semester = document.getElementById('globalSemester')?.value || '';
  const selKelas = document.getElementById('filterKelasNilai');
  const kelas = selKelas?.options[selKelas.selectedIndex]?.value || selKelas?.value || '';
  const selMapel = document.getElementById('filterMapelNilai');
  const kodeMapel = selMapel?.value || '';
  const namaMapel = bersihkanNamaMapel(selMapel?.options[selMapel.selectedIndex]?.text || kodeMapel);

  if (!kelas) {
    Utils.showToast('Pilih kelas terlebih dahulu sebelum menyimpan.', true);
    return;
  }

  const rows = document.querySelectorAll('#tbodyNilai tr[data-row-nisn]');
  if (rows.length === 0) {
    Utils.showToast(`Tidak ada baris siswa pada kelas ${kelas}.`, true);
    return;
  }

  const materiArr = (state.materiMapelMap && state.materiMapelMap[getKunciMateriAktif()]) || [];
  const payload = [];

  rows.forEach(tr => {
    const nisn = tr.dataset.rowNisn;
    const namaSiswa = tr.dataset.rowNama;
    const tpInputs = tr.querySelectorAll(`.inp-tp-${nisn}`);
    const tpArr = Array.from(tpInputs).map(i => (i.value === '' ? null : parseFloat(i.value)));
    const sasRaw = document.getElementById(`sas-${nisn}`)?.value ?? '';
    const sasNum = sasRaw === '' ? 0 : parseFloat(sasRaw);
    const calc = Utils.hitungAngkaRapor(tpArr, sasRaw, state.bobotSumatif, state.bobotSAS);

    // Ambil LANGSUNG isi textarea di layar apa adanya!
    const capEl = document.getElementById(`capaian-${nisn}`);
    let teksTextarea = capEl ? capEl.value.trim() : '';

    // Jika textarea benar-benar kosong tapi nilai > 0, baru buatkan otomatis
    if (!teksTextarea && calc.bulat > 0) {
      teksTextarea = bangunKalimatCapaianDenganMateri(namaMapel, calc.bulat, materiArr);
      if (capEl) capEl.value = teksTextarea;
    }

    const key = `${tahun}|${semester}|${kelas}|${nisn}|${kodeMapel}`;
    const record = {
      tahun_pelajaran: tahun,
      semester: semester,
      kelas: kelas,
      nisn: nisn,
      nama_siswa: namaSiswa,
      kode_mapel: kodeMapel,
      nama_mapel: namaMapel,
      nilai_sumatif: tpArr,
      rata_sumatif: Number(calc.rata.toFixed(2)),
      nilai_sas: Number(sasNum.toFixed(2)),
      nilai_akhir_desimal: Number(calc.desimal.toFixed(2)),
      nilai_akhir_bulat: calc.bulat,
      capaian_kompetensi: teksTextarea,
      guru_penginput: state.user?.nama || ''
    };

    state.raporNilai[key] = record;
    payload.push(record);
  });

  state.raporNilaiList = Object.values(state.raporNilai);
  saveLocalCache();

  try {
    const { error } = await DBService.upsertRaporNilai(payload);
    if (error) throw error;
    Utils.showToast(`Tersimpan ${payload.length} nilai & deskripsi ${namaMapel} ke Server.`);
  } catch (err) {
    console.error('Gagal simpan nilai ke server:', err);
    Utils.showToast(`Gagal kirim ke server (${err.message || 'cek tabel rapor_nilai'}), data disimpan lokal.`, true);
  }
};
// ================= SINKRONISASI & PENCOCOKAN DESKRIPSI RAPOR UNTUK WALI KELAS & ADMIN =================
// 1. Pastikan setiap kali Wali Kelas / Admin membuka tab Rekap atau Cetak Rapor F4, data terbaru ditarik dari Supabase
const _origSwitchTab = switchTab;
switchTab = function (tabId) {
  _origSwitchTab(tabId);
  if ((tabId === 'cetak' || tabId === 'rekap') && (state.user?.role === 'WALI_KELAS' || state.user?.role === 'ADMIN')) {
    syncAllFromServer(false).then(() => {
      if (tabId === 'cetak') renderPreviewRapor();
      if (tabId === 'rekap') renderRekapWaliKelas();
    });
  }
};

// 2. Perkuat pencocokan mapel antara data tersimpan di rapor_nilai dengan Susunan Mapel Rapor (Wali Kelas & Admin)
function normalisasiAliasMapel(teks) {
  return normStr(bersihkanNamaMapel(teks))
    .replace(/\bb\.\s*inggris\b/g, 'bahasa inggris')
    .replace(/\bb\.\s*indonesia\b/g, 'bahasa indonesia')
    .replace(/\bpai\b/g, 'pendidikan agama islam dan budi pekerti')
    .replace(/\bpjok\b/g, 'penjasorkes')
    .replace(/\bpkn\b|\bppkn\b/g, 'pendidikan pancasila')
    .replace(/\btkj\b/g, 'teknik komputer dan jaringan')
    .replace(/\btkr\b/g, 'teknik kendaraan ringan')
    .trim();
}

cariNilaiSiswaUntukMapel = function (tahun, semester, kelas, nisn, kodeMapel, namaMapel, namaSiswa = '') {
  const tahunClean = normStr(tahun);
  const semClean = normStr(semester);
  const kelasClean = normStr(kelas);
  const nisnClean = normNISN(nisn);
  const siswaClean = normStr(namaSiswa);
  const kodeClean = normStr(kodeMapel);
  const targetNamaBersih = normStr(bersihkanNamaMapel(namaMapel));
  const targetAlias = normalisasiAliasMapel(namaMapel);

  // Ambil semua baris nilai milik siswa ini pada tahun, semester, dan kelas yang sesuai
  const candidates = state.raporNilaiList.filter(item => {
    const tOk = !tahunClean || normStr(item.tahun_pelajaran) === tahunClean;
    const sOk = !semClean || normStr(item.semester) === semClean;
    const kOk = normStr(item.kelas) === kelasClean;
    if (!tOk || !sOk || !kOk) return false;

    const itemNisn = normNISN(item.nisn);
    const itemNama = normStr(item.nama_siswa);
    return (nisnClean && itemNisn === nisnClean) || (siswaClean && itemNama === siswaClean);
  });

  if (candidates.length === 0) return null;

  // Kumpulkan semua kandidat yang cocok secara kode_mapel ATAU nama_mapel ATAU alias nama mapel
  const matchedList = candidates.filter(item => {
    const itemKode = normStr(item.kode_mapel);
    const itemNama = normStr(bersihkanNamaMapel(item.nama_mapel));
    const itemAlias = normalisasiAliasMapel(item.nama_mapel);

    if (kodeClean && itemKode === kodeClean) return true;
    if (targetNamaBersih && itemNama === targetNamaBersih) return true;
    if (targetAlias && itemAlias === targetAlias) return true;
    if (targetNamaBersih.length >= 6 && (itemNama.includes(targetNamaBersih) || targetNamaBersih.includes(itemNama))) return true;
    if (targetAlias.length >= 6 && (itemAlias.includes(targetAlias) || targetAlias.includes(itemAlias))) return true;
    return false;
  });

  if (matchedList.length === 0) return null;

  // Prioritaskan baris yang memiliki deskripsi kustom / materi (bukan template standar) dan paling baru
  const terbaik =
    [...matchedList].reverse().find(item => {
      const cap = String(item.capaian_kompetensi || '').trim();
      return cap && !_baseIsTeksTemplateOtomatis(cap);
    }) ||
    [...matchedList].reverse().find(item => Number(item.nilai_akhir_bulat) > 0) ||
    matchedList[matchedList.length - 1];

  const capTersimpan = String(terbaik.capaian_kompetensi || '').trim();
  const nilaiBulat = Number(terbaik.nilai_akhir_bulat || 0);

  return {
    ...terbaik,
    capaian_kompetensi: capTersimpan
      ? capTersimpan
      : (nilaiBulat > 0 ? Utils.generateCapaianOtomatis(bersihkanNamaMapel(namaMapel || terbaik.nama_mapel), nilaiBulat) : '')
  };
};
// ================= PASTIKAN DATA NILAI & DESKRIPSI TERBARU DARI SERVER SELALU DIPRIORITASKAN =================
function getWaktuUpdateRowNilai(row) {
  if (!row) return 0;
  const tgl = row.updated_at || row.UPDATED_AT || row.created_at || row.CREATED_AT || '';
  const ts = tgl ? Date.parse(tgl) : NaN;
  if (!isNaN(ts)) return ts;
  const numId = Number(row.id || row.ID || 0);
  return isNaN(numId) ? 0 : numId;
}

const _prevCariNilaiSiswaUntukMapel = cariNilaiSiswaUntukMapel;
cariNilaiSiswaUntukMapel = function (tahun, semester, kelas, nisn, kodeMapel, namaMapel, namaSiswa = '') {
  const tahunClean = normStr(tahun);
  const semClean = normStr(semester);
  const kelasClean = normStr(kelas);
  const nisnClean = normNISN(nisn);
  const siswaClean = normStr(namaSiswa);
  const kodeClean = normStr(kodeMapel);
  const targetNamaBersih = normStr(bersihkanNamaMapel(namaMapel));
  const targetAlias = normalisasiAliasMapel(namaMapel);

  const candidates = state.raporNilaiList.filter(item => {
    const tOk = !tahunClean || normStr(item.tahun_pelajaran) === tahunClean;
    const sOk = !semClean || normStr(item.semester) === semClean;
    const kOk = normStr(item.kelas) === kelasClean;
    if (!tOk || !sOk || !kOk) return false;

    const itemNisn = normNISN(item.nisn);
    const itemNama = normStr(item.nama_siswa);
    return (nisnClean && itemNisn === nisnClean) || (siswaClean && itemNama === siswaClean);
  });

  if (candidates.length === 0) {
    return _prevCariNilaiSiswaUntukMapel(tahun, semester, kelas, nisn, kodeMapel, namaMapel, namaSiswa);
  }

  const matchedList = candidates.filter(item => {
    const itemKode = normStr(item.kode_mapel);
    const itemNama = normStr(bersihkanNamaMapel(item.nama_mapel));
    const itemAlias = normalisasiAliasMapel(item.nama_mapel);

    if (kodeClean && itemKode === kodeClean) return true;
    if (targetNamaBersih && itemNama === targetNamaBersih) return true;
    if (targetAlias && itemAlias === targetAlias) return true;
    if (targetNamaBersih.length >= 6 && (itemNama.includes(targetNamaBersih) || targetNamaBersih.includes(itemNama))) return true;
    if (targetAlias.length >= 6 && (itemAlias.includes(targetAlias) || targetAlias.includes(itemAlias))) return true;
    return false;
  });

  if (matchedList.length === 0) return null;

  // Urutkan dari yang PALING BARU disimpan di Supabase (berdasarkan updated_at / created_at / id terbesar)
  const urutTerbaru = [...matchedList].sort((a, b) => getWaktuUpdateRowNilai(b) - getWaktuUpdateRowNilai(a));

  // Ambil baris terbaru yang memiliki capaian_kompetensi terisi, jika tidak ada ambil baris terbaru
  const terbaik =
    urutTerbaru.find(item => String(item.capaian_kompetensi || '').trim() !== '') ||
    urutTerbaru[0];

  const capTersimpan = String(terbaik.capaian_kompetensi || '').trim();
  const nilaiBulat = Number(terbaik.nilai_akhir_bulat || 0);

  return {
    ...terbaik,
    capaian_kompetensi: capTersimpan
      ? capTersimpan
      : (nilaiBulat > 0 ? Utils.generateCapaianOtomatis(bersihkanNamaMapel(namaMapel || terbaik.nama_mapel), nilaiBulat) : '')
  };
};
// ================= PEMULIHAN DESKRIPSI MATERI/SERVER & FITUR PEMBINA EKSTRAKURIKULER TERISOLASI =================
(function initPemulihanDeskripsiDanEkskul() {
  // --- A. PASTIKAN FORM GURU SELALU MEMUAT DESKRIPSI & MATERI TERBARU DARI SERVER ---
  const _prevRenderTabelNilaiSafe = typeof renderTabelNilai === 'function' ? renderTabelNilai : null;
  if (_prevRenderTabelNilaiSafe) {
    renderTabelNilai = function () {
      _prevRenderTabelNilaiSafe();

      const tahun = document.getElementById('globalTahun')?.value || '';
      const semester = document.getElementById('globalSemester')?.value || '';
      const selKelas = document.getElementById('filterKelasNilai');
      const kelas = selKelas?.options[selKelas.selectedIndex]?.value || selKelas?.value || '';
      const selMapel = document.getElementById('filterMapelNilai');
      const kodeMapel = selMapel?.value || '';
      const namaMapel = bersihkanNamaMapel(selMapel?.options[selMapel.selectedIndex]?.text || kodeMapel);

      // Cari contoh deskripsi tersimpan dari server untuk mapel & kelas ini agar kotak Materi 1..N ikut terisi otomatis
      const tahunClean = normStr(tahun);
      const semClean = normStr(semester);
      const kelasClean = normStr(kelas);
      const kodeClean = normStr(kodeMapel);
      const namaClean = normStr(namaMapel);
      const aliasClean = typeof normalisasiAliasMapel === 'function' ? normalisasiAliasMapel(namaMapel) : namaClean;

      const rowsMapelIni = (state.raporNilaiList || [])
        .filter(item => {
          if (tahunClean && normStr(item.tahun_pelajaran) !== tahunClean) return false;
          if (semClean && normStr(item.semester) !== semClean) return false;
          if (normStr(item.kelas) !== kelasClean) return false;
          const ik = normStr(item.kode_mapel);
          const inama = normStr(bersihkanNamaMapel(item.nama_mapel));
          const ialias = typeof normalisasiAliasMapel === 'function' ? normalisasiAliasMapel(item.nama_mapel) : inama;
          return (kodeClean && ik === kodeClean) || (namaClean && inama === namaClean) || (aliasClean && ialias === aliasClean);
        })
        .sort((a, b) => (typeof getWaktuUpdateRowNilai === 'function' ? getWaktuUpdateRowNilai(b) - getWaktuUpdateRowNilai(a) : 0));

      // Ekstrak daftar materi dari baris server terbaru jika kotak materi masih kosong
      const keyMateri = typeof getKunciMateriAktif === 'function' ? getKunciMateriAktif() : '';
      if (keyMateri && (!state.materiMapelMap[keyMateri] || state.materiMapelMap[keyMateri].every(x => !String(x || '').trim()))) {
        const sampleDenganMateri = rowsMapelIni.find(r => String(r.capaian_kompetensi || '').includes('menganalisis materi '));
        if (sampleDenganMateri) {
          const matchMat = String(sampleDenganMateri.capaian_kompetensi).match(/menganalisis materi\s+(.+?)\.$/);
          if (matchMat && matchMat[1]) {
            const pecahan = matchMat[1]
              .replace(/,\s*serta\s+/g, ', ')
              .replace(/\s+dan\s+/g, ', ')
              .split(',')
              .map(s => s.trim())
              .filter(Boolean);
            if (pecahan.length > 0) {
              state.materiMapelMap[keyMateri] = pecahan;
              if (typeof simpanCacheMateriMapel === 'function') simpanCacheMateriMapel();
              if (typeof pastikanPanelInputMateriGuru === 'function') pastikanPanelInputMateriGuru();
            }
          }
        }
      }

      // Isi ulang setiap baris textarea siswa dengan data terbaru dari server
      document.querySelectorAll('#tbodyNilai tr[data-row-nisn]').forEach(tr => {
        const nisn = tr.dataset.rowNisn;
        const nama = tr.dataset.rowNama;
        const capEl = document.getElementById(`capaian-${nisn}`);
        if (!capEl) return;

        const saved = cariNilaiSiswaUntukMapel(tahun, semester, kelas, nisn, kodeMapel, namaMapel, nama);
        const capServer = String(saved?.capaian_kompetensi || '').trim();
        if (capServer) {
          capEl.value = capServer;
          const isTemplateMurni = typeof _baseIsTeksTemplateOtomatis === 'function' ? _baseIsTeksTemplateOtomatis(capServer) : false;
          const isMateriGen = capServer.includes('khususnya dalam memahami, menerapkan, dan menganalisis materi ') ||
                              capServer.includes('terutama dalam memahami, menerapkan, dan menganalisis materi ');
          capEl.dataset.auto = (isTemplateMurni || isMateriGen) ? '1' : '0';
        }
      });
    };
  }

  // --- B. MODUL EKSTRAKURIKULER TERISOLASI PENUH (TIDAK MENIMPA FUNGSI INTI) ---
  const EKSKUL_DEFAULT_TEMPLATES = {
    'Pramuka': [
      'Sangat aktif mengikuti kegiatan Pramuka, disiplin, mandiri, dan menguasai keterampilan kepramukaan.',
      'Aktif mengikuti kegiatan Pramuka, disiplin, serta mampu bekerja sama dalam tim.',
      'Cukup aktif mengikuti kegiatan Pramuka, masih perlu meningkatkan kedisiplinan dan keterampilan.',
      'Kurang aktif mengikuti kegiatan Pramuka, perlu bimbingan kehadiran dan materi dasar.'
    ],
    'TBQ (Tulis Baca Qur\'an)': [
      'Sangat aktif mengikuti kegiatan TBQ, fasih membaca dan rapi menulis Al-Qur\'an.',
      'Aktif mengikuti kegiatan TBQ, lancar membaca serta baik dalam menulis Al-Qur\'an.',
      'Cukup aktif mengikuti kegiatan TBQ, masih perlu bimbingan tajwid dan menulis Al-Qur\'an.',
      'Kurang aktif mengikuti kegiatan TBQ, perlu pendampingan dasar membaca dan menulis Al-Qur\'an.'
    ]
  };

  window.EkskulModule = {
    config: {
      'Pramuka': { nama: '', nip: '-', no_hp: '', kelas: [] },
      'TBQ (Tulis Baca Qur\'an)': { nama: '', nip: '-', no_hp: '', kelas: [] }
    },

    getOpsiPredikat(jenis) {
      const nama = String(jenis || '').trim();
      if (EKSKUL_DEFAULT_TEMPLATES[nama]) return EKSKUL_DEFAULT_TEMPLATES[nama];
      return [
        `Sangat aktif mengikuti kegiatan ${nama}, disiplin, terampil, dan menunjukkan prestasi yang sangat baik.`,
        `Aktif mengikuti kegiatan ${nama}, disiplin, serta mampu bekerja sama dalam tim dengan baik.`,
        `Cukup aktif mengikuti kegiatan ${nama}, masih perlu meningkatkan kedisiplinan dan keterampilan.`,
        `Kurang aktif mengikuti kegiatan ${nama}, perlu bimbingan kehadiran dan pembinaan dasar.`
      ];
    },

    muatConfig() {
      const base = {
        'Pramuka': { nama: '', nip: '-', no_hp: '', kelas: [] },
        'TBQ (Tulis Baca Qur\'an)': { nama: '', nip: '-', no_hp: '', kelas: [] }
      };
      let hasil = { ...base };

      try {
        const raw = localStorage.getItem('enilai_pembina_ekskul_v2');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') hasil = { ...hasil, ...parsed };
        }
      } catch (e) {}

      const rows = (state.raporSettingMapel && state.raporSettingMapel['EKSKUL_PEMBINA']) || [];
      if (rows.length > 0) {
        const dariServer = {};
        rows.forEach(row => {
          const jenis = String(row.kode_mapel || '').trim();
          if (!jenis) return;
          let info = {};
          try { info = JSON.parse(row.nama_mapel_cetak || '{}'); } catch (e) {}
          dariServer[jenis] = {
            nama: info.nama || '',
            nip: info.nip || '-',
            no_hp: info.no_hp || '',
            kelas: Array.isArray(info.kelas) ? info.kelas : []
          };
        });
        hasil = { ...base, ...dariServer };
      }

      this.config = hasil;
    },

    simpanCache() {
      try {
        localStorage.setItem('enilai_pembina_ekskul_v2', JSON.stringify(this.config));
      } catch (e) {}
    },

    pasangOpsiLogin() {
      const selRole = document.getElementById('loginRole');
      if (!selRole) return;
      if (!Array.from(selRole.options).some(o => o.value === 'PEMBINA_EKSKUL')) {
        const opt = document.createElement('option');
        opt.value = 'PEMBINA_EKSKUL';
        opt.textContent = 'Pembina Ekstrakurikuler (Pramuka / TBQ / Lainnya)';
        selRole.appendChild(opt);
      }
    },

    pasangContainerDom() {
      const mainEl = document.querySelector('#mainApp main') || document.getElementById('tab-admin-mapel')?.parentElement;
      if (!mainEl) return;

      if (!document.getElementById('tab-admin-ekskul')) {
        const secAdmin = document.createElement('section');
        secAdmin.id = 'tab-admin-ekskul';
        secAdmin.className = 'tab-panel hidden space-y-4';
        secAdmin.innerHTML = `
          <div class="bg-white rounded-xl shadow-sm border border-slate-200 p-4 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h2 class="font-bold text-base text-slate-800">Penetapan Pembina Ekstrakurikuler &amp; Kelas Binaan</h2>
                <p class="text-xs text-slate-500">Pilih guru pembina untuk masing-masing ekstrakurikuler dan centang kelas yang menjadi binaannya.</p>
              </div>
              <button type="button" onclick="EkskulModule.simpanKeServer()"
                class="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-lg shadow">
                Simpan Penetapan Pembina ke Server
              </button>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 bg-blue-50/80 border border-blue-200 rounded-xl p-3 text-xs">
              <div class="flex flex-wrap items-center gap-2 flex-1">
                <span class="font-bold text-blue-950 whitespace-nowrap">+ Tambah Ekstrakurikuler Baru:</span>
                <input type="text" id="inputNamaEkskulBaru"
                  placeholder="Contoh: PMR, Paskibra, Futsal, Rohis, Seni Tari..."
                  class="border border-blue-300 bg-white rounded-lg px-3 py-1.5 text-xs font-medium w-64 sm:w-72 focus:ring-2 focus:ring-blue-500 focus:outline-none" />
                <button type="button" onclick="EkskulModule.tambahJenisBaru()"
                  class="px-3.5 py-1.5 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-lg shadow-sm whitespace-nowrap">
                  + Tambahkan
                </button>
              </div>
              <span class="text-[11px] text-slate-600">Klik <b>Simpan Penetapan Pembina ke Server</b> setelah selesai mengatur.</span>
            </div>

            <div id="containerAdminEkskulCards" class="grid grid-cols-1 lg:grid-cols-2 gap-4"></div>
          </div>
        `;
        mainEl.appendChild(secAdmin);
      }

      if (!document.getElementById('tab-pembina-ekskul')) {
        const secPembina = document.createElement('section');
        secPembina.id = 'tab-pembina-ekskul';
        secPembina.className = 'tab-panel hidden space-y-4';
        secPembina.innerHTML = `
          <div class="bg-white rounded-xl shadow-sm border border-slate-200 p-4 space-y-4">
            <div class="flex flex-wrap items-end justify-between gap-3 border-b border-slate-100 pb-3">
              <div class="flex flex-wrap items-end gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-slate-600 mb-1">Ekstrakurikuler Binaan</label>
                  <select id="filterJenisEkskulPembina" onchange="EkskulModule.onJenisChange(true)"
                    class="border border-slate-300 bg-white rounded-lg px-3 py-1.5 text-xs font-bold text-blue-900 min-w-[210px]"></select>
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-slate-600 mb-1">Kelas Binaan</label>
                  <select id="filterKelasEkskulPembina" onchange="EkskulModule.renderTabelPembina()"
                    class="border border-slate-300 bg-white rounded-lg px-3 py-1.5 text-xs font-bold text-slate-800 min-w-[150px]"></select>
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-slate-600 mb-1">Isi Massal Semua Siswa Kelas Ini</label>
                  <div class="flex items-center gap-1.5">
                    <select id="selectTemplateMassalEkskul"
                      class="border border-amber-300 bg-amber-50/70 rounded-lg px-2.5 py-1.5 text-xs font-medium max-w-[260px]"></select>
                    <button type="button" onclick="EkskulModule.terapkanMassal()"
                      class="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg whitespace-nowrap">
                      Terapkan ke Semua
                    </button>
                  </div>
                </div>
              </div>
              <button type="button" onclick="EkskulModule.simpanDeskripsiPembina()"
                class="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold rounded-lg shadow">
                Simpan Deskripsi ke Server
              </button>
            </div>

            <div class="overflow-x-auto border border-slate-200 rounded-xl">
              <table class="w-full text-xs border-collapse">
                <thead class="bg-slate-100 text-slate-700 font-bold">
                  <tr>
                    <th class="p-2.5 text-center border-r border-b border-slate-300 w-10">No</th>
                    <th class="p-2.5 text-left border-r border-b border-slate-300 w-28">NISN</th>
                    <th class="p-2.5 text-left border-r border-b border-slate-300 min-w-[190px]">Nama Peserta Didik</th>
                    <th class="p-2.5 text-left border-r border-b border-slate-300 min-w-[280px]">Pilihan Predikat / Deskripsi Cepat</th>
                    <th class="p-2.5 text-left border-b border-slate-300 min-w-[300px]">Deskripsi Tampil di Rapor (Dapat Disesuaikan)</th>
                  </tr>
                </thead>
                <tbody id="tbodyPembinaEkskul" class="divide-y divide-slate-200"></tbody>
              </table>
            </div>
          </div>
        `;
        mainEl.appendChild(secPembina);
      }
    },

    bukaTabAdminEkskul() {
      this.pasangContainerDom();
      this.muatConfig();
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));
      document.querySelectorAll('.nav-tab-btn').forEach(b => {
        b.classList.remove('bg-blue-600', 'text-white');
        b.classList.add('text-slate-300');
      });
      const panel = document.getElementById('tab-admin-ekskul');
      const btn = document.getElementById('navbtn-admin-ekskul');
      if (panel) panel.classList.remove('hidden');
      if (btn) {
        btn.classList.add('bg-blue-600', 'text-white');
        btn.classList.remove('text-slate-300');
      }
      this.renderAdminCards();
    },

    renderAdminCards() {
      const container = document.getElementById('containerAdminEkskulCards');
      if (!container) return;

      const kelasList = getUniqueKelasList();
      const jenisList = Object.keys(this.config);

      container.innerHTML = jenisList.map((jenis, jIdx) => {
        const cfg = this.config[jenis] || { nama: '', nip: '-', no_hp: '', kelas: [] };
        const selectedKelasSet = new Set((cfg.kelas || []).map(k => normStr(k)));
        const isBawaan = Boolean(EKSKUL_DEFAULT_TEMPLATES[jenis]);

        const guruOpts = `<option value="">-- Pilih Guru Pembina ${jenis} --</option>` +
          state.guru.map(g => {
            const nama = Utils.getGuruNama(g);
            const nip = Utils.getGuruNIP(g);
            const hp = Utils.getGuruHP(g);
            const isSel = (cfg.no_hp && Utils.normalizePhone(cfg.no_hp) === hp) || (cfg.nama && normStr(cfg.nama) === normStr(nama));
            return `<option value="${nama}|${nip}|${hp}" ${isSel ? 'selected' : ''}>${nama} (${hp || 'Tanpa HP'})</option>`;
          }).join('');

        const checklistHTML = kelasList.map(k => {
          const checked = selectedKelasSet.has(normStr(k)) ? 'checked' : '';
          return `
            <label class="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-blue-50/60 cursor-pointer text-xs">
              <input type="checkbox" value="${k}" ${checked}
                class="chk-kelas-ekskul-${jIdx} rounded border-slate-300 text-blue-600 focus:ring-blue-500" />
              <span class="font-semibold text-slate-700">${k}</span>
            </label>
          `;
        }).join('');

        const btnHapus = !isBawaan
          ? `<button type="button" onclick="EkskulModule.hapusJenisTambahan('${jenis.replace(/'/g, "\\'")}')"
              class="px-2 py-0.5 bg-rose-100 hover:bg-rose-200 text-rose-700 rounded text-[11px] font-bold">Hapus</button>`
          : '';

        return `
          <div class="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-3" data-ekskul-card="${jIdx}" data-ekskul-jenis="${jenis.replace(/"/g, '&quot;')}">
            <div class="flex items-center justify-between gap-2">
              <span class="px-2.5 py-1 rounded-full bg-blue-100 text-blue-900 font-bold text-xs">${jIdx + 1}. Ekstrakurikuler ${jenis}</span>
              <div class="flex items-center gap-2">
                <span class="text-[11px] font-semibold text-emerald-700">${selectedKelasSet.size} kelas dipilih</span>
                ${btnHapus}
              </div>
            </div>

            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">Guru Pembina</label>
              <select class="sel-pembina-ekskul w-full border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white font-semibold">
                ${guruOpts}
              </select>
            </div>

            <div>
              <div class="flex items-center justify-between mb-1.5">
                <label class="text-[11px] font-bold text-slate-600">Checklist Kelas Binaan:</label>
                <div class="space-x-2 text-[11px]">
                  <button type="button" onclick="EkskulModule.setChecklist(${jIdx}, true)" class="text-blue-700 hover:underline font-semibold">Pilih Semua</button>
                  <span class="text-slate-300">|</span>
                  <button type="button" onclick="EkskulModule.setChecklist(${jIdx}, false)" class="text-rose-600 hover:underline font-semibold">Kosongkan</button>
                </div>
              </div>
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-56 overflow-y-auto p-1">
                ${checklistHTML || '<p class="text-xs text-slate-400 col-span-3">Data kelas belum tersedia.</p>'}
              </div>
            </div>
          </div>
        `;
      }).join('');
    },

    setChecklist(jIdx, status) {
      document.querySelectorAll(`.chk-kelas-ekskul-${jIdx}`).forEach(cb => { cb.checked = status; });
    },

    bacaInputKartuSementara() {
      document.querySelectorAll('#containerAdminEkskulCards [data-ekskul-card]').forEach((card, idx) => {
        const jenis = card.dataset.ekskulJenis;
        const selVal = card.querySelector('.sel-pembina-ekskul')?.value || '';
        const [nama = '', nip = '-', no_hp = ''] = selVal ? selVal.split('|') : ['', '-', ''];
        const kelasChecked = Array.from(card.querySelectorAll(`.chk-kelas-ekskul-${idx}:checked`)).map(cb => cb.value);
        this.config[jenis] = { nama, nip, no_hp, kelas: kelasChecked };
      });
    },

    tambahJenisBaru() {
      const inp = document.getElementById('inputNamaEkskulBaru');
      const namaBaru = String(inp?.value || '').trim();
      if (!namaBaru) {
        Utils.showToast('Ketik nama kegiatan ekstrakurikuler baru terlebih dahulu.', true);
        return;
      }
      this.bacaInputKartuSementara();
      if (Object.keys(this.config).some(k => normStr(k) === normStr(namaBaru))) {
        Utils.showToast(`Ekstrakurikuler "${namaBaru}" sudah ada.`, true);
        return;
      }
      this.config[namaBaru] = { nama: '', nip: '-', no_hp: '', kelas: [] };
      this.simpanCache();
      if (inp) inp.value = '';
      this.renderAdminCards();
      Utils.showToast(`Ekstrakurikuler "${namaBaru}" ditambahkan. Pilih pembina & kelas binaan lalu Simpan ke Server.`);
    },

    hapusJenisTambahan(jenis) {
      if (EKSKUL_DEFAULT_TEMPLATES[jenis]) return;
      this.bacaInputKartuSementara();
      delete this.config[jenis];
      this.simpanCache();
      this.renderAdminCards();
      Utils.showToast(`Ekstrakurikuler "${jenis}" dihapus. Klik Simpan Penetapan Pembina ke Server.`);
    },

    async simpanKeServer() {
      this.bacaInputKartuSementara();
      const payloadRecords = Object.entries(this.config).map(([jenis, cfg], idx) => ({
        fase_key: 'EKSKUL_PEMBINA',
        urutan: idx + 1,
        kelompok: 'EKSKUL',
        kode_mapel: jenis,
        nama_mapel_cetak: JSON.stringify(cfg),
        aktif: true
      }));

      state.raporSettingMapel['EKSKUL_PEMBINA'] = payloadRecords;
      this.simpanCache();
      saveLocalCache();
      this.renderAdminCards();

      try {
        const { error } = await DBService.replaceSettingMapel('EKSKUL_PEMBINA', payloadRecords);
        if (error) throw error;
        Utils.showToast('Penetapan Pembina Ekstrakurikuler berhasil disimpan ke Server.');
      } catch (err) {
        Utils.showToast('Penetapan Pembina tersimpan di cache lokal.', true);
      }
    },

    bukaDashboardPembina(tugasEkskul) {
      this.pasangContainerDom();
      document.getElementById('loginScreen').classList.add('hidden');
      document.getElementById('mainApp').classList.remove('hidden');
      document.getElementById('roleBadge').textContent = 'PEMBINA EKSTRAKURIKULER';
      document.getElementById('userInfoSubtitle').textContent = `${state.user.nama} • ${APP_CONFIG.NAMA_SEKOLAH}`;

      const nav = document.getElementById('navTabs');
      nav.innerHTML = `
        <button type="button" id="navbtn-pembina-ekskul"
          class="nav-tab-btn px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition bg-blue-600 text-white">
          1. Input Deskripsi Ekstrakurikuler Siswa Binaan
        </button>
      `;

      document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));
      document.getElementById('tab-pembina-ekskul')?.classList.remove('hidden');

      const selJenis = document.getElementById('filterJenisEkskulPembina');
      if (selJenis) {
        selJenis.innerHTML = tugasEkskul.map(t => `<option value="${t.jenis}">${t.jenis}</option>`).join('');
      }
      this.onJenisChange(true);
    },

    onJenisChange(renderTable = true) {
      const tugas = state.user?.tugasEkskul || [];
      const selJenis = document.getElementById('filterJenisEkskulPembina');
      const selKelas = document.getElementById('filterKelasEkskulPembina');
      const selMassal = document.getElementById('selectTemplateMassalEkskul');
      if (!selJenis || !selKelas) return;

      const jenisAktif = selJenis.value;
      const tugasObj = tugas.find(t => t.jenis === jenisAktif) || tugas[0];
      const kelasBinaan = tugasObj ? tugasObj.kelas : [];

      const prevKelas = selKelas.value;
      selKelas.innerHTML = kelasBinaan.map(k => `<option value="${k}">${k}</option>`).join('');
      if (prevKelas && kelasBinaan.includes(prevKelas)) selKelas.value = prevKelas;

      if (selMassal) {
        const opsiList = this.getOpsiPredikat(jenisAktif);
        selMassal.innerHTML = `<option value="">-- Pilih Predikat Massal --</option>` +
          opsiList.map((teks, i) => `<option value="${teks.replace(/"/g, '&quot;')}">${i + 1}. ${teks}</option>`).join('');
      }

      if (renderTable) this.renderTabelPembina();
    },

    terapkanMassal() {
      const val = document.getElementById('selectTemplateMassalEkskul')?.value || '';
      if (!val) {
        Utils.showToast('Pilih salah satu deskripsi massal terlebih dahulu.', true);
        return;
      }
      document.querySelectorAll('#tbodyPembinaEkskul tr[data-ekskul-nisn]').forEach(tr => {
        const nisn = tr.dataset.ekskulNisn;
        const sel = document.getElementById(`sel-ekskul-${nisn}`);
        const txt = document.getElementById(`txt-ekskul-${nisn}`);
        if (sel) sel.value = val;
        if (txt) txt.value = val;
      });
      Utils.showToast('Deskripsi massal diterapkan ke seluruh siswa di kelas ini.');
    },

    renderTabelPembina() {
      const tahun = document.getElementById('globalTahun')?.value || '2026/2027';
      const semester = document.getElementById('globalSemester')?.value || 'Ganjil';
      const jenisAktif = document.getElementById('filterJenisEkskulPembina')?.value || '';
      const kelas = document.getElementById('filterKelasEkskulPembina')?.value || '';
      const tbody = document.getElementById('tbodyPembinaEkskul');
      if (!tbody || !kelas) return;

      const opsiList = this.getOpsiPredikat(jenisAktif);
      const siswaKelas = state.siswa
        .filter(s => normStr(Utils.getSiswaKelas(s)) === normStr(kelas))
        .sort((a, b) => Utils.getSiswaNama(a).localeCompare(Utils.getSiswaNama(b), 'id'));

      if (siswaKelas.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="p-6 text-center text-slate-500">Tidak ada data siswa pada kelas ${kelas}.</td></tr>`;
        return;
      }

      tbody.innerHTML = siswaKelas.map((s, idx) => {
        const nisn = Utils.getSiswaNISN(s);
        const nama = Utils.getSiswaNama(s);
        const savedPel = state.raporPelengkap[`${tahun}|${semester}|${kelas}|${nisn}`];
        const ekskulArr = Array.isArray(savedPel?.data_ekskul) ? savedPel.data_ekskul : [];
        const existingItem = ekskulArr.find(item => normStr(item.kegiatan) === normStr(jenisAktif));
        const ketTersimpan = existingItem?.keterangan || '';

        const dropdownOpts = `<option value="">-- Pilih Deskripsi ${jenisAktif} --</option>` +
          opsiList.map((teks, i) => {
            const selected = ketTersimpan === teks ? 'selected' : '';
            return `<option value="${teks.replace(/"/g, '&quot;')}" ${selected}>${i + 1}. ${teks}</option>`;
          }).join('');

        return `
          <tr class="hover:bg-slate-50" data-ekskul-nisn="${nisn}">
            <td class="p-2 text-center border-r border-slate-200 text-slate-500">${idx + 1}</td>
            <td class="p-2 border-r border-slate-200 font-mono text-slate-600">${nisn}</td>
            <td class="p-2 border-r border-slate-200 font-semibold text-slate-800">${nama}</td>
            <td class="p-1.5 border-r border-slate-200">
              <select id="sel-ekskul-${nisn}"
                onchange="document.getElementById('txt-ekskul-${nisn}').value = this.value"
                class="w-full border border-slate-300 rounded-lg px-2 py-1.5 text-xs bg-white">
                ${dropdownOpts}
              </select>
            </td>
            <td class="p-1.5">
              <textarea rows="2" id="txt-ekskul-${nisn}"
                placeholder="Pilih dropdown di samping atau ketik penyesuaian deskripsi..."
                class="w-full border border-slate-300 rounded-lg px-2.5 py-1 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none">${ketTersimpan}</textarea>
            </td>
          </tr>
        `;
      }).join('');
    },

    async simpanDeskripsiPembina() {
      const tahun = document.getElementById('globalTahun')?.value || '2026/2027';
      const semester = document.getElementById('globalSemester')?.value || 'Ganjil';
      const jenisAktif = document.getElementById('filterJenisEkskulPembina')?.value || '';
      const kelas = document.getElementById('filterKelasEkskulPembina')?.value || '';
      if (!jenisAktif || !kelas) return;

      const rows = document.querySelectorAll('#tbodyPembinaEkskul tr[data-ekskul-nisn]');
      let tersimpanCount = 0;
      let adaErrorServer = false;

      for (const tr of rows) {
        const nisn = tr.dataset.ekskulNisn;
        const ketBaru = document.getElementById(`txt-ekskul-${nisn}`)?.value.trim() || '';
        const key = `${tahun}|${semester}|${kelas}|${nisn}`;

        const siswaObj = state.siswa.find(s => Utils.getSiswaNISN(s) === nisn);
        const absDefault = siswaObj ? hitungAbsensiDariServer(siswaObj) : { sakit: 0, izin: 0, alpa: 0 };

        const existing = state.raporPelengkap[key] || {
          tahun_pelajaran: tahun,
          semester: semester,
          kelas: kelas,
          nisn: nisn,
          data_pkl: [],
          data_ekskul: [],
          sakit: absDefault.sakit,
          izin: absDefault.izin,
          tanpa_keterangan: absDefault.alpa,
          tanggal_cetak: document.getElementById('inputTanggalCetak')?.value?.trim() || 'Wakatobi, 19 Desember 2026'
        };

        const ekskulLain = (Array.isArray(existing.data_ekskul) ? existing.data_ekskul : [])
          .filter(item => normStr(item.kegiatan) !== normStr(jenisAktif));

        if (ketBaru) {
          ekskulLain.push({ kegiatan: jenisAktif, keterangan: ketBaru });
        }

        const record = { ...existing, data_ekskul: ekskulLain };
        delete record.id;
        state.raporPelengkap[key] = record;

        try {
          const { error } = await DBService.upsertPelengkap(record);
          if (error) throw error;
          tersimpanCount++;
        } catch (err) {
          adaErrorServer = true;
        }
      }

      saveLocalCache();
      if (!adaErrorServer) {
        Utils.showToast(`Berhasil menyimpan ${tersimpanCount} deskripsi ${jenisAktif} kelas ${kelas} ke Server.`);
      } else {
        Utils.showToast(`Deskripsi ${jenisAktif} tersimpan di cache lokal (sebagian gagal sinkron server).`, true);
      }
    }
  };

  // Pasang opsi login & listener terisolasi untuk PEMBINA_EKSKUL
  EkskulModule.pasangOpsiLogin();
  EkskulModule.muatConfig();

  const loginRoleEl = document.getElementById('loginRole');
  const loginFormEl = document.getElementById('loginForm');

  if (loginRoleEl) {
    loginRoleEl.addEventListener('change', (e) => {
      if (e.target.value === 'PEMBINA_EKSKUL') {
        const label = document.getElementById('loginUserLabel');
        const input = document.getElementById('loginUsername');
        if (label) label.textContent = 'Nomor HP Pembina Ekstrakurikuler';
        if (input) input.placeholder = 'Contoh: 085298875399';
      }
    });
  }

  if (loginFormEl) {
    loginFormEl.addEventListener('submit', async (e) => {
      if (document.getElementById('loginRole')?.value !== 'PEMBINA_EKSKUL') return;
      e.preventDefault();
      e.stopImmediatePropagation();

      const userRaw = document.getElementById('loginUsername').value.trim();
      const passRaw = document.getElementById('loginPassword').value.trim();
      const alertBox = document.getElementById('loginAlert');
      alertBox.classList.add('hidden');

      if (state.guru.length === 0) await syncAllFromServer(false);
      EkskulModule.muatConfig();

      const hpInput = Utils.normalizePhone(userRaw);
      const foundGuru = state.guru.find(g => Utils.getGuruHP(g) === hpInput);
      if (!foundGuru) {
        alertBox.textContent = 'Nomor HP tidak ditemukan pada data guru di Server.';
        alertBox.classList.remove('hidden');
        return;
      }

      const validPass = String(foundGuru.password || foundGuru.PASSWORD || '123456').trim();
      if (passRaw !== validPass && passRaw !== '123456') {
        alertBox.textContent = 'Kata sandi salah. Gunakan sandi default 123456.';
        alertBox.classList.remove('hidden');
        return;
      }

      const namaGuru = Utils.getGuruNama(foundGuru);
      const tugasEkskul = [];
      Object.entries(EkskulModule.config).forEach(([jenis, cfg]) => {
        const cocokHP = cfg.no_hp && Utils.normalizePhone(cfg.no_hp) === hpInput;
        const cocokNama = cfg.nama && normStr(cfg.nama) === normStr(namaGuru);
        if ((cocokHP || cocokNama) && Array.isArray(cfg.kelas) && cfg.kelas.length > 0) {
          tugasEkskul.push({ jenis, kelas: cfg.kelas });
        }
      });

      if (tugasEkskul.length === 0) {
        alertBox.textContent = 'Akun Anda belum ditetapkan sebagai Pembina Ekstrakurikuler atau kelas binaan belum dicentang oleh Admin.';
        alertBox.classList.remove('hidden');
        return;
      }

      state.user = {
        role: 'PEMBINA_EKSKUL',
        nama: namaGuru,
        nip: Utils.getGuruNIP(foundGuru),
        no_hp: hpInput,
        mapelList: [],
        kelasBinaan: '',
        tugasEkskul
      };

      EkskulModule.bukaDashboardPembina(tugasEkskul);
    }, true);
  }

  // Sisipkan tombol tab "5. Pembina Ekstrakurikuler" khusus saat Admin masuk tanpa menimpa buildNavigationByRole
  const navTabsEl = document.getElementById('navTabs');
  if (navTabsEl && typeof MutationObserver !== 'undefined') {
    const obs = new MutationObserver(() => {
      if (state.user?.role === 'ADMIN' && !document.getElementById('navbtn-admin-ekskul')) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'navbtn-admin-ekskul';
        btn.onclick = () => EkskulModule.bukaTabAdminEkskul();
        btn.className = 'nav-tab-btn px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition text-slate-300 hover:bg-slate-700';
        btn.textContent = '5. Pembina Ekstrakurikuler';
        navTabsEl.appendChild(btn);
      }
    });
    obs.observe(navTabsEl, { childList: true });
  }
})();
// ================= BLOKIR TOTAL SEMUA MAPEL "(MENGULANG)" DI SELURUH APLIKASI E-NILAI =================
(function initBlokirTotalMapelMengulang() {
  const isMengulang = (teks) => /\(\s*mengulang\s*\)/i.test(String(teks || ''));

  function bersihkanDataMengulangDariState() {
    // 1. Saring keluar dari daftar master mapel di memori e-Nilai
    if (Array.isArray(state.mapel)) {
      state.mapel = state.mapel.filter(m =>
        !isMengulang(Utils.getMapelNama(m)) && !isMengulang(Utils.getMapelKode(m))
      );
    }

    // 2. Saring keluar dari seluruh susunan mapel per kelas / fase (termasuk jika terlanjur tersimpan di server/cache)
    if (state.raporSettingMapel && typeof state.raporSettingMapel === 'object') {
      Object.keys(state.raporSettingMapel).forEach(key => {
        if (key === 'EKSKUL_PEMBINA') return;
        if (Array.isArray(state.raporSettingMapel[key])) {
          state.raporSettingMapel[key] = state.raporSettingMapel[key]
            .filter(item => !isMengulang(item.nama_mapel_cetak) && !isMengulang(item.kode_mapel))
            .map((item, idx) => ({ ...item, urutan: idx + 1 }));
        }
      });
    }

    // 3. Saring keluar dari daftar nilai rapor yang dimuat di memori sehingga tidak pernah terbaca ke rapor/rekap
    if (Array.isArray(state.raporNilaiList)) {
      state.raporNilaiList = state.raporNilaiList.filter(row =>
        !isMengulang(row.nama_mapel) && !isMengulang(row.kode_mapel)
      );
    }
    if (state.raporNilai && typeof state.raporNilai === 'object') {
      Object.keys(state.raporNilai).forEach(k => {
        const row = state.raporNilai[k];
        if (row && (isMengulang(row.nama_mapel) || isMengulang(row.kode_mapel))) {
          delete state.raporNilai[k];
        }
      });
    }
  }

  // Jalankan pembersihan setiap kali data baru ditarik dari server atau cache lokal dimuat
  const _origSyncAllFromServerMengulang = syncAllFromServer;
  syncAllFromServer = async function (notify = false) {
    await _origSyncAllFromServerMengulang(notify);
    bersihkanDataMengulangDariState();
    if (state.user) {
      populateAllDropdowns();
      refreshActiveView();
    }
  };

  const _origLoadLocalCacheMengulang = loadLocalCache;
  loadLocalCache = function () {
    _origLoadLocalCacheMengulang();
    bersihkanDataMengulangDariState();
  };

  // Pastikan dropdown guru juga tidak pernah menampilkan mapel "(Mengulang)"
  const _origUpdateDropdownGuruMengulang = updateDropdownMapelUntukKelas;
  updateDropdownMapelUntukKelas = function (kelasAktif) {
    bersihkanDataMengulangDariState();
    _origUpdateDropdownGuruMengulang(kelasAktif);

    const selMapel = document.getElementById('filterMapelNilai');
    if (selMapel) {
      Array.from(selMapel.options).forEach(opt => {
        if (isMengulang(opt.text) || isMengulang(opt.value)) opt.remove();
      });
    }
    const badges = document.getElementById('mapelQuickBadges');
    if (badges) {
      Array.from(badges.querySelectorAll('button')).forEach(btn => {
        if (isMengulang(btn.textContent)) btn.remove();
      });
    }
  };

  // Pastikan susunan mapel cetak per kelas selalu bersih dari "(Mengulang)"
  const _origGetMapelSusunanMengulang = getMapelSusunanByKelas;
  getMapelSusunanByKelas = function (kelas) {
    bersihkanDataMengulangDariState();
    const list = _origGetMapelSusunanMengulang(kelas) || [];
    return list.filter(m => !isMengulang(m.nama_mapel_cetak) && !isMengulang(m.kode_mapel));
  };

  // Jalankan langsung saat skrip dimuat
  bersihkanDataMengulangDariState();
})();
// ================= SINKRON PEMBLOKIRAN "(MENGULANG)" PADA HASIL UJIAN SAS & ALIAS MAPEL =================
(function initBlokirMengulangHasilUjianDanAlias() {
  const isMengulang = (teks) => /\(\s*mengulang\s*\)/i.test(String(teks || ''));

  function saringHasilUjianMengulang() {
    if (Array.isArray(state.hasilUjian)) {
      state.hasilUjian = state.hasilUjian.filter(h =>
        !isMengulang(h.kode_mapel) &&
        !isMengulang(h.KODE_MAPEL) &&
        !isMengulang(h.mapel) &&
        !isMengulang(h.MAPEL) &&
        !isMengulang(h.nama_mapel) &&
        !isMengulang(h.NAMA_MAPEL)
      );
    }
  }

  // 1. Saring hasil_ujian setiap kali sinkronisasi server berjalan agar nilai SAS "(Mengulang)" tidak pernah tersedot
  const _prevSyncMengulang = syncAllFromServer;
  syncAllFromServer = async function (notify = false) {
    await _prevSyncMengulang(notify);
    saringHasilUjianMengulang();
  };

  // 2. Pastikan cariNilaiSASServer juga selalu mengabaikan entri "(Mengulang)"
  const _prevCariNilaiSAS = cariNilaiSASServer;
  cariNilaiSASServer = function (siswa, kodeMapel, namaMapel) {
    saringHasilUjianMengulang();
    return _prevCariNilaiSAS(siswa, kodeMapel, namaMapel);
  };

  // 3. Pastikan saat mencari nilai rapor, baris dengan kode_mapel atau nama_mapel "(Mengulang)" tidak pernah
  //    dicocokkan lewat alias "TKJ" -> "Teknik Komputer dan Jaringan"
  const _prevCariNilaiRapor = cariNilaiSiswaUntukMapel;
  cariNilaiSiswaUntukMapel = function (tahun, semester, kelas, nisn, kodeMapel, namaMapel, namaSiswa = '') {
    if (Array.isArray(state.raporNilaiList)) {
      state.raporNilaiList = state.raporNilaiList.filter(r =>
        !isMengulang(r.nama_mapel) && !isMengulang(r.kode_mapel)
      );
    }
    return _prevCariNilaiRapor(tahun, semester, kelas, nisn, kodeMapel, namaMapel, namaSiswa);
  };

  saringHasilUjianMengulang();
})();
// ================= PULIHKAN TAMPILAN NILAI ASLI DARI SUPABASE DI FORM GURU =================
(function initPulihkanNilaiAsliDiFormGuru() {
  const isMengulang = (teks) => /\(\s*mengulang\s*\)/i.test(String(teks || ''));

  function apakahMapelSamaNonMengulang(kodeA, namaA, kodeB, namaB) {
    if (isMengulang(kodeA) || isMengulang(namaA) || isMengulang(kodeB) || isMengulang(namaB)) {
      return false;
    }
    const kA = normStr(kodeA);
    const kB = normStr(kodeB);
    if (kA && kB && kA === kB) return true;

    const nA = normStr(bersihkanNamaMapel(namaA));
    const nB = normStr(bersihkanNamaMapel(namaB));
    if (nA && nB && nA === nB) return true;

    const alA = typeof normalisasiAliasMapel === 'function' ? normalisasiAliasMapel(namaA) : nA;
    const alB = typeof normalisasiAliasMapel === 'function' ? normalisasiAliasMapel(namaB) : nB;
    if (alA && alB && alA === alB) return true;

    return false;
  }

  // Perkuat pencarian baris nilai milik siswa untuk kelas & mapel aktif
  const _prevCariNilaiBeforeRestore = cariNilaiSiswaUntukMapel;
  cariNilaiSiswaUntukMapel = function (tahun, semester, kelas, nisn, kodeMapel, namaMapel, namaSiswa = '') {
    const tahunClean = normStr(tahun);
    const semClean = normStr(semester);
    const kelasClean = normStr(kelas);
    const nisnClean = normNISN(nisn);
    const siswaClean = normStr(namaSiswa);

    const kandidat = (state.raporNilaiList || []).filter(item => {
      if (isMengulang(item.nama_mapel) || isMengulang(item.kode_mapel)) return false;
      if (tahunClean && normStr(item.tahun_pelajaran) !== tahunClean) return false;
      if (semClean && normStr(item.semester) !== semClean) return false;
      if (normStr(item.kelas) !== kelasClean) return false;

      const itemNisn = normNISN(item.nisn);
      const itemNama = normStr(item.nama_siswa);
      const siswaCocok = (nisnClean && itemNisn === nisnClean) || (siswaClean && itemNama === siswaClean);
      if (!siswaCocok) return false;

      return apakahMapelSamaNonMengulang(kodeMapel, namaMapel, item.kode_mapel, item.nama_mapel);
    });

    if (kandidat.length > 0) {
      // Urutkan dari yang terbaru dan prioritaskan yang memiliki nilai sumatif/SAS terisi
      const terurut = [...kandidat].sort((a, b) =>
        (typeof getWaktuUpdateRowNilai === 'function' ? getWaktuUpdateRowNilai(b) - getWaktuUpdateRowNilai(a) : 0)
      );
      const terbaik =
        terurut.find(r => (Array.isArray(r.nilai_sumatif) && r.nilai_sumatif.some(v => v !== null && v !== '')) || Number(r.nilai_akhir_bulat) > 0) ||
        terurut[0];

      const capTersimpan = String(terbaik.capaian_kompetensi || '').trim();
      const nilaiBulat = Number(terbaik.nilai_akhir_bulat || 0);
      return {
        ...terbaik,
        capaian_kompetensi: capTersimpan
          ? capTersimpan
          : (nilaiBulat > 0 ? Utils.generateCapaianOtomatis(bersihkanNamaMapel(namaMapel || terbaik.nama_mapel), nilaiBulat) : '')
      };
    }

    return _prevCariNilaiBeforeRestore(tahun, semester, kelas, nisn, kodeMapel, namaMapel, namaSiswa);
  };

  // Bersihkan cache raporNilai lama di localStorage saat sinkronisasi agar murni mengambil dari server
  const _prevSyncBeforeCleanCache = syncAllFromServer;
  syncAllFromServer = async function (notify = false) {
    try {
      const raw = localStorage.getItem(APP_CONFIG.CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        delete parsed.raporNilai;
        localStorage.setItem(APP_CONFIG.CACHE_KEY, JSON.stringify(parsed));
      }
    } catch (e) {}
    await _prevSyncBeforeCleanCache(notify);
  };
})();
// ================= PEMULIHAN LANGSUNG DATA SUPABASE KE FORM GURU (ANTI-MISS KODE/NAMA MAPEL) =================
(function initPulihkanLangsungDariSupabase() {
  // Simpan salinan mentah seluruh baris rapor_nilai dari Supabase sebelum tersaring apapun
  state.rawRaporNilaiServer = state.rawRaporNilaiServer || [];

  const _origFetchRaporRaw = DBService.fetchAllRaporTables.bind(DBService);
  DBService.fetchAllRaporTables = async function () {
    const res = await _origFetchRaporRaw();
    state.rawRaporNilaiServer = Array.isArray(res.raporNilai) ? [...res.raporNilai] : [];
    return res;
  };

  function normKelasFleksibel(k) {
    return String(k || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  function cariBarisTerbaikUntukFormGuru(tahun, semester, kelas, nisn, namaSiswa, kodeMapel, namaMapel) {
    const sumber = (state.rawRaporNilaiServer && state.rawRaporNilaiServer.length > 0)
      ? state.rawRaporNilaiServer
      : (state.raporNilaiList || []);

    const kTarget = normKelasFleksibel(kelas);
    const nisnTarget = normNISN(nisn);
    const namaTarget = normStr(namaSiswa);
    const semTarget = normStr(semester);

    // Ambil semua baris milik siswa ini pada kelas & semester yang sama
    const milikSiswa = sumber.filter(r => {
      if (normKelasFleksibel(r.kelas) !== kTarget) return false;
      if (semTarget && r.semester && normStr(r.semester) !== semTarget) return false;
      const rNisn = normNISN(r.nisn);
      const rNama = normStr(r.nama_siswa);
      return (nisnTarget && rNisn === nisnTarget) || (namaTarget && rNama === namaTarget);
    });

    if (milikSiswa.length === 0) return null;

    const kodeTarget = normStr(kodeMapel);
    const namaBersihTarget = normStr(bersihkanNamaMapel(namaMapel));
    const aliasTarget = typeof normalisasiAliasMapel === 'function' ? normalisasiAliasMapel(namaMapel) : namaBersihTarget;

    // 1. Prioritaskan yang cocok kode_mapel atau nama_mapel/alias (termasuk jika guru penginputnya adalah user yang sedang login)
    const guruLogin = normStr(state.user?.nama || '');
    const cocokMapel = milikSiswa.filter(r => {
      const rk = normStr(r.kode_mapel);
      const rn = normStr(bersihkanNamaMapel(r.nama_mapel));
      const ral = typeof normalisasiAliasMapel === 'function' ? normalisasiAliasMapel(r.nama_mapel) : rn;
      return (kodeTarget && rk === kodeTarget) ||
             (namaBersihTarget && rn === namaBersihTarget) ||
             (aliasTarget && ral === aliasTarget);
    });

    if (cocokMapel.length > 0) {
      // Utamakan baris yang memiliki nilai sumatif/SAS > 0 atau yang diinput oleh guru login
      return (
        cocokMapel.find(r => guruLogin && normStr(r.guru_penginput) === guruLogin && (Number(r.nilai_akhir_bulat) > 0 || (Array.isArray(r.nilai_sumatif) && r.nilai_sumatif.some(v => v !== null)))) ||
        cocokMapel.find(r => Number(r.nilai_akhir_bulat) > 0 || (Array.isArray(r.nilai_sumatif) && r.nilai_sumatif.some(v => v !== null))) ||
        cocokMapel[0]
      );
    }

    // 2. Fallback: jika kode_mapel di Supabase berbeda, cek baris milik siswa yang diinput oleh guru yang sedang login
    if (guruLogin) {
      const milikGuruIni = milikSiswa.find(r => normStr(r.guru_penginput) === guruLogin);
      if (milikGuruIni) return milikGuruIni;
    }

    return null;
  }

  const _prevRenderTabelNilaiFinal = renderTabelNilai;
  renderTabelNilai = function () {
    _prevRenderTabelNilaiFinal();

    const tahun = document.getElementById('globalTahun')?.value || '';
    const semester = document.getElementById('globalSemester')?.value || '';
    const selKelas = document.getElementById('filterKelasNilai');
    const kelas = selKelas?.options[selKelas.selectedIndex]?.value || selKelas?.value || '';
    const selMapel = document.getElementById('filterMapelNilai');
    const kodeMapel = selMapel?.value || '';
    const namaMapel = bersihkanNamaMapel(selMapel?.options[selMapel.selectedIndex]?.text || kodeMapel);

    if (!kelas) return;

    let jumlahTerisiDariServer = 0;
    document.querySelectorAll('#tbodyNilai tr[data-row-nisn]').forEach(tr => {
      const nisn = tr.dataset.rowNisn;
      const nama = tr.dataset.rowNama;
      const rowServer = cariBarisTerbaikUntukFormGuru(tahun, semester, kelas, nisn, nama, kodeMapel, namaMapel);
      if (!rowServer) return;

      const tpArr = Array.isArray(rowServer.nilai_sumatif) ? rowServer.nilai_sumatif : [];
      const tpInputs = tr.querySelectorAll(`.inp-tp-${nisn}`);
      tpInputs.forEach((inp, idx) => {
        if (tpArr[idx] !== undefined && tpArr[idx] !== null && tpArr[idx] !== '') {
          inp.value = tpArr[idx];
        }
      });

      const sasInp = document.getElementById(`sas-${nisn}`);
      if (sasInp && rowServer.nilai_sas !== undefined && rowServer.nilai_sas !== null && Number(rowServer.nilai_sas) > 0) {
        sasInp.value = rowServer.nilai_sas;
      }

      if (typeof hitungBarisNilai === 'function') {
        hitungBarisNilai(nisn);
      }

      const capEl = document.getElementById(`capaian-${nisn}`);
      const capServer = String(rowServer.capaian_kompetensi || '').trim();
      if (capEl && capServer) {
        capEl.value = capServer;
        capEl.dataset.auto = '0';
      }

      if (tpArr.some(v => v !== null && v !== '') || Number(rowServer.nilai_sas) > 0 || capServer) {
        jumlahTerisiDariServer++;
      }
    });

    // Tampilkan info ringkas status data server untuk kelas aktif agar mudah dipantau
    const judulEl = document.getElementById('judulTabelNilai');
    if (judulEl && judulEl.parentElement) {
      let infoBar = document.getElementById('infoStatusDataServerMapel');
      if (!infoBar) {
        infoBar = document.createElement('div');
        infoBar.id = 'infoStatusDataServerMapel';
        infoBar.className = 'mt-1.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-2.5 py-1 inline-block';
        judulEl.parentElement.appendChild(infoBar);
      }
      const sumber = (state.rawRaporNilaiServer && state.rawRaporNilaiServer.length > 0) ? state.rawRaporNilaiServer : (state.raporNilaiList || []);
      const mapelTersimpanDiKelas = Array.from(new Set(
        sumber
          .filter(r => normKelasFleksibel(r.kelas) === normKelasFleksibel(kelas))
          .map(r => `${r.nama_mapel || '-'} [${r.kode_mapel || '-'}]`)
      ));
      infoBar.textContent = `Status Server (${kelas}): ${jumlahTerisiDariServer} siswa dimuat | Data mapel tersedia di server untuk kelas ini: ${mapelTersimpanDiKelas.join(', ') || 'belum ada'}`;
    }
  };
})();
// ================= PENGAMAN GLOBAL: BLOKIR SEMUA MAPEL "(MENGULANG)" DARI SERVER, SAS, & CACHE =================
(function initPengamanGlobalSemuaMengulang() {
  try {
    localStorage.removeItem(APP_CONFIG.CACHE_KEY);
  } catch (e) {}

  const isAnyMengulang = (rowOrText) => {
    if (!rowOrText) return false;
    if (typeof rowOrText === 'string') {
      return /\(\s*mengulang\s*\)/i.test(rowOrText) || normStr(rowOrText) === 'tkj';
    }
    const kode = String(rowOrText.kode_mapel || rowOrText.KODE_MAPEL || '').trim();
    const nama = String(rowOrText.nama_mapel || rowOrText.NAMA_MAPEL || rowOrText.mapel || rowOrText.MAPEL || '').trim();
    return (
      kode === '32' ||
      normStr(nama) === 'tkj' ||
      /\(\s*mengulang\s*\)/i.test(kode) ||
      /\(\s*mengulang\s*\)/i.test(nama)
    );
  };

  function bersihkanSemuaMengulang() {
    if (Array.isArray(state.mapel)) {
      state.mapel = state.mapel.filter(m => !isAnyMengulang(Utils.getMapelNama(m)) && !isAnyMengulang(Utils.getMapelKode(m)));
    }
    if (Array.isArray(state.hasilUjian)) {
      state.hasilUjian = state.hasilUjian.filter(h => !isAnyMengulang(h));
    }
    if (Array.isArray(state.rawRaporNilaiServer)) {
      state.rawRaporNilaiServer = state.rawRaporNilaiServer.filter(r => !isAnyMengulang(r));
    }
    if (Array.isArray(state.raporNilaiList)) {
      state.raporNilaiList = state.raporNilaiList.filter(r => !isAnyMengulang(r));
    }
    if (state.raporNilai && typeof state.raporNilai === 'object') {
      Object.keys(state.raporNilai).forEach(k => {
        if (isAnyMengulang(state.raporNilai[k]) || isAnyMengulang(k)) {
          delete state.raporNilai[k];
        }
      });
    }
  }

  const _origSyncGlobalMengulang = syncAllFromServer;
  syncAllFromServer = async function (notify = false) {
    await _origSyncGlobalMengulang(notify);
    bersihkanSemuaMengulang();
    saveLocalCache();
  };

  const _origCariSASGlobal = cariNilaiSASServer;
  cariNilaiSASServer = function (siswa, kodeMapel, namaMapel) {
    bersihkanSemuaMengulang();
    return _origCariSASGlobal(siswa, kodeMapel, namaMapel);
  };

  bersihkanSemuaMengulang();
})();
// ================= SEMBUNYIKAN BAR INFO STATUS SERVER DI ATAS TABEL NILAI =================
(function initSembunyikanInfoStatusServer() {
  const sembunyikan = () => {
    const infoBar = document.getElementById('infoStatusDataServerMapel');
    if (infoBar) infoBar.style.display = 'none';
  };

  sembunyikan();
  const _prevRenderBeforeHideStatus = renderTabelNilai;
  renderTabelNilai = function () {
    _prevRenderBeforeHideStatus();
    sembunyikan();
  };
})();
// ================= FITUR INPUT & GENERATOR OTOMATIS CATATAN WALI KELAS (ANTI SISWA KELAS LAIN) =================
(function initFiturCatatanWaliKelas() {
  const KKM = 75;
  let _cachedClient = null;
  let _kunciTerakhirDimuat = '';

  function getSupabaseClient() {
    if (_cachedClient) return _cachedClient;
    if (typeof db !== 'undefined' && db && typeof db.from === 'function') return (_cachedClient = db);
    if (typeof supabaseClient !== 'undefined' && supabaseClient && typeof supabaseClient.from === 'function') return (_cachedClient = supabaseClient);
    if (typeof sb !== 'undefined' && sb && typeof sb.from === 'function') return (_cachedClient = sb);
    if (typeof _supabase !== 'undefined' && _supabase && typeof _supabase.from === 'function') return (_cachedClient = _supabase);
    if (typeof supabase !== 'undefined' && supabase && typeof supabase.from === 'function') return (_cachedClient = supabase);

    for (const k of Object.keys(window)) {
      try {
        const v = window[k];
        if (v && typeof v === 'object' && typeof v.from === 'function' && v.auth) {
          return (_cachedClient = v);
        }
      } catch (e) {}
    }

    if (window.supabase && typeof window.supabase.createClient === 'function' && typeof APP_CONFIG !== 'undefined') {
      const url = APP_CONFIG.SUPABASE_URL || APP_CONFIG.supabaseUrl;
      const key = APP_CONFIG.SUPABASE_ANON_KEY || APP_CONFIG.SUPABASE_KEY || APP_CONFIG.supabaseKey;
      if (url && key) {
        return (_cachedClient = window.supabase.createClient(url, key));
      }
    }
    return null;
  }

  function formatNamaProper(nama) {
    return String(nama || '')
      .trim()
      .toLowerCase()
      .replace(/\b\w/g, c => c.toUpperCase());
  }

  function buatCatatanOtomatis(namaSiswa, daftarNilaiMapel) {
    const nama = formatNamaProper(namaSiswa) || 'Peserta Didik';
    const valid = (daftarNilaiMapel || []).filter(m => Number(m.nilai_akhir_bulat) > 0);

    if (!valid.length) {
      return `Hasil belajar ${nama} pada semester ini sudah memenuhi standar KKM 75, namun beberapa kompetensi masih perlu diperkuat. Perlu peningkatan fokus saat pembelajaran di kelas maupun ruang praktik, ketepatan penyelesaian tugas, serta keberanian bertanya kepada guru mapel. Mari tingkatkan etos belajar pada semester depan.`;
    }

    const total = valid.reduce((acc, m) => acc + Number(m.nilai_akhir_bulat || 0), 0);
    const rata = total / valid.length;

    const mapelDiBawahKKM = valid
      .filter(m => Number(m.nilai_akhir_bulat) < KKM)
      .map(m => m.nama_mapel || m.kode_mapel);

    const mapelPasKKM = valid.filter(m => Number(m.nilai_akhir_bulat) === KKM);

    const mapelTerendah = [...valid]
      .sort((a, b) => Number(a.nilai_akhir_bulat) - Number(b.nilai_akhir_bulat))
      .slice(0, 2)
      .map(m => m.nama_mapel || m.kode_mapel);

    // 4. Kategori Perlu Bimbingan / Ada Nilai di Bawah KKM (< 75)
    if (mapelDiBawahKKM.length > 0) {
      const daftarBelumTuntas = mapelDiBawahKKM.join(', ');
      return `Pada semester ini, ${nama} memiliki beberapa potensi positif, namun masih terdapat mata pelajaran yang belum mencapai KKM 75, yaitu pada ${daftarBelumTuntas}. Diperlukan perbaikan kedisiplinan, ketuntasan tugas dan kegiatan praktik, serta pendampingan dari orang tua/wali. Segera ikuti program perbaikan/remedial dan jaga komunikasi agar capaian belajar dapat tuntas.`;
    }

    // 1. Kategori Sangat Baik (Rata-rata >= 88, semua mapel >= KKM 75)
    if (rata >= 88) {
      return `Capaian belajar ${nama} pada semester ini sangat membanggakan dan melampaui standar KKM 75 di seluruh mata pelajaran, baik umum maupun kejuruan. Kedisiplinan, ketekunan praktik, serta kemandirian belajar patut dipertahankan. Terus asah keterampilan sesuai kompetensi keahlian agar siap menghadapi tantangan dunia kerja maupun pengembangan diri ke jenjang berikutnya.`;
    }

    // 3. Kategori Cukup / Pas KKM (Rata-rata 75 – 77 atau ada mapel pas di angka 75)
    if (rata < 78 || mapelPasKKM.length > 0) {
      return `Hasil belajar ${nama} pada semester ini sudah memenuhi standar KKM 75, namun beberapa kompetensi masih perlu diperkuat. Perlu peningkatan fokus saat pembelajaran di kelas maupun ruang praktik, ketepatan penyelesaian tugas, serta keberanian bertanya kepada guru mapel. Mari tingkatkan etos belajar pada semester depan.`;
    }

    // 2. Kategori Baik / Memuaskan (Rata-rata 78 – 87, semua mapel >= KKM 75)
    const daftarPenguatan = mapelTerendah.length ? mapelTerendah.join(' dan ') : 'beberapa mata pelajaran';
    return `${nama} telah menunjukkan hasil belajar yang baik dan tuntas di atas KKM 75 pada semester ini. Keaktifan mengikuti pembelajaran teori dan praktik sudah berjalan cukup positif. Tingkatkan ketelitian serta konsistensi latihan pada ${daftarPenguatan} agar capaian kompetensi keahlian semakin optimal.`;
  }

  function cariTargetWaliKelas() {
    const semuaElemen = document.querySelectorAll('button, h1, h2, h3, h4, div, span');
    for (const el of semuaElemen) {
      if (el.children.length > 2) continue;
      const t = (el.textContent || '').trim();
      if (t === '+ Baris PKL' || /1\.\s*Praktik\s+Kerja\s+Lapangan\s*\(PKL\)/i.test(t)) {
        const sec = el.closest('section, [id^="tab-"], form, main > div');
        if (sec) return sec;
        const card = el.closest('div[class*="rounded"], div[class*="border"], div[class*="card"]') || el.parentElement?.parentElement;
        if (card && card.parentElement) return card.parentElement;
      }
    }
    return null;
  }

  function getSelectKelasBinaan(areaWali) {
    const ruang = areaWali || document;
    const labels = ruang.querySelectorAll('label, div, span');
    for (const lbl of labels) {
      if (lbl.children.length > 1) continue;
      if (/^Kelas\s+Binaan$/i.test((lbl.textContent || '').trim())) {
        const grup = lbl.parentElement;
        const sel = grup?.querySelector('select') || grup?.parentElement?.querySelector('select');
        if (sel) return sel;
      }
    }
    for (const s of ruang.querySelectorAll('select')) {
      if (s.value && /^(X|XI|XII|10|11|12)\b/i.test(s.value.trim())) {
        return s;
      }
    }
    return null;
  }

  // Ambil daftar resmi siswa kelas binaan langsung dari dropdown "Pilih Peserta Didik" di bagian atas
  function getDaftarResmiSiswaDariDropdown(areaWali) {
    const ruang = areaWali || document;
    let selSiswa = null;

    const labels = ruang.querySelectorAll('label, div, span');
    for (const lbl of labels) {
      if (lbl.children.length > 1) continue;
      if (/^Pilih\s+Peserta\s+Didik$/i.test((lbl.textContent || '').trim())) {
        const grup = lbl.parentElement;
        selSiswa = grup?.querySelector('select') || grup?.parentElement?.querySelector('select');
        if (selSiswa) break;
      }
    }

    if (!selSiswa) {
      for (const s of ruang.querySelectorAll('select')) {
        const optPertama = s.options?.[0]?.textContent || '';
        if (/\(\d{6,}\)/.test(optPertama)) {
          selSiswa = s;
          break;
        }
      }
    }

    if (!selSiswa) return [];

    const hasil = [];
    Array.from(selSiswa.options || []).forEach(opt => {
      const val = String(opt.value || '').trim();
      const teks = String(opt.textContent || '').trim();
      if (!val || /pilih/i.test(teks)) return;

      // Pola teks: "Fadilah (3093170442)" atau value adalah nisn
      const m = teks.match(/^(.+?)\s*\((\d+)\)\s*$/);
      if (m) {
        hasil.push({
          nisn: m[2].trim(),
          nama: m[1].trim()
        });
      } else {
        hasil.push({
          nisn: val,
          nama: teks.replace(/\(\d+\)/g, '').trim() || 'Peserta Didik'
        });
      }
    });

    return hasil;
  }

  function getTahunDanSemester() {
    const tahunPelajaran =
      document.querySelector('select[id*="tahun" i]')?.value ||
      (typeof APP_CONFIG !== 'undefined' && (APP_CONFIG.TAHUN_PELAJARAN || APP_CONFIG.tahun_pelajaran)) ||
      '2026/2027';
    const semester =
      document.querySelector('select[id*="semester" i]')?.value ||
      (typeof APP_CONFIG !== 'undefined' && (APP_CONFIG.SEMESTER || APP_CONFIG.semester)) ||
      'Ganjil';
    return { tahunPelajaran, semester };
  }

  async function muatDanRenderPanelCatatanWali(forceRefresh = false) {
    const kontainer = document.getElementById('panelCatatanWaliOtomatis');
    if (!kontainer) return;

    const client = getSupabaseClient();
    if (!client) {
      kontainer.innerHTML = `<div style="padding:12px;background:#fef2f2;border:1px solid #fecaca;border-radius:8px;color:#b91c1c;font-size:13px;">Koneksi Supabase belum siap. Silakan muat ulang halaman.</div>`;
      return;
    }

    const areaWali = cariTargetWaliKelas();
    const selKelasBinaan = getSelectKelasBinaan(areaWali);
    const kelasAktif = (selKelasBinaan?.value || '').trim();
    const { tahunPelajaran, semester } = getTahunDanSemester();

    if (!kelasAktif) {
      kontainer.innerHTML = `<div style="padding:12px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;color:#475569;font-size:13px;">Silakan pilih <b>Kelas Binaan</b> di bagian atas terlebih dahulu.</div>`;
      return;
    }

    // Ambil daftar resmi siswa dari dropdown "Pilih Peserta Didik" agar tidak ada siswa kelas lain yang terselip
    const daftarResmiDOM = getDaftarResmiSiswaDariDropdown(areaWali);
    const kunciSaatIni = `${kelasAktif}|${tahunPelajaran}|${semester}|${daftarResmiDOM.length}`;

    if (!forceRefresh && _kunciTerakhirDimuat === kunciSaatIni && kontainer.querySelector('tbody')) {
      return;
    }
    _kunciTerakhirDimuat = kunciSaatIni;

    kontainer.innerHTML = `<div style="padding:14px;background:#fff;border:1px solid #cbd5e1;border-radius:10px;color:#475569;font-size:13px;">Memuat data siswa dan nilai Kelas Binaan <b>${kelasAktif}</b>...</div>`;

    try {
      const [{ data: nilaiList, error: errNilai }, { data: pelengkapList }] = await Promise.all([
        client
          .from('rapor_nilai')
          .select('nisn, nama_siswa, kode_mapel, nama_mapel, nilai_akhir_bulat')
          .eq('kelas', kelasAktif)
          .eq('tahun_pelajaran', tahunPelajaran)
          .eq('semester', semester),
        client
          .from('rapor_pelengkap')
          .select('*')
          .eq('kelas', kelasAktif)
          .eq('tahun_pelajaran', tahunPelajaran)
          .eq('semester', semester)
      ]);

      if (errNilai) throw errNilai;

      // Kelompokkan nilai per NISN
      const mapNilai = {};
      const mapNamaDariNilai = {};
      (nilaiList || []).forEach(n => {
        const nisn = String(n.nisn || '').trim();
        if (!nisn) return;
        if (!mapNilai[nisn]) mapNilai[nisn] = [];
        mapNilai[nisn].push(n);
        if (n.nama_siswa) mapNamaDariNilai[nisn] = String(n.nama_siswa).trim();
      });

      // Tentukan daftar siswa final:
      // Prioritas 1: Daftar resmi dari dropdown "Pilih Peserta Didik" pada Kelas Binaan
      // Prioritas 2 (jika dropdown belum terisi): Siswa di master tabel "siswa" pada kelasAktif
      let siswaArr = [];
      if (daftarResmiDOM.length > 0) {
        siswaArr = daftarResmiDOM.map(s => ({
          nisn: s.nisn,
          nama: s.nama || mapNamaDariNilai[s.nisn] || 'Peserta Didik'
        }));
      } else {
        const { data: masterSiswa } = await client
          .from('siswa')
          .select('nisn, nama, kelas')
          .eq('kelas', kelasAktif);

        if (masterSiswa && masterSiswa.length > 0) {
          siswaArr = masterSiswa.map(s => ({
            nisn: String(s.nisn || '').trim(),
            nama: String(s.nama || '').trim()
          }));
        } else {
          Object.keys(mapNilai).forEach(nisn => {
            siswaArr.push({
              nisn: nisn,
              nama: mapNamaDariNilai[nisn] || 'Peserta Didik'
            });
          });
        }
      }

      // Hilangkan duplikat NISN jika ada & urutkan berdasarkan nama A-Z
      const unikMap = new Map();
      siswaArr.forEach(s => {
        if (s.nisn && !unikMap.has(s.nisn)) unikMap.set(s.nisn, s);
      });
      siswaArr = Array.from(unikMap.values()).sort((a, b) => a.nama.localeCompare(b.nama, 'id'));

      const mapPelengkap = {};
      (pelengkapList || []).forEach(p => {
        mapPelengkap[String(p.nisn || '').trim()] = p;
      });

      const rowsHtml = siswaArr.map((s, idx) => {
        const nilaiSiswa = mapNilai[s.nisn] || [];
        const valid = nilaiSiswa.filter(m => Number(m.nilai_akhir_bulat) > 0);
        const rata = valid.length
          ? (valid.reduce((a, b) => a + Number(b.nilai_akhir_bulat || 0), 0) / valid.length).toFixed(1)
          : '-';
        const bawahKkm = valid.filter(m => Number(m.nilai_akhir_bulat) < KKM).length;
        const badgeInfo = valid.length === 0
          ? `<span style="background:#f1f5f9;color:#475569;padding:2px 6px;border-radius:4px;font-size:11px;">Belum ada nilai</span>`
          : bawahKkm > 0
            ? `<span style="background:#fee2e2;color:#b91c1c;padding:2px 6px;border-radius:4px;font-size:11px;">Rata: ${rata} (${bawahKkm} mapel &lt; 75)</span>`
            : `<span style="background:#dcfce7;color:#166534;padding:2px 6px;border-radius:4px;font-size:11px;">Rata: ${rata} (Tuntas)</span>`;

        const catatanSaatIni = mapPelengkap[s.nisn]?.catatan_wali || '';

        return `
          <tr data-nisn="${s.nisn}" data-nama="${s.nama}">
            <td style="padding:8px;border:1px solid #cbd5e1;text-align:center;vertical-align:top;">${idx + 1}</td>
            <td style="padding:8px;border:1px solid #cbd5e1;vertical-align:top;min-width:175px;">
              <div style="font-weight:600;color:#0f172a;">${formatNamaProper(s.nama)}</div>
              <div style="font-size:11px;color:#64748b;margin-bottom:4px;">NISN: ${s.nisn || '-'}</div>
              ${badgeInfo}
            </td>
            <td style="padding:8px;border:1px solid #cbd5e1;vertical-align:top;">
              <textarea class="input-catatan-wali" rows="3" style="width:100%;padding:6px 8px;border:1px solid #94a3b8;border-radius:6px;font-size:12.5px;line-height:1.45;resize:vertical;" placeholder="Ketik manual atau klik tombol Template Otomatis...">${catatanSaatIni}</textarea>
            </td>
            <td style="padding:8px;border:1px solid #cbd5e1;text-align:center;vertical-align:top;width:145px;">
              <button type="button" class="btn-auto-catatan-satu" style="width:100%;margin-bottom:6px;padding:6px 8px;background:#0284c7;color:#fff;border:none;border-radius:6px;font-size:11.5px;cursor:pointer;">✨ Template Otomatis</button>
              <button type="button" class="btn-simpan-catatan-satu" style="width:100%;padding:6px 8px;background:#16a34a;color:#fff;border:none;border-radius:6px;font-size:11.5px;cursor:pointer;">💾 Simpan</button>
            </td>
          </tr>
        `;
      }).join('');

      kontainer.innerHTML = `
        <div style="background:#ffffff;border:1px solid #cbd5e1;border-radius:12px;padding:16px;box-shadow:0 2px 6px rgba(15,23,42,0.06);">
          <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:center;margin-bottom:12px;padding:10px 12px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;">
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:13.5px;color:#0f172a;">
              <b>📝 Catatan Wali Kelas (E. Rapor)</b>
              <span style="background:#dbeafe;color:#1e40af;padding:3px 10px;border-radius:6px;font-weight:700;font-size:12.5px;">Kelas Binaan: ${kelasAktif} (${siswaArr.length} Siswa)</span>
              <span style="font-size:12px;color:#475569;">(${tahunPelajaran} • ${semester})</span>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" id="btnGenerateSemuaCatatanWali" style="padding:7px 12px;background:#0369a1;color:#fff;border:none;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;">✨ Generate Otomatis Semua Siswa</button>
              <button type="button" id="btnSimpanSemuaCatatanWali" style="padding:7px 12px;background:#15803d;color:#fff;border:none;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;">💾 Simpan Semua Catatan</button>
            </div>
          </div>
          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:13px;background:#fff;">
              <thead>
                <tr style="background:#e2e8f0;color:#0f172a;">
                  <th style="padding:8px;border:1px solid #cbd5e1;width:40px;">No</th>
                  <th style="padding:8px;border:1px solid #cbd5e1;text-align:left;">Nama Peserta Didik</th>
                  <th style="padding:8px;border:1px solid #cbd5e1;text-align:left;">Catatan Wali Kelas (Manual / Otomatis)</th>
                  <th style="padding:8px;border:1px solid #cbd5e1;width:145px;">Aksi</th>
                </tr>
              </thead>
              <tbody>${rowsHtml || '<tr><td colspan="4" style="padding:12px;text-align:center;color:#64748b;">Tidak ada siswa di kelas binaan ini.</td></tr>'}</tbody>
            </table>
          </div>
        </div>
      `;

      kontainer.querySelectorAll('.btn-auto-catatan-satu').forEach(btn => {
        btn.addEventListener('click', () => {
          const tr = btn.closest('tr');
          const nisn = tr.dataset.nisn;
          const nama = tr.dataset.nama;
          tr.querySelector('.input-catatan-wali').value = buatCatatanOtomatis(nama, mapNilai[nisn] || []);
        });
      });

      kontainer.querySelectorAll('.btn-simpan-catatan-satu').forEach(btn => {
        btn.addEventListener('click', async () => {
          const tr = btn.closest('tr');
          const nisn = tr.dataset.nisn;
          const catatan = tr.querySelector('.input-catatan-wali').value.trim();
          const existing = mapPelengkap[nisn] || {};
          btn.disabled = true;
          btn.textContent = 'Menyimpan...';
          try {
            const { error } = await client.from('rapor_pelengkap').upsert({
              ...existing,
              tahun_pelajaran: tahunPelajaran,
              semester: semester,
              kelas: kelasAktif,
              nisn: nisn,
              catatan_wali: catatan,
              updated_at: new Date().toISOString()
            }, { onConflict: 'tahun_pelajaran,semester,kelas,nisn' });
            if (error) throw error;
            mapPelengkap[nisn] = { ...existing, catatan_wali: catatan };
            btn.textContent = '✅ Tersimpan';
            setTimeout(() => { btn.textContent = '💾 Simpan'; btn.disabled = false; }, 1500);
          } catch (err) {
            alert('Gagal menyimpan catatan: ' + err.message);
            btn.textContent = '💾 Simpan';
            btn.disabled = false;
          }
        });
      });

      document.getElementById('btnGenerateSemuaCatatanWali')?.addEventListener('click', () => {
        kontainer.querySelectorAll('tbody tr[data-nisn]').forEach(tr => {
          const nisn = tr.dataset.nisn;
          const nama = tr.dataset.nama;
          tr.querySelector('.input-catatan-wali').value = buatCatatanOtomatis(nama, mapNilai[nisn] || []);
        });
      });

      document.getElementById('btnSimpanSemuaCatatanWali')?.addEventListener('click', async (e) => {
        const btnAll = e.currentTarget;
        const payload = [];
        kontainer.querySelectorAll('tbody tr[data-nisn]').forEach(tr => {
          const nisn = tr.dataset.nisn;
          const existing = mapPelengkap[nisn] || {};
          payload.push({
            ...existing,
            tahun_pelajaran: tahunPelajaran,
            semester: semester,
            kelas: kelasAktif,
            nisn: nisn,
            catatan_wali: tr.querySelector('.input-catatan-wali').value.trim(),
            updated_at: new Date().toISOString()
          });
        });
        btnAll.disabled = true;
        btnAll.textContent = 'Menyimpan Semua...';
        try {
          const { error } = await client.from('rapor_pelengkap').upsert(payload, {
            onConflict: 'tahun_pelajaran,semester,kelas,nisn'
          });
          if (error) throw error;
          btnAll.textContent = '✅ Semua Tersimpan';
          setTimeout(() => { btnAll.textContent = '💾 Simpan Semua Catatan'; btnAll.disabled = false; }, 1800);
        } catch (err) {
          alert('Gagal menyimpan semua catatan: ' + err.message);
          btnAll.textContent = '💾 Simpan Semua Catatan';
          btnAll.disabled = false;
        }
      });
    } catch (err) {
      kontainer.innerHTML = `<div style="padding:12px;background:#fef2f2;border:1px solid #fecaca;border-radius:8px;color:#b91c1c;font-size:13px;">Terjadi kesalahan memuat data: ${err.message}</div>`;
    }
  }

  function pastikanPanelCatatanTerpasang() {
    const areaWali = cariTargetWaliKelas();
    if (!areaWali) return;

    let panel = document.getElementById('panelCatatanWaliOtomatis');
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'panelCatatanWaliOtomatis';
      panel.style.marginTop = '20px';
      areaWali.appendChild(panel);
      muatDanRenderPanelCatatanWali(true);
    } else {
      if (!areaWali.contains(panel)) areaWali.appendChild(panel);
      muatDanRenderPanelCatatanWali(false);
    }
  }

  window.muatDanRenderPanelCatatanWali = () => muatDanRenderPanelCatatanWali(true);
  window.buatCatatanOtomatisWali = buatCatatanOtomatis;

  setInterval(pastikanPanelCatatanTerpasang, 700);
  window.addEventListener('DOMContentLoaded', pastikanPanelCatatanTerpasang);
  document.addEventListener('change', (e) => {
    if (e.target && e.target.tagName === 'SELECT') {
      _kunciTerakhirDimuat = '';
      setTimeout(() => muatDanRenderPanelCatatanWali(true), 150);
    }
  });
})();


// ================= TAB 6. KOORDINATOR KOKURIKULER (AMBIL DATA LANGSUNG DARI TAB 5 / MEMORI LOKAL) =================
(function initFiturKoordinatorKokurikuler() {
  let _clientCache = null;
  let _statusKoordinatorCache = null;
  let _sedangRenderAdmin = false;

  function getClient() {
    if (_clientCache) return _clientCache;
    if (typeof db !== 'undefined' && db && typeof db.from === 'function') return (_clientCache = db);
    if (typeof supabaseClient !== 'undefined' && supabaseClient && typeof supabaseClient.from === 'function') return (_clientCache = supabaseClient);
    if (typeof sb !== 'undefined' && sb && typeof sb.from === 'function') return (_clientCache = sb);
    if (typeof _supabase !== 'undefined' && _supabase && typeof _supabase.from === 'function') return (_clientCache = _supabase);
    if (typeof supabase !== 'undefined' && supabase && typeof supabase.from === 'function') return (_clientCache = supabase);

    for (const k of Object.keys(window)) {
      try {
        const v = window[k];
        if (v && typeof v === 'object' && typeof v.from === 'function' && v.auth) {
          return (_clientCache = v);
        }
      } catch (e) {}
    }
    return null;
  }

  function formatNamaProper(nama) {
    return String(nama || '')
      .trim()
      .toLowerCase()
      .replace(/\b\w/g, c => c.toUpperCase());
  }

  function getTahunSemester() {
    const tahunPelajaran =
      document.querySelector('select[id*="tahun" i]')?.value ||
      (typeof APP_CONFIG !== 'undefined' && (APP_CONFIG.TAHUN_PELAJARAN || APP_CONFIG.tahun_pelajaran)) ||
      '2026/2027';
    const semester =
      document.querySelector('select[id*="semester" i]')?.value ||
      (typeof APP_CONFIG !== 'undefined' && (APP_CONFIG.SEMESTER || APP_CONFIG.semester)) ||
      'Ganjil';
    return { tahunPelajaran, semester };
  }

  function getUserLoginAktif() {
    const kandidat = [window.currentUser, window.loggedInUser, window.userLogin, window.activeUser].filter(Boolean);
    for (const u of kandidat) {
      if (u && (u.nama || u.nama_guru || u.nip || u.username)) {
        return {
          id: String(u.id || u.guru_id || '').trim(),
          nama: String(u.nama || u.nama_guru || '').trim(),
          nip: String(u.nip || u.username || '').trim()
        };
      }
    }
    for (const storage of [localStorage, sessionStorage]) {
      for (let i = 0; i < storage.length; i++) {
        try {
          const val = JSON.parse(storage.getItem(storage.key(i)));
          if (val && typeof val === 'object' && (val.nama || val.nama_guru || val.nip)) {
            return {
              id: String(val.id || val.guru_id || '').trim(),
              nama: String(val.nama || val.nama_guru || '').trim(),
              nip: String(val.nip || val.username || '').trim()
            };
          }
        } catch (e) {}
      }
    }
    return {
      id: '',
      nama: document.querySelector('header')?.textContent || '',
      nip: ''
    };
  }

  // Ambil daftar guru & daftar kelas langsung dari memori lokal app.js / DOM Tab 5 (tanpa query server)
  function ambilDataGuruDanKelasLokal() {
    const mapGuru = new Map();
    const setKelas = new Set();

    // 1. Cek variabel global/state lokal yang sudah dimuat app.js saat sinkron awal
    const kandidatObjek = [
      typeof state !== 'undefined' ? state : null,
      typeof appData !== 'undefined' ? appData : null,
      typeof masterData !== 'undefined' ? masterData : null,
      typeof dbCache !== 'undefined' ? dbCache : null,
      window.state,
      window.appData,
      window.masterData
    ].filter(Boolean);

    kandidatObjek.forEach(obj => {
      const listG = obj.guru || obj.listGuru || obj.dataGuru || obj.teachers || [];
      if (Array.isArray(listG)) {
        listG.forEach(g => {
          const nama = String(g.nama || g.nama_guru || g.full_name || '').trim();
          const nip = String(g.nip || '-').trim();
          const id = String(g.id || g.nip || nama).trim();
          if (nama && !mapGuru.has(nama.toLowerCase())) {
            mapGuru.set(nama.toLowerCase(), { id, nama, nip });
          }
        });
      }
      const listK = obj.kelas || obj.listKelas || obj.rombel || [];
      if (Array.isArray(listK)) {
        listK.forEach(k => {
          const namaK = typeof k === 'string' ? k : (k.nama_kelas || k.kelas || k.rombel || '');
          if (namaK) setKelas.add(String(namaK).trim());
        });
      }
      const listS = obj.siswa || obj.dataSiswa || obj.dapodikSiswa || [];
      if (Array.isArray(listS)) {
        listS.forEach(s => {
          const k = s.kelas || s.rombel || '';
          if (k) setKelas.add(String(k).trim());
        });
      }
      const listN = obj.nilai || obj.raporNilai || [];
      if (Array.isArray(listN)) {
        listN.forEach(n => {
          if (n.kelas) setKelas.add(String(n.kelas).trim());
        });
      }
    });

    // 2. Ekstrak langsung dari elemen <select> dan checkbox kelas di Tab 5 (Pembina Ekstrakurikuler) & Tab 1 (Penetapan Wali Kelas)
    const panelPembina = Array.from(document.querySelectorAll('section, div[id^="tab-"], main > div')).find(el =>
      /Penetapan\s+Pembina\s+Ekstrakurikuler/i.test(el.textContent || '')
    );

    const ruangSumber = panelPembina || document;

    // Salin daftar guru dari dropdown pembina di Tab 5 (atau dropdown wali kelas di Tab 1)
    ruangSumber.querySelectorAll('select').forEach(sel => {
      Array.from(sel.options || []).forEach(opt => {
        const val = String(opt.value || '').trim();
        const teks = String(opt.textContent || '').trim();
        if (!val || /^(--|pilih|semua)/i.test(teks)) return;
        // Abaikan jika isinya nama kelas (misal X TKJ 1, XI APPL, XII TKR)
        if (/^(X|XI|XII|10|11|12)\s+[A-Z]/i.test(teks)) {
          setKelas.add(teks);
          return;
        }
        // Pisahkan nama & NIP bila formatnya "Nama Guru (NIP. 198...)" atau "Nama Guru - 198..."
        let nama = teks;
        let nip = '-';
        const mNip = teks.match(/\(?(?:NIP\.?\s*)?(\d{8,18})\)?/i);
        if (mNip) {
          nip = mNip[1];
          nama = teks.replace(mNip[0], '').replace(/[\(\)\-–]+$/g, '').trim();
        }
        if (nama.length >= 3 && !mapGuru.has(nama.toLowerCase())) {
          mapGuru.set(nama.toLowerCase(), { id: val, nama, nip });
        }
      });
    });

    // Salin daftar kelas dari checkbox / label kelas di Tab 5 (Pembina Ekstrakurikuler) atau seluruh dropdown kelas di halaman Admin
    (panelPembina || document).querySelectorAll('input[type="checkbox"]').forEach(cb => {
      const labelTeks = (cb.closest('label')?.textContent || cb.parentElement?.textContent || cb.value || '').trim();
      if (/^(X|XI|XII|10|11|12)\s+[A-Z0-9]/i.test(labelTeks)) {
        setKelas.add(labelTeks);
      }
    });

    document.querySelectorAll('select option').forEach(opt => {
      const t = String(opt.textContent || opt.value || '').trim();
      if (/^(X|XI|XII|10|11|12)\s+[A-Z0-9]/i.test(t) && t.length <= 25) {
        setKelas.add(t);
      }
    });

    const daftarGuru = Array.from(mapGuru.values()).sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
    const daftarKelas = Array.from(setKelas).sort();
    return { daftarGuru, daftarKelas };
  }

  // =========================================================================
  // 1. PASANG TAB "6. Koordinator Kokurikuler" DI SISI ADMIN KURIKULUM
  // =========================================================================
  function pasangTabAdminKokurikuler() {
    const semuaEl = document.querySelectorAll('button, a, div, span, li');
    let tombolTab5 = null;
    for (const el of semuaEl) {
      if (el.children.length > 2) continue;
      if (el.offsetParent === null) continue;
      const t = (el.textContent || '').trim();
      if (/^5\.\s*Pembina\s+Ekstrakurikuler$/i.test(t)) {
        tombolTab5 = el;
        break;
      }
    }
    if (!tombolTab5) return;

    const wadahNav = tombolTab5.parentElement;
    if (!wadahNav) return;

    if (!document.getElementById('btnTabAdminKokurikuler')) {
      const tombolTab6 = document.createElement(tombolTab5.tagName.toLowerCase());
      tombolTab6.id = 'btnTabAdminKokurikuler';
      if (tombolTab6.tagName === 'BUTTON') tombolTab6.type = 'button';
      tombolTab6.textContent = '6. Koordinator Kokurikuler';

      const contohNonAktif = Array.from(wadahNav.children).find(el =>
        /^1\.\s*Penetapan\s+Wali\s+Kelas$/i.test((el.textContent || '').trim())
      );
      tombolTab6.className = contohNonAktif ? contohNonAktif.className : tombolTab5.className;
      tombolTab6.style.cursor = 'pointer';
      wadahNav.appendChild(tombolTab6);

      const panelTab5 = Array.from(document.querySelectorAll('section, div[id^="tab-"], main > div')).find(el =>
        /Penetapan\s+Pembina\s+Ekstrakurikuler/i.test(el.textContent || '') && el.textContent.length < 15000
      );
      const wadahKonten = panelTab5?.parentElement || document.querySelector('main') || wadahNav.parentElement;

      let panelTab6 = document.getElementById('tab-admin-kokurikuler');
      if (!panelTab6 && wadahKonten) {
        panelTab6 = document.createElement('div');
        panelTab6.id = 'tab-admin-kokurikuler';
        panelTab6.style.display = 'none';
        panelTab6.className = panelTab5 ? panelTab5.className : 'max-w-7xl mx-auto px-4 py-6';
        panelTab6.innerHTML = `<div id="panelAdminKoordinatorKokurikuler"></div>`;
        wadahKonten.appendChild(panelTab6);
      }

      tombolTab6.addEventListener('click', () => {
        Array.from(wadahNav.children).forEach(btn => {
          if (btn === tombolTab6) {
            btn.style.backgroundColor = '#2563eb';
            btn.style.color = '#ffffff';
          } else {
            if (contohNonAktif) btn.className = contohNonAktif.className;
            btn.style.backgroundColor = '';
            btn.style.color = '';
          }
        });

        if (wadahKonten) {
          Array.from(wadahKonten.children).forEach(anak => {
            if (anak.id !== 'tab-admin-kokurikuler') {
              anak.dataset.prevDisplay = anak.style.display || '';
              anak.style.display = 'none';
            }
          });
        }

        const p6 = document.getElementById('tab-admin-kokurikuler');
        if (p6) p6.style.display = 'block';
        renderPanelAdminKokurikuler();
      });

      Array.from(wadahNav.children).forEach(btnLain => {
        if (btnLain === tombolTab6) return;
        btnLain.addEventListener('click', () => {
          const p6 = document.getElementById('tab-admin-kokurikuler');
          if (p6) p6.style.display = 'none';
          tombolTab6.style.backgroundColor = '';
          tombolTab6.style.color = '';

          if (wadahKonten) {
            Array.from(wadahKonten.children).forEach(anak => {
              if (anak.id !== 'tab-admin-kokurikuler' && anak.style.display === 'none') {
                anak.style.display = anak.dataset.prevDisplay || '';
              }
            });
          }
        });
      });
    }
  }

  async function renderPanelAdminKokurikuler() {
    const kontainer = document.getElementById('panelAdminKoordinatorKokurikuler');
    const client = getClient();
    if (!kontainer || !client || _sedangRenderAdmin) return;
    _sedangRenderAdmin = true;

    const { tahunPelajaran, semester } = getTahunSemester();
    // Ambil daftar guru & daftar kelas langsung secara lokal tanpa query ekstra ke server!
    const { daftarGuru, daftarKelas } = ambilDataGuruDanKelasLokal();

    try {
      const { data: koordinatorRows, error: errKoord } = await client
        .from('koordinator_kokurikuler')
        .select('*')
        .eq('tahun_pelajaran', tahunPelajaran)
        .eq('semester', semester)
        .order('created_at', { ascending: true });

      if (errKoord && /does not exist|relation/i.test(errKoord.message || '')) {
        kontainer.innerHTML = `
          <div style="background:#fffbeb;border:1px solid #fcd34d;border-radius:12px;padding:16px;font-size:13.5px;color:#92400e;">
            <b>⚠️ Tabel <code>koordinator_kokurikuler</code> belum dibuat di Supabase.</b><br>
            Silakan jalankan skrip SQL pembuatan tabel <code>koordinator_kokurikuler</code> di SQL Editor Supabase terlebih dahulu.
          </div>
        `;
        return;
      }

      const opsiGuruHTML = daftarGuru.map(g =>
        `<option value="${g.id}" data-nama="${g.nama}" data-nip="${g.nip}">${g.nama}${g.nip && g.nip !== '-' ? ` (NIP. ${g.nip})` : ''}</option>`
      ).join('');

      const checkboxKelasHTML = daftarKelas.map(k => `
        <label style="display:inline-flex;align-items:center;gap:6px;padding:5px 10px;background:#fff;border:1px solid #cbd5e1;border-radius:6px;font-size:12.5px;cursor:pointer;">
          <input type="checkbox" class="cb-kelas-kokurikuler" value="${k}" checked />
          <span>${k}</span>
        </label>
      `).join('');

      const listAktifHTML = (koordinatorRows || []).map((item, idx) => `
        <tr>
          <td style="padding:8px;border:1px solid #cbd5e1;text-align:center;">${idx + 1}</td>
          <td style="padding:8px;border:1px solid #cbd5e1;font-weight:600;color:#0f172a;">${item.nama_guru}</td>
          <td style="padding:8px;border:1px solid #cbd5e1;text-align:center;">${item.nip_guru || '-'}</td>
          <td style="padding:8px;border:1px solid #cbd5e1;">
            <span style="background:#e0f2fe;color:#0369a1;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;">
              ${item.kelas_binaan === 'SEMUA' ? 'Semua Kelas' : item.kelas_binaan}
            </span>
          </td>
          <td style="padding:8px;border:1px solid #cbd5e1;text-align:center;">
            <button type="button" class="btn-hapus-koord-kokurikuler" data-id="${item.id}" style="padding:5px 12px;background:#dc2626;color:#fff;border:none;border-radius:6px;font-size:12px;cursor:pointer;">Hapus</button>
          </td>
        </tr>
      `).join('');

      kontainer.innerHTML = `
        <div style="background:#ffffff;border:1px solid #cbd5e1;border-radius:12px;padding:20px;box-shadow:0 2px 6px rgba(15,23,42,0.05);">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px;">
            <div>
              <div style="font-size:16px;font-weight:700;color:#0f172a;">Penetapan Koordinator Kokurikuler & Kelas Binaan</div>
              <div style="font-size:13px;color:#475569;">Pilih guru koordinator dan centang kelas yang menjadi binaannya (${tahunPelajaran} • ${semester}).</div>
            </div>
            <button type="button" id="btnSimpanKoordinatorKokurikuler" style="padding:9px 16px;background:#0f766e;color:#fff;border:none;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;">
              Simpan Penetapan Koordinator ke Server
            </button>
          </div>

          <div style="background:#f8fafc;padding:14px;border:1px solid #e2e8f0;border-radius:10px;margin-bottom:16px;">
            <div style="margin-bottom:12px;">
              <label style="display:block;font-size:12.5px;font-weight:600;color:#334155;margin-bottom:5px;">Pilih Guru Koordinator Kokurikuler</label>
              <select id="selGuruKoordinatorKokurikuler" style="width:100%;max-width:450px;padding:8px 10px;border:1px solid #94a3b8;border-radius:8px;font-size:13px;background:#fff;">
                <option value="">-- Pilih Guru (${daftarGuru.length} Guru Tersedia) --</option>
                ${opsiGuruHTML}
              </select>
            </div>

            <div>
              <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;">
                <span style="font-size:12.5px;font-weight:600;color:#334155;">Centang Kelas Binaan (${daftarKelas.length} Kelas):</span>
                <button type="button" id="btnCentangSemuaKelasKokurikuler" style="font-size:11.5px;color:#0284c7;background:none;border:none;cursor:pointer;text-decoration:underline;">Centang Semua</button>
                <button type="button" id="btnHapusCentangKelasKokurikuler" style="font-size:11.5px;color:#64748b;background:none;border:none;cursor:pointer;text-decoration:underline;">Kosongkan</button>
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:8px;">
                ${checkboxKelasHTML || '<span style="font-size:12.5px;color:#64748b;">Klik tab 5. Pembina Ekstrakurikuler sekali jika daftar kelas belum tampil.</span>'}
              </div>
            </div>
          </div>

          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:13px;">
              <thead>
                <tr style="background:#e2e8f0;color:#0f172a;">
                  <th style="padding:8px;border:1px solid #cbd5e1;width:45px;">No</th>
                  <th style="padding:8px;border:1px solid #cbd5e1;text-align:left;">Nama Koordinator Kokurikuler</th>
                  <th style="padding:8px;border:1px solid #cbd5e1;">NIP</th>
                  <th style="padding:8px;border:1px solid #cbd5e1;text-align:left;">Kelas Binaan</th>
                  <th style="padding:8px;border:1px solid #cbd5e1;width:95px;">Aksi</th>
                </tr>
              </thead>
              <tbody>
                ${listAktifHTML || '<tr><td colspan="5" style="padding:14px;text-align:center;color:#64748b;">Belum ada guru yang ditetapkan sebagai Koordinator Kokurikuler.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;

      document.getElementById('btnCentangSemuaKelasKokurikuler')?.addEventListener('click', () => {
        kontainer.querySelectorAll('.cb-kelas-kokurikuler').forEach(cb => { cb.checked = true; });
      });

      document.getElementById('btnHapusCentangKelasKokurikuler')?.addEventListener('click', () => {
        kontainer.querySelectorAll('.cb-kelas-kokurikuler').forEach(cb => { cb.checked = false; });
      });

      document.getElementById('btnSimpanKoordinatorKokurikuler')?.addEventListener('click', async () => {
        const selGuru = document.getElementById('selGuruKoordinatorKokurikuler');
        const opt = selGuru?.selectedOptions?.[0];
        if (!selGuru?.value || !opt) {
          alert('Silakan pilih guru koordinator terlebih dahulu.');
          return;
        }
        const kelasTercentang = Array.from(kontainer.querySelectorAll('.cb-kelas-kokurikuler:checked')).map(cb => cb.value);
        if (daftarKelas.length > 0 && kelasTercentang.length === 0) {
          alert('Silakan centang minimal satu kelas binaan.');
          return;
        }
        const nilaiKelasBinaan = (daftarKelas.length > 0 && kelasTercentang.length === daftarKelas.length)
          ? 'SEMUA'
          : (kelasTercentang.join(', ') || 'SEMUA');

        const { error } = await client.from('koordinator_kokurikuler').insert({
          tahun_pelajaran: tahunPelajaran,
          semester: semester,
          guru_id: selGuru.value,
          nama_guru: opt.dataset.nama || opt.textContent.trim(),
          nip_guru: opt.dataset.nip || '-',
          kelas_binaan: nilaiKelasBinaan
        });
        if (error) {
          alert('Gagal menetapkan koordinator: ' + error.message);
          return;
        }
        _statusKoordinatorCache = null;
        renderPanelAdminKokurikuler();
      });

      kontainer.querySelectorAll('.btn-hapus-koord-kokurikuler').forEach(btn => {
        btn.addEventListener('click', async () => {
          if (!confirm('Hapus penetapan Koordinator Kokurikuler ini?')) return;
          const { error } = await client.from('koordinator_kokurikuler').delete().eq('id', btn.dataset.id);
          if (error) {
            alert('Gagal menghapus: ' + error.message);
            return;
          }
          _statusKoordinatorCache = null;
          renderPanelAdminKokurikuler();
        });
      });
    } finally {
      _sedangRenderAdmin = false;
    }
  }

  // =========================================================================
  // 2. PANEL INPUT CAPAIAN KOKURIKULER BAGI GURU KOORDINATOR YANG DITETAPKAN
  // =========================================================================
  function buatTemplateKokurikuler(namaSiswa, temaKegiatan) {
    const nama = formatNamaProper(namaSiswa) || 'Peserta Didik';
    const tema = (temaKegiatan || '').trim();
    if (tema) {
      return `${nama} menunjukkan partisipasi aktif, kolaborasi yang baik, serta kemandirian dalam melaksanakan kegiatan kokurikuler bertema "${tema}" sepanjang semester ini.`;
    }
    return `${nama} menunjukkan antusiasme, kerja sama tim, dan tanggung jawab yang baik dalam mengikuti seluruh rangkaian kegiatan kokurikuler di sekolah pada semester ini.`;
  }

  async function cekStatusKoordinatorUser() {
    const client = getClient();
    if (!client) return [];
    const { tahunPelajaran, semester } = getTahunSemester();
    const user = getUserLoginAktif();

    const { data: rows } = await client
      .from('koordinator_kokurikuler')
      .select('*')
      .eq('tahun_pelajaran', tahunPelajaran)
      .eq('semester', semester);

    if (!rows || !rows.length) return [];

    return rows.filter(r => {
      if (user.nip && r.nip_guru && user.nip === r.nip_guru) return true;
      if (user.id && r.guru_id && user.id === r.guru_id) return true;
      if (user.nama && r.nama_guru) {
        const namaBersih = r.nama_guru.split(',')[0].trim().toLowerCase();
        if (namaBersih.length >= 4 && user.nama.toLowerCase().includes(namaBersih)) return true;
      }
      return false;
    });
  }

  async function renderWorkspaceInputKokurikuler(aksesList, kelasTerpilih) {
    const kontainer = document.getElementById('workspaceInputKokurikuler');
    const client = getClient();
    if (!kontainer || !client) return;

    const { tahunPelajaran, semester } = getTahunSemester();
    const { daftarKelas: kelasLokal } = ambilDataGuruDanKelasLokal();
    const adaSemua = aksesList.some(a => a.kelas_binaan === 'SEMUA');

    let daftarKelas = [];
    if (adaSemua) {
      daftarKelas = kelasLokal;
    } else {
      const setK = new Set();
      aksesList.forEach(a => {
        String(a.kelas_binaan || '').split(',').map(x => x.trim()).filter(Boolean).forEach(k => setK.add(k));
      });
      daftarKelas = Array.from(setK).sort();
    }

    const kelasAktif = kelasTerpilih && daftarKelas.includes(kelasTerpilih) ? kelasTerpilih : (daftarKelas[0] || '');
    if (!kelasAktif) {
      kontainer.innerHTML = `<div style="padding:14px;color:#475569;font-size:13px;">Belum ada data kelas tersedia pada ${tahunPelajaran} (${semester}).</div>`;
      return;
    }

    kontainer.innerHTML = `<div style="padding:14px;color:#475569;font-size:13px;">Memuat daftar siswa kelas <b>${kelasAktif}</b>...</div>`;

    let siswaArr = [];
    const { data: masterSiswa } = await client
      .from('siswa')
      .select('nisn, nama, kelas')
      .eq('kelas', kelasAktif)
      .order('nama', { ascending: true });

    if (masterSiswa && masterSiswa.length > 0) {
      siswaArr = masterSiswa.map(s => ({
        nisn: String(s.nisn || '').trim(),
        nama: String(s.nama || '').trim()
      }));
    } else {
      const { data: nilaiRows } = await client
        .from('rapor_nilai')
        .select('nisn, nama_siswa')
        .eq('kelas', kelasAktif)
        .eq('tahun_pelajaran', tahunPelajaran)
        .eq('semester', semester);
      const mapUnik = new Map();
      (nilaiRows || []).forEach(n => {
        const k = String(n.nisn || '').trim();
        if (k && !mapUnik.has(k)) mapUnik.set(k, { nisn: k, nama: String(n.nama_siswa || '').trim() });
      });
      siswaArr = Array.from(mapUnik.values()).sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
    }

    const { data: pelengkapRows } = await client
      .from('rapor_pelengkap')
      .select('*')
      .eq('kelas', kelasAktif)
      .eq('tahun_pelajaran', tahunPelajaran)
      .eq('semester', semester);

    const mapPelengkap = {};
    (pelengkapRows || []).forEach(p => {
      mapPelengkap[String(p.nisn || '').trim()] = p;
    });

    const opsiKelasHTML = daftarKelas.map(k =>
      `<option value="${k}" ${k === kelasAktif ? 'selected' : ''}>${k}</option>`
    ).join('');

    const rowsHTML = siswaArr.map((s, idx) => {
      const isiSaatIni = mapPelengkap[s.nisn]?.kokurikuler || '';
      return `
        <tr data-nisn="${s.nisn}" data-nama="${s.nama}">
          <td style="padding:8px;border:1px solid #cbd5e1;text-align:center;vertical-align:top;">${idx + 1}</td>
          <td style="padding:8px;border:1px solid #cbd5e1;vertical-align:top;min-width:180px;">
            <div style="font-weight:600;color:#0f172a;">${formatNamaProper(s.nama)}</div>
            <div style="font-size:11px;color:#64748b;">NISN: ${s.nisn || '-'}</div>
          </td>
          <td style="padding:8px;border:1px solid #cbd5e1;vertical-align:top;">
            <textarea class="input-kokurikuler-siswa" rows="2" style="width:100%;padding:6px 8px;border:1px solid #94a3b8;border-radius:6px;font-size:12.5px;line-height:1.45;resize:vertical;" placeholder="Tulis capaian kegiatan kokurikuler peserta didik...">${isiSaatIni}</textarea>
          </td>
          <td style="padding:8px;border:1px solid #cbd5e1;text-align:center;vertical-align:top;width:135px;">
            <button type="button" class="btn-auto-kokurikuler-satu" style="width:100%;margin-bottom:5px;padding:5px 8px;background:#0284c7;color:#fff;border:none;border-radius:6px;font-size:11.5px;cursor:pointer;">✨ Isi Template</button>
            <button type="button" class="btn-simpan-kokurikuler-satu" style="width:100%;padding:5px 8px;background:#16a34a;color:#fff;border:none;border-radius:6px;font-size:11.5px;cursor:pointer;">💾 Simpan</button>
          </td>
        </tr>
      `;
    }).join('');

    kontainer.innerHTML = `
      <div style="background:#ffffff;border:1px solid #cbd5e1;border-radius:12px;padding:16px;box-shadow:0 2px 6px rgba(15,23,42,0.06);">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;padding:12px;background:#f0fdfa;border:1px solid #99f6e4;border-radius:8px;margin-bottom:12px;">
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
            <b style="font-size:14px;color:#115e59;">🎯 Input Capaian Kokurikuler (D. Rapor)</b>
            <select id="selKelasInputKokurikuler" style="padding:5px 10px;border:1px solid #5eead4;border-radius:6px;font-weight:700;font-size:13px;background:#fff;color:#0f172a;">
              ${opsiKelasHTML}
            </select>
            <span style="font-size:12px;color:#0f766e;">(${siswaArr.length} Siswa • ${tahunPelajaran} ${semester})</span>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <button type="button" id="btnAutoSemuaKokurikuler" style="padding:7px 12px;background:#0369a1;color:#fff;border:none;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;">✨ Isi Otomatis Semua Siswa</button>
            <button type="button" id="btnSimpanSemuaKokurikuler" style="padding:7px 12px;background:#0f766e;color:#fff;border:none;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;">💾 Simpan Semua ke Rapor</button>
          </div>
        </div>

        <div style="margin-bottom:12px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
          <label style="font-size:12.5px;font-weight:600;color:#334155;">Tema / Judul Kegiatan Kokurikuler (Opsional untuk Template):</label>
          <input type="text" id="inputTemaKokurikulerKelas" placeholder="Contoh: Penguatan Karakter Kebinekaan & Budaya Kerja Industri" style="flex:1;min-width:260px;padding:6px 10px;border:1px solid #94a3b8;border-radius:6px;font-size:12.5px;" />
        </div>

        <div style="overflow-x:auto;">
          <table style="width:100%;border-collapse:collapse;font-size:13px;background:#fff;">
            <thead>
              <tr style="background:#e2e8f0;color:#0f172a;">
                <th style="padding:8px;border:1px solid #cbd5e1;width:40px;">No</th>
                <th style="padding:8px;border:1px solid #cbd5e1;text-align:left;">Nama Peserta Didik</th>
                <th style="padding:8px;border:1px solid #cbd5e1;text-align:left;">Deskripsi Kokurikuler (Tampil pada Bagian D. Kokurikuler Rapor)</th>
                <th style="padding:8px;border:1px solid #cbd5e1;width:135px;">Aksi</th>
              </tr>
            </thead>
            <tbody>${rowsHTML || '<tr><td colspan="4" style="padding:12px;text-align:center;color:#64748b;">Tidak ada siswa di kelas ini.</td></tr>'}</tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('selKelasInputKokurikuler')?.addEventListener('change', (e) => {
      renderWorkspaceInputKokurikuler(aksesList, e.target.value);
    });

    kontainer.querySelectorAll('.btn-auto-kokurikuler-satu').forEach(btn => {
      btn.addEventListener('click', () => {
        const tr = btn.closest('tr');
        const tema = document.getElementById('inputTemaKokurikulerKelas')?.value || '';
        tr.querySelector('.input-kokurikuler-siswa').value = buatTemplateKokurikuler(tr.dataset.nama, tema);
      });
    });

    kontainer.querySelectorAll('.btn-simpan-kokurikuler-satu').forEach(btn => {
      btn.addEventListener('click', async () => {
        const tr = btn.closest('tr');
        const nisn = tr.dataset.nisn;
        const teks = tr.querySelector('.input-kokurikuler-siswa').value.trim();
        const existing = mapPelengkap[nisn] || {};
        btn.disabled = true;
        btn.textContent = 'Menyimpan...';
        try {
          const { error } = await client.from('rapor_pelengkap').upsert({
            ...existing,
            tahun_pelajaran: tahunPelajaran,
            semester: semester,
            kelas: kelasAktif,
            nisn: nisn,
            kokurikuler: teks,
            updated_at: new Date().toISOString()
          }, { onConflict: 'tahun_pelajaran,semester,kelas,nisn' });
          if (error) throw error;
          mapPelengkap[nisn] = { ...existing, kokurikuler: teks };
          btn.textContent = '✅ Tersimpan';
          setTimeout(() => { btn.textContent = '💾 Simpan'; btn.disabled = false; }, 1500);
        } catch (err) {
          alert('Gagal menyimpan kokurikuler: ' + err.message);
          btn.textContent = '💾 Simpan';
          btn.disabled = false;
        }
      });
    });

    document.getElementById('btnAutoSemuaKokurikuler')?.addEventListener('click', () => {
      const tema = document.getElementById('inputTemaKokurikulerKelas')?.value || '';
      kontainer.querySelectorAll('tbody tr[data-nisn]').forEach(tr => {
        tr.querySelector('.input-kokurikuler-siswa').value = buatTemplateKokurikuler(tr.dataset.nama, tema);
      });
    });

    document.getElementById('btnSimpanSemuaKokurikuler')?.addEventListener('click', async (e) => {
      const btnAll = e.currentTarget;
      const payload = [];
      kontainer.querySelectorAll('tbody tr[data-nisn]').forEach(tr => {
        const nisn = tr.dataset.nisn;
        const existing = mapPelengkap[nisn] || {};
        payload.push({
          ...existing,
          tahun_pelajaran: tahunPelajaran,
          semester: semester,
          kelas: kelasAktif,
          nisn: nisn,
          kokurikuler: tr.querySelector('.input-kokurikuler-siswa').value.trim(),
          updated_at: new Date().toISOString()
        });
      });
      btnAll.disabled = true;
      btnAll.textContent = 'Menyimpan Semua...';
      try {
        const { error } = await client.from('rapor_pelengkap').upsert(payload, {
          onConflict: 'tahun_pelajaran,semester,kelas,nisn'
        });
        if (error) throw error;
        btnAll.textContent = '✅ Semua Tersimpan';
        setTimeout(() => { btnAll.textContent = '💾 Simpan Semua ke Rapor'; btnAll.disabled = false; }, 1800);
      } catch (err) {
        alert('Gagal menyimpan semua kokurikuler: ' + err.message);
        btnAll.textContent = '💾 Simpan Semua ke Rapor';
        btnAll.disabled = false;
      }
    });
  }

  async function sinkronkanUIKoordinatorKokurikuler() {
    pasangTabAdminKokurikuler();

    const inputPass = document.querySelector('input[type="password"]');
    if (inputPass && inputPass.offsetParent !== null) return;

    if (_statusKoordinatorCache === null) {
      _statusKoordinatorCache = await cekStatusKoordinatorUser();
    }

    if (_statusKoordinatorCache && _statusKoordinatorCache.length > 0 && !document.getElementById('btnTabAdminKokurikuler')) {
      const tombolNav = Array.from(document.querySelectorAll('button, a, div, span')).find(b =>
        b.children.length <= 2 && b.offsetParent !== null && /^(Input\s+Nilai|Wali\s+Kelas|Pembina)/i.test((b.textContent || '').trim())
      );
      const wadahNav = tombolNav?.parentElement || document.querySelector('nav');
      if (wadahNav && !document.getElementById('btnTabGuruKokurikuler')) {
        const btnGuru = document.createElement(tombolNav ? tombolNav.tagName.toLowerCase() : 'button');
        btnGuru.id = 'btnTabGuruKokurikuler';
        if (btnGuru.tagName === 'BUTTON') btnGuru.type = 'button';
        btnGuru.textContent = 'Koordinator Kokurikuler';
        btnGuru.className = tombolNav ? tombolNav.className : '';
        btnGuru.style.cursor = 'pointer';
        wadahNav.appendChild(btnGuru);

        let secGuru = document.getElementById('tab-guru-kokurikuler');
        if (!secGuru) {
          secGuru = document.createElement('div');
          secGuru.id = 'tab-guru-kokurikuler';
          secGuru.style.display = 'none';
          secGuru.className = 'max-w-7xl mx-auto px-4 py-6';
          secGuru.innerHTML = `<div id="workspaceInputKokurikuler"></div>`;
          (document.querySelector('main') || document.body).appendChild(secGuru);
        }

        btnGuru.addEventListener('click', () => {
          const mainContainer = document.querySelector('main') || wadahNav.parentElement;
          Array.from(mainContainer.children).forEach(s => {
            if (s.id !== 'tab-guru-kokurikuler') s.style.display = 'none';
          });
          secGuru.style.display = 'block';
          renderWorkspaceInputKokurikuler(_statusKoordinatorCache);
        });
      }
    }
  }

  setInterval(sinkronkanUIKoordinatorKokurikuler, 600);
  window.addEventListener('DOMContentLoaded', sinkronkanUIKoordinatorKokurikuler);
  document.addEventListener('click', () => setTimeout(sinkronkanUIKoordinatorKokurikuler, 150));
})();
// ================= TAB 6 & LOGIN KOORDINATOR KOKURIKULER (AMAN DARI app.js ASLI) =================
(function initFiturKoordinatorKokurikuler() {
  let _clientCache = null;
  let _statusKoordinatorCache = null;
  let _sedangRenderAdmin = false;

  function getClient() {
    if (_clientCache) return _clientCache;
    if (typeof db !== 'undefined' && db && typeof db.from === 'function') return (_clientCache = db);
    if (typeof supabaseClient !== 'undefined' && supabaseClient && typeof supabaseClient.from === 'function') return (_clientCache = supabaseClient);
    if (typeof sb !== 'undefined' && sb && typeof sb.from === 'function') return (_clientCache = sb);
    if (typeof _supabase !== 'undefined' && _supabase && typeof _supabase.from === 'function') return (_clientCache = _supabase);
    if (typeof supabase !== 'undefined' && supabase && typeof supabase.from === 'function') return (_clientCache = supabase);

    for (const k of Object.keys(window)) {
      try {
        const v = window[k];
        if (v && typeof v === 'object' && typeof v.from === 'function' && v.auth) {
          return (_clientCache = v);
        }
      } catch (e) {}
    }
    return null;
  }

  function formatNamaProper(nama) {
    return String(nama || '')
      .trim()
      .toLowerCase()
      .replace(/\b\w/g, c => c.toUpperCase());
  }

  function getTahunSemester() {
    const tahunPelajaran =
      document.querySelector('select[id*="tahun" i]')?.value ||
      (typeof APP_CONFIG !== 'undefined' && (APP_CONFIG.TAHUN_PELAJARAN || APP_CONFIG.tahun_pelajaran)) ||
      '2026/2027';
    const semester =
      document.querySelector('select[id*="semester" i]')?.value ||
      (typeof APP_CONFIG !== 'undefined' && (APP_CONFIG.SEMESTER || APP_CONFIG.semester)) ||
      'Ganjil';
    return { tahunPelajaran, semester };
  }

  function getUserLoginAktif() {
    if (window._koordinatorKokurikulerSession) {
      return window._koordinatorKokurikulerSession;
    }
    const kandidat = [window.currentUser, window.loggedInUser, window.userLogin, window.activeUser].filter(Boolean);
    for (const u of kandidat) {
      if (u && (u.nama || u.nama_guru || u.nip || u.username)) {
        return {
          id: String(u.id || u.guru_id || '').trim(),
          nama: String(u.nama || u.nama_guru || '').trim(),
          nip: String(u.nip || u.username || '').trim()
        };
      }
    }
    for (const storage of [localStorage, sessionStorage]) {
      for (let i = 0; i < storage.length; i++) {
        try {
          const val = JSON.parse(storage.getItem(storage.key(i)));
          if (val && typeof val === 'object' && (val.nama || val.nama_guru || val.nip)) {
            return {
              id: String(val.id || val.guru_id || '').trim(),
              nama: String(val.nama || val.nama_guru || '').trim(),
              nip: String(val.nip || val.username || '').trim()
            };
          }
        } catch (e) {}
      }
    }
    return {
      id: '',
      nama: document.querySelector('header')?.textContent || '',
      nip: ''
    };
  }
// ================= TAB 6 & LOGIN KOORDINATOR KOKURIKULER (NO HP + 123456 & TAMPILAN FULL-TOP) =================
(function initFiturKoordinatorKokurikuler() {
  let _clientCache = null;
  let _statusKoordinatorCache = null;
  let _sedangRenderAdmin = false;
  let _loginWrapperTersimpan = null;

  function getClient() {
    if (_clientCache) return _clientCache;
    if (typeof db !== 'undefined' && db && typeof db.from === 'function') return (_clientCache = db);
    if (typeof supabaseClient !== 'undefined' && supabaseClient && typeof supabaseClient.from === 'function') return (_clientCache = supabaseClient);
    if (typeof sb !== 'undefined' && sb && typeof sb.from === 'function') return (_clientCache = sb);
    if (typeof _supabase !== 'undefined' && _supabase && typeof _supabase.from === 'function') return (_clientCache = _supabase);
    if (typeof supabase !== 'undefined' && supabase && typeof supabase.from === 'function') return (_clientCache = supabase);

    for (const k of Object.keys(window)) {
      try {
        const v = window[k];
        if (v && typeof v === 'object' && typeof v.from === 'function' && v.auth) {
          return (_clientCache = v);
        }
      } catch (e) {}
    }
    return null;
  }

  function formatNamaProper(nama) {
    return String(nama || '')
      .trim()
      .toLowerCase()
      .replace(/\b\w/g, c => c.toUpperCase());
  }

  function normalisasiNoHp(hp) {
    let s = String(hp || '').replace(/[^0-9]/g, '');
    if (s.startsWith('62')) s = '0' + s.slice(2);
    return s;
  }

  function getTahunSemester() {
    const tahunPelajaran =
      document.querySelector('select[id*="tahun" i]')?.value ||
      (typeof APP_CONFIG !== 'undefined' && (APP_CONFIG.TAHUN_PELAJARAN || APP_CONFIG.tahun_pelajaran)) ||
      '2026/2027';
    const semester =
      document.querySelector('select[id*="semester" i]')?.value ||
      (typeof APP_CONFIG !== 'undefined' && (APP_CONFIG.SEMESTER || APP_CONFIG.semester)) ||
      'Ganjil';
    return { tahunPelajaran, semester };
  }

  // Cari seluruh kontainer layar login paling luar (misal #loginScreen / wrapper min-h-screen) agar hilang bersih saat masuk
  function cariLayarLoginUtama(elDalamLogin) {
    if (!elDalamLogin) return null;
    const byId = document.querySelector('#loginScreen, #login-screen, #authScreen, #pageLogin, [id*="login" i]');
    if (byId && byId.contains(elDalamLogin) && byId !== document.body) {
      return byId;
    }
    let cur = elDalamLogin;
    while (cur && cur.parentElement && cur.parentElement !== document.body) {
      const parent = cur.parentElement;
      if (parent.id === 'app' || parent.tagName === 'MAIN') return cur;
      cur = parent;
    }
    return cur;
  }

  // =========================================================================
  // 0. INTEGRASI OPSI LOGIN "Koordinator Kokurikuler" (NO HP + PASSWORD 123456)
  // =========================================================================
  function pasangOpsiLoginKoordinatorKokurikuler() {
    const semuaSelect = document.querySelectorAll('select');
    let selectPeran = null;
    for (const sel of semuaSelect) {
      if (sel.offsetParent === null) continue;
      const adaPembina = Array.from(sel.options || []).some(o =>
        /Pembina\s+Ekstrakurikuler/i.test(o.textContent || o.value || '')
      );
      if (adaPembina) {
        selectPeran = sel;
        break;
      }
    }
    if (!selectPeran) return;

    if (!selectPeran.querySelector('option[value="koordinator_kokurikuler"]')) {
      const optKokurikuler = document.createElement('option');
      optKokurikuler.value = 'koordinator_kokurikuler';
      optKokurikuler.textContent = 'Koordinator Kokurikuler';
      selectPeran.appendChild(optKokurikuler);
    }

    const formLogin = selectPeran.closest('form') || selectPeran.parentElement?.parentElement;
    if (!formLogin || formLogin.dataset.hookedKokurikuler) return;
    formLogin.dataset.hookedKokurikuler = '1';

    // Sesuaikan input Nomor HP & Password saat memilih "Koordinator Kokurikuler"
    selectPeran.addEventListener('change', () => {
      const inputs = Array.from(formLogin.querySelectorAll('input')).filter(i => i.type !== 'hidden');
      const inputPass = inputs.find(i => i.type === 'password');
      const inputHp = inputs.find(i => i !== inputPass);

      if (selectPeran.value === 'koordinator_kokurikuler') {
        // Pastikan kolom input No HP & Password terlihat jika sempat disembunyikan peran lain
        if (inputHp) {
          if (inputHp.parentElement) inputHp.parentElement.style.display = '';
          inputHp.style.display = '';
          inputHp.type = 'tel';
          if (!inputHp.dataset.origPlaceholder) inputHp.dataset.origPlaceholder = inputHp.placeholder || '';
          inputHp.placeholder = 'Masukkan Nomor HP Guru (Contoh: 0852...)';
          const lbl = inputHp.parentElement?.querySelector('label');
          if (lbl) {
            if (!lbl.dataset.origText) lbl.dataset.origText = lbl.textContent;
            lbl.textContent = 'Nomor HP Koordinator';
          }
        }
        if (inputPass) {
          if (inputPass.parentElement) inputPass.parentElement.style.display = '';
          inputPass.style.display = '';
          if (!inputPass.dataset.origPlaceholder) inputPass.dataset.origPlaceholder = inputPass.placeholder || '';
          inputPass.placeholder = 'Masukkan Password (123456)';
        }
        // Sembunyikan dropdown kedua (misal dropdown pilih nama pembina) jika ada
        Array.from(formLogin.querySelectorAll('select')).forEach(s => {
          if (s !== selectPeran && s.parentElement) {
            s.dataset.prevDisplay = s.parentElement.style.display || '';
            s.parentElement.style.display = 'none';
          }
        });
      } else {
        if (inputHp && inputHp.dataset.origPlaceholder !== undefined) {
          inputHp.placeholder = inputHp.dataset.origPlaceholder;
          inputHp.type = 'text';
          const lbl = inputHp.parentElement?.querySelector('label');
          if (lbl && lbl.dataset.origText) lbl.textContent = lbl.dataset.origText;
        }
        if (inputPass && inputPass.dataset.origPlaceholder !== undefined) {
          inputPass.placeholder = inputPass.dataset.origPlaceholder;
        }
        Array.from(formLogin.querySelectorAll('select')).forEach(s => {
          if (s !== selectPeran && s.parentElement && s.dataset.prevDisplay !== undefined) {
            s.parentElement.style.display = s.dataset.prevDisplay;
          }
        });
      }
    });

    const tanganiSubmitLoginKokurikuler = async (e) => {
      if (selectPeran.value !== 'koordinator_kokurikuler') return;
      e.preventDefault();
      e.stopImmediatePropagation();

      const client = getClient();
      if (!client) {
        alert('Koneksi ke server Supabase belum siap. Silakan muat ulang halaman.');
        return;
      }

      const inputs = Array.from(formLogin.querySelectorAll('input')).filter(i => i.offsetParent !== null && i.type !== 'hidden');
      const inputPass = inputs.find(i => i.type === 'password');
      const inputHp = inputs.find(i => i !== inputPass);

      const rawHp = (inputHp?.value || '').trim();
      const hpNorm = normalisasiNoHp(rawHp);
      const nilaiPassword = (inputPass?.value || '').trim();

      if (!hpNorm) {
        alert('Silakan masukkan Nomor HP Koordinator Kokurikuler.');
        inputHp?.focus();
        return;
      }

      if (!nilaiPassword) {
        alert('Silakan masukkan Password (123456).');
        inputPass?.focus();
        return;
      }

      const btnSubmit = formLogin.querySelector('button[type="submit"], button');
      const teksAsliBtn = btnSubmit ? btnSubmit.textContent : '';
      if (btnSubmit) {
        btnSubmit.disabled = true;
        btnSubmit.textContent = 'Memeriksa Akses...';
      }

      try {
        const { tahunPelajaran, semester } = getTahunSemester();

        // 1. Cari guru berdasarkan Nomor HP di tabel guru
        const { data: guruList, error: errGuru } = await client.from('guru').select('*');
        if (errGuru) {
          alert('Gagal memuat data guru: ' + errGuru.message);
          return;
        }

        const guruCocok = (guruList || []).find(g => {
          const daftarHp = [g.no_hp, g.hp, g.no_telp, g.telepon, g.whatsapp, g.wa]
            .map(normalisasiNoHp)
            .filter(Boolean);
          return daftarHp.includes(hpNorm);
        });

        if (!guruCocok) {
          alert(`Nomor HP "${rawHp}" tidak ditemukan pada data guru.`);
          return;
        }

        // Validasi password: terima 123456 atau password khusus milik guru di tabel guru
        const passServer = String(guruCocok.password || guruCocok.pin || guruCocok.kode_akses || '').trim();
        const passwordValid = nilaiPassword === '123456' || (passServer && nilaiPassword === passServer);
        if (!passwordValid) {
          alert('Password salah. Gunakan password 123456 atau password akun guru Anda.');
          return;
        }

        // 2. Cocokkan guru tersebut dengan penetapan di tabel koordinator_kokurikuler
        const { data: koordRows, error: errKoord } = await client
          .from('koordinator_kokurikuler')
          .select('*')
          .eq('tahun_pelajaran', tahunPelajaran)
          .eq('semester', semester);

        if (errKoord) {
          alert('Gagal memeriksa penetapan Koordinator Kokurikuler: ' + errKoord.message);
          return;
        }

        const gNip = String(guruCocok.nip || '').trim().toLowerCase();
        const gNama = String(guruCocok.nama || guruCocok.nama_guru || '').trim().toLowerCase();
        const gId = String(guruCocok.id || '').trim().toLowerCase();
        const gNamaDepan = gNama.split(',')[0].trim();

        const aksesCocok = (koordRows || []).filter(r => {
          const rNip = String(r.nip_guru || '').trim().toLowerCase();
          const rNama = String(r.nama_guru || '').trim().toLowerCase();
          const rGuruId = String(r.guru_id || '').trim().toLowerCase();
          const rNamaDepan = rNama.split(',')[0].trim();

          if (gNip && gNip !== '-' && rNip && gNip === rNip) return true;
          if (gId && rGuruId && gId === rGuruId) return true;
          if (gNamaDepan && rNamaDepan && (rNamaDepan === gNamaDepan || rNama.includes(gNamaDepan) || gNama.includes(rNamaDepan))) return true;
          return false;
        });

        if (!aksesCocok.length) {
          alert(`Akses ditolak: ${guruCocok.nama || guruCocok.nama_guru} belum ditetapkan sebagai Koordinator Kokurikuler oleh Admin Kurikulum pada ${tahunPelajaran} (${semester}).`);
          return;
        }

        const namaTampil = guruCocok.nama || guruCocok.nama_guru || aksesCocok[0].nama_guru;
        const nipTampil = guruCocok.nip || aksesCocok[0].nip_guru || '-';
        window._koordinatorKokurikulerSession = {
          id: String(guruCocok.id || aksesCocok[0].guru_id || ''),
          nama: namaTampil,
          nip: nipTampil,
          no_hp: rawHp,
          role: 'koordinator_kokurikuler'
        };
        _statusKoordinatorCache = aksesCocok;

        bukaHalamanLoginKoordinatorKokurikuler(window._koordinatorKokurikulerSession, aksesCocok, selectPeran);
      } finally {
        if (btnSubmit) {
          btnSubmit.disabled = false;
          btnSubmit.textContent = teksAsliBtn;
        }
      }
    };

    formLogin.addEventListener('submit', tanganiSubmitLoginKokurikuler, true);
    const btnMasuk = formLogin.querySelector('button[type="submit"], button');
    if (btnMasuk) {
      btnMasuk.addEventListener('click', tanganiSubmitLoginKokurikuler, true);
    }
  }

  function bukaHalamanLoginKoordinatorKokurikuler(userInfo, aksesList, elAcuanLogin) {
    // Sembunyikan penuh seluruh kontainer layar login agar langsung tampil di posisi atas (bukan di bawah/halaman 2)
    _loginWrapperTersimpan = cariLayarLoginUtama(elAcuanLogin || document.querySelector('input[type="password"]'));
    if (_loginWrapperTersimpan) {
      _loginWrapperTersimpan.dataset.prevDisplay = _loginWrapperTersimpan.style.display || '';
      _loginWrapperTersimpan.style.display = 'none';
    }

    let shell = document.getElementById('shellKoordinatorKokurikulerStandalone');
    if (!shell) {
      shell = document.createElement('div');
      shell.id = 'shellKoordinatorKokurikulerStandalone';
      shell.style.cssText = 'position:relative;top:0;left:0;width:100%;min-height:100vh;background:#f1f5f9;z-index:50;';
      document.body.prepend(shell);
    }

    window.scrollTo({ top: 0, behavior: 'instant' });

    const { tahunPelajaran, semester } = getTahunSemester();
    const cakupanText = aksesList.some(a => a.kelas_binaan === 'SEMUA')
      ? 'Semua Kelas'
      : aksesList.map(a => a.kelas_binaan).join(', ');

    shell.innerHTML = `
      <header style="background:#0f172a;color:#fff;padding:12px 20px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;box-shadow:0 2px 8px rgba(0,0,0,0.15);">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-weight:800;font-size:15px;">E-NILAI KURIKULUM MERDEKA</span>
            <span style="background:#0f766e;color:#fff;padding:2px 10px;border-radius:6px;font-size:11px;font-weight:700;">KOORDINATOR KOKURIKULER</span>
          </div>
          <div style="font-size:12px;color:#cbd5e1;margin-top:2px;">
            ${userInfo.nama} ${userInfo.nip && userInfo.nip !== '-' ? `• NIP. ${userInfo.nip}` : ''} • Binaan: <b>${cakupanText}</b>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <span style="background:#1e293b;border:1px solid #334155;padding:5px 10px;border-radius:6px;font-size:12px;">TP ${tahunPelajaran} • ${semester}</span>
          <button type="button" id="btnKeluarKoordinatorKokurikuler" style="padding:6px 14px;background:#e11d48;color:#fff;border:none;border-radius:6px;font-size:12.5px;font-weight:600;cursor:pointer;">Keluar</button>
        </div>
      </header>
      <main style="max-width:1200px;margin:20px auto;padding:0 16px 40px 16px;">
        <div id="workspaceInputKokurikuler"></div>
      </main>
    `;

    document.getElementById('btnKeluarKoordinatorKokurikuler')?.addEventListener('click', () => {
      window._koordinatorKokurikulerSession = null;
      _statusKoordinatorCache = null;
      shell.remove();
      if (_loginWrapperTersimpan) {
        _loginWrapperTersimpan.style.display = _loginWrapperTersimpan.dataset.prevDisplay || '';
      }
      window.scrollTo({ top: 0, behavior: 'instant' });
    });

    renderWorkspaceInputKokurikuler(aksesList);
  }

  // Ambil daftar guru & daftar kelas langsung dari memori lokal app.js / DOM Tab 5
  function ambilDataGuruDanKelasLokal() {
    const mapGuru = new Map();
    const setKelas = new Set();

    const kandidatObjek = [
      typeof state !== 'undefined' ? state : null,
      typeof appData !== 'undefined' ? appData : null,
      typeof masterData !== 'undefined' ? masterData : null,
      typeof dbCache !== 'undefined' ? dbCache : null,
      window.state,
      window.appData,
      window.masterData
    ].filter(Boolean);

    kandidatObjek.forEach(obj => {
      const listG = obj.guru || obj.listGuru || obj.dataGuru || obj.teachers || [];
      if (Array.isArray(listG)) {
        listG.forEach(g => {
          const nama = String(g.nama || g.nama_guru || g.full_name || '').trim();
          const nip = String(g.nip || '-').trim();
          const id = String(g.id || g.nip || nama).trim();
          if (nama && !mapGuru.has(nama.toLowerCase())) {
            mapGuru.set(nama.toLowerCase(), { id, nama, nip });
          }
        });
      }
      const listK = obj.kelas || obj.listKelas || obj.rombel || [];
      if (Array.isArray(listK)) {
        listK.forEach(k => {
          const namaK = typeof k === 'string' ? k : (k.nama_kelas || k.kelas || k.rombel || '');
          if (namaK) setKelas.add(String(namaK).trim());
        });
      }
      const listS = obj.siswa || obj.dataSiswa || obj.dapodikSiswa || [];
      if (Array.isArray(listS)) {
        listS.forEach(s => {
          const k = s.kelas || s.rombel || '';
          if (k) setKelas.add(String(k).trim());
        });
      }
      const listN = obj.nilai || obj.raporNilai || [];
      if (Array.isArray(listN)) {
        listN.forEach(n => {
          if (n.kelas) setKelas.add(String(n.kelas).trim());
        });
      }
    });

    const panelPembina = Array.from(document.querySelectorAll('section, div[id^="tab-"], main > div')).find(el =>
      /Penetapan\s+Pembina\s+Ekstrakurikuler/i.test(el.textContent || '')
    );

    const ruangSumber = panelPembina || document;
    ruangSumber.querySelectorAll('select').forEach(sel => {
      Array.from(sel.options || []).forEach(opt => {
        const val = String(opt.value || '').trim();
        const teks = String(opt.textContent || '').trim();
        if (!val || /^(--|pilih|semua)/i.test(teks)) return;
        if (/^(X|XI|XII|10|11|12)\s+[A-Z]/i.test(teks)) {
          setKelas.add(teks);
          return;
        }
        let nama = teks;
        let nip = '-';
        const mNip = teks.match(/\(?(?:NIP\.?\s*)?(\d{8,18})\)?/i);
        if (mNip) {
          nip = mNip[1];
          nama = teks.replace(mNip[0], '').replace(/[\(\)\-–]+$/g, '').trim();
        }
        if (nama.length >= 3 && !mapGuru.has(nama.toLowerCase())) {
          mapGuru.set(nama.toLowerCase(), { id: val, nama, nip });
        }
      });
    });

    (panelPembina || document).querySelectorAll('input[type="checkbox"]').forEach(cb => {
      const labelTeks = (cb.closest('label')?.textContent || cb.parentElement?.textContent || cb.value || '').trim();
      if (/^(X|XI|XII|10|11|12)\s+[A-Z0-9]/i.test(labelTeks)) {
        setKelas.add(labelTeks);
      }
    });

    document.querySelectorAll('select option').forEach(opt => {
      const t = String(opt.textContent || opt.value || '').trim();
      if (/^(X|XI|XII|10|11|12)\s+[A-Z0-9]/i.test(t) && t.length <= 25) {
        setKelas.add(t);
      }
    });

    const daftarGuru = Array.from(mapGuru.values()).sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
    const daftarKelas = Array.from(setKelas).sort();
    return { daftarGuru, daftarKelas };
  }

  // =========================================================================
  // 1. PASANG TAB "6. Koordinator Kokurikuler" DI SISI ADMIN KURIKULUM
  // =========================================================================
  function pasangTabAdminKokurikuler() {
    const semuaEl = document.querySelectorAll('button, a, div, span, li');
    let tombolTab5 = null;
    for (const el of semuaEl) {
      if (el.children.length > 2) continue;
      if (el.offsetParent === null) continue;
      const t = (el.textContent || '').trim();
      if (/^5\.\s*Pembina\s+Ekstrakurikuler$/i.test(t)) {
        tombolTab5 = el;
        break;
      }
    }
    if (!tombolTab5) return;

    const wadahNav = tombolTab5.parentElement;
    if (!wadahNav) return;

    if (!document.getElementById('btnTabAdminKokurikuler')) {
      const tombolTab6 = document.createElement(tombolTab5.tagName.toLowerCase());
      tombolTab6.id = 'btnTabAdminKokurikuler';
      if (tombolTab6.tagName === 'BUTTON') tombolTab6.type = 'button';
      tombolTab6.textContent = '6. Koordinator Kokurikuler';

      const contohNonAktif = Array.from(wadahNav.children).find(el =>
        /^1\.\s*Penetapan\s+Wali\s+Kelas$/i.test((el.textContent || '').trim())
      );
      tombolTab6.className = contohNonAktif ? contohNonAktif.className : tombolTab5.className;
      tombolTab6.style.cursor = 'pointer';
      wadahNav.appendChild(tombolTab6);

      const panelTab5 = Array.from(document.querySelectorAll('section, div[id^="tab-"], main > div')).find(el =>
        /Penetapan\s+Pembina\s+Ekstrakurikuler/i.test(el.textContent || '') && el.textContent.length < 15000
      );
      const wadahKonten = panelTab5?.parentElement || document.querySelector('main') || wadahNav.parentElement;

      let panelTab6 = document.getElementById('tab-admin-kokurikuler');
      if (!panelTab6 && wadahKonten) {
        panelTab6 = document.createElement('div');
        panelTab6.id = 'tab-admin-kokurikuler';
        panelTab6.style.display = 'none';
        panelTab6.className = panelTab5 ? panelTab5.className : 'max-w-7xl mx-auto px-4 py-6';
        panelTab6.innerHTML = `<div id="panelAdminKoordinatorKokurikuler"></div>`;
        wadahKonten.appendChild(panelTab6);
      }

      tombolTab6.addEventListener('click', () => {
        Array.from(wadahNav.children).forEach(btn => {
          if (btn === tombolTab6) {
            btn.style.backgroundColor = '#2563eb';
            btn.style.color = '#ffffff';
          } else {
            if (contohNonAktif) btn.className = contohNonAktif.className;
            btn.style.backgroundColor = '';
            btn.style.color = '';
          }
        });

        if (wadahKonten) {
          Array.from(wadahKonten.children).forEach(anak => {
            if (anak.id !== 'tab-admin-kokurikuler') {
              anak.dataset.prevDisplay = anak.style.display || '';
              anak.style.display = 'none';
            }
          });
        }

        const p6 = document.getElementById('tab-admin-kokurikuler');
        if (p6) p6.style.display = 'block';
        renderPanelAdminKokurikuler();
      });

      Array.from(wadahNav.children).forEach(btnLain => {
        if (btnLain === tombolTab6) return;
        btnLain.addEventListener('click', () => {
          const p6 = document.getElementById('tab-admin-kokurikuler');
          if (p6) p6.style.display = 'none';
          tombolTab6.style.backgroundColor = '';
          tombolTab6.style.color = '';

          if (wadahKonten) {
            Array.from(wadahKonten.children).forEach(anak => {
              if (anak.id !== 'tab-admin-kokurikuler' && anak.style.display === 'none') {
                anak.style.display = anak.dataset.prevDisplay || '';
              }
            });
          }
        });
      });
    }
  }

  async function renderPanelAdminKokurikuler() {
    const kontainer = document.getElementById('panelAdminKoordinatorKokurikuler');
    const client = getClient();
    if (!kontainer || !client || _sedangRenderAdmin) return;
    _sedangRenderAdmin = true;

    const { tahunPelajaran, semester } = getTahunSemester();
    const { daftarGuru, daftarKelas } = ambilDataGuruDanKelasLokal();

    try {
      const { data: koordinatorRows, error: errKoord } = await client
        .from('koordinator_kokurikuler')
        .select('*')
        .eq('tahun_pelajaran', tahunPelajaran)
        .eq('semester', semester)
        .order('created_at', { ascending: true });

      if (errKoord && /does not exist|relation/i.test(errKoord.message || '')) {
        kontainer.innerHTML = `
          <div style="background:#fffbeb;border:1px solid #fcd34d;border-radius:12px;padding:16px;font-size:13.5px;color:#92400e;">
            <b>⚠️ Tabel <code>koordinator_kokurikuler</code> belum dibuat di Supabase.</b><br>
            Silakan jalankan skrip SQL pembuatan tabel <code>koordinator_kokurikuler</code> di SQL Editor Supabase terlebih dahulu.
          </div>
        `;
        return;
      }

      const opsiGuruHTML = daftarGuru.map(g =>
        `<option value="${g.id}" data-nama="${g.nama}" data-nip="${g.nip}">${g.nama}${g.nip && g.nip !== '-' ? ` (NIP. ${g.nip})` : ''}</option>`
      ).join('');

      const checkboxKelasHTML = daftarKelas.map(k => `
        <label style="display:inline-flex;align-items:center;gap:6px;padding:5px 10px;background:#fff;border:1px solid #cbd5e1;border-radius:6px;font-size:12.5px;cursor:pointer;">
          <input type="checkbox" class="cb-kelas-kokurikuler" value="${k}" checked />
          <span>${k}</span>
        </label>
      `).join('');

      const listAktifHTML = (koordinatorRows || []).map((item, idx) => `
        <tr>
          <td style="padding:8px;border:1px solid #cbd5e1;text-align:center;">${idx + 1}</td>
          <td style="padding:8px;border:1px solid #cbd5e1;font-weight:600;color:#0f172a;">${item.nama_guru}</td>
          <td style="padding:8px;border:1px solid #cbd5e1;text-align:center;">${item.nip_guru || '-'}</td>
          <td style="padding:8px;border:1px solid #cbd5e1;">
            <span style="background:#e0f2fe;color:#0369a1;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;">
              ${item.kelas_binaan === 'SEMUA' ? 'Semua Kelas' : item.kelas_binaan}
            </span>
          </td>
          <td style="padding:8px;border:1px solid #cbd5e1;text-align:center;">
            <button type="button" class="btn-hapus-koord-kokurikuler" data-id="${item.id}" style="padding:5px 12px;background:#dc2626;color:#fff;border:none;border-radius:6px;font-size:12px;cursor:pointer;">Hapus</button>
          </td>
        </tr>
      `).join('');

      kontainer.innerHTML = `
        <div style="background:#ffffff;border:1px solid #cbd5e1;border-radius:12px;padding:20px;box-shadow:0 2px 6px rgba(15,23,42,0.05);">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px;">
            <div>
              <div style="font-size:16px;font-weight:700;color:#0f172a;">Penetapan Koordinator Kokurikuler & Kelas Binaan</div>
              <div style="font-size:13px;color:#475569;">Pilih guru koordinator dan centang kelas yang menjadi binaannya (${tahunPelajaran} • ${semester}).</div>
            </div>
            <button type="button" id="btnSimpanKoordinatorKokurikuler" style="padding:9px 16px;background:#0f766e;color:#fff;border:none;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;">
              Simpan Penetapan Koordinator ke Server
            </button>
          </div>

          <div style="background:#f8fafc;padding:14px;border:1px solid #e2e8f0;border-radius:10px;margin-bottom:16px;">
            <div style="margin-bottom:12px;">
              <label style="display:block;font-size:12.5px;font-weight:600;color:#334155;margin-bottom:5px;">Pilih Guru Koordinator Kokurikuler</label>
              <select id="selGuruKoordinatorKokurikuler" style="width:100%;max-width:450px;padding:8px 10px;border:1px solid #94a3b8;border-radius:8px;font-size:13px;background:#fff;">
                <option value="">-- Pilih Guru (${daftarGuru.length} Guru Tersedia) --</option>
                ${opsiGuruHTML}
              </select>
            </div>

            <div>
              <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;">
                <span style="font-size:12.5px;font-weight:600;color:#334155;">Centang Kelas Binaan (${daftarKelas.length} Kelas):</span>
                <button type="button" id="btnCentangSemuaKelasKokurikuler" style="font-size:11.5px;color:#0284c7;background:none;border:none;cursor:pointer;text-decoration:underline;">Centang Semua</button>
                <button type="button" id="btnHapusCentangKelasKokurikuler" style="font-size:11.5px;color:#64748b;background:none;border:none;cursor:pointer;text-decoration:underline;">Kosongkan</button>
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:8px;">
                ${checkboxKelasHTML || '<span style="font-size:12.5px;color:#64748b;">Klik tab 5. Pembina Ekstrakurikuler sekali jika daftar kelas belum tampil.</span>'}
              </div>
            </div>
          </div>

          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:13px;">
              <thead>
                <tr style="background:#e2e8f0;color:#0f172a;">
                  <th style="padding:8px;border:1px solid #cbd5e1;width:45px;">No</th>
                  <th style="padding:8px;border:1px solid #cbd5e1;text-align:left;">Nama Koordinator Kokurikuler</th>
                  <th style="padding:8px;border:1px solid #cbd5e1;">NIP</th>
                  <th style="padding:8px;border:1px solid #cbd5e1;text-align:left;">Kelas Binaan</th>
                  <th style="padding:8px;border:1px solid #cbd5e1;width:95px;">Aksi</th>
                </tr>
              </thead>
              <tbody>
                ${listAktifHTML || '<tr><td colspan="5" style="padding:14px;text-align:center;color:#64748b;">Belum ada guru yang ditetapkan sebagai Koordinator Kokurikuler.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;

      document.getElementById('btnCentangSemuaKelasKokurikuler')?.addEventListener('click', () => {
        kontainer.querySelectorAll('.cb-kelas-kokurikuler').forEach(cb => { cb.checked = true; });
      });

      document.getElementById('btnHapusCentangKelasKokurikuler')?.addEventListener('click', () => {
        kontainer.querySelectorAll('.cb-kelas-kokurikuler').forEach(cb => { cb.checked = false; });
      });

      document.getElementById('btnSimpanKoordinatorKokurikuler')?.addEventListener('click', async () => {
        const selGuru = document.getElementById('selGuruKoordinatorKokurikuler');
        const opt = selGuru?.selectedOptions?.[0];
        if (!selGuru?.value || !opt) {
          alert('Silakan pilih guru koordinator terlebih dahulu.');
          return;
        }
        const kelasTercentang = Array.from(kontainer.querySelectorAll('.cb-kelas-kokurikuler:checked')).map(cb => cb.value);
        if (daftarKelas.length > 0 && kelasTercentang.length === 0) {
          alert('Silakan centang minimal satu kelas binaan.');
          return;
        }
        const nilaiKelasBinaan = (daftarKelas.length > 0 && kelasTercentang.length === daftarKelas.length)
          ? 'SEMUA'
          : (kelasTercentang.join(', ') || 'SEMUA');

        const { error } = await client.from('koordinator_kokurikuler').insert({
          tahun_pelajaran: tahunPelajaran,
          semester: semester,
          guru_id: selGuru.value,
          nama_guru: opt.dataset.nama || opt.textContent.trim(),
          nip_guru: opt.dataset.nip || '-',
          kelas_binaan: nilaiKelasBinaan
        });
        if (error) {
          alert('Gagal menetapkan koordinator: ' + error.message);
          return;
        }
        _statusKoordinatorCache = null;
        renderPanelAdminKokurikuler();
      });

      kontainer.querySelectorAll('.btn-hapus-koord-kokurikuler').forEach(btn => {
        btn.addEventListener('click', async () => {
          if (!confirm('Hapus penetapan Koordinator Kokurikuler ini?')) return;
          const { error } = await client.from('koordinator_kokurikuler').delete().eq('id', btn.dataset.id);
          if (error) {
            alert('Gagal menghapus: ' + error.message);
            return;
          }
          _statusKoordinatorCache = null;
          renderPanelAdminKokurikuler();
        });
      });
    } finally {
      _sedangRenderAdmin = false;
    }
  }

  // =========================================================================
  // 2. PANEL INPUT CAPAIAN KOKURIKULER BAGI GURU KOORDINATOR YANG DITETAPKAN
  // =========================================================================
  function buatTemplateKokurikuler(namaSiswa, temaKegiatan) {
    const nama = formatNamaProper(namaSiswa) || 'Peserta Didik';
    const tema = (temaKegiatan || '').trim();
    if (tema) {
      return `${nama} menunjukkan partisipasi aktif, kolaborasi yang baik, serta kemandirian dalam melaksanakan kegiatan kokurikuler bertema "${tema}" sepanjang semester ini.`;
    }
    return `${nama} menunjukkan antusiasme, kerja sama tim, dan tanggung jawab yang baik dalam mengikuti seluruh rangkaian kegiatan kokurikuler di sekolah pada semester ini.`;
  }

  async function renderWorkspaceInputKokurikuler(aksesList, kelasTerpilih) {
    const kontainer = document.getElementById('workspaceInputKokurikuler');
    const client = getClient();
    if (!kontainer || !client) return;

    const { tahunPelajaran, semester } = getTahunSemester();
    const { daftarKelas: kelasLokal } = ambilDataGuruDanKelasLokal();
    const adaSemua = aksesList.some(a => a.kelas_binaan === 'SEMUA');

    let daftarKelas = [];
    if (adaSemua) {
      if (kelasLokal.length > 0) {
        daftarKelas = kelasLokal;
      } else {
        const { data: kRows } = await client
          .from('rapor_nilai')
          .select('kelas')
          .eq('tahun_pelajaran', tahunPelajaran)
          .eq('semester', semester);
        const setK = new Set();
        (kRows || []).forEach(r => { if (r.kelas) setK.add(String(r.kelas).trim()); });
        daftarKelas = Array.from(setK).sort();
      }
    } else {
      const setK = new Set();
      aksesList.forEach(a => {
        String(a.kelas_binaan || '').split(',').map(x => x.trim()).filter(Boolean).forEach(k => setK.add(k));
      });
      daftarKelas = Array.from(setK).sort();
    }

    const kelasAktif = kelasTerpilih && daftarKelas.includes(kelasTerpilih) ? kelasTerpilih : (daftarKelas[0] || '');
    if (!kelasAktif) {
      kontainer.innerHTML = `<div style="padding:14px;color:#475569;font-size:13px;">Belum ada data kelas tersedia pada ${tahunPelajaran} (${semester}).</div>`;
      return;
    }

    kontainer.innerHTML = `<div style="padding:14px;color:#475569;font-size:13px;">Memuat daftar siswa kelas <b>${kelasAktif}</b>...</div>`;

    let siswaArr = [];
    const { data: masterSiswa } = await client
      .from('siswa')
      .select('nisn, nama, kelas')
      .eq('kelas', kelasAktif)
      .order('nama', { ascending: true });

    if (masterSiswa && masterSiswa.length > 0) {
      siswaArr = masterSiswa.map(s => ({
        nisn: String(s.nisn || '').trim(),
        nama: String(s.nama || '').trim()
      }));
    } else {
      const { data: nilaiRows } = await client
        .from('rapor_nilai')
        .select('nisn, nama_siswa')
        .eq('kelas', kelasAktif)
        .eq('tahun_pelajaran', tahunPelajaran)
        .eq('semester', semester);
      const mapUnik = new Map();
      (nilaiRows || []).forEach(n => {
        const k = String(n.nisn || '').trim();
        if (k && !mapUnik.has(k)) mapUnik.set(k, { nisn: k, nama: String(n.nama_siswa || '').trim() });
      });
      siswaArr = Array.from(mapUnik.values()).sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
    }

    const { data: pelengkapRows } = await client
      .from('rapor_pelengkap')
      .select('*')
      .eq('kelas', kelasAktif)
      .eq('tahun_pelajaran', tahunPelajaran)
      .eq('semester', semester);

    const mapPelengkap = {};
    (pelengkapRows || []).forEach(p => {
      mapPelengkap[String(p.nisn || '').trim()] = p;
    });

    const opsiKelasHTML = daftarKelas.map(k =>
      `<option value="${k}" ${k === kelasAktif ? 'selected' : ''}>${k}</option>`
    ).join('');

    const rowsHTML = siswaArr.map((s, idx) => {
      const isiSaatIni = mapPelengkap[s.nisn]?.kokurikuler || '';
      return `
        <tr data-nisn="${s.nisn}" data-nama="${s.nama}">
          <td style="padding:8px;border:1px solid #cbd5e1;text-align:center;vertical-align:top;">${idx + 1}</td>
          <td style="padding:8px;border:1px solid #cbd5e1;vertical-align:top;min-width:180px;">
            <div style="font-weight:600;color:#0f172a;">${formatNamaProper(s.nama)}</div>
            <div style="font-size:11px;color:#64748b;">NISN: ${s.nisn || '-'}</div>
          </td>
          <td style="padding:8px;border:1px solid #cbd5e1;vertical-align:top;">
            <textarea class="input-kokurikuler-siswa" rows="2" style="width:100%;padding:6px 8px;border:1px solid #94a3b8;border-radius:6px;font-size:12.5px;line-height:1.45;resize:vertical;" placeholder="Tulis capaian kegiatan kokurikuler peserta didik...">${isiSaatIni}</textarea>
          </td>
          <td style="padding:8px;border:1px solid #cbd5e1;text-align:center;vertical-align:top;width:135px;">
            <button type="button" class="btn-auto-kokurikuler-satu" style="width:100%;margin-bottom:5px;padding:5px 8px;background:#0284c7;color:#fff;border:none;border-radius:6px;font-size:11.5px;cursor:pointer;">✨ Isi Template</button>
            <button type="button" class="btn-simpan-kokurikuler-satu" style="width:100%;padding:5px 8px;background:#16a34a;color:#fff;border:none;border-radius:6px;font-size:11.5px;cursor:pointer;">💾 Simpan</button>
          </td>
        </tr>
      `;
    }).join('');

    kontainer.innerHTML = `
      <div style="background:#ffffff;border:1px solid #cbd5e1;border-radius:12px;padding:16px;box-shadow:0 2px 6px rgba(15,23,42,0.06);">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;padding:12px;background:#f0fdfa;border:1px solid #99f6e4;border-radius:8px;margin-bottom:12px;">
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
            <b style="font-size:14px;color:#115e59;">🎯 Input Capaian Kokurikuler (D. Rapor)</b>
            <select id="selKelasInputKokurikuler" style="padding:5px 10px;border:1px solid #5eead4;border-radius:6px;font-weight:700;font-size:13px;background:#fff;color:#0f172a;">
              ${opsiKelasHTML}
            </select>
            <span style="font-size:12px;color:#0f766e;">(${siswaArr.length} Siswa • ${tahunPelajaran} ${semester})</span>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <button type="button" id="btnAutoSemuaKokurikuler" style="padding:7px 12px;background:#0369a1;color:#fff;border:none;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;">✨ Isi Otomatis Semua Siswa</button>
            <button type="button" id="btnSimpanSemuaKokurikuler" style="padding:7px 12px;background:#0f766e;color:#fff;border:none;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;">💾 Simpan Semua ke Rapor</button>
          </div>
        </div>

        <div style="margin-bottom:12px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
          <label style="font-size:12.5px;font-weight:600;color:#334155;">Tema / Judul Kegiatan Kokurikuler (Opsional untuk Template):</label>
          <input type="text" id="inputTemaKokurikulerKelas" placeholder="Contoh: Penguatan Karakter Kebinekaan & Budaya Kerja Industri" style="flex:1;min-width:260px;padding:6px 10px;border:1px solid #94a3b8;border-radius:6px;font-size:12.5px;" />
        </div>

        <div style="overflow-x:auto;">
          <table style="width:100%;border-collapse:collapse;font-size:13px;background:#fff;">
            <thead>
              <tr style="background:#e2e8f0;color:#0f172a;">
                <th style="padding:8px;border:1px solid #cbd5e1;width:40px;">No</th>
                <th style="padding:8px;border:1px solid #cbd5e1;text-align:left;">Nama Peserta Didik</th>
                <th style="padding:8px;border:1px solid #cbd5e1;text-align:left;">Deskripsi Kokurikuler (Tampil pada Bagian D. Kokurikuler Rapor)</th>
                <th style="padding:8px;border:1px solid #cbd5e1;width:135px;">Aksi</th>
              </tr>
            </thead>
            <tbody>${rowsHTML || '<tr><td colspan="4" style="padding:12px;text-align:center;color:#64748b;">Tidak ada siswa di kelas ini.</td></tr>'}</tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('selKelasInputKokurikuler')?.addEventListener('change', (e) => {
      renderWorkspaceInputKokurikuler(aksesList, e.target.value);
    });

    kontainer.querySelectorAll('.btn-auto-kokurikuler-satu').forEach(btn => {
      btn.addEventListener('click', () => {
        const tr = btn.closest('tr');
        const tema = document.getElementById('inputTemaKokurikulerKelas')?.value || '';
        tr.querySelector('.input-kokurikuler-siswa').value = buatTemplateKokurikuler(tr.dataset.nama, tema);
      });
    });

    kontainer.querySelectorAll('.btn-simpan-kokurikuler-satu').forEach(btn => {
      btn.addEventListener('click', async () => {
        const tr = btn.closest('tr');
        const nisn = tr.dataset.nisn;
        const teks = tr.querySelector('.input-kokurikuler-siswa').value.trim();
        const existing = mapPelengkap[nisn] || {};
        btn.disabled = true;
        btn.textContent = 'Menyimpan...';
        try {
          const { error } = await client.from('rapor_pelengkap').upsert({
            ...existing,
            tahun_pelajaran: tahunPelajaran,
            semester: semester,
            kelas: kelasAktif,
            nisn: nisn,
            kokurikuler: teks,
            updated_at: new Date().toISOString()
          }, { onConflict: 'tahun_pelajaran,semester,kelas,nisn' });
          if (error) throw error;
          mapPelengkap[nisn] = { ...existing, kokurikuler: teks };
          btn.textContent = '✅ Tersimpan';
          setTimeout(() => { btn.textContent = '💾 Simpan'; btn.disabled = false; }, 1500);
        } catch (err) {
          alert('Gagal menyimpan kokurikuler: ' + err.message);
          btn.textContent = '💾 Simpan';
          btn.disabled = false;
        }
      });
    });

    document.getElementById('btnAutoSemuaKokurikuler')?.addEventListener('click', () => {
      const tema = document.getElementById('inputTemaKokurikulerKelas')?.value || '';
      kontainer.querySelectorAll('tbody tr[data-nisn]').forEach(tr => {
        tr.querySelector('.input-kokurikuler-siswa').value = buatTemplateKokurikuler(tr.dataset.nama, tema);
      });
    });

    document.getElementById('btnSimpanSemuaKokurikuler')?.addEventListener('click', async (e) => {
      const btnAll = e.currentTarget;
      const payload = [];
      kontainer.querySelectorAll('tbody tr[data-nisn]').forEach(tr => {
        const nisn = tr.dataset.nisn;
        const existing = mapPelengkap[nisn] || {};
        payload.push({
          ...existing,
          tahun_pelajaran: tahunPelajaran,
          semester: semester,
          kelas: kelasAktif,
          nisn: nisn,
          kokurikuler: tr.querySelector('.input-kokurikuler-siswa').value.trim(),
          updated_at: new Date().toISOString()
        });
      });
      btnAll.disabled = true;
      btnAll.textContent = 'Menyimpan Semua...';
      try {
        const { error } = await client.from('rapor_pelengkap').upsert(payload, {
          onConflict: 'tahun_pelajaran,semester,kelas,nisn'
        });
        if (error) throw error;
        btnAll.textContent = '✅ Semua Tersimpan';
        setTimeout(() => { btnAll.textContent = '💾 Simpan Semua ke Rapor'; btnAll.disabled = false; }, 1800);
      } catch (err) {
        alert('Gagal menyimpan semua kokurikuler: ' + err.message);
        btnAll.textContent = '💾 Simpan Semua ke Rapor';
        btnAll.disabled = false;
      }
    });
  }

  function sinkronkanUIKoordinatorKokurikuler() {
    pasangOpsiLoginKoordinatorKokurikuler();
    pasangTabAdminKokurikuler();
  }

  setInterval(sinkronkanUIKoordinatorKokurikuler, 600);
  window.addEventListener('DOMContentLoaded', sinkronkanUIKoordinatorKokurikuler);
  document.addEventListener('click', () => setTimeout(sinkronkanUIKoordinatorKokurikuler, 150));
})();
