// print_rapor.js - Modul Layout Cetak Rapor F4 (2 Hal), Pelengkap F4 (3 Hal) & Piagam Juara A4 Landscape
const RaporPrinter = {
  ensurePrintFixStyle() {
    if (document.getElementById('raporPrintFixStyle')) return;
    const style = document.createElement('style');
    style.id = 'raporPrintFixStyle';
    style.textContent = `
      .f4-page {
        position: relative !important;
        box-sizing: border-box !important;
        padding-bottom: 15mm !important;
      }
      .f4-page .page-footer {
        position: absolute !important;
        left: 14mm !important;
        right: 14mm !important;
        bottom: 7mm !important;
        margin-top: 0 !important;
      }
      .f4-page-1 .rapor-table th,
      .f4-page-1 .rapor-table td {
        padding-top: 2.5px !important;
        padding-bottom: 2.5px !important;
        line-height: 1.22 !important;
        font-size: 9.5pt !important;
      }
      .f4-page-1 .identitas-table td {
        padding-top: 1px !important;
        padding-bottom: 1px !important;
        line-height: 1.25 !important;
      }
      .pelengkap-border-frame {
        border: 3px double #1e3a8a;
        height: 294mm;
        padding: 14mm 16mm;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }
      .biodata-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 10.5pt;
        line-height: 1.48;
      }
      .biodata-table td {
        padding: 2px 4px;
        vertical-align: top;
      }

      /* ===== STYLE SERTIFIKAT PENGHARGAAN JUARA KELAS (A4 LANDSCAPE) ===== */
      .piagam-a4-page {
        position: relative;
        width: 297mm;
        height: 210mm;
        margin: 0 auto;
        background-color: #fdfcf8;
        box-shadow: 0 10px 28px rgba(15, 23, 42, 0.16);
        overflow: hidden;
        box-sizing: border-box;
        font-family: 'Times New Roman', Georgia, serif;
        color: #111827;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      .piagam-outer-gold {
        position: absolute;
        inset: 10.5mm;
        border: 2.4px solid #c9972c;
        z-index: 2;
        pointer-events: none;
      }
      .piagam-inner-gold {
        position: absolute;
        inset: 12.2mm;
        border: 0.9px solid #dfc06c;
        z-index: 2;
        pointer-events: none;
      }
      .piagam-content {
        position: relative;
        z-index: 5;
        width: 100%;
        height: 100%;
        padding: 20mm 24mm 17mm 24mm;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: space-between;
        text-align: center;
      }
      .piagam-title-main {
        font-family: Georgia, 'Times New Roman', serif;
        font-size: 37pt;
        font-weight: 700;
        letter-spacing: 3.5px;
        color: #0e3a7d;
        line-height: 1.05;
        text-shadow: 1px 1px 0px #061c42;
        margin: 0;
      }
      .piagam-title-sub {
        font-family: Georgia, 'Times New Roman', serif;
        font-size: 17.5pt;
        font-weight: 700;
        letter-spacing: 3px;
        color: #b88b1e;
        margin-top: 2mm;
        text-shadow: 0.6px 0.6px 0px #7a5908;
      }
      .piagam-given-label {
        font-family: 'Times New Roman', Georgia, serif;
        font-size: 13.5pt;
        color: #111827;
      }
      .piagam-student-name {
        font-family: Georgia, 'Times New Roman', serif;
        font-size: 29pt;
        font-weight: 700;
        color: #0e3a7d;
        line-height: 1.12;
        text-shadow: 0.7px 0.7px 0px #061c42;
      }
      .piagam-student-nisn {
        font-family: 'Times New Roman', Georgia, serif;
        font-size: 15pt;
        font-weight: 600;
        color: #111827;
        margin-top: 1.2mm;
      }
      .piagam-desc {
        max-width: 232mm;
        font-family: 'Times New Roman', Georgia, serif;
        font-size: 15pt;
        line-height: 1.44;
        color: #111827;
      }
      .piagam-desc b {
        color: #000000;
        font-weight: 700;
      }
      .piagam-date {
        font-family: 'Times New Roman', Georgia, serif;
        font-size: 13.5pt;
        color: #b88b1e;
        font-weight: 600;
        margin-bottom: 1mm;
      }
      .piagam-sign-grid {
        width: 100%;
        display: grid;
        grid-template-columns: 1fr 38mm 1fr;
        align-items: end;
        padding: 0 12mm;
        box-sizing: border-box;
      }
      .piagam-sign-role {
        font-size: 13pt;
        color: #b88b1e;
        font-weight: 600;
        margin-bottom: 18mm;
      }
      .piagam-sign-name {
        font-size: 12.5pt;
        color: #0e3a7d;
        font-weight: 600;
        line-height: 1.35;
      }
      .piagam-nomor {
        position: absolute;
        right: 15mm;
        bottom: 4.2mm;
        z-index: 6;
        font-family: 'Times New Roman', Georgia, serif;
        font-size: 10pt;
        color: #1f2937;
      }

      @media print {
        html, body {
          margin: 0 !important;
          padding: 0 !important;
          background: #fff !important;
        }
        .f4-page {
          width: 215mm !important;
          height: 324mm !important;
          min-height: 324mm !important;
          max-height: 324mm !important;
          margin: 0 !important;
          overflow: hidden !important;
          page-break-after: auto !important;
          break-after: auto !important;
        }
        .f4-page-2,
        .f4-page-break {
          page-break-before: always !important;
          break-before: page !important;
        }
        .f4-page-1:not(:first-child) {
          page-break-before: always !important;
          break-before: page !important;
        }
        .piagam-a4-page {
          width: 297mm !important;
          height: 209.5mm !important;
          min-height: 209.5mm !important;
          max-height: 209.5mm !important;
          margin: 0 !important;
          box-shadow: none !important;
          page-break-after: auto !important;
          break-after: auto !important;
        }
        .piagam-a4-page:not(:first-child) {
          page-break-before: always !important;
          break-before: page !important;
        }
      }
    `;
    document.head.appendChild(style);
  },

  setPageOrientationMode(mode = 'F4') {
    this.ensurePrintFixStyle();
    let pageRule = document.getElementById('raporDynamicPageRule');
    if (!pageRule) {
      pageRule = document.createElement('style');
      pageRule.id = 'raporDynamicPageRule';
      document.head.appendChild(pageRule);
    }
    if (mode === 'PIAGAM_A4') {
      pageRule.textContent = `@media print { @page { size: A4 landscape; margin: 0; } }`;
    } else {
      pageRule.textContent = `@media print { @page { size: 215mm 330mm; margin: 0; } }`;
    }
  },

  // Menggambar ornamen sudut biru-emas + kapsul tulisan "Juara X" ke Canvas HD agar presisi di tengah saat diunduh
  renderOrnamenSudutCanvas(rootEl = document) {
    // 1. Ornamen Sudut Kanan Atas
    const topCanvases = rootEl.querySelectorAll('.piagam-corner-top-canvas');
    topCanvases.forEach(cvs => {
      cvs.width = 840;
      cvs.height = 520;
      const ctx = cvs.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, 840, 520);
      ctx.save();
      ctx.scale(2, 2);

      const gTop = ctx.createLinearGradient(0, 0, 420, 260);
      gTop.addColorStop(0, '#f5df94');
      gTop.addColorStop(0.45, '#c99629');
      gTop.addColorStop(1, '#8c630c');

      const bTop = ctx.createLinearGradient(0, 0, 420, 260);
      bTop.addColorStop(0, '#17469e');
      bTop.addColorStop(0.55, '#0a2968');
      bTop.addColorStop(1, '#051740');

      ctx.beginPath();
      ctx.moveTo(95, 0);
      ctx.bezierCurveTo(175, 18, 320, 95, 420, 225);
      ctx.lineTo(420, 198);
      ctx.bezierCurveTo(330, 78, 198, 12, 128, 0);
      ctx.closePath();
      ctx.fillStyle = gTop;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(122, 0);
      ctx.lineTo(420, 0);
      ctx.lineTo(420, 202);
      ctx.bezierCurveTo(332, 82, 200, 14, 122, 0);
      ctx.closePath();
      ctx.fillStyle = bTop;
      ctx.fill();

      ctx.save();
      ctx.globalAlpha = 0.92;
      ctx.beginPath();
      ctx.moveTo(215, 0);
      ctx.bezierCurveTo(275, 30, 355, 82, 420, 155);
      ctx.lineTo(420, 143);
      ctx.bezierCurveTo(360, 74, 285, 25, 232, 0);
      ctx.closePath();
      ctx.fillStyle = gTop;
      ctx.fill();
      ctx.restore();

      ctx.restore();
    });

    // 2. Ornamen Sudut Kiri Bawah
    const botCanvases = rootEl.querySelectorAll('.piagam-corner-bot-canvas');
    botCanvases.forEach(cvs => {
      cvs.width = 840;
      cvs.height = 520;
      const ctx = cvs.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, 840, 520);
      ctx.save();
      ctx.scale(2, 2);

      const gBot = ctx.createLinearGradient(0, 0, 420, 260);
      gBot.addColorStop(0, '#8c630c');
      gBot.addColorStop(0.5, '#c99629');
      gBot.addColorStop(1, '#f5df94');

      const bBot = ctx.createLinearGradient(0, 0, 420, 260);
      bBot.addColorStop(0, '#051740');
      bBot.addColorStop(0.5, '#0a2968');
      bBot.addColorStop(1, '#17469e');

      ctx.beginPath();
      ctx.moveTo(0, 35);
      ctx.bezierCurveTo(100, 165, 245, 242, 325, 260);
      ctx.lineTo(292, 260);
      ctx.bezierCurveTo(222, 248, 90, 182, 0, 62);
      ctx.closePath();
      ctx.fillStyle = gBot;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, 58);
      ctx.bezierCurveTo(88, 178, 220, 246, 298, 260);
      ctx.lineTo(0, 260);
      ctx.closePath();
      ctx.fillStyle = bBot;
      ctx.fill();

      ctx.save();
      ctx.globalAlpha = 0.92;
      ctx.beginPath();
      ctx.moveTo(0, 105);
      ctx.bezierCurveTo(65, 178, 145, 230, 205, 260);
      ctx.lineTo(188, 260);
      ctx.bezierCurveTo(135, 235, 60, 186, 0, 117);
      ctx.closePath();
      ctx.fillStyle = gBot;
      ctx.fill();
      ctx.restore();

      ctx.restore();
    });

    // 3. Kapsul Emas + Teks "Juara X" (Presisi Center Vertikal & Horizontal di Canvas HD)
    const pillCanvases = rootEl.querySelectorAll('.piagam-rank-pill-canvas');
    pillCanvases.forEach(cvs => {
      const label = cvs.getAttribute('data-label') || 'Juara 1';
      const W = 980;
      const H = 148;
      cvs.width = W;
      cvs.height = H;
      const ctx = cvs.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, W, H);

      const drawRoundRect = (x, y, w, h, r) => {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
      };

      // Isi putih kapsul + garis luar emas
      drawRoundRect(4, 4, W - 8, H - 8, (H - 8) / 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 4.2;
      ctx.strokeStyle = '#c9972c';
      ctx.stroke();

      // Garis dalam emas tipis
      drawRoundRect(16, 16, W - 32, H - 32, (H - 32) / 2);
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#dfc06c';
      ctx.stroke();

      // Teks "Juara X" tepat di tengah vertikal (baseline middle)
      ctx.font = '700 76px Georgia, "Times New Roman", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // Bayangan tipis gelap di bawah huruf emas
      ctx.fillStyle = '#785707';
      ctx.fillText(label, W / 2 + 2, H / 2 + 4);

      // Warna utama emas
      ctx.fillStyle = '#b88b1e';
      ctx.fillText(label, W / 2, H / 2 + 2);
    });
  },

  formatTanggalIndo(tglStr) {
    if (!tglStr) return '-';
    const s = String(tglStr).trim();
    const bulan = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) {
      const idx = parseInt(m[2], 10) - 1;
      return `${parseInt(m[3], 10)} ${bulan[idx] || m[2]} ${m[1]}`;
    }
    return s;
  },

  formatNamaTitleCase(nama) {
    return String(nama || '')
      .trim()
      .toLowerCase()
      .replace(/\b\w/g, c => c.toUpperCase());
  },

  formatAngkaIndo(val, desimal = 0) {
    const num = Number(val);
    if (!isFinite(num)) return '-';
    return num.toLocaleString('id-ID', {
      minimumFractionDigits: desimal,
      maximumFractionDigits: desimal
    });
  },

  parseKelasDanJurusanLengkap(kelasRaw) {
    const raw = String(kelasRaw || '').trim();
    const petaJurusan = {
      TKR: 'Teknik Kendaraan Ringan',
      TKJ: 'Teknik Komputer dan Jaringan',
      APPL: 'Agribisnis Perikanan Payau dan Laut',
      PHL: 'Perhotelan'
    };

    const m = raw.match(/^(X{1,2}I{0,2}|10|11|12)\s+([A-Za-z]+)(?:\s*(.*))?$/i);
    if (m) {
      const tingkat = m[1].toUpperCase();
      const kodeJur = m[2].toUpperCase();
      const rombelAngka = (m[3] || '').trim();
      const namaJurusan = petaJurusan[kodeJur] || kodeJur;
      const kelasTampil = rombelAngka ? `${tingkat} ${rombelAngka}` : tingkat;
      return {
        tingkat: kelasTampil,
        jurusanLengkap: `${namaJurusan}, SMKN 1 Wakatobi`
      };
    }

    return {
      tingkat: raw || '-',
      jurusanLengkap: 'SMKN 1 Wakatobi'
    };
  },

  buildIdentitasHeaderHTML(siswa, kelas, semester, tahun, alamatSekolah) {
    const nama = Utils.getSiswaNama(siswa).toUpperCase();
    const nis = Utils.getSiswaNIS(siswa);
    const nisn = Utils.getSiswaNISN(siswa);
    const indukGabung = nis && nis !== nisn ? `${nis}/${nisn}` : nisn;
    const faseKode = Utils.getKodeFaseCetak(kelas);

    return `
      <table class="identitas-table">
        <tr>
          <td style="width: 20%;">Nama Peserta Didik</td>
          <td style="width: 46%; padding-right: 14px;">: <b>${nama}</b></td>
          <td style="width: 15%;">Kelas</td>
          <td style="width: 19%;">: ${kelas}</td>
        </tr>
        <tr>
          <td>Nomor Induk/NISN</td>
          <td style="padding-right: 14px;">: ${indukGabung}</td>
          <td>Fase</td>
          <td>: ${faseKode}</td>
        </tr>
        <tr>
          <td>Sekolah</td>
          <td style="padding-right: 14px;">: ${APP_CONFIG.NAMA_SEKOLAH}</td>
          <td>Semester</td>
          <td>: ${semester}</td>
        </tr>
        <tr>
          <td>Alamat</td>
          <td style="padding-right: 14px;">: ${alamatSekolah}</td>
          <td>Tahun Ajaran</td>
          <td>: ${tahun}</td>
        </tr>
      </table>
    `;
  },

  buildRaporDuaHalamanHTML(siswa, ctx) {
    this.setPageOrientationMode('F4');

    const { tahun, semester, alamatSekolah, mapelSusunan, pelengkap, absAuto, walasObj, kepalaSekolah, tglCetakDefault, getNilaiFn } = ctx;
    const kelas = Utils.getSiswaKelas(siswa);
    const nisn = Utils.getSiswaNISN(siswa);
    const namaUpper = Utils.getSiswaNama(siswa).toUpperCase();

    const umumList = mapelSusunan.filter(m => m.kelompok === 'A');
    const kejuruanList = mapelSusunan.filter(m => m.kelompok === 'B');

    let nomorUrut = 1;
    const renderRowsMapel = (list) => list.map(m => {
      const nObj = getNilaiFn(tahun, semester, kelas, nisn, m.kode_mapel, m.nama_mapel_cetak);
      const nilaiAkhir = nObj?.nilai_akhir_bulat ? nObj.nilai_akhir_bulat : '-';
      const capaian = nObj?.capaian_kompetensi || '-';
      return `
        <tr>
          <td style="text-align:center; width: 32px;">${nomorUrut++}</td>
          <td style="width: 210px;">${m.nama_mapel_cetak}</td>
          <td style="text-align:center; width: 65px; font-weight:bold;">${nilaiAkhir}</td>
          <td>${capaian}</td>
        </tr>
      `;
    }).join('');

    const pklRows = (pelengkap?.data_pkl?.length ? pelengkap.data_pkl : [{ mitra: '-', lokasi: '-', lamanya: '-', keterangan: '-' }])
      .map((p, i) => `
        <tr>
          <td style="text-align:center; width:35px;">${i + 1}.</td>
          <td>${p.mitra || '-'}</td>
          <td>${p.lokasi || '-'}</td>
          <td>${p.lamanya || '-'}</td>
          <td>${p.keterangan || '-'}</td>
        </tr>
      `).join('');

    const ekskulRows = (pelengkap?.data_ekskul?.length ? pelengkap.data_ekskul : [{ kegiatan: '-', keterangan: '-' }])
      .map((e, i) => `
        <tr>
          <td style="text-align:center; width:35px;">${i + 1}.</td>
          <td>${e.kegiatan || '-'}</td>
          <td>${e.keterangan || '-'}</td>
        </tr>
      `).join('');

    const namaWalas = walasObj?.nama_wali_kelas || '........................................';
    const nipWalas = walasObj?.nip_wali_kelas || '-';
    const tglCetak = pelengkap?.tanggal_cetak || tglCetakDefault;

    const page1 = `
      <div class="f4-page f4-page-1">
        <div>
          ${this.buildIdentitasHeaderHTML(siswa, kelas, semester, tahun, alamatSekolah)}
          <div style="font-weight:bold; margin-top:5px; margin-bottom:2px;">A. Nilai Akademik</div>
          <table class="rapor-table">
            <thead>
              <tr>
                <th style="width:32px;">No</th>
                <th style="width:210px;">Mata Pelajaran</th>
                <th style="width:65px;">Nilai Akhir</th>
                <th>Capaian Kompetensi</th>
              </tr>
            </thead>
            <tbody>
              <tr class="rapor-group-row"><td colspan="4">A. Kelompok Mata Pelajaran Umum</td></tr>
              ${renderRowsMapel(umumList)}
              <tr class="rapor-group-row"><td colspan="4">B. Kelompok Mata Pelajaran Kejuruan</td></tr>
              ${renderRowsMapel(kejuruanList)}
            </tbody>
          </table>
        </div>
        <div class="page-footer">
          <span>${namaUpper} &nbsp;|&nbsp; ${kelas}</span>
          <span>Halaman 1</span>
        </div>
      </div>
    `;

    const page2 = `
      <div class="f4-page f4-page-2">
        <div>
          ${this.buildIdentitasHeaderHTML(siswa, kelas, semester, tahun, alamatSekolah)}

          <div style="font-weight:bold; margin-top:8px;">B. Praktik Kerja Lapangan</div>
          <table class="rapor-table">
            <thead>
              <tr>
                <th style="width:35px;">No</th>
                <th>Mitra DU/DI</th>
                <th>Lokasi</th>
                <th>Lamanya</th>
                <th>Keterangan</th>
              </tr>
            </thead>
            <tbody>${pklRows}</tbody>
          </table>

          <div style="font-weight:bold; margin-top:10px;">C. Ekstrakurikuler</div>
          <table class="rapor-table">
            <thead>
              <tr>
                <th style="width:35px;">No</th>
                <th style="width:45%;">Kegiatan Ekstrakurikuler</th>
                <th>Keterangan</th>
              </tr>
            </thead>
            <tbody>${ekskulRows}</tbody>
          </table>

          <div style="font-weight:bold; margin-top:10px;">D. Ketidakhadiran</div>
          <table class="rapor-table" style="width: 48%;">
            <tr><td style="width: 55%;">Sakit</td><td>: ${absAuto.sakit} hari</td></tr>
            <tr><td>Izin</td><td>: ${absAuto.izin} hari</td></tr>
            <tr><td>Tanpa Keterangan</td><td>: ${absAuto.alpa} hari</td></tr>
          </table>

          <table style="width:100%; margin-top:26px; font-size:10.5pt; border-collapse:collapse;">
            <tr>
              <td style="width:38%; vertical-align:top;">
                Orang Tua/Wali
                <div style="height:64px;"></div>
                ........................................
              </td>
              <td style="width:34%;"></td>
              <td style="width:32%; vertical-align:top;">
                ${tglCetak}<br>
                Wali Kelas
                <div style="height:52px;"></div>
                <b><u>${namaWalas}</u></b><br>
                NIP. ${nipWalas}
              </td>
            </tr>
            <tr>
              <td colspan="3" style="padding-top:18px;">
                <div style="width:45%; margin-left:38%; text-align:left;">
                  Mengetahui,<br>
                  Plt. Kepala Sekolah
                  <div style="height:54px;"></div>
                  <b><u>${kepalaSekolah.nama}</u></b><br>
                  NIP. ${kepalaSekolah.nip}
                </div>
              </td>
            </tr>
          </table>
        </div>
        <div class="page-footer">
          <span>${namaUpper} &nbsp;|&nbsp; ${kelas}</span>
          <span>Halaman 2</span>
        </div>
      </div>
    `;

    return page1 + page2;
  },

  // ================= 3 HALAMAN DOKUMEN PELENGKAP (SAMPUL, IDENTITAS SEKOLAH, BIODATA) =================
  buildDokumenPelengkapTigaHalamanHTML(siswa, dapo, kepalaSekolah) {
    this.setPageOrientationMode('F4');

    const d = dapo || {};
    const nama = (d.nama || Utils.getSiswaNama(siswa)).toUpperCase();
    const nisn = d.nisn || Utils.getSiswaNISN(siswa) || '-';
    const nipd = d.nipd || Utils.getSiswaNIS(siswa) || '0';
    const kelas = d.rombel || Utils.getSiswaKelas(siswa) || '-';
    const ttl = `${d.tempat_lahir || '-'}, ${this.formatTanggalIndo(d.tanggal_lahir)}`;
    const jk = d.jk || '-';
    const agama = d.agama || 'Islam';
    const statusKel = d.status_keluarga || 'Anak Kandung';
    const anakKe = d.anak_ke || '1';
    const alamatSiswa = [
      d.alamat || '-',
      (d.rt || d.rw) ? `RT ${d.rt || '0'} / RW ${d.rw || '0'}` : '',
      d.kelurahan || '',
      d.kecamatan || '',
      d.kode_pos ? `Kab. Wakatobi ${d.kode_pos}` : 'Kab. Wakatobi 93791'
    ].filter(Boolean).join(', ');
    const telpSiswa = d.hp || d.telepon || '-';
    const sekolahAsal = d.sekolah_asal || '-';
    const diterimaKelas = d.diterima_kelas || kelas;
    const tglDiterima = this.formatTanggalIndo(d.tanggal_diterima || '01 Juli 2026');
    const namaAyah = d.nama_ayah || '-';
    const namaIbu = d.nama_ibu || '-';
    const alamatOrtu = d.alamat_ortu || alamatSiswa;
    const hpOrtu = d.hp_ortu || telpSiswa;
    const pekAyah = d.pekerjaan_ayah || '-';
    const pekIbu = d.pekerjaan_ibu || '-';
    const namaWali = d.nama_wali || '-';
    const alamatWali = d.alamat_wali || '-';
    const hpWali = d.hp_wali || '-';
    const pekWali = d.pekerjaan_wali || '-';

    const halSampul = `
      <div class="f4-page">
        <div class="pelengkap-border-frame" style="text-align:center;">
          <div style="margin-top: 8mm;">
            <img src="logo-tutwuri.png" onerror="this.style.display='none'" alt="Logo Tut Wuri Handayani" style="width: 34mm; height: 34mm; object-fit: contain; margin: 0 auto 10mm auto;" />
            <div style="font-size: 15pt; font-weight: bold; letter-spacing: 0.5px;">RAPOR PESERTA DIDIK</div>
            <div style="font-size: 14pt; font-weight: bold; margin-top: 3mm;">SEKOLAH MENENGAH KEJURUAN</div>
            <div style="font-size: 14pt; font-weight: bold; margin-top: 3mm;">(SMK)</div>
            <img src="logo-sekolah.png" onerror="this.onerror=null;this.src='icon-nilai.png';" alt="Logo SMKN 1 Wakatobi" style="width: 38mm; height: 38mm; object-fit: contain; margin: 14mm auto 0 auto;" />
          </div>

          <div style="width: 78%; margin: 0 auto;">
            <div style="font-size: 11pt; margin-bottom: 2.5mm;">Nama Peserta Didik:</div>
            <div style="border: 1.5px solid #000; padding: 3.5mm 4mm; font-size: 12pt; font-weight: bold; letter-spacing: 0.4px;">
              ${nama}
            </div>

            <div style="font-size: 11pt; margin-top: 9mm; margin-bottom: 2.5mm;">NISN:</div>
            <div style="border: 1.5px solid #000; padding: 3.5mm 4mm; font-size: 12pt; font-weight: bold; letter-spacing: 0.6px;">
              ${nisn}
            </div>
          </div>

          <div style="margin-bottom: 6mm; font-size: 13pt; font-weight: bold; line-height: 1.45;">
            KEMENTERIAN PENDIDIKAN DASAR DAN MENENGAH<br>
            REPUBLIK INDONESIA
          </div>
        </div>
        <div class="page-footer">
          <span>${nama} - ${kelas}</span>
          <span>1</span>
        </div>
      </div>
    `;

    const halIdentitasSekolah = `
      <div class="f4-page f4-page-break">
        <div style="padding: 8mm 10mm;">
          <div style="text-align:center; font-size: 13pt; font-weight: bold; line-height: 1.4; margin-bottom: 14mm;">
            RAPOR PESERTA DIDIK<br>
            SEKOLAH MENENGAH KEJURUAN<br>
            (SMK)
          </div>

          <table class="biodata-table" style="font-size: 11pt; line-height: 2.1;">
            <tr><td style="width: 34%;">Nama Sekolah</td><td style="width: 4%;">:</td><td><b>SMKN 1 WAKATOBI</b></td></tr>
            <tr><td>NPSN / NSS</td><td>:</td><td>40404230 / 401200604001</td></tr>
            <tr><td>Alamat</td><td>:</td><td>Jl. Menara Waha No.68 Kec. Wangi-Wangi</td></tr>
            <tr><td></td><td></td><td>Kode Pos 93791 Telp. 085256307754</td></tr>
            <tr><td>Desa</td><td>:</td><td>Wapia-Pia</td></tr>
            <tr><td>Kecamatan</td><td>:</td><td>Wangi-Wangi</td></tr>
            <tr><td>Kabupaten/Kota</td><td>:</td><td>Wakatobi</td></tr>
            <tr><td>Provinsi</td><td>:</td><td>Sulawesi Tenggara</td></tr>
            <tr><td>Website</td><td>:</td><td>www.smknegeri1wakatobi.sch.id</td></tr>
            <tr><td>Email</td><td>:</td><td>wangiwangismk274@gmail.com</td></tr>
          </table>
        </div>
        <div class="page-footer">
          <span>${nama} - ${kelas}</span>
          <span>2</span>
        </div>
      </div>
    `;

    const halBiodata = `
      <div class="f4-page f4-page-break">
        <div style="padding: 4mm 8mm;">
          <div style="text-align:center; font-size: 13pt; font-weight: bold; margin-bottom: 7mm;">
            KETERANGAN TENTANG DIRI PESERTA DIDIK
          </div>

          <table class="biodata-table">
            <tr><td style="width: 5%;">1.</td><td style="width: 36%;">Nama Peserta Didik (Lengkap)</td><td style="width: 3%;">:</td><td><b>${nama}</b></td></tr>
            <tr><td>2.</td><td>Nomor Induk/NISN</td><td>:</td><td>${nipd} / ${nisn}</td></tr>
            <tr><td>3.</td><td>Tempat, Tanggal Lahir</td><td>:</td><td>${ttl}</td></tr>
            <tr><td>4.</td><td>Jenis Kelamin</td><td>:</td><td>${jk}</td></tr>
            <tr><td>5.</td><td>Agama</td><td>:</td><td>${agama}</td></tr>
            <tr><td>6.</td><td>Status dalam Keluarga</td><td>:</td><td>${statusKel}</td></tr>
            <tr><td>7.</td><td>Anak Ke</td><td>:</td><td>${anakKe}</td></tr>
            <tr><td>8.</td><td>Alamat Peserta Didik</td><td>:</td><td>${alamatSiswa}</td></tr>
            <tr><td>9.</td><td>Nomor Telepon Rumah</td><td>:</td><td>${telpSiswa}</td></tr>
            <tr><td>10.</td><td>Sekolah Asal</td><td>:</td><td>${sekolahAsal}</td></tr>
            <tr><td>11.</td><td>Diterima di sekolah ini</td><td>:</td><td></td></tr>
            <tr><td></td><td style="padding-left: 12px;">Di kelas</td><td>:</td><td>${diterimaKelas}</td></tr>
            <tr><td></td><td style="padding-left: 12px;">Pada tanggal</td><td>:</td><td>${tglDiterima}</td></tr>
            <tr><td></td><td>Nama Orang Tua</td><td>:</td><td></td></tr>
            <tr><td></td><td style="padding-left: 12px;">a. Ayah</td><td>:</td><td>${namaAyah}</td></tr>
            <tr><td></td><td style="padding-left: 12px;">b. Ibu</td><td>:</td><td>${namaIbu}</td></tr>
            <tr><td>12.</td><td>Alamat Orang Tua</td><td>:</td><td>${alamatOrtu}</td></tr>
            <tr><td></td><td>Nomor Telepon Rumah</td><td>:</td><td>${hpOrtu}</td></tr>
            <tr><td>13.</td><td>Pekerjaan Orang Tua</td><td>:</td><td></td></tr>
            <tr><td></td><td style="padding-left: 12px;">a. Ayah</td><td>:</td><td>${pekAyah}</td></tr>
            <tr><td></td><td style="padding-left: 12px;">b. Ibu</td><td>:</td><td>${pekIbu}</td></tr>
            <tr><td>14.</td><td>Nama Wali Peserta Didik</td><td>:</td><td>${namaWali}</td></tr>
            <tr><td>15.</td><td>Alamat Wali Peserta Didik</td><td>:</td><td>${alamatWali}</td></tr>
            <tr><td></td><td>Nomor Telepon Rumah</td><td>:</td><td>${hpWali}</td></tr>
            <tr><td>16.</td><td>Pekerjaan Wali Peserta Didik</td><td>:</td><td>${pekWali}</td></tr>
          </table>

          <div style="margin-top: 9mm; display: flex; justify-content: flex-end; align-items: flex-start; gap: 14mm; padding-right: 8mm; font-size: 10.5pt;">
            <div style="width: 28mm; height: 36mm; border: 1px solid #000; display: flex; align-items: center; justify-content: center; text-align: center; font-size: 9pt; color: #555;">
              Pas Foto<br>3 x 4
            </div>
            <div style="min-width: 62mm;">
              Wakatobi, ${tglDiterima}<br>
              Plt. Kepala Sekolah
              <div style="height: 20mm;"></div>
              <b><u>${kepalaSekolah.nama}</u></b><br>
              NIP. ${kepalaSekolah.nip}
            </div>
          </div>
        </div>
        <div class="page-footer">
          <span>${nama} - ${kelas}</span>
          <span>3</span>
        </div>
      </div>
    `;

    return halSampul + halIdentitasSekolah + halBiodata;
  },

  // ================= SERTIFIKAT PENGHARGAAN JUARA KELAS (A4 LANDSCAPE BIRU-EMAS) =================
  buildPiagamPenghargaanA4HTML(opt) {
    this.setPageOrientationMode('PIAGAM_A4');

    const namaSiswa = this.formatNamaTitleCase(opt.namaSiswa || 'Nama Peserta Didik');
    const nisnSiswa = String(opt.nisn || '-').trim();
    const { tingkat, jurusanLengkap } = this.parseKelasDanJurusanLengkap(opt.kelas);
    const semester = String(opt.semester || 'Ganjil').trim();
    const tahunAjaran = String(opt.tahunAjaran || '2026/2027').trim();

    const peringkatAngka = parseInt(opt.peringkat || 1, 10) || 1;
    const kataPeringkatMap = {
      1: 'pertama',
      2: 'kedua',
      3: 'ketiga',
      4: 'keempat',
      5: 'kelima'
    };
    const kataPeringkat = kataPeringkatMap[peringkatAngka] || `ke-${peringkatAngka}`;

    const totalNilaiTeks = this.formatAngkaIndo(opt.totalNilai ?? 0, 0);
    const rataNilaiTeks = this.formatAngkaIndo(opt.rataNilai ?? 0, 2);

    const logoJuaraFile = (peringkatAngka >= 1 && peringkatAngka <= 3)
      ? `juara${peringkatAngka}.png`
      : 'juara1.png';

    const tanggalTengah = String(opt.tanggalPiagam || 'Wakatobi, 19 Desember 2026').trim();

    const kepsekNama = opt.kepalaSekolah?.nama || 'NUDDIN MAJIDO, S.Pd., M.Pd.';
    const kepsekNip = opt.kepalaSekolah?.nip || '197712092005021005';
    const walasNama = opt.waliKelas?.nama_wali_kelas || '........................................';
    const walasNip = opt.waliKelas?.nip_wali_kelas || '-';
    const nomorSurat = String(opt.nomorSurat || '421.5/100/SMKN.1-WKTB/XII/2026').trim();

    setTimeout(() => this.renderOrnamenSudutCanvas(document), 0);

    return `
      <div class="piagam-a4-page">
        <!-- Ornamen Lengkungan Biru-Emas Sudut Kanan Atas (Canvas HD) -->
        <canvas class="piagam-corner-top-canvas"
          style="position:absolute; top:0; right:0; width:112mm; height:69mm; z-index:3; pointer-events:none; display:block;"></canvas>

        <!-- Ornamen Lengkungan Biru-Emas Sudut Kiri Bawah (Canvas HD) -->
        <canvas class="piagam-corner-bot-canvas"
          style="position:absolute; bottom:0; left:0; width:112mm; height:69mm; z-index:3; pointer-events:none; display:block;"></canvas>

        <!-- Bingkai Garis Ganda Emas -->
        <div class="piagam-outer-gold"></div>
        <div class="piagam-inner-gold"></div>

        <!-- Logo Kiri: Provinsi Sulawesi Tenggara (logo-daerah.png) -->
        <img src="logo-daerah.png" onerror="this.style.visibility='hidden'" alt="Logo Daerah"
          style="position:absolute; top:20mm; left:24mm; width:28mm; height:28mm; object-fit:contain; z-index:6;" />

        <!-- Logo Kanan: SMKN 1 Wakatobi (logo-sekolah.png) -->
        <img src="logo-sekolah.png" onerror="this.onerror=null;this.src='icon-nilai.png';" alt="Logo Sekolah"
          style="position:absolute; top:20mm; right:24mm; width:28mm; height:28mm; object-fit:contain; z-index:6;" />

        <!-- Konten Tengah Sertifikat -->
        <div class="piagam-content">
          <div>
            <h1 class="piagam-title-main">SERTIFIKAT</h1>
            <div class="piagam-title-sub">PENGHARGAAN</div>
          </div>

          <div class="piagam-given-label">Sertifikat ini diberikan kepada :</div>

          <div>
            <div class="piagam-student-name">${namaSiswa}</div>
            <div class="piagam-student-nisn">NISN : ${nisnSiswa}</div>
          </div>

          <!-- Kapsul Emas + Tulisan Juara (Canvas HD 100% Presisi Tengah) -->
          <canvas class="piagam-rank-pill-canvas" data-label="Juara ${peringkatAngka}"
            style="width:86mm; height:13mm; display:block; margin:0 auto;"></canvas>

          <div class="piagam-desc">
            Atas keberhasilan meraih prestasi akademik dengan memperoleh peringkat
            <b>${kataPeringkat}</b> di kelas <b>${tingkat}</b> Jurusan <b>${jurusanLengkap}</b>
            pada Semester ${semester} Tahun Ajaran ${tahunAjaran}, dengan total nilai akhir
            <b style="color:#000000;">${totalNilaiTeks}</b> dan rata-rata
            <b style="color:#000000;">${rataNilaiTeks}</b>. Semoga pencapaian ini menjadi motivasi untuk terus
            belajar, berkembang dan meningkatkan prestasi.
          </div>

          <div style="width: 100%;">
            <div class="piagam-date">${tanggalTengah}</div>

            <!-- Area Tanda Tangan & Logo Juara Tengah -->
            <div class="piagam-sign-grid">
              <div style="text-align:center;">
                <div class="piagam-sign-role">Plt. Kepala Sekolah,</div>
                <div class="piagam-sign-name">
                  ${kepsekNama}<br>
                  NIP. ${kepsekNip}
                </div>
              </div>

              <div style="display:flex; align-items:center; justify-content:center; padding-bottom:0.5mm;">
                <img src="${logoJuaraFile}" onerror="this.onerror=null;this.src='juara1.png';" alt="Logo Juara ${peringkatAngka}"
                  style="width:33mm; height:33mm; object-fit:contain;" />
              </div>

              <div style="text-align:center;">
                <div class="piagam-sign-role">Wali Kelas,</div>
                <div class="piagam-sign-name">
                  ${walasNama}<br>
                  NIP. ${walasNip}
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Nomor Surat Pojok Kanan Bawah -->
        <div class="piagam-nomor">Nomor: ${nomorSurat}</div>
      </div>
    `;
  }
};
// ================= CETAK LEGER NILAI KOLEKTIF F4 LANDSCAPE BERKOP SEKOLAH =================
// ================= CETAK LEGER NILAI KOLEKTIF F4 LANDSCAPE BERKOP SEKOLAH =================
Object.assign(RaporPrinter, {
  setLegerF4LandscapeMode() {
    this.ensurePrintFixStyle();
    let pageRule = document.getElementById('raporDynamicPageRule');
    if (!pageRule) {
      pageRule = document.createElement('style');
      pageRule.id = 'raporDynamicPageRule';
      document.head.appendChild(pageRule);
    }
    pageRule.textContent = `
      @media print {
        @page {
          size: 330mm 215mm !important;
          margin: 0 !important;
        }
        body.printing-leger #mainApp > header,
        body.printing-leger #toastBanner,
        body.printing-leger main > section:not(#tab-cetak),
        body.printing-leger #tab-cetak > *:not(#printAreaContainer) {
          display: none !important;
        }
        body.printing-leger #mainApp,
        body.printing-leger main,
        body.printing-leger #tab-cetak,
        body.printing-leger #printAreaContainer {
          display: block !important;
          padding: 0 !important;
          margin: 0 !important;
          max-width: none !important;
          width: 100% !important;
          overflow: visible !important;
          background: #fff !important;
        }
        body.printing-leger .leger-f4-page {
          width: 330mm !important;
          height: 214mm !important;
          min-height: 214mm !important;
          max-height: 214mm !important;
          margin: 0 !important;
          box-shadow: none !important;
          overflow: hidden !important;
        }
        body.printing-leger .leger-f4-page thead {
          display: table-row-group !important;
        }
      }
    `;
  },

  buildLegerNilaiKolektifF4HTML(opt) {
    this.setLegerF4LandscapeMode();

    const {
      kelas,
      faseLabel,
      semester,
      tahun,
      mapelSusunan,
      rowsData,
      walasObj,
      kepalaSekolah,
      tglCetak
    } = opt;

    const namaWalas = walasObj?.nama_wali_kelas || '........................................';
    const nipWalas = walasObj?.nip_wali_kelas || '-';
    const kepsekNama = kepalaSekolah?.nama || 'NUDDIN MAJIDO, S.Pd., M.Pd.';
    const kepsekNip = kepalaSekolah?.nip || '197712092005021005';

    // Muat hingga 24 siswa dalam 1 halaman F4 Landscape penuh
    const ROWS_PER_PAGE = 24;
    const chunks = [];
    for (let i = 0; i < rowsData.length; i += ROWS_PER_PAGE) {
      chunks.push(rowsData.slice(i, i + ROWS_PER_PAGE));
    }
    if (chunks.length === 0) chunks.push([]);

    const headerMapelHTML = mapelSusunan.map((m, idx) => `
      <th style="border:1px solid #000; padding:3px 2px; font-size:7.5pt; line-height:1.15; text-align:center; vertical-align:middle; min-width:34px; max-width:54px; word-wrap:break-word;">
        ${idx + 1}. ${m.nama_mapel_cetak}
      </th>
    `).join('');

    const rataPerMapel = mapelSusunan.map((m) => {
      let sum = 0;
      let cnt = 0;
      rowsData.forEach((r) => {
        const v = Number(r.nilaiMapel[m.kode_mapel] || 0);
        if (v > 0) {
          sum += v;
          cnt++;
        }
      });
      return cnt > 0 ? (sum / cnt).toFixed(1).replace('.', ',') : '-';
    });

    const pagesHTML = chunks.map((chunk, pageIdx) => {
      const isFirstPage = pageIdx === 0;
      const isLastPage = pageIdx === chunks.length - 1;

      const bodyRowsHTML = chunk.map((r) => {
        const nilaiCells = mapelSusunan.map((m) => {
          const v = Number(r.nilaiMapel[m.kode_mapel] || 0);
          return `<td style="border:1px solid #000; padding:2.5px 2px; text-align:center; font-size:8.5pt; ${v > 0 ? '' : 'color:#9ca3af;'}">${v > 0 ? v : '-'}</td>`;
        }).join('');

        return `
          <tr>
            <td style="border:1px solid #000; padding:2.5px 3px; text-align:center; font-size:8.5pt;">${r.noUrut}</td>
            <td style="border:1px solid #000; padding:2.5px 4px; text-align:center; font-size:8pt; font-family:monospace;">${r.nisn}</td>
            <td style="border:1px solid #000; padding:2.5px 5px; text-align:left; font-size:8.5pt; white-space:nowrap;">${r.nama}</td>
            ${nilaiCells}
            <td style="border:1px solid #000; padding:2.5px 3px; text-align:center; font-size:8.5pt; font-weight:bold; background:#f8fafc;">${r.jumlah > 0 ? r.jumlah : '-'}</td>
            <td style="border:1px solid #000; padding:2.5px 3px; text-align:center; font-size:8.5pt; font-weight:bold; background:#f8fafc;">${r.count > 0 ? r.rata.toFixed(2).replace('.', ',') : '-'}</td>
            <td style="border:1px solid #000; padding:2.5px 3px; text-align:center; font-size:8.5pt; font-weight:bold;">${r.jumlah > 0 ? r.peringkat : '-'}</td>
            <td style="border:1px solid #000; padding:2.5px 2px; text-align:center; font-size:8pt;">${r.sakit}</td>
            <td style="border:1px solid #000; padding:2.5px 2px; text-align:center; font-size:8pt;">${r.izin}</td>
            <td style="border:1px solid #000; padding:2.5px 2px; text-align:center; font-size:8pt;">${r.alpa}</td>
          </tr>
        `;
      }).join('');

      const footerRataHTML = isLastPage ? `
        <tr style="background:#f1f5f9; font-weight:bold;">
          <td colspan="3" style="border:1px solid #000; padding:3px 6px; text-align:right; font-size:8.5pt;">Rata-Rata Kelas per Mata Pelajaran</td>
          ${rataPerMapel.map(rt => `<td style="border:1px solid #000; padding:3px 2px; text-align:center; font-size:8pt;">${rt}</td>`).join('')}
          <td colspan="6" style="border:1px solid #000; padding:3px 4px; text-align:center; font-size:8pt;">Jumlah Siswa: ${rowsData.length}</td>
        </tr>
      ` : '';

      const kopHTML = isFirstPage ? `
        <div style="display:flex; align-items:center; justify-content:space-between; border-bottom:3px double #000; padding-bottom:4px; margin-bottom:6px;">
          <img src="logo-daerah.png" onerror="this.style.visibility='hidden'" alt="Logo Sultra" style="width:16mm; height:16mm; object-fit:contain;" />
          <div style="text-align:center; flex:1; padding:0 8px; line-height:1.25;">
            <div style="font-size:10.5pt; font-weight:bold; letter-spacing:0.3px;">PEMERINTAH PROVINSI SULAWESI TENGGARA</div>
            <div style="font-size:10.5pt; font-weight:bold; letter-spacing:0.3px;">DINAS PENDIDIKAN DAN KEBUDAYAAN</div>
            <div style="font-size:13pt; font-weight:bold; letter-spacing:0.5px;">SMK NEGERI 1 WAKATOBI</div>
            <div style="font-size:8pt;">Jl. Menara Waha No. 68 Kec. Wangi-Wangi, Kab. Wakatobi, Kode Pos 93791 • Website: www.smknegeri1wakatobi.sch.id</div>
          </div>
          <img src="logo-sekolah.png" onerror="this.onerror=null;this.src='icon-nilai.png';" alt="Logo SMKN 1 Wakatobi" style="width:16mm; height:16mm; object-fit:contain;" />
        </div>

        <div style="text-align:center; margin-bottom:5px;">
          <div style="font-size:11pt; font-weight:bold; text-decoration:underline;">LEGER NILAI RAPOR PESERTA DIDIK</div>
          <div style="font-size:9pt; margin-top:2px;">
            Kelas / Rombel: <b>${kelas}</b> (${faseLabel}) &nbsp;|&nbsp;
            Semester: <b>${semester}</b> &nbsp;|&nbsp;
            Tahun Pelajaran: <b>${tahun}</b> &nbsp;|&nbsp;
            Wali Kelas: <b>${namaWalas}</b>
          </div>
        </div>
      ` : `
        <div style="display:flex; justify-content:space-between; font-size:8.5pt; font-weight:bold; border-bottom:1px solid #000; padding-bottom:3px; margin-bottom:6px;">
          <span>LEGER NILAI RAPOR — KELAS ${kelas} (LANJUTAN)</span>
          <span>Semester ${semester} • TP ${tahun}</span>
        </div>
      `;

      const ttdHTML = isLastPage ? `
        <table style="width:100%; margin-top:8px; font-size:9.5pt; border-collapse:collapse;">
          <tr>
            <td style="width:10%;"></td>
            <td style="width:45%; vertical-align:top;">
              Mengetahui,<br>
              Plt. Kepala Sekolah
              <div style="height:44px;"></div>
              <b><u>${kepsekNama}</u></b><br>
              NIP. ${kepsekNip}
            </td>
            <td style="width:45%; vertical-align:top; padding-left:18%;">
              ${tglCetak}<br>
              Wali Kelas ${kelas}
              <div style="height:44px;"></div>
              <b><u>${namaWalas}</u></b><br>
              NIP. ${nipWalas}
            </td>
          </tr>
        </table>
      ` : '';

      return `
        <div class="leger-f4-page" style="
          position: relative;
          width: 330mm;
          height: 214mm;
          margin: 0 auto 16px auto;
          padding: 8mm 10mm 11mm 10mm;
          background: #ffffff;
          color: #000000;
          font-family: 'Times New Roman', Georgia, serif;
          box-shadow: 0 8px 24px rgba(15, 23, 42, 0.14);
          box-sizing: border-box;
          overflow: hidden;
          ${pageIdx > 0 ? 'page-break-before: always; break-before: page;' : ''}
        ">
          ${kopHTML}

          <table style="width:100%; border-collapse:collapse; table-layout:auto;">
            <thead>
              <tr style="background:#e2e8f0;">
                <th rowspan="2" style="border:1px solid #000; padding:3px; width:24px; font-size:8pt;">No</th>
                <th rowspan="2" style="border:1px solid #000; padding:3px; width:72px; font-size:8pt;">NISN</th>
                <th rowspan="2" style="border:1px solid #000; padding:3px 5px; text-align:left; min-width:155px; font-size:8pt;">Nama Peserta Didik</th>
                <th colspan="${mapelSusunan.length}" style="border:1px solid #000; padding:3px; font-size:8pt;">Nilai Akhir Mata Pelajaran</th>
                <th rowspan="2" style="border:1px solid #000; padding:3px 2px; width:40px; font-size:8pt;">Jml</th>
                <th rowspan="2" style="border:1px solid #000; padding:3px 2px; width:42px; font-size:8pt;">Rata2</th>
                <th rowspan="2" style="border:1px solid #000; padding:3px 2px; width:34px; font-size:8pt;">Rank</th>
                <th colspan="3" style="border:1px solid #000; padding:2px; font-size:7.5pt;">Absensi</th>
              </tr>
              <tr style="background:#f1f5f9;">
                ${headerMapelHTML}
                <th style="border:1px solid #000; padding:2px; width:20px; font-size:7.5pt;">S</th>
                <th style="border:1px solid #000; padding:2px; width:20px; font-size:7.5pt;">I</th>
                <th style="border:1px solid #000; padding:2px; width:20px; font-size:7.5pt;">A</th>
              </tr>
            </thead>
            <tbody>
              ${bodyRowsHTML}
              ${footerRataHTML}
            </tbody>
          </table>

          ${ttdHTML}

          <div style="position:absolute; left:10mm; right:10mm; bottom:5mm; display:flex; justify-content:space-between; font-size:8pt; color:#334155; border-top:1px solid #cbd5e1; padding-top:2px;">
            <span>Leger Nilai Kolektif • ${APP_CONFIG.NAMA_SEKOLAH} • Kelas ${kelas}</span>
            <span>Halaman ${pageIdx + 1} dari ${chunks.length}</span>
          </div>
        </div>
      `;
    }).join('');

    return pagesHTML;
  }
});
// ================= PENGATURAN PERATAAN KOLOM TABEL MAPEL & EKSTRAKURIKULER RAPOR =================
(function initPerataanKolomRapor() {
  function terapkanPerataanRapor(doc) {
    if (!doc) return;
    doc.querySelectorAll('table').forEach(tbl => {
      const teksTabel = tbl.textContent || '';

      // 1. Tabel Kelompok Mata Pelajaran Umum / Kejuruan
      if (/Kelompok\s+Mata\s+Pelajaran\s+(Umum|Kejuruan)/i.test(teksTabel)) {
        tbl.querySelectorAll('tbody tr, tr').forEach(tr => {
          const cells = tr.querySelectorAll('td');
          // [0]=No, [1]=Mata Pelajaran, [2]=Nilai Akhir, [3]=Capaian Kompetensi
          if (cells.length >= 4 && !cells[1].hasAttribute('colspan')) {
            cells[0].style.setProperty('text-align', 'center', 'important');
            cells[0].style.setProperty('vertical-align', 'middle', 'important');

            cells[1].style.setProperty('text-align', 'left', 'important');
            cells[1].style.setProperty('vertical-align', 'middle', 'important');

            cells[2].style.setProperty('text-align', 'center', 'important');
            cells[2].style.setProperty('vertical-align', 'middle', 'important');
          }
        });
      }

      // 2. Tabel C. Ekstrakurikuler (Header berisi "Kegiatan Ekstrakurikuler")
      if (/Kegiatan\s+Ekstrakurikuler/i.test(teksTabel)) {
        tbl.querySelectorAll('tbody tr, tr').forEach(tr => {
          const cells = tr.querySelectorAll('td');
          // [0]=No, [1]=Kegiatan Ekstrakurikuler, [2]=Keterangan/Deskripsi
          if (cells.length >= 2 && !cells[1].hasAttribute('colspan')) {
            cells[0].style.setProperty('text-align', 'center', 'important');
            cells[0].style.setProperty('vertical-align', 'middle', 'important');

            cells[1].style.setProperty('text-align', 'left', 'important');
            cells[1].style.setProperty('vertical-align', 'middle', 'important');
          }
        });
      }
    });
  }

  // Jalankan pada halaman pratinjau utama
  const runMain = () => terapkanPerataanRapor(document);
  if (document.body) {
    new MutationObserver(runMain).observe(document.body, { childList: true, subtree: true });
  }
  window.addEventListener('DOMContentLoaded', runMain);
  runMain();

  // Jalankan jika mencetak melalui jendela baru (window.open)
  const _origOpen = window.open;
  window.open = function (...args) {
    const win = _origOpen.apply(this, args);
    if (win) {
      [50, 150, 400, 800].forEach(delay => {
        setTimeout(() => {
          try {
            if (win.document) terapkanPerataanRapor(win.document);
          } catch (e) {}
        }, delay);
      });
    }
    return win;
  };
})();
// ================= SISIPKAN KOTAK E. CATATAN WALI KELAS & F. TANGGAPAN ORANG TUA/WALI =================
(function initKotakCatatanDanTanggapanRapor() {
  function sisipkanKotakEF(doc) {
    if (!doc) return;

    doc.querySelectorAll('table').forEach(tbl => {
      const txt = tbl.textContent || '';
      // Cari tabel D. Ketidakhadiran (memuat Sakit, Izin, Tanpa Keterangan)
      if (!/Sakit/i.test(txt) || !/Izin/i.test(txt) || !/Tanpa\s+Keterangan/i.test(txt)) return;

      const parent = tbl.parentElement;
      if (!parent || parent.querySelector('.blok-catatan-wali-ortu-rapor')) return;

      // Ambil catatan wali kelas dari atribut data atau variabel global halaman cetak jika tersedia
      const lembar = tbl.closest('[data-catatan-wali], .rapor-page, .rapor-sheet, body');
      const catatanTersimpan =
        (lembar && lembar.dataset && lembar.dataset.catatanWali) ||
        window.__CATATAN_WALI_AKTIF__ ||
        '';

      const blokEF = doc.createElement('div');
      blokEF.className = 'blok-catatan-wali-ortu-rapor';
      blokEF.style.marginTop = '12px';
      blokEF.style.marginBottom = '14px';
      blokEF.innerHTML = `
        <div style="font-weight:bold;font-size:11pt;margin-bottom:4px;">E. Catatan Wali Kelas</div>
        <table style="width:100%;border-collapse:collapse;margin-bottom:12px;">
          <tr>
            <td style="border:1px solid #000;padding:8px 10px;min-height:54px;height:54px;vertical-align:top;text-align:left;font-size:10.5pt;line-height:1.45;">
              ${catatanTersimpan ? catatanTersimpan.replace(/</g, '&lt;').replace(/>/g, '&gt;') : '&nbsp;'}
            </td>
          </tr>
        </table>

        <div style="font-weight:bold;font-size:11pt;margin-bottom:4px;">F. Tanggapan Orang Tua/Wali</div>
        <table style="width:100%;border-collapse:collapse;">
          <tr>
            <td style="border:1px solid #000;padding:8px 10px;min-height:54px;height:54px;vertical-align:top;text-align:left;font-size:10.5pt;">
              &nbsp;
            </td>
          </tr>
        </table>
      `;

      // Sisipkan persis setelah tabel D. Ketidakhadiran
      tbl.insertAdjacentElement('afterend', blokEF);
    });
  }

  // Pantau di dokumen utama
  const runMain = () => sisipkanKotakEF(document);
  if (document.body) {
    new MutationObserver(runMain).observe(document.body, { childList: true, subtree: true });
  }
  window.addEventListener('DOMContentLoaded', runMain);
  runMain();

  // Pantau jika dicetak lewat window.open
  const _origOpen = window.open;
  window.open = function (...args) {
    const win = _origOpen.apply(this, args);
    if (win) {
      [60, 180, 450, 900].forEach(delay => {
        setTimeout(() => {
          try {
            if (win.document) sisipkanKotakEF(win.document);
          } catch (e) {}
        }, delay);
      });
    }
    return win;
  };
})();
// ================= ATUR HALAMAN CETAK RAPOR F4 FLEKSIBEL (ANTI TERPOTONG & ANTI TABRAK FOOTER) =================
(function initCetakRaporFleksibelF4() {
  const CSS_FLEKSIBEL_F4 = `
    <style id="cssCetakRaporFleksibelF4">
      @page {
        size: 215mm 330mm;
        margin: 10mm 12mm 16mm 12mm;
      }

      /* 1. Lepaskan semua kunci tinggi tetap pada lembar rapor & pembungkusnya */
      html, body {
        height: auto !important;
        overflow: visible !important;
      }

      div[class*="page"],
      div[class*="sheet"],
      div[class*="rapor"],
      div[id*="page"],
      div[id*="sheet"],
      div[id*="rapor"] {
        height: auto !important;
        min-height: 0 !important;
        max-height: none !important;
        overflow: visible !important;
        position: relative !important;
        box-sizing: border-box !important;
      }

      /* 2. Ubah footer "NAMA | KELAS | Halaman 1" dari position:absolute/fixed menjadi aliran normal agar tidak tertabrak tabel */
      [class*="footer"],
      [id*="footer"],
      .page-footer,
      .rapor-footer {
        position: relative !important;
        bottom: auto !important;
        left: auto !important;
        right: auto !important;
        margin-top: 10px !important;
        padding-top: 4px !important;
      }

      /* 3. Atur tabel nilai agar tidak terpotong di tengah baris saat pindah halaman */
      table {
        page-break-inside: auto !important;
        break-inside: auto !important;
        margin-bottom: 8px !important;
      }
      thead {
        display: table-header-group !important;
      }
      tbody, tr {
        page-break-inside: avoid !important;
        break-inside: avoid !important;
      }

      /* 4. Pastikan bagian lanjutan (B. Praktik Kerja Lapangan / C. Ekskul / TTD) mulai di halaman baru setelah tabel nilai selesai */
      .pindah-halaman-rapor-lanjutan {
        page-break-before: always !important;
        break-before: page !important;
        padding-top: 4mm !important;
      }

      .blok-catatan-wali-ortu-rapor {
        page-break-inside: avoid !important;
        break-inside: avoid !important;
      }
    </style>
  `;

  function rapikanAliranHalamanF4(doc) {
    if (!doc || !doc.head || !doc.body) return;

    if (!doc.getElementById('cssCetakRaporFleksibelF4')) {
      doc.head.insertAdjacentHTML('beforeend', CSS_FLEKSIBEL_F4);
    }

    // 1. Hapus inline height/maxHeight/overflow:hidden yang mengunci tinggi halaman
    doc.querySelectorAll('div, section, main').forEach(el => {
      const st = el.getAttribute('style') || '';
      if (/height|overflow/i.test(st)) {
        el.style.setProperty('height', 'auto', 'important');
        el.style.setProperty('max-height', 'none', 'important');
        el.style.setProperty('min-height', '0', 'important');
        el.style.setProperty('overflow', 'visible', 'important');
      }

      // 2. Jika elemen footer berisi teks "Halaman 1" / "Halaman 2" dan memakai position:absolute/fixed, netralkan
      const txt = (el.textContent || '').trim();
      if (/Halaman\s*\d+/i.test(txt) && txt.length < 120) {
        el.style.setProperty('position', 'relative', 'important');
        el.style.setProperty('bottom', 'auto', 'important');
        el.style.setProperty('margin-top', '10px', 'important');
      }
    });

    // 3. Tandai bagian pembuka lembar kedua (yang memuat "B. Praktik Kerja Lapangan" atau "C. Ekstrakurikuler")
    doc.querySelectorAll('div, section').forEach(el => {
      const firstChildText = (el.firstElementChild?.textContent || '').trim();
      if (/^(Nama\s+Peserta\s+Didik|B\.\s*Praktik\s+Kerja\s+Lapangan|C\.\s*Ekstrakurikuler)/i.test(firstChildText)) {
        // Pastikan bukan blok identitas pertama di paling atas dokumen
        const rectTop = el.offsetTop || 0;
        if (rectTop > 300) {
          el.classList.add('pindah-halaman-rapor-lanjutan');
        }
      }
    });
  }

  const runMain = () => rapikanAliranHalamanF4(document);
  if (document.body) {
    new MutationObserver(runMain).observe(document.body, { childList: true, subtree: true });
  }
  window.addEventListener('DOMContentLoaded', runMain);
  runMain();

  const _origOpen = window.open;
  window.open = function (...args) {
    const win = _origOpen.apply(this, args);
    if (win) {
      [50, 150, 400, 800, 1200].forEach(delay => {
        setTimeout(() => {
          try {
            if (win.document) rapikanAliranHalamanF4(win.document);
          } catch (e) {}
        }, delay);
      });
    }
    return win;
  };
})();
