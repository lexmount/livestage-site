import { test, expect } from '@playwright/test';
import { rolloutTests } from '../../web/shared/release/recovery.test.mjs';

const entryPath = lang => (lang === 'zh' ? '/zh' : '/') + '?benchmark=miniwob';
async function ready(page) {
  await expect(page.locator('.detailed-results').first()).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', test.info().project.metadata.language);
}

test.beforeEach(async ({page}, info) => {
  await page.addInitScript(lang => localStorage.setItem('livestage-language', lang), info.project.metadata.language);
  await page.route(/^https:\/\/(?:cloud|gateway)\.umami\.is\//, route => route.abort());
});

test('an early connection reset preserves the selected benchmark', async ({page}, info) => {
  const path = entryPath(info.project.metadata.language);
  const html = await (await page.request.get(path)).text();
  const entry = html.match(/<script src="([^"]+.js)"/)[1];
  const documents = [];
  page.on('request', r => { if (r.isNavigationRequest()) documents.push(r.url()); });
  await page.route('**/_next/static/chunks/*.css', async route => {
    await new Promise(resolve => setTimeout(resolve, 600));
    await route.continue();
  }, {times:1});
  await page.route('**' + entry, route => route.abort('connectionreset'), {times:1});
  await page.goto(path, {waitUntil:'commit'});
  await ready(page);
  expect(documents).toEqual(Array(2).fill(new URL(path, page.url()).href));
  expect(new URL(page.url()).searchParams.get('benchmark')).toBe('miniwob');
});

test('a persistent outage stops after one reload of the same build', async ({page}, info) => {
  const documents = [];
  page.on('request', r => { if (r.isNavigationRequest()) documents.push(new URL(r.url()).pathname); });
  await page.route('**/_next/static/chunks/*.js', route => route.abort('connectionreset'));
  await page.goto('/', {waitUntil:'commit'});
  const expected = info.project.metadata.language === 'zh' ? ['/', '/zh', '/zh'] : ['/', '/'];
  await expect.poll(() => documents).toEqual(expected);
  await page.waitForLoadState('load');
  expect(documents).toEqual(expected);
});

rolloutTests(test, expect, entryPath, ready);
