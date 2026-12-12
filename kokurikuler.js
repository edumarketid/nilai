// ================= kokurikuler.js (VERSI DETEKSI AKURAT ADMIN & KOORDINATOR) =================
(function () {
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

    if (window.supabase && typeof window.supabase.createClient === 'function' && typeof APP_CONFIG !== 'undefined') {
      const url = APP_CONFIG.SUPABASE_URL || APP_CONFIG.supabaseUrl;
      const key = APP_CONFIG.SUPABASE_ANON_KEY || APP_CONFIG.SUPABASE_KEY || APP_CONFIG.supabaseKey;
      if (url && key) {
        return (_clientCache = window.supabase.createClient(url, key));
      }
    }
    return null;
  }

  function apakahSudahLogin() {
    const inputPass = document.querySelector('input[type="password"]');
    if (inputPass && inputPass.offsetParent !== null) return false;
    return true;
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
      nama: document.body?.innerText?.slice(0, 1200) || '',
      nip: ''
    };
  }

  // Cari tepat blok pengaturan Pembina Pramuka / Pembina TBQ di tab Admin yang sedang terbuka
  function cariBlokPembinaAdmin() {
    if (!apakahSudahLogin()) return null;

    // Cari teks label/judul yang mengandung "Pembina Pramuka" atau "Pembina TBQ" (bukan <option> di select login)
    const kandidatTeks = document.querySelectorAll('h1, h2, h3, h4, h5, label, b, strong, div, span, td, th');
    for (const el of kandidatTeks) {
      if (el.tagName === 'OPTION' || el.tagName === 'SELECT') continue;
      if (el.children.length > 3) continue;
      if (el.offsetParent === null) continue;
      if (el.closest('#panelAdminKoordinatorKokurikuler')) continue;

      const txt = (el.textContent || '').trim();
      if (/^Pembina\s+(Pramuka|TBQ)/i.test(txt) || /Penetapan\s+Pembina/i.test(txt)) {
        // Naik ke kontainer kartu/bagian terdekat yang membungkus form pembina tersebut
        let wadah = el.parentElement;
        for (let i = 0; i < 6 && wadah && wadah !== document.body; i++) {
          if (wadah.querySelector('select') && !wadah.querySelector('input[type="password"]')) {
            // Jika wadah punya saudara sejenis (misal kartu Pramuka & kartu TBQ berdampingan), ambil kontainer induknya
            if (wadah.parentElement && /Pembina\s+TBQ/i.test(wadah.parentElement.textContent || '') && (wadah.parentElement.textContent || '').length < 6000) {
              return wadah.parentElement;
            }
            return wadah;
          }
          wadah = wadah.parentElement;
        }
      }
    }
    return null;
  }

  async function renderPanelAdminKokurikuler() {
    const kontainer = document.getElementById('panelAdminKoordinatorKokurikuler');
    const client = getClient();
    if (!kontainer || !client || _sedangRenderAdmin) return;
    _sedangRenderAdmin = true;

    const { tahunPelajaran, semester } = getTahunSemester();

    try {
      const [{ data: guruRows }, { data: kelasRows }, { data: koordinatorRows, error: errKoord }] = await Promise.all([
        client.from('guru').select('*').order('nama', { ascending: true }),
        client.from('rapor_nilai').select('kelas').eq('tahun_pelajaran', tahunPelajaran).eq('semester', semester),
        client.from('koordinator_kokurikuler').select('*').eq('tahun_pelajaran', tahunPelajaran).eq('semester', semester).order('created_at', { ascending: true })
      ]);

      if (errKoord && /does not exist|relation/i.test(errKoord.message || '')) {
        kontainer.innerHTML = `
          <div style="background:#fffbeb;border:1px solid #fcd34d;border-radius:10px;padding:12px;margin-top:12px;font-size:13px;color:#92400e;">
            <b>⚠️ Tabel <code>koordinator_kokurikuler</code> belum ada di Supabase.</b> Jalankan skrip SQL pembuatan tabel terlebih dahulu.
          </div>
        `;
        return;
      }

      const daftarGuru = (guruRows || []).map(g => ({
        id: String(g.id || g.nip || g.nama || '').trim(),
        nama: String(g.nama || g.nama_guru || '').trim(),
        nip: String(g.nip || '-').trim()
      })).filter(g => g.nama);

      const setKelas = new Set();
      (kelasRows || []).forEach(r => { if (r.kelas) setKelas.add(String(r.kelas).trim()); });
      const daftarKelas = Array.from(setKelas).sort();

      const opsiGuruHTML = daftarGuru.map(g =>
        `<option value="${g.id}" data-nama="${g.nama}" data-nip="${g.nip}">${g.nama}${g.nip && g.nip !== '-' ? ` (NIP. ${g.nip})` : ''}</option>`
      ).join('');

      const opsiKelasHTML = `
        <option value="SEMUA">Semua Kelas (Koordinator Sekolah)</option>
        ${daftarKelas.map(k => `<option value="${k}">Khusus Kelas ${k}</option>`).join('')}
      `;

      const listAktifHTML = (koordinatorRows || []).map((item, idx) => `
        <tr>
          <td style="padding:7px;border:1px solid #cbd5e1;text-align:center;">${idx + 1}</td>
          <td style="padding:7px;border:1px solid #cbd5e1;font-weight:600;color:#0f172a;">${item.nama_guru}</td>
          <td style="padding:7px;border:1px solid #cbd5e1;text-align:center;">${item.nip_guru || '-'}</td>
          <td style="padding:7px;border:1px solid #cbd5e1;text-align:center;">
            <span style="background:#e0f2fe;color:#0369a1;padding:2px 8px;border-radius:999px;font-size:11.5px;font-weight:600;">
              ${item.kelas_binaan === 'SEMUA' ? 'Semua Kelas' : item.kelas_binaan}
            </span>
          </td>
          <td style="padding:7px;border:1px solid #cbd5e1;text-align:center;">
            <button type="button" class="btn-hapus-koord-kokurikuler" data-id="${item.id}" style="padding:4px 10px;background:#dc2626;color:#fff;border:none;border-radius:6px;font-size:11.5px;cursor:pointer;">Hapus</button>
          </td>
        </tr>
      `).join('');

      kontainer.innerHTML = `
        <div style="background:#ffffff;border:1px solid #cbd5e1;border-radius:12px;padding:16px;margin-top:16px;box-shadow:0 2px 6px rgba(15,23,42,0.05);">
          <div style="margin-bottom:12px;">
            <div style="font-size:14.5px;font-weight:700;color:#0f172a;">🏅 Penetapan Guru Koordinator Kokurikuler</div>
            <div style="font-size:12px;color:#475569;">Guru yang ditetapkan di sini otomatis mendapat menu pengisian <b>D. Kokurikuler</b> (${tahunPelajaran} • ${semester}).</div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(210px, 1fr));gap:10px;margin-bottom:12px;background:#f8fafc;padding:12px;border:1px solid #e2e8f0;border-radius:8px;">
            <div>
              <label style="display:block;font-size:12px;font-weight:600;color:#334155;margin-bottom:4px;">Pilih Guru Koordinator</label>
              <select id="selGuruKoordinatorKokurikuler" style="width:100%;padding:7px 10px;border:1px solid #94a3b8;border-radius:6px;font-size:13px;background:#fff;">
                <option value="">-- Pilih Guru --</option>
                ${opsiGuruHTML}
              </select>
            </div>
            <div>
              <label style="display:block;font-size:12px;font-weight:600;color:#334155;margin-bottom:4px;">Cakupan Kelas Binaan</label>
              <select id="selKelasKoordinatorKokurikuler" style="width:100%;padding:7px 10px;border:1px solid #94a3b8;border-radius:6px;font-size:13px;background:#fff;">
                ${opsiKelasHTML}
              </select>
            </div>
            <div style="display:flex;align-items:flex-end;">
              <button type="button" id="btnSimpanKoordinatorKokurikuler" style="width:100%;padding:8px 14px;background:#0f766e;color:#fff;border:none;border-radius:6px;font-size:13px;font-weight:600;cursor:pointer;">
                + Tetapkan Koordinator
              </button>
            </div>
          </div>

          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:13px;">
              <thead>
                <tr style="background:#e2e8f0;color:#0f172a;">
                  <th style="padding:7px;border:1px solid #cbd5e1;width:40px;">No</th>
                  <th style="padding:7px;border:1px solid #cbd5e1;text-align:left;">Nama Koordinator Kokurikuler</th>
                  <th style="padding:7px;border:1px solid #cbd5e1;">NIP</th>
                  <th style="padding:7px;border:1px solid #cbd5e1;">Cakupan Kelas</th>
                  <th style="padding:7px;border:1px solid #cbd5e1;width:90px;">Aksi</th>
                </tr>
              </thead>
              <tbody>
                ${listAktifHTML || '<tr><td colspan="5" style="padding:10px;text-align:center;color:#64748b;">Belum ada guru yang ditetapkan sebagai Koordinator Kokurikuler.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;

      document.getElementById('btnSimpanKoordinatorKokurikuler')?.addEventListener('click', async () => {
        const selGuru = document.getElementById('selGuruKoordinatorKokurikuler');
        const selKelas = document.getElementById('selKelasKoordinatorKokurikuler');
        const opt = selGuru?.selectedOptions?.[0];
        if (!selGuru?.value || !opt) {
          alert('Silakan pilih guru terlebih dahulu.');
          return;
        }
        const { error } = await client.from('koordinator_kokurikuler').insert({
          tahun_pelajaran: tahunPelajaran,
          semester: semester,
          guru_id: selGuru.value,
          nama_guru: opt.dataset.nama || opt.textContent.trim(),
          nip_guru: opt.dataset.nip || '-',
          kelas_binaan: selKelas?.value || 'SEMUA'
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
    const adaSemua = aksesList.some(a => a.kelas_binaan === 'SEMUA');
    let daftarKelas = [];

    if (adaSemua) {
      const { data: kRows } = await client
        .from('rapor_nilai')
        .select('kelas')
        .eq('tahun_pelajaran', tahunPelajaran)
        .eq('semester', semester);
      const setK = new Set();
      (kRows || []).forEach(r => { if (r.kelas) setK.add(String(r.kelas).trim()); });
      daftarKelas = Array.from(setK).sort();
    } else {
      daftarKelas = Array.from(new Set(aksesList.map(a => a.kelas_binaan))).sort();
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
    if (!apakahSudahLogin()) return;

    const blokPembina = cariBlokPembinaAdmin();
    if (blokPembina && !document.getElementById('panelAdminKoordinatorKokurikuler')) {
      const divAdmin = document.createElement('div');
      divAdmin.id = 'panelAdminKoordinatorKokurikuler';
      blokPembina.insertAdjacentElement('afterend', divAdmin);
      renderPanelAdminKokurikuler();
    }

    if (_statusKoordinatorCache === null) {
      _statusKoordinatorCache = await cekStatusKoordinatorUser();
    }

    if (_statusKoordinatorCache && _statusKoordinatorCache.length > 0) {
      // Cari tombol tab navigasi yang sudah ada (seperti Data Master / Wali Kelas / Cetak Rapor) lalu taruh tombol di sebelahnya
      const tombolNav = Array.from(document.querySelectorAll('button')).find(b =>
        b.offsetParent !== null && /^(Data\s+Master|Wali\s+Kelas|Cetak\s+Rapor|Ekstrakurikuler)/i.test((b.textContent || '').trim())
      );
      const wadahNav = tombolNav?.parentElement || document.querySelector('nav, [role="tablist"]');

      if (wadahNav && !document.getElementById('btnTabKokurikuler')) {
        const btnTab = document.createElement('button');
        btnTab.id = 'btnTabKokurikuler';
        btnTab.type = 'button';
        btnTab.textContent = '🎯 Koordinator Kokurikuler';
        btnTab.style.cssText = 'padding:8px 14px;background:#0f766e;color:#fff;border:none;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;';
        wadahNav.appendChild(btnTab);

        let secKokurikuler = document.getElementById('tab-kokurikuler');
        if (!secKokurikuler) {
          secKokurikuler = document.createElement('div');
          secKokurikuler.id = 'tab-kokurikuler';
          secKokurikuler.style.cssText = 'display:none;max-width:1200px;margin:16px auto;padding:0 16px;';
          secKokurikuler.innerHTML = `<div id="workspaceInputKokurikuler"></div>`;
          (document.querySelector('main') || document.body).appendChild(secKokurikuler);
        }

        btnTab.addEventListener('click', () => {
          document.querySelectorAll('[id^="tab-"]').forEach(t => { t.style.display = 'none'; });
          secKokurikuler.style.display = 'block';
          renderWorkspaceInputKokurikuler(_statusKoordinatorCache);
        });
      }
    }
  }

  setInterval(sinkronkanUIKoordinatorKokurikuler, 800);
  document.addEventListener('click', () => setTimeout(sinkronkanUIKoordinatorKokurikuler, 200));
})();
