// Draws the shop pictures from the real pages and made-up data. Set CHROME to Chromium's path.
const path = require("path"), fs = require("fs");
const { chromium } = require("playwright-core");
for (const f of ["zip", "csv", "xlsx", "read", "tables"]) require(`../src/lib/${f}.js`);
const { shop } = require("../test/sample.js");
const root = path.resolve(__dirname, ".."), out = (n) => path.join(root, "pictures", n);
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
const show = (v) => (v instanceof Date ? WBE.localTime(v) : v);
const sheets = WBE.tables(WBE.read(JSON.stringify(shop)));
const table = (n, cols) => {
  const s = sheets[n];
  return `<div class="sheet"><table><tr><th></th>${cols.map((_, i) => `<th>${WBE.columnName(i)}</th>`).join("")}</tr>${[s.columns.map((c) => c.title), ...s.rows].map((r, i) => `<tr class="${i ? "" : "h"}"><th>${i + 1}</th>${cols.map((c) => `<td>${esc(show(r[c]))}</td>`).join("")}</tr>`).join("")}</table><div class="tabs">${sheets.map((x, i) => `<span class="${i === n ? "on" : ""}">${x.name}</span>`).join("")}</div></div>`;
};
const css = `*{box-sizing:border-box}body{margin:0;background:#0d6b57;color:#fff;font-family:"Liberation Sans",Arial,sans-serif}.shot{width:1280px;height:800px;padding:52px 64px;position:relative}h1{font-size:46px;margin:0 0 8px}p{font-size:23px;margin:0;color:#d5ebe5}.sheet{margin-top:44px;background:#fff;color:#222;border-radius:12px;overflow:hidden;box-shadow:0 14px 36px #0006;width:max-content;max-width:1152px}table{border-collapse:collapse;font-size:16px}td,th{border:1px solid #d9dedc;padding:8px 10px;text-align:left;white-space:nowrap;height:35px;color:#222}th{background:#f1f3f2;color:#667;font-weight:400;text-align:center;font-size:14px}.h td{font-weight:700;background:#e3eeea}.tabs{background:#f1f3f2;display:flex;font-size:15px}.tabs span{padding:12px 18px;border-right:1px solid #d9dedc}.on{background:#fff;color:#0d6b57;font-weight:700}small{position:absolute;left:64px;bottom:26px;font-size:16px;color:#c3ded7}.app{position:absolute;border-radius:12px;box-shadow:0 14px 36px #0008}`;
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, args: ["--no-sandbox", "--allow-file-access-from-files"] });
  const c = await b.newContext({ viewport: { width: 592, height: 760 }, deviceScaleFactor: 1 });
  const p = await c.newPage();
  await p.goto("file://" + path.join(root, "src/convert.html"));
  await p.setInputFiles("#file", { name: "Shop refit.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(shop)) });
  await p.click("#go");
  await p.waitForSelector("#result:not([hidden])");
  const app = (await p.screenshot()).toString("base64");
  const q = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  const shot = async (name, html) => { await q.setContent(`<style>${css}</style>${html}`); await q.waitForTimeout(200); await q.screenshot({ path: out(name) }); };
  const note = "<small>Sample data. Not connected to Trello or Atlassian.</small>";
  await shot("screenshot-1.png", `<div class="shot"><h1>Your Trello export, in Excel</h1><p>Cards, checklists, comments and attachment links, each on its own sheet.</p>${table(0, [0, 1, 2, 3, 4, 5, 7, 10, 11])}${note}</div>`);
  await shot("screenshot-2.png", `<div class="shot"><h1 style="width:480px">Choose the file.<br>Press Convert.</h1><p style="width:460px">Export your board as JSON from Trello's own menu, then turn it into Excel or CSV here.<br><br>It all happens on your computer. Nothing is uploaded.</p><img class="app" style="right:64px;top:20px" src="data:image/png;base64,${app}">${note}</div>`);
  await shot("screenshot-3.png", `<div class="shot"><h1>One comment on each row</h1><p>With the card, the date and who wrote it, ready to sort and filter.</p>${table(2, [0, 1, 2, 3, 4, 5])}${note}</div>`);
  const icon = fs.readFileSync(path.join(root, "src/icons/icon.svg")).toString("base64");
  await q.setViewportSize({ width: 440, height: 280 });
  await shot("promo-440x280.png", `<div style="width:440px;height:280px;display:flex;align-items:center;gap:20px;padding:25px"><img width="118" style="border-radius:26px;border:3px solid #5c9d8f" src="data:image/svg+xml;base64,${icon}"><div><b style="font-size:29px;line-height:1.15">Board Export Converter</b><p style="font-size:16px;margin-top:10px">Trello's JSON file to Excel or CSV</p></div></div>`);
  await b.close();
})();
