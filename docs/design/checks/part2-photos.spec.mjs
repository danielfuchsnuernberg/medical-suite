// Design rules part 2: photos of every screen before/after the TRIAL (test window only), measured the same way. Made-up DEMO data.
import { test, _electron as electron } from "/Users/danielfuchs/Documents/GitHub/medical-suite/node_modules/@playwright/test/index.mjs";
import path from "node:path"; import fs from "node:fs"; import os from "node:os";
import { signIn } from "/Users/danielfuchs/Documents/GitHub/medical-suite/tests/app/sign-in.mjs";

const REPO = "/Users/danielfuchs/Documents/GitHub/medical-suite";
const DESKTOP = path.join(REPO, "apps/desktop");
const OUT = process.env.P2_OUT; fs.mkdirSync(OUT, { recursive: true });
const TRIAL_CSS = fs.readFileSync(path.join(REPO, "docs/design/sizes-trial.css"), "utf8");
const CLEAN = { MD_TEST: "", MD_TRIAL: "", MD_APPDATA: "", MD_USER_DATA: "", MD_TEST_TRANSLATED: "" };
const SIZES = [[1470, 920], [1240, 820], [900, 720]];
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
test.setTimeout(1800000);

// runs in the page: switch the trial on (true) or off (false)
const trial = ([on, css]) => {
  const FS = [[12.5, "var(--fs-xs)"], [13.75, "var(--fs-sm)"], [14.75, "var(--fs-body)"], [17, "var(--fs-h2)"], [22, "var(--fs-h1)"], [999, "var(--fs-stat)"]];
  const SP = [0, 4, 8, 12, 16, 24, 32, 48];
  const near = (v) => { const a = Math.abs(v); if (a <= 2) return v; let best = SP[0]; for (const s of SP) if (Math.abs(a - s) < Math.abs(a - best) || (Math.abs(a - s) === Math.abs(a - best) && s < best)) best = s; return Math.sign(v) * best; };
  const SPACE = /^(padding|margin)(-(top|right|bottom|left|inline|block)(-(start|end))?)?$|^(row-|column-)?gap$/;
  if (!window.__p2) window.__p2 = { saved: [], changed: { size: 0, space: 0 } };
  const st = window.__p2;
  const host = [...document.styleSheets].reverse().find(sh => { try { return sh.cssRules && true; } catch { return false; } });
  if (!on) { for (const [style, prop, val, pri] of st.saved) style.setProperty(prop, val, pri); st.saved = []; for (let i = st.added || 0; i > 0; i--) host.deleteRule(host.cssRules.length - 1); st.added = 0; return st.changed; }
  st.changed = { size: 0, space: 0 };
  const walk = (rules) => { for (const r of rules) {
    if (r.cssRules && !r.style) { walk(r.cssRules); continue; }
    if (!r.style) continue;
    if (r.cssRules) walk(r.cssRules);
    for (let i = 0; i < r.style.length; i++) {
      const p = r.style[i]; const v = r.style.getPropertyValue(p); const pri = r.style.getPropertyPriority(p);
      if (p === "font-size") { const m = /^([\d.]+)px$/.exec(v.trim()); if (!m || +m[1] === 0) continue;
        const to = FS.find(([lim]) => +m[1] <= lim)[1]; st.saved.push([r.style, p, v, pri]); r.style.setProperty(p, to, pri); st.changed.size++; }
      else if (SPACE.test(p)) { if (!/-?[\d.]+px/.test(v)) continue;
        const to = v.replace(/(-?[\d.]+)px/g, (_, n) => `${near(+n)}px`); if (to === v) continue;
        st.saved.push([r.style, p, v, pri]); r.style.setProperty(p, to, pri); st.changed.space++; }
    }
  } };
  for (const sh of document.styleSheets) { try { walk(sh.cssRules); } catch { /* other origin */ } }
  // the program does not allow a new <style> block (its security rules), so the trial rules go into its own stylesheet
  st.added = 0; for (const rule of css.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").map(x => x.trim()).filter(Boolean)) { host.insertRule(rule, host.cssRules.length); st.added++; }
  return st.changed;
};

// runs in the page: what part 2 measures on the screen shown now
const measure = () => {
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && r.bottom > 0 && r.top < innerHeight; };
  const sizes = {}; let under12 = 0;
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { if (!n.nodeValue.trim()) continue; const el = n.parentElement; if (!vis(el)) continue;
    const fs = Math.round(parseFloat(getComputedStyle(el).fontSize) * 10) / 10; sizes[fs] = (sizes[fs] || 0) + 1; if (fs < 12) under12++; }
  const SP = new Set([0, 4, 8, 12, 16, 24, 32, 48]); let offgrid = 0;
  for (const el of document.querySelectorAll("body *")) { if (!vis(el)) continue; const cs = getComputedStyle(el);
    for (const p of ["paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "marginTop", "marginRight", "marginBottom", "marginLeft", "rowGap", "columnGap"]) {
      const v = Math.abs(Math.round(parseFloat(cs[p]) || 0)); if (v <= 2 || SP.has(v)) continue;
      if (p.startsWith("margin")) { const prop = p.replace(/[A-Z]/g, c => "-" + c.toLowerCase()); const was = el.style.getPropertyValue(prop), pri = el.style.getPropertyPriority(prop);
        el.style.setProperty(prop, "auto", "important"); const same = Math.abs(Math.round(parseFloat(getComputedStyle(el)[p]) || 0)) === v; el.style.removeProperty(prop); if (was) el.style.setProperty(prop, was, pri);
        if (same) continue; }                                                  // "auto": pushes to the edge, not spacing
      offgrid++; } }
  const heights = {}; for (const b of document.querySelectorAll(".btn")) if (vis(b)) { const h = Math.round(b.getBoundingClientRect().height); heights[h] = (heights[h] || 0) + 1; }
  const small = [];
  for (const el of document.querySelectorAll("button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=tab]")) {
    if (!vis(el) || el.closest("p, .muted, .small") && el.tagName === "A") continue;
    if (el.closest("tr.click") && el.matches(".rowlink, .linkish")) continue;          // R7.3: the whole row is the target
    if (el.matches(".reclink") && el.closest(".what")) continue;                       // R6.2: a link inside a sentence
    const lab = el.closest("label"); let r = (lab || el).getBoundingClientRect(); let h = r.height, wd = r.width;
    if (!lab && /checkbox|radio/.test(el.type)) { const cs = getComputedStyle(el); h += parseFloat(cs.marginTop) + parseFloat(cs.marginBottom); wd += parseFloat(cs.marginLeft) + parseFloat(cs.marginRight); }
    if (h < 23.5 || wd < 23.5) small.push(`${(el.innerText || el.getAttribute("aria-label") || el.placeholder || el.type || el.tagName).trim().slice(0, 40)} (${Math.round(wd)}×${Math.round(h)})`);
  }
  const LABELS = "th, .badge, .btn, .nav button, .logo .name, .topbar h1, .att, .appcard-name, .appcard-desc, .stat, td.c-num, td.c-date, .part, .tab, [role=tab], .sync";
  const breaks = []; const w2 = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = w2.nextNode(); n; n = w2.nextNode()) { const t = n.nodeValue.replace(/\s+/g, " ").trim(); if (t.length < 2 || t.length > 70) continue;
    const el = n.parentElement; if (!el.closest(LABELS) || el.closest(".rowlink, .linkish, textarea, input, select, .dialog")) continue;
    const cs = getComputedStyle(el); if (cs.visibility === "hidden" || cs.display === "none") continue;
    const r = document.createRange(); r.selectNodeContents(n); const tops = new Set([...r.getClientRects()].filter(x => x.width > 1 && x.height > 1).map(x => Math.round(x.top / 3)));
    if (tops.size > 1) breaks.push(t + " — in " + el.tagName.toLowerCase() + "." + [...el.classList].join(".") + " < " + el.parentElement.className); }
  const sideways = document.scrollingElement.scrollWidth > innerWidth + 1;
  const h1 = document.querySelector(".topbar h1"); const cut = !!(h1 && h1.scrollWidth > h1.clientWidth + 1);
  const odd = [...document.querySelectorAll("body *")].filter(el => vis(el) && [12,13,14,15,19,26].indexOf(Math.round(parseFloat(getComputedStyle(el).fontSize)*10)/10) < 0 && [...el.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim())).map(el => el.tagName.toLowerCase() + "." + [...el.classList].join(".") + " " + getComputedStyle(el).fontSize + " “" + el.innerText.trim().slice(0, 30) + "”");
  return { sizes, under12, offgrid, heights, small, breaks, sideways, cut, odd };
};

