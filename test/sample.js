// A made-up board in the shape of Trello's JSON export.
const id = (n) => (0x65000000 + n).toString(16) + "0000000000000000";
const L = (n, name, closed = false) => ({ id: id(n), name, closed, pos: n });
const card = (n, o = {}) => ({
  id: id(n), idShort: n, name: `Card ${n}`, desc: "", closed: false, idList: id(1), pos: n, shortUrl: `https://trello.com/c/${n}`, labels: [], idMembers: [], attachments: [], customFieldItems: [], dateLastActivity: "2026-01-02T03:04:05.000Z",
  ...o,
  badges: { comments: 0, checkItems: 0, attachments: (o.attachments || []).length, ...o.badges },
});
const comment = (n, c, text = `Comment ${n}`, by = "A") => ({ id: id(100000 + n), type: "commentCard", date: new Date(1.767e12 + n * 3600000).toISOString(), data: { text, card: { id: id(c) } }, memberCreator: { id: `m${by}`, fullName: `Sample Person ${by}` } });
const checklist = (n, c, name, items) => ({ id: id(200000 + n), idCard: id(c), name, pos: n, checkItems: items.map(([name, state, o], i) => ({ name, state: state ? "complete" : "incomplete", pos: i, ...o })) });
const board = (o) => ({ id: id(999), name: "Tëst / board: 1", url: "https://trello.com/b/x", lists: [L(1, "A")], cards: [], checklists: [], actions: [], members: [], customFields: [], ...o });

const link = (name) => ({ name, url: `https://example.com/${name.toLowerCase().replace(/ /g, "-")}`, isUpload: false, date: "2026-12-01T09:00:00Z" });
const shop = board({
  name: "Shop refit",
  lists: [L(1, "To do"), L(2, "Doing"), L(3, "Done")],
  members: [{ id: "mA", fullName: "Sample Person A" }, { id: "mB", fullName: "Sample Person B" }],
  cards: [
    card(1, { name: "Choose paint colours", labels: [{ name: "Design" }], idMembers: ["mA"], due: "2027-01-15T17:00:00Z", badges: { comments: 2, checkItems: 2 }, attachments: [link("Colour chart")] }),
    card(2, { name: "Order new shelving", labels: [{ name: "Buying" }], idMembers: ["mB"], due: "2027-01-20T12:00:00Z", badges: { comments: 1, checkItems: 3 } }),
    card(3, { name: "Fix the front door", idList: id(2), labels: [{ name: "Repairs" }], idMembers: ["mB"], due: "2027-01-08T09:00:00Z" }),
    card(4, { name: "Update opening hours", idList: id(2), labels: [{ name: "Website" }], idMembers: ["mA"], due: "2027-01-05T10:00:00Z", badges: { comments: 1 } }),
    card(5, { name: "Book the electrician", idList: id(3), closed: true, labels: [{ name: "Repairs" }], idMembers: ["mA"], due: "2026-12-18T10:00:00Z", dueComplete: true }),
  ],
  checklists: [checklist(1, 1, "Samples", [["Order samples", true], ["Paint a test patch", false]]), checklist(2, 2, "Measure", [["Back wall", true], ["Window bay", false], ["Stock room", false]])],
  actions: [comment(1, 1, "The blue looks best in daylight."), comment(2, 1, "Agreed. Ordering two tins.", "B"), comment(3, 2, "Supplier says ten days."), comment(4, 4, "Sunday hours still to confirm.", "B")],
});
module.exports = { id, L, card, comment, checklist, board, shop };
