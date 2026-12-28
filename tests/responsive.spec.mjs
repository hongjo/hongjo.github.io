import { test, expect } from '@playwright/test';
import fs from 'node:fs';

const { basePath } = JSON.parse(fs.readFileSync('_site/build-info.json', 'utf8'));
const touchScreens = [[320, 568], [390, 844], [430, 932], [768, 1024], [844, 390], [1024, 1366]];

async function checkWidth(page) {
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
}

async function checkTargets(page, selector) {
  const short = await page.locator(selector).evaluateAll(items => items
    .filter(item => item.getBoundingClientRect().height < 44)
    .map(item => item.textContent.trim()));
  expect(short, selector).toEqual([]);
}

for (const lang of ['ko', 'en']) {
  const home = basePath + (lang === 'ko' ? '/ko/' : '/');
  test.describe(lang + ' touch navigation', () => {
    test.use({ isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    for (const [width, height] of touchScreens) {
      test('read, navigate and search at ' + width + 'x' + height, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await page.goto(home);
        await checkWidth(page);
        await expect(page.locator('html')).toHaveCSS('scroll-snap-type', 'none');
        await checkTargets(page, '.menu-toggle, .hero-actions a, .featured-study .resource-links a');
        const descriptions = page.locator('.research-grid article p, .featured-study > p:not(.eyebrow)');
        expect(await descriptions.count()).toBeGreaterThanOrEqual(9);
        expect(await descriptions.evaluateAll(items => items.every(el =>
          el.offsetHeight > 0 && parseFloat(getComputedStyle(el).fontSize) >= 15))).toBe(true);
        if (width <= 600) {
          for (const selector of ['.research-grid article', '.featured-study']) {
            const left = await page.locator(selector).evaluateAll(items => items.map(el => el.offsetLeft));
            expect(new Set(left).size).toBe(1);
          }
        }
        await page.locator('.menu-toggle').tap();
        await expect(page.locator('.site-nav')).toBeVisible();
        await checkTargets(page, '.site-nav a');
        await page.locator('.site-nav a[href$="/publications/"]').tap();
        const input = page.locator('#pub-search');
        await expect(input).toBeVisible();
        await checkWidth(page);
        await checkTargets(page, '#pub-search, .type-filters button');
        await expect(input).toHaveCSS('font-size', '16px');
        await input.fill('crack');
        await input.press('Enter');
        const count = page.locator('[data-result-count]');
        await expect(count).toBeFocused();
        await expect(count).toBeInViewport();
        await expect(page.locator('[data-publication]:visible').first()).toBeVisible();
      });
    }
    test('open a figure and find the funding FAQ by touch', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(home);
      await page.locator('.study-zoom').first().tap();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await dialog.getByRole('button').tap();
      await expect(dialog).toBeHidden();
      await page.locator('.menu-toggle').tap();
      await page.locator('.site-nav .join-nav').tap();
      const faq = page.locator('.join-guide details').last();
      await faq.locator('summary').tap();
      await expect(faq.locator('p').first()).toBeVisible();
      await expect(faq).toContainText(lang === 'ko' ? '등록금과 생활비' : 'tuition coverage and a living stipend');
      await checkWidth(page);
    });
  });
  for (const [width, height] of [[1280, 720], [1366, 768], [1920, 1080]]) {
    test(lang + ' desktop layout at ' + width + 'x' + height, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(home);
      await checkWidth(page);
      await expect(page.locator('.site-nav')).toBeVisible();
      await expect(page.locator('.menu-toggle')).toBeHidden();
      await expect(page.locator('.hero-actions .button')).toBeInViewport({ ratio: 1 });
      const brand = await page.locator('.brand').boundingBox();
      const nav = await page.locator('.site-nav').boundingBox();
      expect(brand.x + brand.width).toBeLessThanOrEqual(nav.x);
      expect(nav.x + nav.width).toBeLessThanOrEqual(width);
      const tops = await page.locator('.featured-study').evaluateAll(items => items.map(el => el.offsetTop));
      expect(tops).toHaveLength(5);
      expect(new Set(tops).size).toBe(1);
    });
  }
}
