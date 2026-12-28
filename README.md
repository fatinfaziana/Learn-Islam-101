# Dua & Prayer Companion

A free guide for people who are new to Islam or relearning it: how to take wudu, how to pray the five daily prayers, the short surahs, duas and zikir. Available in English and Malay. Works offline once opened.

## Run it

```bash
npm install
npm run dev      # local development at http://localhost:5173
npm test         # checks the content (missing translations, broken references, cut-off text)
npm run build    # production build in dist/
```

## Where the content lives

All text is in [`src/data/content.json`](src/data/content.json), with `en` and `ms` for every string, so it can be reviewed and corrected without touching code.
The step-by-step prayer is assembled in [`src/lib/prayer.ts`](src/lib/prayer.ts).

## Publish

The workflow in `.github/workflows/deploy.yml` publishes to GitHub Pages on every push to `main`.
In the repository go to **Settings → Pages → Build and deployment → Source: GitHub Actions**.
The build uses relative paths, so it also works on Netlify, Vercel or any static host (build command `npm run build`, output folder `dist`).

## Religious content review

The Arabic, transliterations and translations were written and gathered without review by a scholar. Please have an ustaz check them before sharing widely. Where scholars differ (opening dua, Qunut in Fajr, what breaks wudu), the app says so and marks optional parts.

Every dua added from saved posts shows its source and "Not yet checked by an ustaz" (`source` and `review` in `content.json`). Duas without a known source are left out until a scholar has checked them. Remove `review` only after a scholar has checked that entry.

## Credits

- Quran Arabic for the added verses: [quran-json](https://github.com/risan/quran-json) by Risan Bagja Pradana (Creative Commons), text from [The Noble Qur'an Encyclopedia](https://quranenc.com).
- Malay Quran translation: Abdullah Muhammad Basmeih, via [tanzil.net](https://tanzil.net).
- Quran reader: Arabic text from the [Tanzil Project](https://tanzil.net) (Uthmani, not changed), English by Saheeh International and Malay by Abdullah Muhammad Basmeih, all through [alquran.cloud](https://alquran.cloud). The rumi is Tanzil's English transliteration, through quran-json. The translations are for non-commercial use, so keep this app free.
- Prayer times for Malaysia: [JAKIM e-Solat](https://www.e-solat.gov.my). Other places are worked out with [adhan](https://github.com/batoulapps/adhan-js) and are labelled as estimates.
- Dictionary: words, root letters, counts and verses from the [Quranic Arabic Corpus](http://corpus.quran.com) (version 0.4, © 2011 Kais Dukes, GNU GPL), which is built on the Tanzil text. The short meanings and name notes were written for this app, compared with a word-by-word translation, and are not yet checked by a scholar. To change them, edit `scripts/quran-words.txt` and run `scripts/build-words.py`.
- Automatic location: zone borders from [jakim.geojson](https://github.com/mptwaktusolat/jakim.geojson), simplified and corrected to match JAKIM's zone list (`scripts/build-zone-map.py`). The location is only used on the phone and is never sent anywhere.

## Every December: add next year's prayer times

1. Run `npm run solat -- 2028` (use the new year). It needs the internet and saves JAKIM's times in `public/solat`.
2. Delete last year's folder in `public/solat`, so the app stays small.
3. Run `npm test`, then publish.

If this is missed, the app still shows times but labels them as an estimate.
