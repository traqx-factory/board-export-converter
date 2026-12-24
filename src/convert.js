const W = globalThis.WBE;
const $ = (id) => document.getElementById(id);
const form = $("form");
let file = null;

function choose(f) {
  file = f || null;
  $("go").disabled = !file;
  $("result").hidden = true;
  $("drop").querySelector("small").textContent = file ? file.name : "Choose it, or drop it here";
}
$("file").addEventListener("change", (e) => choose(e.target.files[0]));
addEventListener("dragover", (e) => e.preventDefault());
addEventListener("drop", (e) => {
  e.preventDefault();
  if (!$("go").dataset.busy && e.dataTransfer.files[0]) {
    $("file").value = "";
    choose(e.dataTransfer.files[0]);
  }
});

function save(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

function show(headline, counts = "", warnings = []) {
  $("headline").textContent = headline;
  $("counts").textContent = counts;
  $("warnings").replaceChildren(...warnings.map((w) => Object.assign(document.createElement("li"), { textContent: w })));
  $("result").hidden = false;
}

async function convert(source, format, archived) {
  let text;
  try {
    text = await source.text();
  } catch {
    throw new Error("Your browser could not read this file. If it has moved or changed, choose it again.");
  }
  const data = W.read(text, { archived });
  const sheets = W.tables(data);
  const stats = { cut: 0 };
  const blob = format === "csv" ? W.csv(sheets[0]) : await W.xlsx(sheets, stats);
  const warnings = [...data.warnings];
  if (stats.cut) warnings.push(`${W.plural(stats.cut, "cell")} had more text than Excel allows and ${stats.cut === 1 ? "was" : "were"} cut.`);
  if (format === "csv" && sheets[0].rows.some((r) => r.some((v) => typeof v === "string" && v.length > 32767))) warnings.push("Some cells are longer than Excel can show. Choose Excel to get one comment on each row.");
  const name = W.fileName(data.board.name, format);
  save(blob, name);
  const [cards, items, comments, files] = sheets.map((s) => s.rows.length);
  show(`Saved “${name}”`, [W.plural(cards, "card"), W.plural(items, "checklist item"), W.plural(comments, "comment"), W.plural(files, "attachment link")].join(", "), warnings);
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const go = $("go");
  if (!file || go.dataset.busy) return;
  const { format, archived } = form.elements;
  go.dataset.busy = "yes";
  go.disabled = true;
  go.textContent = "Converting…";
  $("result").hidden = true;
  await new Promise((ok) => setTimeout(ok, 50)); // let the button change before the work starts
  try {
    await convert(file, format.value, archived.checked);
  } catch (err) {
    show(err?.message || String(err));
  }
  delete go.dataset.busy;
  go.textContent = "Convert";
  go.disabled = !file;
});
