const { app, BrowserWindow, ipcMain } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createStore } = require('./storage');

const smoke = process.argv.includes('--smoke-test');
// The automated test uses a throwaway folder, never your real projects.
if (smoke) app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'aravotix-')));

if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(start);

let win;
function start() {
  const store = createStore(path.join(app.getPath('userData'), 'projects'));
  const reply = fn => {
    try { return { ok: true, data: fn() }; }
    catch (e) { return { ok: false, error: e.message }; }
  };
  ipcMain.handle('list', () => reply(() => store.list()));
  ipcMain.handle('create', (_e, name) => reply(() => store.create(name)));
  ipcMain.handle('open', (_e, id) => reply(() => store.load(id)));
  ipcMain.handle('save', (_e, id, notes) => reply(() => store.save(id, notes)));
  // Used only while the window is closing, so the last words are not lost.
  ipcMain.on('save-now', (e, id, notes) => { e.returnValue = reply(() => store.save(id, notes)); });

  win = new BrowserWindow({
    width: 1100, height: 720, minWidth: 720, minHeight: 500,
    backgroundColor: '#171520', show: !smoke, autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true }
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  if (smoke) runSmokeTest();
}

function runSmokeTest() {
  const fail = why => { console.error('Smoke test failed:', why); app.exit(1); };
  setTimeout(() => fail('timed out'), 30000);
  win.webContents.once('did-finish-load', async () => {
    try {
      const passed = await win.webContents.executeJavaScript(`(async () => {
        const wait = () => new Promise(r => setTimeout(r, 300));
        const $ = id => document.getElementById(id);
        $('name').value = 'Smoke project';
        $('create').requestSubmit(); await wait();
        $('notes').value = 'saved text';
        $('notes').dispatchEvent(new Event('input'));
        $('back').click(); await wait();
        document.querySelector('#projects button').click(); await wait();
        return $('notes').value === 'saved text';
      })()`);
      if (!passed) return fail('text was not restored');
      console.log('Smoke test passed');
      app.exit(0);
    } catch (e) { fail(e.message); }
  });
}

app.on('second-instance', () => { if (win) { win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
