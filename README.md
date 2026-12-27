# Sargamela certificates and posters – KNM Chavakkad Complex

A website that makes, prints and shares the Madrasa Sargamela certificates of merit.

- **`/`** – a winner types their certificate number, or opens their link, and downloads the certificate as a PDF or image.
- **`/admin`** – for the team, with a passcode: add students (first to third, or a grade for everyone else), print, copy WhatsApp links, correct mistakes, and add the signatures and seal. The certificate is 11 × 7.8 inches.
- **Without internet** the admin panel keeps working: it opens, saves, corrects, prints and makes posters. Everything is kept on the device first and sent by itself, in order, when there is a connection and the panel is open. The line at the top says what is not sent yet. A device needs internet once, to open the panel there the first time. The names, signatures and seal stay on that device, so use it only on the team's own computers and phones.
- **`/poster`** – anyone makes a congratulation poster for a winner: any of the 63 items, first to third or A to C grade, with or without a photo. From a certificate the details are already filled in. Photos stay on the person's device.
- **`/results`** – the results the team has allowed: the winners of each item and their poster, to download or send, and the full results as one PDF. Nothing shows here until it is ticked in the admin panel.
- **`/frame`** – the common photo frame: anyone puts their own photo in it, with only their name at the bottom. Photos stay on the person's device. The page is closed until it is allowed in Admin → Results.
- **Admin → Results** – for each item two separate ticks, both off at first: **Show results**, and **Show photo** for a photo of the event, which fills the upper part of the poster. The posters come from the saved certificates and follow later corrections. An event photo is saved online with the certificates, unlike the photos on `/poster` and `/frame`. After hiding something, the website can still show it for about a minute.
- **SI number** – 1, 2, 3 … in the admin list and the Excel file, not on the certificate. **Admin → Settings → Number again from 1** numbers all of them section by section.
- **Admin → Print** – choose all students, the first three or the grades only, and tick or untick whole sections (Kids, Children …) or single items; they print section by section. Then **Names only** (the name, the lines under it, and 1st, 2nd, 3rd or the grade, onto the ready-printed sheets) or **Full certificate** (on plain paper or card), and press **Print**. Hold the **Print** tab for three seconds to show the printer settings: paper, right margin and position.
- **Admin → Posters** – first, second and third of one item on one poster, filled in from the saved certificates.

There is nothing to install and no build step.

## Run it on this computer

```bash
npm run dev
```

Open http://localhost:4180/admin. The passcode here is `sargamela-dev`. What you save is kept in `.data/store.json` on this computer only. To take it all to the online site, or to another computer, use **Settings → Backup**: download the file here and add it there. Numbers stay the same and nothing is doubled.

## Put it online (Vercel)

1. Import the project in Vercel. Leave the framework as “Other”.
2. **Storage → Create → Upstash for Redis**, and connect it to the project. This is where certificates are kept.
3. **Settings → Environment Variables:** add `ADMIN_PASSCODE`, a long passcode only the team knows.
4. Redeploy, open `/admin`, and add the signatures, the seal, and the date and place for the posters in Settings.

Links to certificates use the project's main address on Vercel. If you add your own domain later, set `SITE_URL` (for example `https://certificates.example.org`) and redeploy before sending links, and keep that address.

## Where things are

| | |
|---|---|
| `public/js/cert-render.js` | positions, sizes and colours of everything written on the certificate |
| `public/js/cert-pdf.js` | writes the PDFs; the size of the certificate is at the top (and in `tools/build_tiles.py` for the press) |
| `public/js/offline.js`, `public/sw.js` | working without internet: the copy and the queue on the device, and the site's own files. A new file of the site must be added to the list in `sw.js`; `npm test` checks it |
| `public/js/rules.js` | what may be saved, the same for the panel and the server |
| `public/js/poster-render.js` | the posters, on a sheet of three columns: the photo as it was taken, one plain colour for the place, and the place as the largest thing. One winner, or first, second and third as a podium, also with a photo from the event above it. The public results, the Results tab and the Posters tab share it. Names are in FKL Dhikk ExtraBlack (check that its licence covers a website before going online), the rest in thin Anek Malayalam |
| `public/js/frame-render.js` | the common photo frame for everyone |
| `public/js/results-pdf.js` | the full results as one PDF, on A4 pages. From the admin panel every child has a button that opens their e-certificate; the public page does not know the numbers, so its PDF has none |
| `public/js/photo.js` | photos on posters. Background removal loads MediaPipe from the internet the first time; without it the original photo is used |
| `public/js/events.js` | the 63 items and 5 categories of the Sargamela Manual 2026–27 |
| `public/index.html`, `results.html`, `frame.html`, `poster.html` | the public pages; the complex's name there is plain text |
| `api/` | the register, the settings and `results.js` (what the public may see, and the event photos); `_lib/store.js` explains how data is kept, and has the first madrasa list |
| `tools/build_tiles.py` | makes the certificate's background, the website's tile pattern and the tab icon again, from the drawings in `ideas/` |
| `tools/build_letterhead.py` | makes the A4 letterhead in `print/letterhead/`: for a press, A4, JPG and Word. The names and address are at the top of the script |
| `print/` | the certificate without names for a press, made by `tools/build_tiles.py`: one file with 3 mm bleed, one cut to 11 × 7.8 inches. The signatures and seal come from `print/signatures/`; add those same three pictures in Admin → Settings on the online site. 1st, 2nd, 3rd or the grade is printed with the student's details. Thin lines on the base let you write the details by hand if the printer fails. The students' details are printed on it from Admin → Print |

The signatures, the seal and every file that shows them are not in the Git repository, and neither is `.data/`. Keep a copy of `print/` and `.data/` yourself. To make the press files on another computer, put `convener.png`, `chairman.png` and `seal.png` in `print/signatures/` first.

`npm test` checks the API, the Excel import and the list of files for working without internet.
