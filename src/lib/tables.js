// Turns the board into rows and columns.
(() => {
  const W = (globalThis.WBE ??= {});
  const date = (s) => {
    const d = s ? new Date(s) : null;
    return d && !isNaN(d) ? d : null;
  };
  // The first 8 characters of a Trello id are the time it was made.
  const madeAt = (id) => new Date(parseInt(id.slice(0, 8), 16) * 1000);
  const who = (m) => m?.fullName || m?.username || "Unknown member";
  const byPos = (a, b) => a.pos - b.pos;

  function customValue(field, item) {
    if (!item) return null;
    if (field.type === "list") return field.options?.find((o) => o.id === item.idValue)?.value?.text ?? null;
    const v = item.value;
    if (!v) return null;
    if (field.type === "number") return Number.isFinite(Number(v.number)) ? Number(v.number) : v.number;
    if (field.type === "date") return date(v.date);
    if (field.type === "checkbox") return v.checked === "true" ? "Yes" : "No";
    return v.text ?? null;
  }

  W.tables = (data, now = new Date()) => {
    const lists = new Map([...data.board.lists].sort(byPos).map((l, i) => [l.id, { ...l, order: i, cards: 0 }]));
    const people = new Map(data.members.map((m) => [m.id, m]));

    const status = (c) => (c.closed ? "Archived" : lists.get(c.idList)?.closed ? "In an archived list" : "Open");
    const cards = [...data.cards].sort((a, b) => (lists.get(a.idList)?.order ?? 1e9) - (lists.get(b.idList)?.order ?? 1e9) || a.closed - b.closed || byPos(a, b));
    const fields = [...data.fields].sort(byPos);

    const out = { cards: [], checklists: [], comments: [], attachments: [] };
    for (const c of cards) {
      const list = lists.get(c.idList);
      if (list) list.cards++;
      const checklists = [...(c.checklists || [])].sort(byPos).map((l) => ({ ...l, checkItems: [...l.checkItems].sort(byPos) }));
      const items = checklists.flatMap((l) => l.checkItems);
      const comments = [...data.comments.get(c.id)].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
      const files = c.attachments || [];

      for (const l of checklists)
        for (const i of l.checkItems)
          out.checklists.push([c.idShort, c.name, list?.name, l.name, i.name, i.state === "complete" ? "Yes" : "No", date(i.due), i.idMember ? who(people.get(i.idMember)) : null, c.shortUrl]);
      for (const a of comments) out.comments.push([c.idShort, c.name, list?.name, date(a.date), who(a.memberCreator), a.data.text, c.shortUrl]);
      for (const f of files) out.attachments.push([c.idShort, c.name, list?.name, f.name, f.url, f.isUpload ? "File in Trello" : "Link", f.bytes || null, date(f.date), c.shortUrl]);

      out.cards.push([
        c.idShort,
        c.name,
        list?.name,
        status(c),
        (c.labels || []).map((l) => l.name || l.color || "").filter(Boolean).join(", "),
        (c.idMembers || []).map((id) => who(people.get(id))).join(", "),
        date(c.start),
        date(c.due),
        c.due ? (c.dueComplete ? "Yes" : "No") : null,
        c.desc,
        items.length ? items.filter((i) => i.state === "complete").length : null,
        items.length || null,
        checklists.map((l) => [l.name, ...l.checkItems.map((i) => `${i.state === "complete" ? "[x]" : "[ ]"} ${i.name}`)].join("\n")).join("\n\n"),
        comments.length || null,
        comments.map((a) => `${W.localTime(new Date(a.date))} ${who(a.memberCreator)}: ${a.data.text}`).join("\n\n"),
        files.length || null,
        files.map((f) => (f.name && f.name !== f.url ? `${f.name}: ${f.url}` : f.url)).join("\n"),
        ...fields.map((f) => customValue(f, (c.customFieldItems || []).find((i) => i.idCustomField === f.id))),
        madeAt(c.id),
        date(c.dateLastActivity),
        c.shortUrl,
      ]);
    }

    const card = [{ title: "Card no.", width: 9 }, { title: "Card", width: 40 }, { title: "List", width: 20 }];
    const link = { title: "Card link", width: 30, kind: "link" };
    const shown = [...lists.values()].filter((l) => data.archived || !l.closed);
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return [
      {
        name: "Cards",
        columns: [
          ...card,
          { title: "Status", width: 12 },
          { title: "Labels", width: 20 },
          { title: "Members", width: 20 },
          { title: "Start", width: 17 },
          { title: "Due", width: 17 },
          { title: "Due done", width: 10 },
          { title: "Description", width: 50 },
          { title: "Items done", width: 11 },
          { title: "Items total", width: 11 },
          { title: "Checklists", width: 40 },
          { title: "Comment count", width: 15 },
          { title: "Comments", width: 50 },
          { title: "Attachment count", width: 17 },
          { title: "Attachment links", width: 40 },
          ...fields.map((f) => ({ title: `Field: ${f.name}`, width: 18 })),
          { title: "Created", width: 17 },
          { title: "Last activity", width: 17 },
          link,
        ],
        rows: out.cards,
      },
      { name: "Checklists", columns: [...card, { title: "Checklist", width: 24 }, { title: "Item", width: 50, kind: "wrap" }, { title: "Done", width: 8 }, { title: "Item due", width: 17 }, { title: "Assigned to", width: 20 }, link], rows: out.checklists },
      { name: "Comments", columns: [...card, { title: "Date", width: 17 }, { title: "Author", width: 22 }, { title: "Comment", width: 80, kind: "wrap" }, link], rows: out.comments },
      { name: "Attachments", columns: [...card, { title: "Name", width: 36 }, { title: "Link", width: 60, kind: "link" }, { title: "Type", width: 15 }, { title: "Size in bytes", width: 14 }, { title: "Added", width: 17 }, link], rows: out.attachments },
      { name: "Lists", columns: [{ title: "Position", width: 10 }, { title: "List", width: 40 }, { title: "Status", width: 12 }, { title: "Cards in this file", width: 18 }], rows: shown.map((l, i) => [i + 1, l.name, l.closed ? "Archived" : "Open", l.cards]) },
      {
        name: "About",
        columns: [{ title: "About this file", width: 26 }, { title: "", width: 90, kind: "wrap" }],
        rows: [
          ["Board", data.board.name],
          ["Board link", data.board.url],
          ["Converted", now],
          ["Dates and times", `Shown in this computer's time zone (${zone})`],
          ["Archived cards", data.archived ? "Included" : "Left out"],
          ["Cards", out.cards.length],
          ["Checklist items", out.checklists.length],
          ["Comments", out.comments.length],
          ["Attachments", out.attachments.length],
          ["Check against Trello", data.warnings.length ? data.warnings.join(" ") : "Every comment, checklist item and attachment that Trello counts on these cards is in this file."],
          ["Not included", "Other card activity, such as moves and edits. Attachments are links, not files."],
          ["Made with", "Board Export Converter for Trello, by TRAQX Software. Not connected to or endorsed by Trello or Atlassian."],
        ],
      },
    ];
  };

  W.fileName = (board, ext, now = new Date()) => {
    const safe = board.replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069<>:"/\\|?*~%]+/g, " ").replace(/\s+/g, " ").replace(/^[. ]+|[. ]+$/g, "");
    return `${[...safe].slice(0, 80).join("").trim() || "Trello board"} ${W.localTime(now).slice(0, 10)}.${ext}`;
  };
})();
