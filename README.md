# Sargamela certificates and posters – KNM Chavakkad Complex

A website that makes, prints and shares the Madrasa Sargamela certificates of merit.

- **`/`** – a winner types their certificate number, or opens their link, and downloads the certificate as a PDF or image.
- **`/admin`** – for the team, with a passcode: add winners, print, copy WhatsApp links, correct mistakes, add the signatures and seal, and choose the certificate's design: **Tiles** (the one in use), **Poster** (gold, green or blue by result) or **Quilt**.
- **QR code and link to the e-certificate:** hidden for now. Switch them on in Admin → Settings → Certificate design; for the press, also run `python tools/build_tiles.py --qr`.
- **`/poster`** – anyone makes a congratulation poster for a winner: any of the 63 items, first to third or A to C grade, with or without a photo. From a certificate the details are already filled in. Photos stay on the person's device.
- **Admin → Posters** – first, second and third of one item on one poster, filled in from the saved certificates.

There is nothing to install and no build step.

## Run it on this computer

```bash
npm run dev
```

Open http://localhost:4180/admin. The passcode here is `sargamela-dev`. What you save is kept in `.data/store.json` on this computer only.

## Put it online (Vercel)

1. Import the project in Vercel. Leave the framework as “Other”.
2. **Storage → Create → Upstash for Redis**, and connect it to the project. This is where certificates are kept.
3. **Settings → Environment Variables:** add `ADMIN_PASSCODE`, a long passcode only the team knows.
4. Redeploy, open `/admin`, and add the signatures, the seal, and the date and place for the posters in Settings.

Make the real certificates on the online site: links and QR codes only work on the site they were made on. They use the project's main address on Vercel. If you add your own domain later, set `SITE_URL` (for example `https://certificates.example.org`) and redeploy before printing, and keep that address: printed QR codes can't be changed.

## Where things are

| | |
|---|---|
| `public/js/cert-render.js` | positions, sizes and colours of everything written on the certificate |
| `public/js/qr.js` | makes the QR code (qrcode-generator, MIT licence) |
| `public/js/poster-render.js` | the same for the posters, from the Palakkad poster maker; backgrounds are in `public/assets/poster/` |
| `public/js/photo.js` | photos on posters. Background removal loads MediaPipe from the internet the first time; without it the original photo is used |
| `public/js/events.js` | the 63 items and 5 categories of the Sargamela Manual 2026–27 |
| `public/index.html`, `public/poster.html` | the public pages; the complex's name there is plain text |
| `api/` | the register and settings; `_lib/store.js` explains how data is kept, and has the first madrasa list |
| `tools/build_tiles.py` | makes the Tiles certificate's background, the website's tile pattern and the tab icon again, from the drawings in `ideas/` |
| `tools/build_letterhead.py` | makes the A4 letterhead in `print/letterhead/`: for a press, A4, JPG and Word. The names and address are at the top of the script |
| `print/` | the Tiles certificate without names for a press, made by `tools/build_tiles.py`: one file with 3 mm bleed, one cut to A4. The signatures and seal come from `print/signatures/`; add those same three pictures in Admin → Settings on the online site. 1st, 2nd, 3rd or the grade is printed with the winner's details. Thin lines on the base let you write the details by hand if the printer fails. The winners' details are printed on it from Admin → Settings |

The signatures, the seal and every file that shows them are not in the Git repository, and neither is `.data/`. Keep a copy of `print/` and `.data/` yourself. To make the press files on another computer, put `convener.png`, `chairman.png` and `seal.png` in `print/signatures/` first.
| `tools/build_poster_certificate.py` | makes the backgrounds and numerals of the Poster certificate again, from the artwork in `ideas/art/` |
| `tools/build_template.py` | makes the background of the Quilt certificate again from the designer's PDF |

`npm test` checks the API and the Excel import.
