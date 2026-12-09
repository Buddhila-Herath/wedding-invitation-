/** CSV as saved by Excel or Google Sheets: quoted cells, commas or semicolons, optional byte-order mark. */
export function parseCsv(text: string) {
  const source = text.replace(/^\uFEFF/, "");
  const firstLine = source.split(/\r?\n/, 1)[0];
  const separator = firstLine.split(";").length > firstLine.split(",").length ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (char === '"' && source[index + 1] === '"') { cell += '"'; index += 1; }
      else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === separator) { row.push(cell); cell = ""; }
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[index + 1] === "\n") index += 1;
      rows.push([...row, cell]);
      row = [];
      cell = "";
    } else cell += char;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows.filter((cells) => cells.some((value) => value.trim()));
}

const headings: Record<string, string> = {
  name: "name", "guest name": "name", "second name / family": "second", "second name": "second", "family name": "second",
  type: "type", email: "email", phone: "phone", mobile: "phone",
};

/** Turns spreadsheet rows into guest records. Column order is free; only "Name" is required. */
export function rowsToGuests(rows: string[][]) {
  const columns = (rows[0] ?? []).map((value) => headings[value.trim().toLowerCase()]);
  if (!columns.includes("name")) return null;
  return rows.slice(1).map((cells) => {
    const get = (key: string) => {
      const value = (cells[columns.indexOf(key)] ?? "").trim();
      // Our own export prefixes an apostrophe to values such as +94…
      return /^'[=+\-@]/.test(value) ? value.slice(1) : value;
    };
    const second = get("second");
    const type = get("type").toLowerCase() || "individual";
    return {
      guestType: type,
      primaryGuestName: get("name"),
      ...(type === "couple" ? { secondaryGuestName: second } : {}),
      ...(type === "family" ? { familyName: second } : {}),
      email: get("email"),
      phone: get("phone"),
    };
  });
}
