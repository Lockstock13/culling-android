# PRD — PhotoCull Pro

Professional Photo Culling & Export Tool

Version: 1.0
Target Platform: Web App (PWA) → future Android wrapper
Target User: Photojournalists, photographers, editors

---

# 1. Product Vision

PhotoCull Pro adalah aplikasi **super cepat untuk culling dan batch export foto** yang bisa berjalan di desktop dan mobile.

Tujuan utama aplikasi:

* Mengimpor ribuan foto dengan cepat
* Memungkinkan fotografer melakukan **culling secepat mungkin**
* Mendukung workflow **photojournalist yang harus memilih foto dalam hitungan menit**
* Mendukung **batch export profesional dengan rename dan folder management**

Target:

Import 2000 foto → explorer muncul < 1 detik
Scrolling grid tetap smooth
Culling terasa instan

---

# 2. Target Platform

Aplikasi harus berjalan di:

Desktop

* Windows
* macOS
* Linux

Mobile

* Android
* iOS

Implementasi awal:

Progressive Web App (PWA)

Kemungkinan distribusi selanjutnya:

Android → wrapped menjadi APK
iOS → PWA installable

---

# 3. Target User

Primary user:

Photojournalists
Event photographers
Sports photographers
News agencies

Kebutuhan mereka:

Import cepat dari memory card
Sort foto berdasarkan rating kamera
Culling sangat cepat
Export cepat ke folder editorial

---

# 4. Core Features

## 4.1 Fast Import

User memilih folder foto.

Aplikasi harus:

* langsung menampilkan explorer
* memproses metadata di background (terutama rating, iso, speed, diafragma, nama kamera)
* memproses thumbnail di background

Target performa:

500 foto → < 0.5 detik explorer muncul
2000 foto → < 1 detik explorer muncul

---

## 4.2 Camera Rating Sync

Banyak fotografer memberi rating langsung di kamera.

Aplikasi harus membaca:

EXIF / XMP rating

Range rating:

1 – 5 stars

Ini memungkinkan user langsung:

Sort by rated photos

---

## 4.3 Explorer Grid

Explorer adalah halaman utama setelah import.

Menampilkan:

Thumbnail grid
Rating overlay
File name
Selection state

Fungsi explorer:

scroll foto
filter foto
sort foto
open viewer

---

## 4.4 Culling Viewer

Saat foto diklik:

viewer fullscreen muncul.

Fungsi viewer:

next photo
previous photo
zoom
pan
set rating

Shortcut:

1–5 → set rating
Arrow keys → next/previous

Mobile:

swipe → next/previous

---

# 5. Export System

Export adalah fitur penting bagi workflow editorial.

User dapat mengekspor foto yang sudah dipilih atau dirating.

---

## 5.1 Export Destination

User memilih:

Export to folder (all ptaform jika bisa) dan share social media (android & ios)

Platform support:

Windows
macOS
Android
iOS (download)

Workflow:

User pilih folder tujuan
User memasukkan nama folder baru
Aplikasi membuat folder tersebut
Foto diexport ke dalam folder itu

Contoh:

Export folder name:

Assignment_April_12

Output:

/Exports/Assignment_April_12/

---

## 5.2 Batch Rename

User dapat mengganti nama file saat export.

Contoh template:

IMG_001 →
Assignment_001
Assignment_002
Assignment_003

Format:

prefix + sequence number

Contoh:

TokyoTrip_001.jpg

buat pilihan rename:

- prefix + sequence number / file number
- date + sequence number
- camera model + sequence number
- custom
---

## 5.3 Export Quality Options

User dapat memilih kualitas export.

Pilihan:

Original file
Resize by resolution
JPEG quality %

---

### Resolution Options

Original
4000px
3000px
2000px
1600px

---

### JPEG Quality Options

100%
90%
80%
70%

---

## 5.4 Export Pipeline

Export pipeline:

Selected photos
↓
Apply rename
↓
Resize (optional)
↓
Apply JPEG compression
↓
Save to folder

Export harus berjalan di background agar UI tidak freeze.

---

# 6. Fast Import Architecture

Import adalah komponen paling penting.

Import harus **tidak memblok UI**.

---

## Import Flow

User memilih folder
↓
File objects diregister
↓
Explorer muncul langsung
↓
Thumbnail dibuat di background
↓
Metadata diproses di background

User sudah bisa mulai culling.

---

# 7. Worker Queue System

Semua proses berat berjalan di worker queue.

Concurrency:

Thumbnail workers: 6
Metadata workers: 6

Total:

10–12 concurrent tasks

Ini menjaga UI tetap responsif.

---

# 8. Metadata Reading Strategy

Metadata dibaca menggunakan **partial file read**.

Hanya membaca:

64KB pertama file

Contoh:

file.slice(0, 65536)

Metadata yang dibaca:

Camera rating
Capture date
Camera model (optional)

---

# 9. Thumbnail Pipeline

Thumbnail dibuat menggunakan pipeline berikut:

File
↓
createImageBitmap
↓
Resize 300px
↓
Convert blob
↓
Store cache

Gunakan:

OffscreenCanvas

Fallback:

HTML Canvas

---

# 10. Thumbnail Cache

Thumbnail disimpan agar tidak dibuat ulang.

Cache layer:

Memory cache
IndexedDB

Jika thumbnail sudah ada di cache:

langsung digunakan.

---

# 11. Virtualized Grid

Jika jumlah foto besar (1000+):

Grid harus menggunakan virtualization.

Render hanya foto yang terlihat.

Contoh:

Viewport: 30 foto
Buffer: 30 foto

Total DOM ≈ 60 items.

---

# 12. Viewer Preload

Saat user membuka viewer:

Aplikasi preload foto berikutnya.

Contoh:

User melihat foto #15
↓
Preload #16 dan #14

Preview resolution:

1600px

Navigasi terasa instan.

---

# 13. Memory Management

Aplikasi harus mengontrol penggunaan memory.

Strategi:

Jangan menyimpan full image di memory
Gunakan thumbnail
Buang preview lama saat viewer berpindah

Ini mencegah crash pada dataset besar.

---

# 14. UI / UX Design Principles

UI harus sederhana dan profesional.

Inspirasi:

Photo Mechanic
Lightroom
Capture One

---

## Design Goals

Clean
Fast
Minimal distraction
Keyboard optimized

---

## Explorer UI

Layout:

Top bar
Grid explorer
Bottom status bar

Top bar berisi:

Import
Sort
Filter
Export

---

## Viewer UI

Mode fullscreen.

Controls:

rating
next/previous
zoom

Mobile gesture:

swipe → next photo

---

# 15. Technology Stack

Frontend:

React / Preact
Vite

Language:

JavaScript / TypeScript

Styling:

Tailwind CSS

State management:

Zustand

---

## Performance Tools

Web Workers
OffscreenCanvas
createImageBitmap

---

## Storage

IndexedDB
LocalStorage

---

# 16. Future Expansion

Android wrapper (APK)

Possible technology:

Trusted Web Activity (TWA)
Capacitor wrapper

Tujuan:

akses folder lebih mudah
integrasi storage Android

---

# 17. Success Criteria

Import 2000 foto < 1 detik explorer muncul
Scrolling grid tetap smooth
Viewer navigasi instan
Export batch berjalan stabil

Aplikasi dapat digunakan oleh **photojournalist di lapangan** tanpa laptop.
