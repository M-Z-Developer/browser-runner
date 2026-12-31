// muse-task runner: reads tasks/current.json, runs it headlessly on
// GitHub Actions, and writes tasks/result.json. For custom jobs Muse
// edits this file; for simple jobs it only pushes a new current.json.
import { chromium } from 'playwright';
import crypto from 'node:crypto';
import fs from 'node:fs';

const startedAt = new Date().toISOString();
const task = JSON.parse(fs.readFileSync('tasks/current.json', 'utf8'));
const result = { id: task.id || null, type: task.type || null, ok: false, started_at: startedAt };

const stateFile = 'state.enc';
const keyHex = process.env.SESSION_KEY || '';
const key = /^[0-9a-fA-F]{64}$/.test(keyHex) ? Buffer.from(keyHex, 'hex') : null;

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

try {
  if (task.type !== 'open-url') throw new Error(`Unsupported task type: ${task.type}`);
  if (!task.url) throw new Error('task.url is required');

  let saved = null;
  if (key && fs.existsSync(stateFile)) {
    try { saved = decrypt(stateFile); } catch { result.session_warning = 'saved session could not be decrypted; starting fresh'; }
  }
  result.restored_session = Boolean(saved);

  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext(saved ? { storageState: saved } : {});
    const page = await context.newPage();
    const response = await page.goto(task.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    result.url = task.url;
    result.final_url = page.url();
    result.status = response ? response.status() : null;
    result.title = await page.title();
    if (task.expect_title) {
      result.expect_title = task.expect_title;
      result.title_match = result.title === task.expect_title;
    }
    if (task.extract_text) {
      const text = await page.evaluate(() => document.body ? document.body.innerText : '');
      result.text_excerpt = text.replace(/\s+/g, ' ').trim().slice(0, 2000);
    }
    if (task.screenshot) await page.screenshot({ path: 'tasks/screenshot.png' });
    if (key && task.save_session !== false) {
      const state = await context.storageState();
      fs.writeFileSync(stateFile, encrypt(state));
      result.cookies = state.cookies.length;
      result.session_saved = true;
    }
    result.ok = task.expect_title ? result.title_match : true;
  } finally {
    await browser.close();
  }
} catch (e) {
  result.error = String(e && e.message ? e.message : e).slice(0, 500);
}

result.finished_at = new Date().toISOString();
fs.writeFileSync('tasks/result.json', JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result));
