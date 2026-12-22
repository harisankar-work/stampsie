# Daakbook

Turn photos into postage stamps, stick them on a slambook page or keep them as a collection, and save them in HD. Photos stay on your device.

    npm install
    npm run dev

`npm run check` runs types, lint and unit tests. `npm run e2e` runs the browser tests. `npm run build` writes the site to `dist/`, which any static host can serve from the top of its address: the landing page at `/` and the app at `/app/`. `node tools/standalone.mjs` packs the build into one HTML file.

The full specification is in [DAAKBOOK.md](DAAKBOOK.md).

## Credits

- Upscaling models: ESRGAN slim from [UpscalerJS](https://github.com/thekevinscott/UpscalerJS) by Kevin Scott, MIT licence (`public/models/LICENSE.txt`)
- TensorFlow.js, Apache 2.0
- Fonts through Fontsource: Yatra One, Mukta, Rozha One, Oswald, Caveat, Kalam and Gochi Hand (SIL Open Font Licence), and Manrope on the landing page (`src/welcome/fonts/LICENSE.txt`), Special Elite (Apache 2.0)
