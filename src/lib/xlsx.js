// Writes a plain, valid .xlsx workbook.
// Text is always stored as text, so a card called "=1+1" stays exactly that.
(() => {
  const W = (globalThis.WBE ??= {});
  const MAX_CELL = 32767; // Excel's limit for one cell
  const MAX_LINKS = 65530; // Excel's limit for links on one sheet
  const MAX_ROWS = 1048576;
  const CUT = "\n[cut here: Excel allows 32,767 characters in a cell]";

  // Remove what XML cannot hold, and protect text that looks like Excel's own escape codes.
  const clean = (s) =>
    s
      .toWellFormed()
      .replace(/\r\n?/g, "\n")
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "")
      .replace(/_x([0-9a-fA-F]{4})_/g, "_x005F_x$1_");
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  W.columnName = (n) => {
    let s = "";
    for (n++; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
    return s;
  };

  // Excel dates have no time zone, so we store the local clock time the user would see.
  W.excelDate = (d) => (d.getTime() - d.getTimezoneOffset() * 60000) / 86400000 + 25569;

  const STYLE = { head: 1, date: 2, wrap: 3, link: 4 };

  // sheet: { name, columns: [{ title, width, kind }], rows: [[...]] }
  // kind: undefined (text or number), "date", "wrap", "link"
  function sheetXml(sheet, stats) {
    if (sheet.rows.length + 1 > MAX_ROWS) throw new Error(`Too many rows for Excel on the ${sheet.name} sheet. Choose CSV instead.`);
    const out = [];
    const links = [];
    const cell = (value, ref, kind) => {
      if (value === null || value === undefined || value === "") return "";
      if (value instanceof Date) return `<c r="${ref}" s="${STYLE.date}"><v>${W.excelDate(value)}</v></c>`;
      if (typeof value === "number") return `<c r="${ref}"><v>${value}</v></c>`;
      let text = clean(String(value));
      if (text.length > MAX_CELL) {
        text = text.slice(0, MAX_CELL - CUT.length).toWellFormed() + CUT;
        stats.cut++;
      }
      let style = kind === "wrap" ? STYLE.wrap : 0;
      if (kind === "link" && links.length < MAX_LINKS && /^https?:\/\//i.test(text) && text.length < 2080 && URL.canParse(text)) {
        links.push([ref, new URL(text).href]);
        style = STYLE.link;
      }
      return `<c r="${ref}"${style ? ` s="${style}"` : ""} t="inlineStr"><is><t xml:space="preserve">${esc(text)}</t></is></c>`;
    };
    sheet.rows.forEach((row, i) => {
      const r = i + 2;
      out.push(`<row r="${r}">${row.map((v, c) => cell(v, W.columnName(c) + r, sheet.columns[c].kind)).join("")}</row>`);
    });
    const last = W.columnName(sheet.columns.length - 1);
    const head = sheet.columns
      .map((c, i) => `<c r="${W.columnName(i)}1" s="${STYLE.head}" t="inlineStr"><is><t xml:space="preserve">${esc(clean(c.title))}</t></is></c>`)
      .join("");
    const xml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
      `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
      `<sheetFormatPr defaultRowHeight="15"/>` +
      `<cols>${sheet.columns.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.width || 14}" customWidth="1"/>`).join("")}</cols>` +
      `<sheetData><row r="1">${head}</row>${out.join("")}</sheetData>` +
      `<autoFilter ref="A1:${last}${sheet.rows.length + 1}"/>` +
      (links.length ? `<hyperlinks>${links.map(([ref], i) => `<hyperlink ref="${ref}" r:id="rId${i + 1}"/>`).join("")}</hyperlinks>` : "") +
      `</worksheet>`;
    const rels =
      links.length &&
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        links
          .map(([, url], i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${esc(url)}" TargetMode="External"/>`)
          .join("") +
        `</Relationships>`;
    return { xml, rels };
  }

  const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd\\ hh:mm"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><u/><sz val="11"/><color rgb="FF0563C1"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE3EEEA"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

  W.xlsx = async (sheets, stats = { cut: 0 }) => {
    const X = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n`;
    const P = "http://schemas.openxmlformats.org/package/2006";
    const O = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    const files = [];
    sheets.forEach((s, i) => {
      const { xml, rels } = sheetXml(s, stats);
      files.push({ name: `xl/worksheets/sheet${i + 1}.xml`, text: xml });
      if (rels) files.push({ name: `xl/worksheets/_rels/sheet${i + 1}.xml.rels`, text: rels });
    });
    const filters = sheets.map((s, i) => `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${s.name}'!$A$1:$${W.columnName(s.columns.length - 1)}$${s.rows.length + 1}</definedName>`).join("");
    return W.zip(
      [
        {
          name: "[Content_Types].xml",
          text: `${X}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`,
        },
        { name: "_rels/.rels", text: `${X}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${O}/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
        {
          name: "xl/workbook.xml",
          text: `${X}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${O}"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets><definedNames>${filters}</definedNames></workbook>`,
        },
        { name: "xl/_rels/workbook.xml.rels", text: `${X}<Relationships xmlns="${P}/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${O}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="${O}/styles" Target="styles.xml"/></Relationships>` },
        { name: "xl/styles.xml", text: STYLES },
        ...files,
      ],
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
  };
})();
