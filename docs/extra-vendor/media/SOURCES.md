# FFmpeg browser distribution

- Wrapper and worker: npm `@ffmpeg/ffmpeg@0.12.15`, unchanged `dist/umd/ffmpeg.js` and `814.ffmpeg.js`.
- Core: npm `@ffmpeg/core@0.12.10`, unchanged single-thread `dist/umd/ffmpeg-core.js`.
- `ffmpeg-core.wasm.gz` is gzip of the unchanged npm `dist/umd/ffmpeg-core.wasm`; the app expands it locally before loading the worker.
- Package archives: https://registry.npmjs.org/@ffmpeg/ffmpeg/-/ffmpeg-0.12.15.tgz and https://registry.npmjs.org/@ffmpeg/core/-/core-0.12.10.tgz
- Corresponding core build source, configuration and third-party fetch/build scripts: https://github.com/ffmpegwasm/ffmpeg.wasm/tree/71aa99d37c02a7b4c435275ca9ef50e612f6efa1
- Source archive: https://github.com/ffmpegwasm/ffmpeg.wasm/archive/71aa99d37c02a7b4c435275ca9ef50e612f6efa1.tar.gz
- Upstream FFmpeg: https://github.com/ffmpegwasm/FFmpeg and https://ffmpeg.org/
- Wrapper license: MIT. Compiled core license: GPL-2.0-or-later; see the accompanying full license text.
- JSZip 3.10.1 is used to package frame captures; MIT, license in LICENSE.markdown.

No CDN is contacted by the PhucKit media module. Every engine URL is explicitly set to the same-origin bundled files. A gzip wrapper is used to fit the static host's per-file size limit; this does not change the compiled core.
