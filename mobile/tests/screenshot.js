#!/usr/bin/env node
/* Headless preview of the Kompass for Android UI at phone size (390x844 CSS px, 3x — an iPhone 12 / Pixel-class screen).
 *   NODE_PATH=<dir with puppeteer-core> node mobile/tests/screenshot.js <url of www/index.html> <outDir> [width height]
 * Uses the shim's web fallback (no Android bridge): localStorage data, iframe pages. Fails on boot errors. */
'use strict';
const puppeteer = require('puppeteer-core');
const path = require('path');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
(async () => {
  const url = process.argv[2] || 'http://127.0.0.1:18978/www/index.html';
  const out = process.argv[3] || '/tmp/kmw/shots';
  const W = +(process.argv[4] || 390), H = +(process.argv[5] || 844);
  require('fs').mkdirSync(out, { recursive: true });
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/google/chrome/chrome', headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-extensions', '--hide-scrollbars'] });
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' && !/favicon|ERR_|Failed to load resource|Content Security Policy|X-Frame-Options|frame-ancestors|video\(\): only https/.test(t)) { console.log('[console] ' + t); errors.push(t); } });
  page.on('pageerror', (e) => { console.log('[pageerror] ' + e.message); errors.push(e.message); });
  await page.goto(url, { waitUntil: 'networkidle0' });
  await sleep(2500);
  const boot = await page.$eval('#boot-error', (e) => e.hidden ? '' : e.textContent);
  if (boot) errors.push('boot: ' + boot);
  const shot = async (n) => { await page.screenshot({ path: path.join(out, n + '.png') }); console.log('shot ' + n); };
  await shot('01-home');
  // bottom bar present
  if (!(await page.$('.mbar'))) errors.push('no bottom bar');
  // menu sheet
  await page.tap('.mb-menu'); await sleep(500);
  if (!(await page.$('.ks-popup.quick-menu'))) errors.push('menu did not open');
  await shot('02-menu');
  await page.keyboard.press('Escape'); await page.evaluate(() => document.querySelectorAll('.ks-popup').forEach(p => p.remove())); await sleep(200);
  // new tab via the tab sheet
  await page.tap('.mb-tabs'); await sleep(500);
  if (!(await page.$('.ks-popup.m-sheet'))) errors.push('tab sheet did not open');
  await shot('03-tabs');
  await page.tap('.m-newtab'); await sleep(900);
  const n = await page.$eval('.mb-tabs', (e) => e.textContent.trim());
  if (n !== '2') errors.push('tab count after new tab = ' + n);
  await page.tap('.mb-tabs'); await sleep(400); await shot('04-tabs2');
  await page.evaluate(() => document.querySelectorAll('.ks-popup').forEach(p => p.remove()));
  // store
  await page.evaluate(() => window.__kvr.emit('open-tab', JSON.stringify('kompass://store'))); await sleep(2500); await shot('05-store');
  // settings
  await page.evaluate(() => window.__kvr.emit('open-tab', JSON.stringify('kompass://settings'))); await sleep(1200); await shot('06-settings');
  // learn
  await page.evaluate(() => window.__kvr.emit('open-tab', JSON.stringify('kompass://learn'))); await sleep(1200); await shot('07-learn');
  // apps drawer
  await page.tap('.mb-menu'); await sleep(400);
  if (!(await page.$('.ks-popup.quick-menu'))) { console.log('menu: second tap'); await page.tap('.mb-menu'); await sleep(400); }
  const apps = await page.$$eval('.qm-btn', (bs) => bs.findIndex(b => b.textContent.includes('Apps')));
  if (apps < 0) errors.push('no Apps entry (' + (await page.$$eval('.qm-btn', (bs) => bs.map(b => b.textContent).join('|'))) + ')'); else { const bs = await page.$$('.qm-btn'); await bs[apps].tap(); await sleep(600); }
  if (!(await page.$('.sidebar:not([hidden])'))) errors.push('drawer did not open');
  await shot('08-drawer');
  await page.tap('.m-scrim').catch(() => {}); await page.mouse.click(W - 20, H / 2); await sleep(400);
  // editor
  await page.evaluate(() => window.__kvr.emit('key', JSON.stringify('ctrl+shift+k'))); await sleep(900); await shot('09-editor');
  await browser.close();
  if (errors.length) { console.error('ERRORS:\n' + errors.join('\n')); process.exit(1); }
  console.log('OK');
})().catch((e) => { console.error(e); process.exit(1); });
