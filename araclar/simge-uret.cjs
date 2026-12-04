// Program simgesini (kaynak/icon.png, 512 px) üretir: node_modules/.bin/electron araclar/simge-uret.cjs kaynak/icon.png
// Simge markasızdır (Y9): koyu zemin üstünde kasa fişi.
const { app, BrowserWindow } = require('electron')
const fs = require('fs')
const html = `<!doctype html><html><body style="margin:0;background:transparent">
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
<defs><linearGradient id="z" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0f766e"/><stop offset="1" stop-color="#0f172a"/></linearGradient></defs>
<rect x="16" y="16" width="480" height="480" rx="104" fill="url(#z)"/>
<path d="M156 112h200v268l-25-18-25 18-25-18-25 18-25-18-25 18-25-18-25 18z" fill="#fff"/>
<rect x="190" y="160" width="132" height="18" rx="9" fill="#0f766e"/>
<rect x="190" y="204" width="96" height="18" rx="9" fill="#94a3b8"/>
<rect x="190" y="248" width="132" height="18" rx="9" fill="#94a3b8"/>
<rect x="190" y="300" width="132" height="26" rx="10" fill="#f59e0b"/>
</svg></body></html>`
app.whenReady().then(async () => {
  const w = new BrowserWindow({ width: 512, height: 512, show: false, transparent: true, frame: false, webPreferences: { offscreen: true } })
  await w.loadURL('data:text/html;base64,' + Buffer.from(html).toString('base64'))
  await new Promise(r => setTimeout(r, 400))
  const img = await w.webContents.capturePage({ x: 0, y: 0, width: 512, height: 512 })
  fs.writeFileSync(process.argv[process.argv.length - 1], img.resize({ width: 512, height: 512 }).toPNG())
  app.quit()
})
