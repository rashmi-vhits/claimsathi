// Drives the real pages in Chrome. Needs ./serve.sh running. Usage: node tests/browser.mjs <folder for screenshots>
import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
const shots = process.argv[2], profile = await mkdtemp(path.join(os.tmpdir(), "cs-"));
const chrome = spawn("google-chrome", ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--window-size=1280,900", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const ws = new WebSocket(await new Promise((ok) => { let b = ""; chrome.stderr.on("data", (d) => { b += d; const m = b.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); }));
await new Promise((ok) => { ws.onopen = ok; });
let id = 0; const wait = new Map(), errors = [], urls = [];
ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) { const p = wait.get(m.id); wait.delete(m.id); m.error ? p.no(new Error(m.error.message)) : p.ok(m.result); }
  if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method === "Network.requestWillBeSent") urls.push(m.params.request.url); };
let sessionId; const send = (method, params = {}) => new Promise((ok, no) => { wait.set(++id, { ok, no }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
const js = async (expression) => { const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
const until = async (e) => { for (let i = 0; i < 80; i++) { if (await js(e)) return; await new Promise((r) => setTimeout(r, 150)); } throw new Error(`Timed out: ${e} | status: ${await js("document.getElementById('status')?.textContent")}`); };
const shot = async (name) => { const r = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y: 0, width: await js("innerWidth"), height: await js("document.documentElement.scrollHeight"), scale: 1 } }); await writeFile(path.join(shots, `${name}.png`), Buffer.from(r.data, "base64")); };
const open = async (url) => { await send("Page.navigate", { url }); await until("document.readyState==='complete' && !document.querySelector('#assistant-status')?.textContent.startsWith('Connecting')"); };
try {
  const { targetId } = await send("Target.createTarget", { url: "about:blank" }); sessionId = (await send("Target.attachToTarget", { targetId, flatten: true })).sessionId;
  for (const d of ["Page", "Runtime", "Network"]) await send(`${d}.enable`);
  await open("http://127.0.0.1:8080/"); console.log("assistant:", await js("document.querySelector('#assistant-status').textContent")); await shot("home");
  const others = () => urls.filter((u) => /:8081|:8083/.test(u));
  for (const [sample, verdict] of [["NB-1001", "strong"], ["NB-1002", "weak"], ["NB-1003", "needs_information"]]) {
    await js(`document.querySelector('[data-sample="${sample}"]').click()`);
    if (sample === "NB-1001") {
      await js("document.getElementById('start').click()"); await until("document.getElementById('consent').open"); assert.equal(others().length, 0, "contacted before consent");
      await js("document.querySelector('#consent [value=decline]').click()"); await until("document.getElementById('status').textContent.includes('chose not')"); assert.equal(others().length, 0, "contacted after declining");
    }
    await js("document.getElementById('start').click()"); await until("document.getElementById('consent').open"); assert.equal(await js("document.activeElement.id"), "consent-title"); if (sample === "NB-1001") await shot("consent");
    await js("document.querySelector('#consent [value=allow]').click()"); await until("!document.getElementById('hearing-panel').hidden");
    assert.equal(await js("document.getElementById('verdict').dataset.verdict"), verdict); await js("document.getElementById('write').click()"); assert.ok(await js("document.getElementById('complaint').value.length>300")); await shot(sample); console.log(sample, verdict, "ok");
  }
  await js("document.getElementById('lang').click()"); await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }); await shot("hindi-phone");
  assert.ok(await js("document.documentElement.scrollWidth<=390"), "page scrolls sideways on a phone");
  await send("Emulation.clearDeviceMetricsOverride"); await open("http://[::1]:8083/"); await shot("rules"); await open("http://localhost:8081/"); await shot("insurer");
  assert.deepEqual(errors, []); console.log("browser: all ok");
} catch (e) { console.error("FAILED", e.message, errors); process.exitCode = 1; }
finally { ws.close(); chrome.kill(); await new Promise((r) => chrome.once("exit", r)); await rm(profile, { recursive: true, force: true, maxRetries: 5 }); }
