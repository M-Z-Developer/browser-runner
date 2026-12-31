import { firefox } from 'playwright';
const browser = await firefox.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto('https://www.speedtest.net/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);
  let clicked = false;
  for (const sel of ['button:has-text("GO")', 'button:has-text("Go")', '[data-testid="start-button"]', 'a.start-button', '.start-button', 'button[aria-label*="Start"]']) {
    const el = page.locator(sel).first();
    if (await el.count()) {
      try { await el.click({ force: true, timeout: 5000 }); clicked = true; break; } catch {}
    }
  }
  if (!clicked) {
    await page.mouse.click(612, 335);
    clicked = true;
  }
  await page.waitForTimeout(70000);
  await page.screenshot({ path: 'speedtest-firefox.png', fullPage: false });
  console.log(JSON.stringify({ clicked, title: await page.title(), url: page.url(), text: (await page.locator('body').innerText()).slice(0, 1400) }));
} finally {
  await browser.close();
}
