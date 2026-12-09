# NUSANTARA PINBALL — Jalur Rempah

[![make.fun · best-pinball-game-20261208-1600](https://make.fun/badge/best-pinball-game-20261208-1600.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600?utm_source=github&utm_medium=readme&utm_campaign=best-pinball-game-20261208-1600)
[![rank](https://make.fun/badge/best-pinball-game-20261208-1600/Amiou9/best-pinball-game-20261208-1600/rank.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-pinball-game-20261208-1600)
[![reward](https://make.fun/badge/best-pinball-game-20261208-1600/Amiou9/best-pinball-game-20261208-1600/reward.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600?utm_source=github&utm_medium=readme&utm_campaign=best-pinball-game-20261208-1600)

Meja pinball 2D orisinal bertema **kepulauan rempah Nusantara, tahun 1546**.
Kau kapten kapal dagang yang memantulkan bola di antara tiga pulau bumper —
**Pala, Cengkeh, Kayu Manis** — menaiki **Banda Ramp** dan **Maluku Ramp**,
melengkapi huruf **SPICE**, menjatuhkan target, dan mengejar **Jackpot 2.500**
serta **Multiball**. Bola yang jatuh ke drain berarti kehilangan satu dari
tiga bola; skor tertinggi tersimpan otomatis (localStorage).

Entri untuk [make.fun — Make the best pinball game](https://make.fun/bounty/best-pinball-game-20261208-1600).
Kode referral: `f2azfct1`.

## Cara main

| Kontrol | Aksi |
|---|---|
| Z / ← | Flipper kiri |
| / / → | Flipper kanan |
| Spasi / ↓ (tahan) | Isi plunger, lepas untuk meluncurkan |
| Klik kiri/kanan meja | Flipper kiri/kanan (mouse & sentuhan) |
| Enter | Mulai / main lagi |
| R | Ulangi |
| P | Jeda |
| M | Suara on/off |

Skill Shot: luncurkan dengan daya 68–86% untuk +1.000 poin. Ball Save
aktif 12 detik setelah peluncuran — bola yang jatuh di waktu itu diselamatkan.
Lengkapi SPICE untuk menaikkan multiplier (sampai x5). Nyalakan ketiga bumper
untuk membuka Jackpot di ramp mana pun. Jatuhkan ketiga target untuk Multiball.

## Menjalankan

```sh
node serve.ts        # http://localhost:8080
```

## Penyerahan

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) menyalin `game/` dan `screenshots/`
ke output lalu menulis `dossier.json` dengan library `vendor/makefun-game.ts`.

## Struktur

- `game/index.html` — halaman + canvas 1280x800
- `game/src/main.js` — loop game, state, skor, aturan, save
- `game/src/config.js` — layout meja, bumper, ramp, target, aturan
- `game/src/physics.js` — bola, tabrakan dinding/bumper/flipper, ramp Bezier
- `game/src/table.js` — state fitur meja: bumper, sling, rollover, ramp, target
- `game/src/render.js` — gambar meja, panel skor & misi, overlay
- `game/src/input.js` — keyboard, mouse, sentuhan
- `game/src/audio.js` — efek suara sintetis WebAudio (tanpa file audio)
- `game/src/shots.js` — adegan deterministik `?shot=start|play|end&seed=`
- `game/src/rng.js` — RNG ber-seed (mulberry32)
- `tools/test.mjs` — tes headless CDP + 4 screenshot asli
- `screenshots/` — 4 screenshot JPEG asli dari game (cover: `1-cover.jpg`)
