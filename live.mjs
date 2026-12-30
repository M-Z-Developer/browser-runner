import { chromium } from 'playwright';
import crypto from 'node:crypto';
import fs from 'node:fs';

const stateFile = 'state.enc';
const keyHex = process.env.SESSION_KEY;
if (!keyHex) { console.error('SESSION_KEY missing'); process.exit(2); }
const key = Buffer.from(keyHex, 'hex');
if (key.length !== 32) { console.error('SESSION_KEY must be 64 hex chars'); process.exit(2); }

function decrypt(file) {
  const blob = JSON.parse(fs.readFileSync(file, 'utf8'));
  const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(blob.iv, 'base64'));
  d.setAuthTag(Buffer.from(blob.tag, 'base64'));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(blob.data, 'base64')), d.final()]).toString('utf8'));
}
function encrypt(value) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([c.update(JSON.stringify(value), 'utf8'), c.final()]);
  return JSON.stringify({ iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), data: data.toString('base64') });
}

const url = process.env.TARGET_URL || 'https://example.com';
const minutes = Number(process.env.LIVE_MINUTES || '10');
const saved = fs.existsSync(stateFile) ? decrypt(stateFile) : null;
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--no-sandbox', '--start-maximized'] });
const context = await browser.newContext(saved ? { storageState: saved, viewport: null } : { viewport: null });
const page = await context.newPage();
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
console.log(JSON.stringify({ event: 'live_ready', title: await page.title(), url, minutes }));

let stopping = false;
async function saveAndClose() {
  if (stopping) return;
  stopping = true;
  try {
    const state = await context.storageState();
    fs.writeFileSync(stateFile, encrypt(state));
    console.log(JSON.stringify({ event: 'state_saved', cookies: state.cookies.length }));
  } finally {
    await browser.close();
    process.exit(0);
  }
}
process.on('SIGTERM', saveAndClose);
process.on('SIGINT', saveAndClose);

const end = Date.now() + minutes * 60 * 1000;
while (Date.now() < end && !stopping) {
  await new Promise(r => setTimeout(r, 10000));
  if (!stopping) {
    try {
      const state = await context.storageState();
      fs.writeFileSync(stateFile, encrypt(state));
    } catch (e) {
      console.error('periodic save failed', String(e));
    }
  }
}
await saveAndClose();
