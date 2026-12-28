# T2-Smart — Aravotix Creative Studio

Free, local-first Electron app for creative projects and notes. Projects stay on your computer, with autosave, backup recovery, and a damaged-file restore path.

## Run it

1. Install dependencies: `npm install`
2. Start the app: `npm start`
3. Run the storage tests: `npm test`
4. Run the automated smoke test: `npm run smoke`

## Project layout

- `src/main.js` — Electron main process
- `src/preload.js` — safe bridge between the window and the main process
- `src/storage.js` — local project storage with backups and recovery
- `src/renderer/` — the window UI (`index.html`, `app.js`, `styles.css`)
- `test/storage.test.js` — storage tests
- `config/` — electron-builder configs for Windows, macOS, Linux, and ChromeOS

## Build installers

- Windows: `npm run dist:win`
- macOS: `npm run dist:mac`
- Linux: `npm run dist:linux`
- ChromeOS: `npm run dist:chromeos`
