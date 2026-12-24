// Run: npm install && npm test
const test = require("node:test");
const assert = require("node:assert/strict");
const ExcelJS = require("exceljs");
for (const f of ["zip", "csv", "xlsx", "read", "tables"]) require(`../src/lib/${f}.js`);
const { id, L, card, comment, checklist, board, shop } = require("./sample.js");
const W = globalThis.WBE;
const run = (b, o) => W.read(JSON.stringify(b), o);
const read = async (sheets, stats) => {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(Buffer.from(await (await W.xlsx(sheets, stats)).arrayBuffer()));
  return wb;
};
const column = (sheet, title) => sheet.columns.findIndex((c) => c.title === title);

test("reads a board, with nothing missing", () => {
  const t = W.tables(run(shop));
  assert.deepEqual(run(shop).warnings, []);
  assert.deepEqual(t.slice(0, 5).map((s) => s.rows.length), [5, 5, 4, 1, 3]);
  assert.match(t[5].rows.find((r) => r[0] === "Check against Trello")[1], /^Every comment/);
});

test("says how much Trello left out, and why", () => {
  const cards = [card(1, { badges: { comments: 1200 } }), card(2, { badges: { comments: 1, checkItems: 2, attachments: 1 } })];
  const full = run(board({ cards, actions: Array.from({ length: 1000 }, (_, i) => comment(i, 1)) }));
  assert.deepEqual(full.warnings, [
    "201 comments on 2 cards are missing from Trello's file. Trello puts only a board's last 1,000 actions in its file, so older comments are left out.",
    "2 checklist items on 1 card are missing from Trello's file.",
    "1 attachment on 1 card is missing from Trello's file.",
  ]);
  assert.deepEqual(run(board({ cards: [card(1, { badges: { comments: 1 } })] })).warnings, ["1 comment on 1 card is missing from Trello's file."]);
  const bare = card(1);
  delete bare.badges;
  assert.match(run(board({ cards: [bare] })).warnings[0], /1 card had no counts/);
});

test("says when custom field values can't be read", () => {
  const items = [{ idCustomField: "gone", value: { text: "lost" } }, { idCustomField: "l", idValue: "gone" }, { idCustomField: "l", idValue: "o" }, { idCustomField: "t", value: null }, { idCustomField: "c", value: { checked: "false" } }];
  const customFields = [{ id: "l", name: "Size", type: "list", options: [{ id: "o", value: { text: "L" } }] }, { id: "t", name: "Note", type: "text" }, { id: "c", name: "OK?", type: "checkbox" }];
  assert.deepEqual(run(board({ cards: [card(1, { customFieldItems: items })], customFields })).warnings, ["2 custom field values are left out, because Trello's file doesn't say what they mean."]);
  assert.deepEqual(run(board({ cards: [card(1, { customFieldItems: items.slice(2) })], customFields })).warnings, []);
});

