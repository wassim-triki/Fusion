# Fusion brand

D2 Two halves, picked 2026-11-18. Open `index.html` for the brand page: logo use, space and size, colour, type, the seam, voice.

- `logo/` lockup (side by side and stacked), wordmark and symbol; each in full colour for light grounds, `-reversed` for graphite, and `-mono-graphite` / `-mono-white`.
- `icons/` app icons: graphite (default and favicon), black, yellow.
- `device/` the seam on its graphite panel, light and dark mode.
- `source/` how the files are made. The wordmark is outlined from Fraunces (wght 640, SOFT 60, opsz 144, WONK 1) at the letter positions Chromium laid out in the round 2 explorer (`explorer-layout.json`, from `measure.js`); `generate.js` writes every SVG from it: `node source/generate.js brand <Fraunces[SOFT,WONK,opsz,wght].ttf>` with fontkit 2 installed.
- `raster/` the PNGs that can't be SVG (phone app icon, link preview, the email's band and sign), from `node source/raster.js brand` (the repo's Playwright Chromium; Fraunces from Google Fonts). Copies live in the shell's `src/app/` and `Backend/EY.HRPlatform.SharedKernel/Notifications/Brand/`.

Fusion signs small inside a company; the company's own logo leads.
