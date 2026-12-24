// Converts a made-up board with the packaged extension in a real browser. node test/browser.js chromium|firefox
// Run "npm run build" first. Set CHROME to Chromium's path.
const path = require("path"), fs = require("fs"), os = require("os"), crypto = require("crypto"), { execFileSync } = require("child_process");
const assert = require("node:assert/strict");
const ExcelJS = require("exceljs");
const { shop } = require("./sample.js");
const which = process.argv[2], ID = "board-export-converter@traqxsoftware.com";
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bec-")), down = path.join(tmp, "down");
fs.mkdirSync(down);
const put = (name, text) => (fs.writeFileSync(path.join(tmp, name), text), path.join(tmp, name));
const good = put("shop.json", JSON.stringify(shop)), bad = put("cut.json", JSON.stringify(shop).slice(0, 900));
const dist = path.resolve(__dirname, "../dist"), pack = path.join(dist, fs.readdirSync(dist).find((n) => n.endsWith(which === "firefox" ? "firefox.zip" : "chrome-edge.zip")));
async function until(what, fn, ms = 15000) {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 100))) { const v = await fn(); if (v) return v; }
  throw new Error("Timed out: " + what);
}

async function chromium() {
  const { chromium } = require("playwright-core");
  const ext = path.join(tmp, "ext");
  execFileSync("python3", ["-m", "zipfile", "-e", pack, ext]);
  const key = [...crypto.createHash("sha256").update(ext).digest("hex").slice(0, 32)].map((c) => String.fromCharCode(97 + parseInt(c, 16))).join("");
  const c = await chromium.launchPersistentContext(path.join(tmp, "profile"), { executablePath: process.env.CHROME, headless: false, acceptDownloads: true, args: ["--no-sandbox", `--disable-extensions-except=${ext}`, `--load-extension=${ext}`] });
  const outside = [];
  c.on("request", (r) => /^(chrome-extension|blob|data):/.test(r.url()) || outside.push(r.url()));
  const pop = await c.newPage();
  await pop.goto(`chrome-extension://${key}/popup.html`);
  const [p] = await Promise.all([c.waitForEvent("page"), pop.click("#open")]);
  await p.waitForLoadState();
  p.on("download", (d) => d.saveAs(path.join(down, d.suggestedFilename())));
  return { file: (f) => p.setInputFiles("#file", f), click: (s) => p.click(s), text: (s) => p.locator(s).textContent(), hidden: (s) => p.locator(s).isHidden(), outside, close: () => c.close() };
}

async function firefox() {
  const { Builder, By } = require("selenium-webdriver"), ff = require("selenium-webdriver/firefox");
  const uuid = crypto.randomUUID();
  const o = new ff.Options().addArguments("-headless");
  for (const [k, v] of Object.entries({ "extensions.webextensions.uuids": JSON.stringify({ [ID]: uuid }), "browser.download.folderList": 2, "browser.download.dir": down, "browser.download.always_ask_before_handling_new_types": false })) o.setPreference(k, v);
  const d = await new Builder().forBrowser("firefox").setFirefoxOptions(o).setFirefoxService(new ff.ServiceBuilder().addArguments("--allow-system-access")).build();
  const xpi = path.join(tmp, "x.xpi");
  fs.copyFileSync(pack, xpi);
  await d.installAddon(xpi, true);
  // Firefox does not let a test go straight to an extension's page, so open it in a tab the way Firefox itself would.
  const blank = await d.getWindowHandle();
  await d.setContext("chrome");
  await d.executeScript("gBrowser.selectedTab = gBrowser.addTrustedTab(arguments[0]);", `moz-extension://${uuid}/popup.html`);
  await d.setContext("content");
  const first = await until("instructions tab", async () => (await d.getAllWindowHandles()).find((h) => h !== blank));
  await d.switchTo().window(first);
  await until("instructions", () => d.findElements(By.css("#open")).then((x) => x.length));
  await d.findElement(By.css("#open")).click();
  const next = await until("converter tab", async () => (await d.getAllWindowHandles()).find((h) => h !== first && h !== blank));
  await d.switchTo().window(next);
  await until("converter", () => d.findElements(By.css("#file")).then((x) => x.length));
  const $ = (s) => d.findElement(By.css(s));
  return { file: (f) => $("#file").sendKeys(f), click: (s) => $(s).click(), text: (s) => d.executeScript("return document.querySelector(arguments[0]).textContent", s), hidden: (s) => d.executeScript("return document.querySelector(arguments[0]).hidden", s), outside: [], close: () => d.quit() };
}

(async () => {
  let b, code = 1;
  try {
    b = await { chromium, firefox }[which]();
    const go = async (file) => { await b.file(file); await b.click("#go"); await until("result", async () => !(await b.hidden("#result"))); return b.text("#headline"); };
    const saved = (ext) => until(ext, () => fs.readdirSync(down).find((n) => n.endsWith(ext) && fs.statSync(path.join(down, n)).size));
    assert.match(await go(good), /^Saved “Shop refit .*\.xlsx”$/);
    assert.equal(await b.text("#counts"), "5 cards, 5 checklist items, 4 comments, 1 attachment link");
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(path.join(down, await saved(".xlsx")));
    assert.deepEqual(wb.worksheets.map((s) => s.name), ["Cards", "Checklists", "Comments", "Attachments", "Lists", "About"]);
    assert.equal(wb.getWorksheet("Cards").getCell("B2").value, "Choose paint colours");
    assert.equal(wb.getWorksheet("Comments").rowCount, 5);
    console.log("ok   Excel file");
    await b.click("[name=archived]");
    await b.click("[value=csv]");
    assert.match(await go(good), /\.csv”$/);
    assert.match(await b.text("#counts"), /^4 cards/);
    const csv = fs.readFileSync(path.join(down, await saved(".csv")), "utf8");
    assert.ok(csv.includes("Order new shelving") && !csv.includes("Book the electrician"));
    console.log("ok   CSV file, without archived cards");
    assert.match(await go(bad), /isn't a complete JSON file/);
    console.log("ok   a damaged file is refused");
    assert.deepEqual(b.outside, []);
    if (which === "chromium") console.log("ok   no requests to any website");
    code = 0;
  } catch (e) {
    console.log("FAIL", which, e);
  }
  await b?.close();
  process.exit(code);
})();
