// Reads the file that Trello's own "Export as JSON" menu item saves. Nothing here uses the network.
(() => {
  const W = (globalThis.WBE ??= {});
  const HISTORY = 1000; // Trello puts at most this many actions in the file
  W.plural = (n, word) => `${n.toLocaleString("en-GB")} ${word}${n === 1 ? "" : "s"}`;
  const list = (x) => (Array.isArray(x) ? x.filter((y) => y && typeof y === "object") : []);

  W.read = (text, { archived = true } = {}) => {
    let board;
    try {
      board = JSON.parse(text.replace(/^\ufeff/, ""));
    } catch {
      throw new Error("This isn't a complete JSON file. In Trello, choose Export as JSON, save the whole page, and try that file.");
    }
    if (!board || !Array.isArray(board.cards) || !Array.isArray(board.lists)) throw new Error("This JSON file isn't a Trello board. Export the board from its own menu in Trello, then try that file.");

    const lists = list(board.lists);
    const closed = new Set(lists.filter((l) => l.closed).map((l) => l.id));
    const cards = list(board.cards)
      .filter((c) => archived || (!c.closed && !closed.has(c.idList)))
      .map((c) => ({ ...c, checklists: [] }));
    const byId = new Map(cards.map((c) => [c.id, c]));
    for (const l of list(board.checklists)) byId.get(l.idCard)?.checklists.push({ ...l, checkItems: list(l.checkItems) });

    const actions = list(board.actions);
    const comments = new Map(cards.map((c) => [c.id, []]));
    for (const a of actions) if (a.type === "commentCard" || a.type === "copyCommentCard") comments.get(a.data?.card?.id)?.push(a);

    // People who have left the board are only named in its history.
    const people = new Map();
    for (const a of actions) for (const m of [a.memberCreator, a.member]) if (m?.id) people.set(m.id, m);
    for (const m of list(board.members)) people.set(m.id, m);

    // Never leave something out quietly: compare with the counts Trello keeps on each card.
    const warnings = [];
    const lost = { comment: [0, 0], "checklist item": [0, 0], attachment: [0, 0] };
    let uncounted = 0;
    for (const c of cards) {
      if (!c.badges) uncounted++;
      const got = {
        comment: [comments.get(c.id).length, c.badges?.comments],
        "checklist item": [c.checklists.reduce((n, l) => n + l.checkItems.length, 0), c.badges?.checkItems],
        attachment: [list(c.attachments).length, c.badges?.attachments],
      };
      for (const [what, [have, want]] of Object.entries(got)) if (want > have) (lost[what][0] += want - have), lost[what][1]++;
    }
    for (const [what, [n, on]] of Object.entries(lost)) {
      if (!n) continue;
      const why = what === "comment" && actions.length >= HISTORY ? ` Trello puts only a board's last ${HISTORY.toLocaleString("en-GB")} actions in its file, so older comments are left out.` : "";
      warnings.push(`${W.plural(n, what)} on ${W.plural(on, "card")} ${n === 1 ? "is" : "are"} missing from Trello's file.${why}`);
    }
    if (uncounted) warnings.push(`${W.plural(uncounted, "card")} had no counts from Trello, so we couldn't check that everything is here.`);

    return { board: { ...board, lists, name: String(board.name ?? "Trello board") }, members: [...people.values()], fields: list(board.customFields), cards, comments, warnings, archived };
  };
})();
