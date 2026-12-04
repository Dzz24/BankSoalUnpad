# Naskah demo per role

Gunakan akun pada `storage/akun-role.json`. Login dan logout dilakukan setiap berganti role. Perintah `npm run dev` menjalankan versi pengembangan. Versi produksi lokal memakai `npm run build` lalu `npm start`. Deployment Vercel memerlukan kode terbaru serta konfigurasi database dan AI.

## Pembukaan

"Pada demo ini kami menunjukkan pembagian akses enam role pengguna. Proses utamanya dimulai dari dosen menyusun soal, reviewer memeriksa, dosen menyusun paket, analis memproses respons ujian, lalu dosen mengambil tindak lanjut. Admin mengelola cakupan operasional dan pimpinan memantau ringkasan."

## Dosen

Login sebagai `dosen`. Buka Bank Soal, Buat Soal, kemudian Bantuan AI. Pilih AI dari Topik, Basis Data, Normalisasi basis data, tiga soal, dan C3. Klik Buat Draf Soal. Buka setiap hasil, periksa kunci serta pembahasannya, sunting satu soal, lalu Simpan Draf dan Ajukan Review.

"Sebagai dosen, saya menyusun soal secara manual atau dengan bantuan AI. Parameter topik dan level kognitif mengarahkan pembuatan draf. Saya tetap memeriksa isi, kunci, pembahasan, serta pengecohnya sebelum mengajukan review. Akun dosen mengakses soal miliknya dan soal yang secara eksplisit dibagikan kepadanya. Penyuntingan dilakukan terhadap soal miliknya dalam cakupan unit dan mata kuliah yang diizinkan."

Jika Gemini sedang tidak tersedia, sampaikan kondisi layanan dan pilih Muat Satu Contoh Statis untuk melanjutkan alur editor. Identifikasi contoh tersebut sebagai data statis.

## Reviewer

Logout, lalu login sebagai `reviewer`. Buka Review Soal dan periksa soal yang diajukan dosen. Isi alasan yang relevan dan pilih Minta Revisi untuk satu soal atau Setujui untuk melanjutkan ke paket.

"Sebagai reviewer, saya memeriksa pertanyaan, opsi, kunci, pembahasan, serta kesesuaian level kognitif. Saya dapat menyetujui atau mengembalikan soal dengan alasan perbaikan. Penugasan dibatasi oleh unit dan mata kuliah akun reviewer. Keputusan serta pelakunya tercatat."

Masuk kembali sebagai dosen bila perlu memperlihatkan perbaikan soal. Sunting soal yang diminta direvisi, ajukan kembali, kemudian masuk sebagai reviewer untuk menyetujuinya. Tunjukkan riwayat versi.

## Dosen menyusun paket

Login kembali sebagai `dosen`. Buka Paket Ujian, klik Buat Paket Ujian, isi nama, pilih Basis Data, pilih soal disetujui milik dosen, dan klik Simpan Paket.

"Setelah disetujui, soal dapat saya gunakan untuk menyusun paket ujian. Paket menyimpan versi soal yang digunakan agar riwayatnya dapat ditelusuri."

## Analis assessment

Login sebagai `analis`. Buka Hasil Ujian dan pilih paket yang sudah disiapkan. Unduh template dan gunakan CSV respons peserta uji yang sesuai ID serta versi soal paket tersebut. Impor, validasi, lalu jalankan analisis CTT. Buka Analisis Kualitas dan detail satu soal.

"Sebagai analis, saya memvalidasi respons terhadap ID soal, versi, dan opsi pada paket. Setelah data tersimpan, saya menjalankan CTT untuk melihat proporsi benar, daya pembeda, distribusi opsi, serta reliabilitas jika syaratnya mendukung. Hasil dan batas kecukupan data menjadi bahan pemeriksaan akademik. Keputusan mengubah atau memensiunkan soal dilakukan oleh dosen pemilik atau admin unit yang berwenang."

Hasil analisis memerlukan data respons. Siapkan CSV yang sesuai paket sebelum demo. Data sintetis harus dijelaskan sebagai data uji. Rasch ditampilkan sebagai rencana tahap lanjut sampai modul dan hasilnya tersedia.

## Dosen mengambil tindak lanjut

Login sebagai `dosen`. Buka Analisis Kualitas, pilih hasil paketnya, dan tinjau soal. Pilih Pertahankan, Revisi, atau Pensiunkan, lalu isi alasan.

"Saya menggunakan hasil analisis sebagai bahan pertimbangan bersama pemeriksaan isi soal. Keputusan yang saya simpan memiliki alasan dan dapat ditelusuri. Jika direvisi, soal kembali ke alur penyuntingan dan review."

## Admin fakultas/prodi

Login sebagai `admin`. Tunjukkan Bank Soal, Review Soal, Hasil Ujian, Analisis Kualitas, Laporan, dan Audit Log.

"Admin unit memiliki akses operasional pada fakultas, program studi, dan mata kuliah yang ditetapkan. Pada konfigurasi demo ini, admin unit dapat membantu pengelolaan soal, review, paket, impor, analisis, serta laporan. Audit log membantu menelusuri aktivitas pengguna dalam cakupan tersebut."

## Admin sistem

Login sebagai `admin_sistem`. Tunjukkan Dashboard dan Audit Log. Judul objek pada audit disamarkan. Penetapan akun dan role saat ini dijalankan melalui skrip administrasi.

"Admin sistem memantau ringkasan sistem dan aktivitas administrasi. Pada implementasi ini, penetapan akun, role, unit, dan cakupan mata kuliah dikelola melalui skrip. Antarmuka pengelolaan pengguna dan master organisasi termasuk pengembangan berikutnya."

## Pimpinan akademik

Login sebagai `pimpinan`. Tunjukkan jumlah soal per status dan ringkasan per mata kuliah.

"Pimpinan menerima ringkasan pengelolaan bank soal pada unitnya. Informasi agregat ini membantu memantau perkembangan koleksi dan proses review. Akses isi pertanyaan dan kunci dikelola melalui role operasional yang berwenang."

## Penutup

"Pembagian akses menghubungkan setiap tindakan dengan kewenangan pengguna, unit, dan mata kuliahnya. Pengembangan berikutnya meliputi pengelolaan akun melalui antarmuka, evaluasi kualitas keluaran AI bersama dosen, serta pencatatan hasil Rasch yang disepakati dengan pakar assessment."
