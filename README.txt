KasirHub • Aplikasi lokal • Node.js 24
1. Ekstrak ZIP ke folder yang dapat ditulis. Pasang Node.js 24 dari nodejs.org jika belum tersedia.
2. Windows dapat menjalankan Mulai.cmd. Untuk semua sistem, buka terminal di folder aplikasi lalu jalankan
   node --env-file-if-exists=.env server.mjs
3. Buka http://127.0.0.1:8787 di browser pada komputer yang sama. Jangan buka file HTML secara langsung.
4. Klik Daftarkan toko baru. Gunakan email dan kata sandi minimal 10 karakter. Email belum diverifikasi dan belum ada pemulihan kata sandi. Sesi berlaku 12 jam.
5. Untuk berlatih, daftarkan toko terpisah dan centang produk contoh. Pembayaran simulasi ikut tercatat dalam laporan. Gunakan satu tab kasir per akun. Keluar sebelum pindah akun.
6. Untuk katalog kosong gunakan Inventori > Tambah produk. SKU dibuat otomatis. HPP tetap per produk. Edit mengubah nama, kategori dan harga jual. Penambahan stok memakai HPP tetap dan belum mencatat pembelian atau pengeluaran kas.
7. POS Kasir > pilih barang > Bayar > Tunai > Konfirmasi pembayaran. Buka Penjualan untuk struk dan CSV. Keuangan menghitung laba seluruh periode. Catat pengeluaran untuk memperbarui laba bersih.
8. Tutup dengan Ctrl+C. Saat server berhenti, salin kasir.sqlite ke lokasi aman untuk mencadangkan semua akun. File ini berisi data bisnis dan hash kata sandi. Jangan membagikan database atau .env. Data prototipe lama tidak diimpor.

Midtrans Sandbox saja
Buat .env di samping server.mjs berisi baris berikut dengan Server Key pengujian
MIDTRANS_SERVER_KEY=GANTI_DENGAN_KUNCI_SANDBOX
Mulai ulang server, pilih Bayar > Midtrans Snap dan gunakan simulator Midtrans. Pemeriksaan tiap 6 detik saat kasir terbuka. Jika tab ditutup, buka kembali toko untuk melanjutkan. Melepas pesanan menghentikan pelacakan lokal tanpa membatalkan transaksi di Midtrans. Kunci pengujian dipakai bersama oleh seluruh toko lokal.

Batas penggunaan
Hanya untuk pengujian lokal. Satu pemilik per toko. Belum ada webhook, pembayaran produksi, hak akses karyawan, pemisahan outlet, pembukuan jurnal lengkap atau langganan SaaS. Jangan mengekspos server ke internet. Gunakan data uji.
