import { chromium } from 'playwright';
import crypto from 'node:crypto';
import fs from 'node:fs';

const stateFile = 'state.enc';
const keyHex = process.env.SESSION_KEY;
if (!keyHex) {
  console.error('SESSION_KEY secret is missing');
  process.exit(2);
}
const key = Buffer.from(keyHex, 'hex');
if (key.length !== 32) {
  console.error('SESSION_KEY must be 64 hex characters (32 bytes)');
  process.exit(2);
}

function decrypt(file) {
  const blob = JSON.parse(fs.readFileSync(file, 'utf8'));
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(blob.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(blob.tag, 'base64'));
  const plain = Buffer.concat([decipher.update(Buffer.from(blob.data, 'base64')), decipher.final()]);
  return JSON.parse(plain.toString('utf8'));
}

function encrypt(value) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
  return JSON.stringify({ iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), data: data.toString('base64') });
}

const url = process.env.TARGET_URL || 'https://example.com';
const expectTitle = process.env.EXPECT_TITLE || '';
const saved = fs.existsSync(stateFile) ? decrypt(stateFile) : null;
const restored = Boolean(saved && saved.cookies && saved.cookies.some((c) => c.name === 'pally_session_test'));

const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext(saved ? { storageState: saved } : {});
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  const title = await page.title();
  const host = new URL(url).hostname;
  await context.addCookies([{
    name: 'pally_session_test',
    value: String(Date.now()),
    domain: host,
    path: '/',
    expires: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 30,
  }]);
  const state = await context.storageState();
  fs.writeFileSync(stateFile, encrypt(state));
  console.log(JSON.stringify({ title, url, restored_session: restored, cookies: state.cookies.length }));
  if (expectTitle && title !== expectTitle) {
    console.error(`Expected title "${expectTitle}" but got "${title}"`);
    process.exitCode = 1;
  }
} finally {
  await browser.close();
}
