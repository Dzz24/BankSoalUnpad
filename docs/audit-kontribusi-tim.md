# Audit implementasi Dzikri, Risyam, dan Rizky

Audit kode kerja pada 20 November 2026. Pemetaan Dzikri dan Risyam mengikuti tugas yang dibahas dalam proyek. Bagian Rizky dipetakan ke impor respons dan CTT berdasarkan modul serta skrip demo yang tersedia. Audit ini menilai keberadaan implementasi dan hasil pengujian. Atribusi penulis setiap perubahan memerlukan pemeriksaan riwayat Git.

## Dzikri - generator soal AI

| Pekerjaan | Status | Bukti |
| --- | --- | --- |
| Input materi, topik, jumlah, level kognitif | Ada | `server/generate-questions.mjs`, `src/QuestionGenerator.tsx` |
| Generasi dari topik tanpa materi | Ada | Mode `topic`; mode `material` menggunakan materi rujukan |
| Integrasi model dan prompt | Ada | Gemini Interactions API dan OpenAI Responses API, konfigurasi environment |
| Pertanyaan, opsi, kunci, pembahasan, metadata | Ada | JSON Schema dan `validateGeneratedQuestions` |
| Validasi jumlah, opsi, kunci, pertanyaan berulang | Ada dan diuji | `server/generate-questions.test.mjs` |
| Penanganan API key, kuota, timeout, respons terpotong | Ada dan diuji | Error generator dan pengujian provider |
| Membuka beberapa hasil di editor | Ada | Batch draf tersimpan secara transaksional dan tautan tiap draf |
| Contoh format input-output | Ada | `examples/ai-generation.json`, `docs/ai-generator.md` |
| Evaluasi kebenaran akademik oleh dosen | Belum ada modul khusus | Pemeriksaan akademik dilakukan melalui review soal; rekap rubrik AI masih perlu dibuat |
| Versi prompt dan model dicatat per hasil generasi | Belum ada pencatatan lengkap | Draf menyimpan `source` dan saran metadata, belum menyimpan run/hash prompt/model |

Generasi AI bergantung pada layanan provider. Hasil uji nyata sebelumnya sempat mengalami HTTP 503. Keberhasilan tes dengan respons simulasi tidak membuktikan ketersediaan layanan provider pada waktu demo.

## Rizky - impor respons dan analisis CTT

| Pekerjaan | Status | Bukti |
| --- | --- | --- |
| Fungsi analisis CTT | Ada | `shared/ctt.js` |
| Proporsi benar dan kategori kesukaran | Ada dan diuji | Fungsi analisis item dan tes CTT |
| Daya pembeda kelompok atas/bawah | Ada dan diuji | Fraksi kelompok, penanganan batas skor yang sama |
| Point-biserial terkoreksi | Ada | Perhitungan korelasi skor butir dengan skor sisa |
| Distribusi opsi dan efektivitas pengecoh | Ada | Analisis item dan detail distribusi |
| Reliabilitas KR-20 | Ada dan diuji | Dihitung jika syarat data mendukung |
| Kebijakan respons kosong dan kecukupan sampel | Ada dan diuji | Aturan `incorrect`/`exclude`, status kecukupan data |
| Impor CSV dan validasi ID/versi/opsi/duplikasi | Ada dan diuji | `server/analysis.mjs`, `test/import-validation.test.mjs` |
| Simpan impor, respons, run, dan hasil per versi | Ada | Tabel analisis PostgreSQL dan endpoint backend |
| Tampilan analisis dan keputusan tindak lanjut | Ada | `src/Analysis.tsx`; pertahankan, revisi, pensiunkan |
| Dataset demo dan cek hitungan manual | Ada | `scripts/ctt-demo.mjs`, skrip seed, `docs/ctt-hitung-manual.md` |
| Uji perhitungan skala 200 peserta x 100 soal | Ada | Tes kinerja fungsi CTT; target end-to-end produksi perlu diukur tersendiri |
| Impor XLSX | Belum ada | Pengunggahan dan parser saat ini memakai CSV |
| Analisis ulang satu impor dengan konfigurasi berbeda | Belum tersedia | Impor yang sudah dianalisis ditolak untuk analisis ulang |
| Pengesahan ambang CTT oleh pakar/dosen | Masih perlu dilakukan | Nilai default metode perlu dibahas bersama penanggung jawab assessment |