test("warns that a very large file could be missing cards", () => {
  const cards = (n) => Array.from({ length: n }, (_, i) => card(i + 1));
  assert.deepEqual(run(board({ cards: cards(999) })).warnings, []);
  assert.match(run(board({ cards: cards(1000) })).warnings[0], /^This file has 1,000 cards\. We can't tell/);
  assert.match(W.tables(run(shop))[5].rows.find((r) => r[0] === "Check against Trello")[1], /can't tell if whole cards are missing\.$/);
});

test("keeps a card's location", () => {
  const cards = [card(1, { locationName: "Shop", address: "1 Sample Street", coordinates: { latitude: 0, longitude: -1.5 } }), card(2, { coordinates: "51.5,-0.1" }), card(3)];
  const [t] = W.tables(run(board({ cards })));
  assert.deepEqual(t.rows.map((r) => r[column(t, "Location")]), ["Shop\n1 Sample Street\n0, -1.5", "51.5,-0.1", null]);
});

test("refuses files that are not a board", () => {
  assert.throws(() => W.read("<html>"), /isn't a complete JSON file/);
  assert.throws(() => W.read(JSON.stringify(shop).slice(0, 500)), /isn't a complete JSON file/);
  for (const x of ["null", "[]", "{}", '{"cards":1,"lists":[]}']) assert.throws(() => W.read(x), /isn't a Trello board/);
  assert.equal(W.read("\ufeff" + JSON.stringify(shop)).cards.length, 5);
});

test("copes with parts Trello may leave out", () => {
  const { cards, lists } = board({ cards: [{ id: id(1), name: "x", idList: id(1), pos: 1 }] });
  assert.equal(W.tables(run({ cards, lists }))[0].rows.length, 1);
});

test("names people who have left the board", () => {
  const d = run(board({ cards: [card(1, { idMembers: ["mGone", "mNever"] })], actions: [{ type: "addMemberToCard", data: {}, member: { id: "mGone", fullName: "Gone Person" } }] }));
  assert.equal(W.tables(d)[0].rows[0][5], "Gone Person, Unknown member");
});

test("comments copied with a card are kept, and other cards' are not", () => {
  const d = run(board({ cards: [card(1, { badges: { comments: 1 } })], actions: [{ ...comment(1, 1, "copied"), type: "copyCommentCard" }, comment(2, 77), { type: "updateCard", data: { card: { id: id(1) } } }] }));
  assert.deepEqual(W.tables(d)[2].rows.map((r) => r[5]), ["copied"]);
});

test("the workbook opens and holds awkward text exactly", async () => {
  const nasty = ["=1+1", "-5", "007", "<b>&amp;\"'", "line1\r\nline2", "émoji 👩‍👩‍👧 עברית", "\u0001bell\u0000", "\ud800 lone", "_x0041_", "  spaces  ", "]]>", "+44 20"];
  const cards = nasty.map((name, i) => card(i + 1, { name }));
  cards.push(
    card(50, {
      idList: id(2), closed: true, due: "2026-07-01T12:00:00.000Z", dueComplete: true, desc: "d".repeat(16384),
      labels: [{ name: "", color: "red" }, { name: "Big", color: "x" }],
      idMembers: ["m9"],
      attachments: [{ name: "f.png", url: "https://trello.com/1/f?a=1&b=\"2\"", bytes: 12, date: "2026-01-01T00:00:00Z", isUpload: true }, { name: "bad", url: "javascript:alert(1)", isUpload: false }],
      badges: { comments: 3, checkItems: 2 },
      customFieldItems: [{ idCustomField: "n", value: { number: "3.50" } }, { idCustomField: "l", idValue: "o2" }, { idCustomField: "c", value: { checked: "true" } }, { idCustomField: "d", value: { date: "2026-03-29T01:30:00Z" } }],
    }),
  );
  const fields = [{ id: "n", name: "Cost", type: "number", pos: 1 }, { id: "l", name: "Size", type: "list", pos: 2, options: [{ id: "o2", value: { text: "L" } }] }, { id: "c", name: "OK?", type: "checkbox", pos: 3 }, { id: "d", name: "When", type: "date", pos: 4 }];
  const comments = [comment(1, 50, "x".repeat(16000)), comment(2, 50, "y".repeat(16000)), comment(3, 50, "z".repeat(16000))];
  const checklists = [checklist(2, 50, "Two", [["b", false, { pos: 2, idMember: "m1" }], ["a", true, { pos: 1, due: "2026-01-01T00:00:00Z" }]]), checklist(1, 50, "One", [])];
  const d = run(board({ lists: [L(2, "Old", true), L(1, "A"), L(3, "Empty")], cards, checklists, actions: comments, customFields: fields, members: [{ id: "m1", fullName: "Bo" }, { id: "m9", fullName: "Gone Person" }] }));
  assert.deepEqual(d.warnings, []);
  const sheets = W.tables(d);
  const stats = { cut: 0 };
  const wb = await read(sheets, stats);
  assert.deepEqual(wb.worksheets.map((s) => s.name), ["Cards", "Checklists", "Comments", "Attachments", "Lists", "About"]);
  const names = wb.getWorksheet("Cards").getColumn(2).values.slice(2);
  // Excel reads _x005F_ as a plain underscore. This test library does not, so do it here.
  const text = (v) => v.replace(/_x005F_/g, "_");
  assert.deepEqual(names.slice(0, 12).map(text), ["=1+1", "-5", "007", "<b>&amp;\"'", "line1\nline2", "émoji 👩‍👩‍👧 עברית", "bell", "\ufffd lone", "_x0041_", "  spaces  ", "]]>", "+44 20"]);
  assert.equal(stats.cut, 1);

  const c = sheets[0];
  const row = c.rows.find((r) => r[0] === 50);
  const get = (t) => row[column(c, t)];
  assert.equal(get("Status"), "Archived");
  assert.equal(get("Labels"), "red, Big");
  assert.equal(get("Members"), "Gone Person");
  assert.equal(get("Due done"), "Yes");
  assert.equal(get("Checklists"), "One\n\nTwo\n[x] a\n[ ] b");
  assert.equal(get("Field: Cost"), 3.5);
  assert.equal(get("Field: Size"), "L");
  assert.equal(get("Field: OK?"), "Yes");
  assert.equal(sheets[1].rows[1][7], "Bo");
  const links = wb.getWorksheet("Attachments").getColumn(5).values.slice(2);
  assert.equal(links[0].hyperlink, "https://trello.com/1/f?a=1&b=%222%22");
  assert.equal(links[1], "javascript:alert(1)");
  assert.deepEqual(sheets[4].rows, [[1, "A", "Open", 12], [2, "Old", "Archived", 1], [3, "Empty", "Open", 0]]);
});

test("archived cards can be left out", () => {
  const b = board({ lists: [L(1, "A"), L(2, "Old", true)], cards: [card(1), card(2, { closed: true, badges: { comments: 1 } }), card(3, { idList: id(2) })] });
  const open = run(b, { archived: false });
  assert.equal(open.cards.length, 1);
  assert.deepEqual(open.warnings, []);
  assert.deepEqual(W.tables(run(b))[0].rows.map((r) => r[3]), ["Open", "Archived", "In an archived list"]);
});

test("dates are stored as the local clock time, summer and winter", async () => {
  for (const iso of ["2026-01-15T12:00:00Z", "2026-07-15T23:30:00Z", "1999-12-31T23:59:00Z"]) {
    const d = new Date(iso);
    const wb = await read([{ name: "S", columns: [{ title: "D" }], rows: [[d]] }]);
    const got = wb.worksheets[0].getCell("A2").value; // exceljs reads the clock time as if it were UTC
    assert.equal(Math.round(got.getTime() / 1000), Math.round((d.getTime() - d.getTimezoneOffset() * 60000) / 1000));
  }
});

test("CSV quotes properly and disarms formulas", async () => {
  const rows = [["a,b", 'say "hi"', "x\ny", "=HYPERLINK(1)", "-5", "- item", "@me", " =1", null, 7]];
  const text = Buffer.from(await W.csv({ columns: rows[0].map((_, i) => ({ title: `c${i}` })), rows }).arrayBuffer()).toString("utf8");
  assert.equal(text, `\ufeffc0,c1,c2,c3,c4,c5,c6,c7,c8,c9\r\n"a,b","say ""hi""","x\ny",'=HYPERLINK(1),-5,'- item,'@me,"' =1",,7\r\n`.replace(`"' =1"`, `' =1`));
});

test("file names are safe on every system", () => {
  const n = new Date(2026, 0, 2);
  assert.equal(W.fileName("Tëst / board: 1", "xlsx", n), "Tëst board 1 2026-01-02.xlsx");
  assert.equal(W.fileName("../..", "csv", n), "Trello board 2026-01-02.csv");
  assert.equal(W.columnName(0) + W.columnName(25) + W.columnName(26) + W.columnName(701) + W.columnName(702), "AZAAZZAAA");
});
