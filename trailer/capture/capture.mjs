// node trailer/capture/capture.mjs  → trailer/capture/takes.json
// Launches the real port (index.html) in Chrome with a virtual clock and seeded dice,
// types the commands of each take and stores the resulting 80x25 screens, key by key.
import { writeFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
import { launch } from '../lib/cdp.mjs'; import { serve } from '../lib/server.mjs'; import { SEEDED } from './rng.mjs';
const root = fileURLToPath(new URL('../..', import.meta.url));
const all = { pr: true, trn: true, mar: true, bmar: true, rep: true, girl: true, kl: true };
const base = { first_game: false, nick: 'Раздолбай', klass: 'gopnik', str: 4, dex: 3, vitality: 3, luck: 2, hp: 29, max_hp: 29, money: 40, pont: 9, found: all };
const TAKES = {
  class:  { fresh: true, keys: ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'Enter', 'Enter'] },
  fight:  { seed: 170764, save: { exp: 84, rep: 3, district_kills: 3, str: 5, dex: 6, vitality: 5, luck: 4, hp: 40, max_hp: 40, pont: 10, money: 35 }, type: ['w', 'v', ...Array(8).fill('k')] },
  vet:    { seed: 7, save: { hp: 6, money: 60 }, type: ['rep', 'h'] },
  girl:   { seed: 7, save: { klass: 'pacan', has_phone: true, hp: 9, money: 60, str: 3, dex: 3 }, type: ['girl'] },
  den:    { seed: 7, save: { money: 50, pont: 2 }, type: ['pr', 'p'] },
  club:   { seed: 1, save: { money: 80, dex: 5 }, type: ['kl', 't'] },
  gym:    { seed: 1, save: { money: 40 }, type: ['trn', '1', '1', '1'] },
  dealer: { seed: 1, save: { money: 160, district: 1, exp: 200, rep: 9 }, type: ['bmar'] },
  market: { seed: 1, save: { money: 60, district: 2, exp: 400, rep: 17, hp: 20 }, type: ['mar'] },
  boss:   { seed: 4, save: { exp: 160, rep: 5, district_kills: 5, str: 8, dex: 7, vitality: 6, luck: 5, hp: 48, max_hp: 48, money: 50, pont: 12, blessCooldown: 9 }, type: ['w', 'k'] },
  mirror: { seed: 1, save: { rep: 0, exp: 0, money: 20, pont: 0, found: {} }, type: ['s'] },
};
const srv = await serve(root); const out = { note: 'Real screens of the port, captured by capture.mjs', takes: {} }; const b = await launch({ width: 1000, height: 800 });
await b.send('Network.enable'); await b.send('Network.setBlockedURLs', { urls: ['*fonts.googleapis.com*', '*fonts.gstatic.com*'] });
let prev; const errors = []; b.on(d => { if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text); });
for (const [name, t] of Object.entries(TAKES)) {
  if (prev) await b.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: prev });
  const save = t.fresh ? null : JSON.stringify({ ...base, ...t.save });
  prev = (await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `(()=>{ localStorage.clear(); ${save ? `localStorage.setItem('gopnik.state.v3', ${JSON.stringify(save)});` : ''}
    let now=1e12; Date.now=()=>now; let cb=null; window.requestAnimationFrame=f=>{cb=f;return 1;}; window.__step=(n=1,ms=1000/60)=>{for(let i=0;i<n;i++){now+=ms;const f=cb;cb=null;f&&f(now);}}; window.__clock=v=>{now=v;}; const mk=${SEEDED}; window.__seed=s=>{Math.random=mk(s);};
    window.__snap=()=>{const c=__gopnik.buf.cells; const rows=[]; let at=''; for(let y=0;y<25;y++){let r='';for(let x=0;x<80;x++){const k=c[y*80+x]; r+=k.ch||' '; at+=(k.fg&15).toString(16)+(k.bg&15).toString(16);} rows.push(r);} return {rows,at};};
    window.__both=()=>{ const t0=1e12; const r={}; __clock(t0+260); __step(1,0); r.on=__snap(); __clock(t0+10); __step(1,0); r.off=__snap(); if(JSON.stringify(r.on)===JSON.stringify(r.off)) delete r.off; return r; }; })();` })).identifier;
  await b.goto(`http://127.0.0.1:${srv.port}/index.html?take=${name}`);
  await b.evaluate(`new Promise((r,j)=>{let n=0;const f=()=>window.__gopnik?r():++n>300?j(new Error('port did not start')):setTimeout(f,20);f();})`);
  const press = k => b.evaluate(`(__gopnik.input.push({key:${JSON.stringify(k)},code:''}), __step(1), __gopnik.current)`);
  const snaps = []; const snap = async l => snaps.push({ l, ...(await b.evaluate('__both()')) });
  await b.evaluate('__step(118)'); await snap('title');
  if (t.fresh) { await press('x'); for (let i = 1; i <= 4; i++) { await snap('intro' + i); await press('Enter'); } await snap('pick0'); let i = 0; for (const k of t.keys) { await press(k); await snap(['pick1', 'pick2', 'pick3', 'pickback', 'name', 'start'][i++]); } }
  else { const cur = await press('Enter'); if (cur !== 'play') throw new Error(name + ' is in ' + cur); await snap('idle'); await b.evaluate(`__seed(${t.seed})`); let i = 0; for (const cmd of t.type) { i++; let s = ''; for (const ch of cmd) { await press(ch); s += ch; await snap(`${i}:${s}`); } await press('Enter'); await snap(`${i}:!`); } }
  out.takes[name] = snaps; console.log(name, snaps.length, snaps.at(-1).on.rows.filter(r => r.trim()).slice(-3, -2).join('').trim().slice(0, 70));
}
await b.close(); srv.close(); writeFileSync(new URL('takes.json', import.meta.url), JSON.stringify(out)); if (errors.length) { console.error('page errors', errors); process.exitCode = 1; } process.exit();
