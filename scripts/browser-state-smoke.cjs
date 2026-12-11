const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const files = new Set(['index.html', 'style.css', 'core.js', 'marble-browser.js', 'race-items.js', 'side-scroll.js', 'app.js']);
const server = http.createServer((req, res) => {
  let name = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html';
  if (!files.has(name)) { res.writeHead(404).end(); return; }
  const type = name.endsWith('.html') ? 'text/html; charset=utf-8' : name.endsWith('.css') ? 'text/css' : 'text/javascript';
  res.writeHead(200, {'Content-Type':type}).end(fs.readFileSync(path.join(__dirname,'..',name)));
});
(async () => {
  let browser;
  try {
    await new Promise((ok, fail) => server.once('error', fail).listen(0, '127.0.0.1', ok));
    browser = await chromium.launch({headless:true, ...(process.env.BROWSER_CHANNEL ? {channel:process.env.BROWSER_CHANNEL} : {})});
    const page = await browser.newPage({reducedMotion:'reduce', viewport:{width:390,height:844}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const base = 'http://127.0.0.1:'+server.address().port+'/';
    const list = ['\uBC15\uADDC\uD55C','\uAE40\uCCA0\uC218','\uC724\uAD81\uAE08'];
    await page.goto(base+'?opt='+encodeURIComponent(list.join('_')));
    assert.equal(await page.locator('#names').inputValue(),list.join('\n'));
    assert.equal(await page.locator('.winner').count(),0);
    await page.locator('#start').click();
    const winner=await page.locator('.winner').innerText();
    assert.ok(list.includes(winner));
    assert.equal(await page.locator('#history-list li').count(),1);
    await page.goto(base);
    assert.equal(await page.locator('#names').inputValue(),list.join('\n'));
    assert.equal(await page.locator('#history-list strong').innerText(),winner);
    await page.goto(base+'?opt=Alpha_Beta');
    assert.equal(await page.locator('#names').inputValue(),'Alpha\nBeta');
    assert.equal(await page.locator('#history-list li').count(),1);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.deepEqual(errors,[]);
    console.log('PASS: Korean GET prefill, no automatic draw, draw and history, revisiting, history preservation, narrow viewport.');
  } finally { if (browser) await browser.close(); server.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});