test("part 2 photos: every screen before and after the trial", async () => {
  const app = await electron.launch({ args: [DESKTOP, "-ApplePersistenceIgnoreState", "YES"], env: { ...process.env, TZ: "Pacific/Port_Moresby", ...CLEAN, MD_TEST: "1", MD_USER_DATA: fs.mkdtempSync(path.join(os.tmpdir(), "md-p2-")) } });
  const page = await app.firstWindow(); await page.waitForSelector('[data-testid="signin"]');
  const size = async (w, h) => { await app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setContentSize(w, h), [w, h]); await page.waitForTimeout(250); };
  const rows = [];
  const shoot = async (name) => {
    const row = { screen: name, before: {}, after: {} };
    for (const [w, h] of SIZES) {
      await size(w, h);
      await page.evaluate(trial, [false]); await page.waitForTimeout(120);
      row.before[w] = await page.evaluate(measure); if (w === 1240) await page.screenshot({ path: path.join(OUT, `${name}--before.png`) });
      row.changed = await page.evaluate(trial, [true, TRIAL_CSS]); await page.waitForTimeout(120);
      row.after[w] = await page.evaluate(measure); if (w === 1240) await page.screenshot({ path: path.join(OUT, `${name}--after.png`) });
      await page.evaluate(trial, [false]);
    }
    rows.push(row); fs.writeFileSync(path.join(OUT, "measure.json"), JSON.stringify(rows, null, 1));
  };
  await size(1240, 820); await shoot("sign-in");
  for (const who of ["Cara Demo", "Anna Example", "Dr Ben Sample"]) {
    if (who !== "Cara Demo") await page.locator(".topbar").getByRole("button", { name: "Sign out" }).click();
    await signIn(page, who); await page.waitForSelector(".shell");
    for (const id of await page.$$eval(".side [data-view]", els => els.map(e => e.getAttribute("data-view")))) {
      await size(1470, 920); await page.click(`.side [data-view="${id}"]`); await page.waitForTimeout(250); await shoot(`${who.split(" ").pop()}-${id}`);
    }
    await size(1470, 920); await page.click('.side [data-view="where"]'); await page.getByTestId("lines").locator(".rowlink").first().click(); await page.waitForTimeout(250); await shoot(`${who.split(" ").pop()}-item-page`);
  }
  await Promise.race([app.close().catch(() => {}), sleep(8000)]);
});
