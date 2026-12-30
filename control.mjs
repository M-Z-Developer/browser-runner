import http from 'node:http';
import fs from 'node:fs';

const vncUrl = process.env.VNC_URL;
if (!vncUrl) { console.error('VNC_URL missing'); process.exit(2); }
const html = `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>FreeVids Browser</title>
<style>
html,body{margin:0;height:100%;background:#111;overflow:hidden;font-family:system-ui,sans-serif}
iframe{position:absolute;inset:0 0 64px 0;width:100%;height:calc(100% - 64px);border:0;background:#000}
.bar{position:absolute;left:0;right:0;bottom:0;height:64px;display:flex;align-items:center;gap:12px;padding:0 16px;background:#181818;color:#ddd;box-sizing:border-box}
.bar span{flex:1;font-size:14px}
button{background:#2e7d32;color:#fff;border:0;border-radius:10px;padding:12px 22px;font-size:16px;font-weight:600}
button:active{transform:scale(.98)}
</style></head><body>
<iframe src="${vncUrl}/vnc.html?autoconnect=true&resize=scale" allow="clipboard-read; clipboard-write; fullscreen"></iframe>
<div class="bar"><span>When finished, press Done to save the whole browser state.</span><button id="done">Done</button></div>
<script>
document.getElementById('done').onclick = async () => {
  const b = document.getElementById('done'); b.disabled = true; b.textContent = 'Saving...';
  try { await fetch('/done', { method: 'POST' }); b.textContent = 'Saved'; }
  catch (e) { b.disabled = false; b.textContent = 'Done'; alert('Save request failed'); }
};
</script></body></html>`;
http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/done') {
    fs.writeFileSync('/tmp/done', '1');
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}).listen(6090, '0.0.0.0', () => console.log('CONTROL_READY'));
