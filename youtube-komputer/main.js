// Prosta przegladarka na jedna strone: youtube.com/tv ze skryptem yt/userScript.js z itsnajt/kadr (GPL-3.0).
// Zabezpieczenia przegladarki zostaja wlaczone: strona dziala pod wlasnym adresem, w piaskownicy, bez dostepu do komputera.
const { app, BrowserWindow, session, ipcMain, net } = require('electron');
const fs = require('fs'), path = require('path');
const START = 'https://www.youtube.com/tv#/?env_forceFullAnimation=1&env_enableWebSpeech=1&env_enableVoice=1'; // te same ustawienia co na telewizorze (yt/boot.src.js)
const UA = 'Mozilla/5.0 (Linux; NetCast; U) AppleWebKit/537.31 (KHTML, like Gecko) Chrome/87.0.4280.88 Safari/537.31 SmartTV/10.0';
const yt = (u) => { try { const x = new URL(u); return x.protocol === 'https:' && x.hostname === 'www.youtube.com' && /^\/tv(\/|$)/.test(x.pathname); } catch (e) { return false; } };
let script = fs.readFileSync(path.join(__dirname, 'userScript.js'), 'utf8');
let win = null;

// Ten sam skrypt, ktory dostaje telewizor. Bez internetu albo przy bledzie zostaje ostatni zapisany, a na koncu ten z programu.
const NEW = 'https://itsnajt.github.io/kadr/yt/userScript.js', okay = (t) => t.length > 100000 && t.includes('__YOUTUBE_PLATFORM__') && t.includes('kadrSettings');
const ver = (t) => +(/kadr-wersja:(\d+)/.exec(t) || [])[1] || 0;
const take = (t) => { if (okay(t) && ver(t) >= ver(script)) { script = t; return true; } return false; }; // nigdy nie cofamy sie do starszego
async function refresh() {
  const f = path.join(app.getPath('userData'), 'skrypt.js');
  try { take(fs.readFileSync(f, 'utf8')); } catch (e) { /* jeszcze nie zapisany */ }
  try {
    const r = await net.fetch(NEW + '?t=' + Date.now(), { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(4000) }), t = r.ok ? await r.text() : '';
    if (take(t)) fs.writeFileSync(f, t);
  } catch (e) { /* bez zmian */ }
}

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('mse-video-buffer-size-limit-mb', '60'); app.commandLine.appendSwitch('mse-audio-buffer-size-limit-mb', '6'); // mniej filmu w pamieci

ipcMain.on('skrypt', (e) => { e.returnValue = e.senderFrame && e.senderFrame === e.sender.mainFrame && yt(e.senderFrame.url) ? script : ''; });

app.whenReady().then(async () => {
  const s = session.fromPartition('persist:yt');
  s.setUserAgent(UA, 'pl');
  s.setPermissionRequestHandler((w, p, done) => done(p === 'fullscreen'));
  s.webRequest.onBeforeSendHeaders((d, done) => { // przedstawiamy sie jako telewizor, inaczej YouTube odsyla na zwykla strone
    for (const k of Object.keys(d.requestHeaders)) if (/^sec-ch-ua/i.test(k)) delete d.requestHeaders[k];
    done({ requestHeaders: d.requestHeaders });
  });
  win = new BrowserWindow({
    width: 1280, height: 720, useContentSize: true, minWidth: 640, minHeight: 360, backgroundColor: '#0f0f0f', autoHideMenuBar: true, title: 'YouTube TV', icon: path.join(__dirname, 'icon.png'),
    webPreferences: { session: s, preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false },
  });
  win.removeMenu(); win.maximize();
  const c = win.webContents;
  c.setWindowOpenHandler(() => ({ action: 'deny' }));
  const guard = (e) => { if (!yt(e.url)) e.preventDefault(); };
  c.on('will-navigate', guard);
  c.on('will-redirect', (e) => { if (e.isMainFrame && !yt(e.url)) { e.preventDefault(); problem('YouTube odesłał na zwykłą stronę zamiast telewizyjnej.'); } });
  c.on('did-fail-load', (e, code, text, url, main) => { if (main && code !== -3) problem('Nie mogę połączyć się z YouTube (' + text + ').'); });
  c.on('page-title-updated', (e) => e.preventDefault());
  c.on('before-input-event', (e, k) => {
    if (k.type !== 'keyDown') return;
    if (k.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    if (k.key === 'F5') { refresh().then(() => { if (!win) return; if (yt(c.getURL())) c.reload(); else c.loadURL(START).catch(() => {}); }); e.preventDefault(); }
  });
  c.on('render-process-gone', () => c.loadURL(START).catch(() => {}));
  win.on('closed', () => { win = null; });
  await refresh();
  if (win) c.loadURL(START).catch(() => {});
});
app.on('window-all-closed', () => app.quit());

function problem(t) {
  if (!win) return;
  const html = '<meta charset="utf-8"><body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#0f0f0f;color:#eee;font:22px Segoe UI,sans-serif;text-align:center"><div>' + t.replace(/[<&]/g, '') + '<br><br>F5 = spróbuj ponownie</div>';
  win.webContents.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html)).catch(() => {});
}