## Risyam - evaluasi kualitas AI dan persiapan Rasch

| Pekerjaan | Status | Yang perlu dibuat |
| --- | --- | --- |
| Paket evaluasi beberapa materi dan instruksi | Belum ada paket evaluasi khusus | Kasus uji ber-ID, cakupan konsep, parameter generasi |
| Rubrik kunci, materi, pengecoh, level kognitif | Belum ada file rubrik operasional | Skala, definisi setiap skor, panduan penilai |
| Runner untuk menjalankan paket evaluasi | Belum ada | Skrip yang mencatat kasus, hasil, error, versi prompt, model, waktu |
| Pencatatan penilaian dosen | Belum ada | CSV/form penilaian yang terhubung ke run dan soal |
| Perbandingan prompt sebelum/sesudah | Belum ada | Skrip rekap dengan jumlah hasil yang sudah dinilai dan contoh perubahan |
| Laporan masalah yang sering muncul | Belum ada | Rekap tag masalah dan catatan dosen |
| Format hasil Rasch yang disepakati pakar | Belum ada skema khusus | Versi soal, model, estimasi, standard error, fit, sampel, periode |
| Penyimpanan dan impor hasil Rasch | Belum ada | Tabel/kontrak hasil dan validasi keterkaitan versi soal |

Fixture tiga soal dan tes struktur generator sudah tersedia untuk memulai pekerjaan Risyam. Paket evaluasi akademik perlu dikembangkan dari contoh tersebut.

## Akun dan hak akses yang ditambahkan

Enam role aktif mengikuti BRD bagian peran pengguna dan FSD aktor pengguna. Seluruh akun demo menggunakan unit FMIPA/Informatika dan cakupan mata kuliah aplikasi.

| Akun demo | Role | Akses implementasi saat ini |
| --- | --- | --- |
| `admin_sistem` | Admin sistem | Ringkasan agregat lintas unit dan audit yang judul objeknya disamarkan |
| `admin` | Admin fakultas/prodi | Pengelolaan soal, review, paket, impor, analisis, laporan, audit dalam unit |
| `dosen` | Dosen | Soal sendiri atau yang dibagikan, penyuntingan soal milik sendiri, AI, paket, analisis dan keputusan soal milik sendiri |
| `reviewer` | Reviewer | Soal antrean dan status hasil review dalam unit/mata kuliah yang ditugaskan, keputusan review |
| `analis` | Analis assessment | Soal berstatus relevan, paket dalam unit, impor respons, jalankan dan baca CTT |
| `pimpinan` | Pimpinan akademik | Ringkasan agregat jumlah dan status soal dalam unit |

Kredensial dibuat melalui `npm run auth:create-demo-users` dan disimpan di `storage/akun-role.json`, yang dikecualikan dari Git. Menjalankan kembali perintah menggunakan berkas kredensial yang sama. Opsi `--migrate` memindahkan akun lama ke username pendek beserta kepemilikannya.

Menu pengelolaan akun dan master organisasi, editor penugasan reviewer, serta antarmuka berbagi soal masih merupakan pengembangan lanjutan. Penetapan role, unit, dan mata kuliah dapat dilakukan melalui skrip `auth:create-user`. Penetapan hak review bagi admin unit merupakan konfigurasi demo pada implementasi ini dan dapat disesuaikan melalui `shared/access.js`.

## Pengujian

`npm test` memeriksa generator AI, CTT, validasi impor, periode akademik, dan fungsi pembatasan akses. Pengujian integrasi role menggunakan `BANK_SOAL_TEST_DATABASE` ke PostgreSQL lokal dan membuat skema sementara yang dibersihkan setelah pengujian.

Pengujian HTTP mencakup login setiap role, penolakan akses tanpa sesi, dosen membuat soal, penolakan penyuntingan oleh dosen lain, penolakan review pada mata kuliah lain, review yang diizinkan, paket, impor, CTT, keputusan pemilik soal, pembatasan lintas unit, serta ringkasan pimpinan dan admin sistem tanpa isi soal.

Hasil verifikasi pada 20 November 2026 mencakup 55 tes lulus dengan pengujian integrasi PostgreSQL aktif, build produksi lulus, dan login serta izin endpoint keenam akun lulus pada domain publik `https://bank-soal-unpad.vercel.app/`. Akun demo tersedia di database lokal dan Supabase menggunakan berkas kredensial demo yang sama.
