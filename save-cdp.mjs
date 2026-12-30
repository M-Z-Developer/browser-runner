import { chromium } from 'playwright';
import crypto from 'node:crypto';
import fs from 'node:fs';

const key = Buffer.from(process.env.SESSION_KEY || '', 'hex');
if (key.length !== 32) { console.error('SESSION_KEY must be 64 hex chars'); process.exit(2); }
const minutes = Number(process.env.LIVE_MINUTES || '15');
function encrypt(value) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([c.update(JSON.stringify(value), 'utf8'), c.final()]);
  return JSON.stringify({ iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), data: data.toString('base64') });
}
let browser;
for (let i = 0; i < 30; i++) {
  try { browser = await chromium.connectOverCDP('http://127.0.0.1:9222'); break; } catch { await new Promise(r => setTimeout(r, 2000)); }
}
if (!browser) { console.error('CDP connect failed'); process.exit(1); }
const end = Date.now() + minutes * 60 * 1000;
let stopping = false;
async function save() {
  try {
    const ctx = browser.contexts()[0];
    if (!ctx) return;
    const state = await ctx.storageState();
    fs.writeFileSync('state.enc', encrypt(state));
    console.log(JSON.stringify({ event: 'saved', cookies: state.cookies.length, at: new Date().toISOString() }));
  } catch (e) { console.error('save failed', String(e)); }
}
process.on('SIGTERM', async () => { await save(); process.exit(0); });
process.on('SIGINT', async () => { await save(); process.exit(0); });
while (Date.now() < end && !stopping) {
  await save();
  await new Promise(r => setTimeout(r, 10000));
}
await save();
process.exit(0);
