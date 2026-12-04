# Evaluasi CTT 1 dan CTT 2 — Kontribusi Risyam

## Tujuan

Folder ini membantu Risyam:
1. Membaca hasil CTT 1 yang sudah dihitung Rizki.
2. Membuat catatan awal butir yang perlu ditinjau, termasuk distribusi pengecoh.
3. Mencatat rekomendasi perbaikan untuk Dzikri/dosen.
4. Membandingkan CTT 1 dengan CTT 2 setelah butir hasil revisi diuji kembali.

**Script ini tidak menghitung CTT.** Perhitungan proporsi benar, daya pembeda, dan distribusi jawaban tetap menjadi tanggung jawab Rizki.

## Struktur folder

```text
evaluation/
├── ctt_evaluator.py
├── README.md
├── templates/
│   ├── ctt1_template.csv
│   ├── ctt2_template.csv
│   ├── item_mapping_template.csv
│   └── evaluation_notes_template.csv
├── sample_data/
│   ├── ctt1_dummy.csv
│   ├── ctt2_dummy.csv
│   └── mapping_dummy.csv
└── tests/
    └── test_ctt_evaluator.py
```

## Format input dari Rizki

Di halaman **Analisis Kualitas**, pilih satu hasil ujian lalu klik **Unduh CSV Evaluasi CTT**. File langsung dapat dibaca sebagai `--ctt1` atau `--ctt2`. Layar **Bandingkan CTT 1 dan CTT 2** memasangkan ID yang sama. Gunakan `--mapping` pada skrip untuk memasangkan butir pengganti.

Satu baris mewakili satu butir soal pada satu hasil/periode CTT.

| Kolom | Makna |
|---|---|
| `question_id` | ID butir |
| `item_version` | Versi butir |
| `total_responses` | Jumlah respons yang menjadi dasar distribusi |
| `difficulty_index` | Proporsi jawaban benar (diasumsikan 0–1; konfirmasi dengan Rizki) |
| `discrimination_index` | Nilai daya pembeda sesuai metode Rizki |
| `correct_option` | Kunci A/B/C/D |
| `option_A_count` sampai `option_D_count` | Jumlah peserta yang memilih setiap opsi |

Ekspor web memakai proporsi benar 0–1 dan indeks D kelompok atas–bawah. `total_responses` adalah jumlah peserta yang menjadi dasar distribusi opsi. `scored_responses` adalah jumlah yang diberi skor mengikuti `blank_policy`. Kolom `blank_count` dan `invalid_count` menjelaskan respons tanpa pilihan. `option_count` bernilai `2` untuk Benar/Salah dan `4` untuk pilihan ganda. File versi lama tetap bisa dibaca. Selisih indeks dikosongkan saat versi metode atau pengaturan berbeda.

Data di `sample_data/` adalah data dummy untuk mencoba program, bukan hasil ujian sesungguhnya.

## Cara menjalankan

Gunakan Python 3. Tidak perlu memasang library eksternal.

Jalankan perintah dari folder `evaluation/`.

### 1. Evaluasi awal CTT 1

```bash
python ctt_evaluator.py --ctt1 sample_data/ctt1_dummy.csv --out hasil_evaluasi_ctt1
```

Keluaran:
- `evaluasi_awal_ctt1.csv`: data CTT dan catatan awal untuk ditinjau.
- `ringkasan.json`: ringkasan jumlah soal.

### 2. Perbandingan CTT 1 dan CTT 2

Jika ID soal tetap sama:

```bash
python ctt_evaluator.py --ctt1 sample_data/ctt1_dummy.csv --ctt2 sample_data/ctt2_dummy.csv --out hasil_perbandingan
```

Jika ID soal berubah, gunakan mapping:

```bash
python ctt_evaluator.py --ctt1 hasil_ctt1.csv --ctt2 hasil_ctt2.csv --mapping mapping_soal.csv --out hasil_perbandingan
```

