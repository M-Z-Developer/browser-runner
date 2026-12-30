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

const saved = fs.existsSync(stateFile) ? decrypt(stateFile) : null;
fs.mkdirSync('screenshots', { recursive: true });
const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext(saved ? { storageState: saved, viewport: { width: 1440, height: 900 } } : { viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto('https://www.youtube.com/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4000);
  for (const sel of ['button:has-text("Accept all")', 'button:has-text("Reject all")', 'button:has-text("Accept")']) {
    const btn = page.locator(sel).first();
    if (await btn.isVisible().catch(() => false)) { await btn.click().catch(() => {}); await page.waitForTimeout(1500); break; }
  }
  const homeTitle = await page.title();
  await page.screenshot({ path: 'screenshots/youtube-home.png' });

  const link = page.locator('ytd-rich-item-renderer a#video-title-link, a#video-title-link, ytd-rich-grid-media a#thumbnail').first();
  let videoTitle = '';
  let videoUrl = '';
  if (await link.count()) {
    await link.click();
  } else {
    await page.goto('https://www.youtube.com/watch?v=jNQXAC9IVRw', { waitUntil: 'domcontentloaded', timeout: 60000 });
  }
  await page.waitForTimeout(9000);
  videoTitle = await page.title();
  videoUrl = page.url();
  await page.keyboard.press('k').catch(() => {});
  await page.waitForTimeout(5000);
  await page.screenshot({ path: 'screenshots/youtube-video.png' });
  console.log(JSON.stringify({ home_title: homeTitle, video_title: videoTitle, video_url: videoUrl }));
} finally {
  await browser.close();
}
