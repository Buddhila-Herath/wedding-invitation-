import assert from "node:assert/strict";
import test from "node:test";
import { checkGuestCsv, guestKey, MAX_IMPORT_ROWS } from "../../lib/guests/import-check.ts";

const csv = [
  "Name,Second name / family,Type,Email,Phone",
  "Nimal,,individual,,+94 77 123 4567",
  "Kamal,Sunethra,couple,,",
  "Sunil,Perera,family,,",
  "Ruwan,,couple,,",                 // a couple without a second name
  ",,individual,,",                  // no name
  "Saman,,individual,not-an-email,",
  "<b>Hacker</b>,,individual,,",
  "Nimal,,individual,,",             // same as row 2
  "Lakmal,,friend,,",                // unknown type
].join("\n");

test("every row is checked and reported with its spreadsheet row number", () => {
  const result = checkGuestCsv(csv);
  assert.ok("rows" in result);
  const byRow = Object.fromEntries(result.rows.map((row) => [row.row, row]));
  assert.equal(byRow[2].status, "ok");
  assert.equal(byRow[3].status, "ok");
  assert.equal(byRow[3].name, "Kamal & Sunethra");
  assert.equal(byRow[4].status, "ok");
  assert.match(byRow[5].problem, /couple needs a second name/);
  assert.match(byRow[6].problem, /Name is missing/);
  assert.match(byRow[7].problem, /Email is not valid/);
  assert.match(byRow[8].problem, /HTML/);
  assert.equal(byRow[9].status, "duplicate", "repeated inside the same file");
  assert.match(byRow[10].problem, /Type must be/);
  assert.equal(result.rows.filter((row) => row.status === "ok").length, 3);
});

test("guests already on the list are marked as duplicates, ignoring case", () => {
  const result = checkGuestCsv("Name,Type\nNIMAL,individual\nAmara,individual", [guestKey({ primaryGuestName: "nimal" })]);
  assert.deepEqual(result.rows.map((row) => row.status), ["duplicate", "ok"]);
});

test("files without a Name heading, empty files and huge files are refused before any row", () => {
  assert.match(checkGuestCsv("Email,Phone\nx@y.z,1").error, /Name/);
  assert.match(checkGuestCsv("Name\n").error, /no guests/);
  const many = ["Name", ...Array.from({ length: MAX_IMPORT_ROWS + 1 }, (_, index) => `Guest ${index}`)].join("\n");
  assert.match(checkGuestCsv(many).error, /at most 300/);
});