Mapping berisi `ctt1_question_id`, `ctt2_question_id`, `relation`, dan `notes` (opsional). `relation` hanya boleh `revised` atau `replacement`:
- `revised`: butir yang sama direvisi dan identitas/tujuan butir dipertahankan.
- `replacement`: butir lama diganti dengan butir baru. Jangan menyimpulkan bahwa butir yang sama meningkat; kesetaraan materi dan tujuan perlu ditinjau.

Keluaran perbandingan:
- `perbandingan_ctt1_ctt2.csv`: nilai CTT1, CTT2, dan perubahan CTT2 dikurangi CTT1.
- `soal_tidak_berpasangan.csv`: butir yang tidak memiliki pasangan.
- `ringkasan.json`.

### 3. Menjalankan unit test

```bash
python -m unittest discover -s tests -v
```

## Cara membaca hasil dengan hati-hati

- Indeks kesulitan yang lebih tinggi berarti proporsi benar lebih tinggi (soal relatif lebih mudah). Nilai lebih tinggi tidak otomatis berarti kualitas lebih baik.
- Daya pembeda harus diinterpretasikan sesuai metode dan konvensi indeks yang dipakai Rizki.
- Pengecoh yang tidak dipilih peserta ditandai untuk ditinjau, bukan otomatis dinyatakan gagal. Perhatikan jumlah dan karakteristik peserta.
- Jika jumlah peserta atau kondisi ujian berbeda, catat sebagai keterbatasan perbandingan.
- Script tidak menetapkan cut-off, kategori bagus/buruk, atau keputusan otomatis. Interpretasi akhir dilakukan evaluator/dosen/pakar.

## Alur kerja tim

1. Rizki menghasilkan ekspor CTT 1.
2. Risyam menjalankan evaluasi awal dan meninjau isi soal serta distribusi opsi.
3. Risyam mengisi rekomendasi pada kolom `recommendation_to_dzikri` atau `evaluation_notes_template.csv`.
4. Dzikri dan dosen memperbaiki atau membuat butir berdasarkan rekomendasi.
5. Butir hasil revisi diuji kembali dan menghasilkan respons baru.
6. Rizki menghitung CTT 2.
7. Risyam membandingkan CTT 1 dan CTT 2 serta menyusun interpretasi before-after.

**CTT 2 memerlukan data respons baru setelah soal revisi diuji.** Hasil generasi AI saja belum cukup untuk menghasilkan CTT 2.

## Telaah akademik draf AI

Jalankan dari root repo. Mode sampel memakai draf statis. Hapus `--sample` dan pilih folder baru untuk menjalankan paket kasus melalui model di `.env`. Ulangi dengan kasus dan parameter yang sama setelah perubahan prompt.

```sh
npm run ai:evaluate -- --out tmp/penilaian-sampel --sample
npm run ai:evaluate -- --out tmp/penilaian-awal
npm run ai:evaluate -- --before tmp/penilaian-awal/penilaian.csv --after tmp/penilaian-revisi/penilaian.csv
```

Dosen mengisi empat skor untuk tiap butir di `penilaian.csv`. Sisakan semua skor kosong hingga butir diperiksa. Gunakan `tags` dengan pemisah `|` dan tulis bukti atau saran perbaikan di `catatan`.

| Aspek | 0 | 1 | 2 |
|---|---|---|---|
| Kunci dan pembahasan | Kunci salah atau lebih dari satu jawaban benar | Kunci benar, pembahasan kurang lengkap | Satu kunci benar dengan pembahasan yang mendukung |
| Materi | Di luar rujukan atau mengandung kesalahan fakta | Relevan, tetapi sebagian konteks perlu dikoreksi | Sesuai konsep dan rujukan yang diberikan |
| Pengecoh | Opsi tumpang tindih atau mudah ditebak | Sebagian opsi masuk akal | Semua pengecoh masuk akal dan jelas salah |
| Level kognitif | Proses berpikir berbeda dari target | Target tercapai sebagian | Proses berpikir sesuai target |

`run.json` mencatat kasus, keberhasilan, provider, model, dan hash instruksi prompt. Bandingkan jumlah butir yang dinilai, rerata tiap aspek, dan frekuensi masalah per kasus. Gunakan catatan dosen untuk menafsirkan perubahan.
