// print_rapor.js - Modul Pembuat Layout Cetak Rapor F4 (2 Halaman Nilai + 3 Halaman Pelengkap)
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
      @media print {
        @page {
          size: 215mm 330mm;
          margin: 0;
        }
        html, body {
          margin: 0 !important;
          padding: 0 !important;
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
      }
    `;
    document.head.appendChild(style);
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
    this.ensurePrintFixStyle();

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
    this.ensurePrintFixStyle();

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

    // HALAMAN 1: SAMPUL RAPOR
    const halSampul = `
      <div class="f4-page">
        <div class="pelengkap-border-frame" style="text-align:center;">
          <div style="margin-top: 8mm;">
            <img src="logo-tutwuri.png" onerror="this.style.display='none'" alt="Logo Tut Wuri Handayani" style="width: 34mm; height: 34mm; object-fit: contain; margin: 0 auto 10mm auto;" />
            <div style="font-size: 15pt; font-weight: bold; letter-spacing: 0.5px;">RAPOR PESERTA DIDIK</div>
            <div style="font-size: 14pt; font-weight: bold; margin-top: 3mm;">SEKOLAH MENENGAH KEJURUAN</div>
            <div style="font-size: 14pt; font-weight: bold; margin-top: 3mm;">(SMK)</div>
            <img src="icon-sekolah.png" onerror="this.style.display='none'" alt="Logo SMKN 1 Wakatobi" style="width: 38mm; height: 38mm; object-fit: contain; margin: 14mm auto 0 auto;" />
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

    // HALAMAN 2: IDENTITAS SEKOLAH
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
            <tr><td>Alamat</td><td>:</td><td>JL. MENARA WAHA NO. 68 WANGI - WANGI</td></tr>
            <tr><td></td><td></td><td>Kode Pos 93791 Telp. 085240522955</td></tr>
            <tr><td>Kelurahan</td><td>:</td><td>Wapia Pia</td></tr>
            <tr><td>Kecamatan</td><td>:</td><td>Wangi-Wangi</td></tr>
            <tr><td>Kabupaten/Kota</td><td>:</td><td>Wakatobi</td></tr>
            <tr><td>Provinsi</td><td>:</td><td>Sulawesi Tenggara</td></tr>
            <tr><td>Website</td><td>:</td><td>http://www.smkn1wakatobi.sch.id</td></tr>
            <tr><td>Email</td><td>:</td><td>wangiwangismk274@gmail.com</td></tr>
          </table>
        </div>
        <div class="page-footer">
          <span>${nama} - ${kelas}</span>
          <span>2</span>
        </div>
      </div>
    `;

    // HALAMAN 3: KETERANGAN TENTANG DIRI PESERTA DIDIK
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
  }
};
