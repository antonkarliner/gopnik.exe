// Run with Node 23+ and Chrome. Each run gets a private profile and local server.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { launch } from '../trailer/lib/cdp.mjs';
import { serve } from '../trailer/lib/server.mjs';

const browser = await launch({ width: 390, height: 844 });
const { send, evaluate } = browser;
const server = await serve(fileURLToPath(new URL('..', import.meta.url)));
const frame = () => evaluate('new Promise(resolve => requestAnimationFrame(() => resolve(true)))');
const focus = () => evaluate('document.activeElement.id');
const saved = () => evaluate('JSON.parse(localStorage["gopnik.state.v3"])');

async function checkViewport(width, height, mobile) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, mobile, deviceScaleFactor: 1 });
  await frame();
  const { bezel, screen, buttons, scroll } = await evaluate(`({
    bezel: document.querySelector('#bezel').getBoundingClientRect().toJSON(),
    screen: document.querySelector('#screen').getBoundingClientRect().toJSON(),
    buttons: [...document.querySelectorAll('#touchpad button')].map(b => b.getBoundingClientRect().toJSON()),
    scroll: window.scrollY
  })`);
  const size = `${width}×${height}`;
  assert.equal(scroll, 0, `Focus scrolled the page at ${size}`);
  assert.ok(Math.abs(bezel.width - bezel.height * 4 / 3) < 1, `Distorted bezel at ${size}`);
  for (const rect of [bezel, screen, ...(mobile ? buttons : [])]) {
    assert.ok(rect.width > 0 && rect.height > 0 && rect.left >= 0 && rect.top >= 0 &&
      rect.right <= width && rect.bottom <= height, `Outside ${size}: ${JSON.stringify(rect)}`);
  }
}

async function tap(selector) {
  const point = await evaluate(`(() => {
    const rect = document.querySelector('${selector}').getBoundingClientRect();
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  })()`);
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await frame();
}

async function press(key) {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key, text: key.length === 1 ? key : '' });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key });
}

try {
  await send('Network.enable');
  await send('Network.setBlockedURLs', { urls: ['*fonts.googleapis.com*', '*fonts.gstatic.com*'] });
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, mobile: true, deviceScaleFactor: 1 });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await browser.goto(`http://127.0.0.1:${server.port}/index.html`);
  await evaluate('__gopnik.states.boot.ticks = 999');
  await frame();
  assert.equal(await focus(), 'screen');
  await tap('#screen');
  assert.equal(await focus(), 'keyboard');
  await press('Unidentified');
  await frame();
  assert.equal(await evaluate('__gopnik.current'), 'title');

  await checkViewport(320, 568, true);
  await checkViewport(568, 320, true);
  await checkViewport(1024, 768, true);
  await checkViewport(844, 390, true);
  await tap('[data-key="Enter"]');
  assert.equal(await focus(), 'keyboard');
  assert.equal(await evaluate('__gopnik.current'), 'intro');
  await checkViewport(390, 844, true);
  for (let i = 0; i < 4; i++) await press('Enter');
  await frame();
  assert.equal(await evaluate('__gopnik.current'), 'difficulty');
  await tap('[data-key="2"]');

  // Native edits without keydown, including deletion of the game's default name.
  await evaluate("document.execCommand('insertLineBreak')");
  for (const _ of 'Раздолбай') await evaluate("document.execCommand('delete')");
  for (const text of ['Вв', 'Ва']) {
    await send('Input.imeSetComposition', { text, selectionStart: 2, selectionEnd: 2 });
  }
  await send('Input.insertText', { text: 'Вася' });
  await press('Enter');
  await frame();
  assert.equal((await saved()).nick, 'Вася');
  assert.equal((await saved()).klass, 'gopnik');

  // Reopen, then type with a keyboard that delivers both keydown and input.
  await evaluate('document.activeElement.blur()');
  await tap('#screen');
  for (const key of 'namx') await press(key);
  await press('Backspace');
  await press('e');
  await press('Enter');
  await send('Input.insertText', { text: 'Хитрый Лис' });
  await tap('[data-key="Enter"]');
  assert.equal((await saved()).nick, 'Хитрый Лис');
  assert.equal(await focus(), 'keyboard');

  // A mouse click should return to the original canvas keydown path.
  await send('Emulation.setTouchEmulationEnabled', { enabled: false });
  await send('Emulation.clearDeviceMetricsOverride');
  await evaluate("document.getElementById('screen').click()");
  assert.equal(await focus(), 'screen');
  await checkViewport(1239, 760, false);
  await checkViewport(1366, 640, false);
  await checkViewport(1440, 900, false);
  await press('Escape');
  await frame();
  assert.equal(await evaluate('__gopnik.current'), 'title');
  console.log('Mobile and desktop keyboard and viewport checks passed');
} finally {
  server.close();
  await browser.close();
}
