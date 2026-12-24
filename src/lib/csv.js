(() => {
  const W = (globalThis.WBE ??= {});
  const two = (n) => String(n).padStart(2, "0");

  W.localTime = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;

  // Spreadsheet programs run a CSV cell that starts with = + - or @ as a formula.
  // A leading apostrophe stops that. Real numbers are left alone.
  const guard = (s) => (/^[\s]*[=+\-@]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s) ? "'" + s : s);

  const cell = (v) => {
    if (v === null || v === undefined) return "";
    if (v instanceof Date) return W.localTime(v);
    if (typeof v === "number") return String(v);
    const s = guard(String(v).toWellFormed().replace(/\r\n?/g, "\n").replace(/\u0000/g, ""));
    return /[",\n;\t]/.test(s) || s !== s.trim() ? `"${s.replace(/"/g, '""')}"` : s;
  };

  // The leading mark tells Excel the file is UTF-8, so accents and emoji survive.
  W.csv = (sheet) =>
    new Blob(["\ufeff", [sheet.columns.map((c) => c.title), ...sheet.rows].map((r) => r.map(cell).join(",")).join("\r\n"), "\r\n"], { type: "text/csv;charset=utf-8" });
})();
