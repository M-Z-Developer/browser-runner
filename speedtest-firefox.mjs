import { firefox } from 'playwright';
const browser = await firefox.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto('https://www.speedtest.net/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4000);
  const go = page.locator('button[data-testid="start-button"], a.start-button, .start-button a, [aria-label="Start"]').first();
  if (await go.count()) { await go.click({ force: true }); } else { await page.keyboard.press('Enter'); }
  await page.waitForTimeout(55000);
  await page.screenshot({ path: 'speedtest-firefox.png', fullPage: false });
  console.log(JSON.stringify({ title: await page.title(), url: page.url(), text: (await page.locator('body').innerText()).slice(0, 1200) }));
} finally {
  await browser.close();
}
