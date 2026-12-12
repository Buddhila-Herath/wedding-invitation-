"use client";

import { useState, type ChangeEvent } from "react";
import { AlertTriangle, CheckCircle2, Copy, Download, MessageCircle, Upload } from "lucide-react";
import { request } from "@/lib/api-client";
import { csvCell } from "@/lib/guests/csv";
import { whatsAppUrl } from "@/lib/guests/share";
import { useStatusToasts, useToast } from "@/components/ui/Toast";

type Created = { name: string; phone: string; invitationUrl: string };
type PreviewRow = { row: number; name: string; status: "ok" | "duplicate" | "error"; problem?: string };
type Preview = { rows: PreviewRow[]; ready: number; problems: number; duplicates: number; room: number | null };

function download(name: string, rows: string[][]) {
  const text = "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

const button = "inline-flex items-center gap-1 rounded-lg border border-[#E6E0D4] bg-white px-3 py-2 text-sm hover:bg-[#F7F4EE]";

/** Excel files are turned into the same CSV text the server already reads. */
async function toCsv(file: File) {
  if (/\.csv$/i.test(file.name)) return file.text();
  const { readSheet } = await import("read-excel-file/browser");
  const rows = await readSheet(file);
  return rows.map((row) => row.map((cell) => csvCell(cell == null ? "" : String(cell))).join(",")).join("\r\n");
}

export default function GuestImport({ weddingId, wedding, onImported, url = "/api/admin/guests/import" }: {
  url?: string;
  weddingId?: string;
  wedding: { groomName: string; brideName: string };
  onImported: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const toast = useToast();
  useStatusToasts(error);
  const [result, setResult] = useState<{ created: Created[]; skipped: number; leftOut?: number } | null>(null);
  const [preview, setPreview] = useState<(Preview & { csv: string; file: string }) | null>(null);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    setError("");
    setResult(null);
    if (!/\.(csv|xlsx)$/i.test(file.name)) {
      setError("Choose an Excel (.xlsx) or .csv file.");
      input.value = "";
      return;
    }
    setBusy(true);
    try {
      // First only check the file: nothing is saved until the preview is confirmed.
      const csv = await toCsv(file);
      const data = await request<Preview>(url, { method: "POST", body: JSON.stringify({ weddingId, csv, mode: "preview" }) });
      setPreview({ ...data, csv, file: file.name });
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : "Unable to read the file.");
    } finally {
      setBusy(false);
      input.value = "";
    }
  }

  async function confirmImport() {
    if (!preview) return;
    setBusy(true);
    setError("");
    try {
      const data = await request<{ created: Created[]; skipped: number; leftOut: number }>(url, {
        method: "POST",
        body: JSON.stringify({ weddingId, csv: preview.csv, mode: "valid" }),
      });
      setResult(data);
      setPreview(null);
      toast.success(`${data.created.length} guest(s) added${data.skipped ? `, ${data.skipped} already on the list` : ""}${data.leftOut ? `, ${data.leftOut} row(s) with problems left out` : ""}.`);
      await onImported();
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : "Unable to import guests.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mb-5 rounded-2xl border border-[#E8E1D4] bg-white p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-serif text-xl">Import from a spreadsheet</h2>
          <p className="mt-1 text-xs text-[#81796C]">Add up to 300 guests from an Excel or CSV file. You see a preview first; names already on the list are skipped.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            className={button}
            onClick={() => download("guest-import-example.csv", [
              ["Name", "Second name / family", "Type", "Email", "Phone"],
              ["Nimal", "", "individual", "", "+94 77 123 4567"],
              ["Kamal", "Sunethra", "couple", "", ""],
              ["Sunil", "Perera", "family", "", ""],
            ])}
            type="button"
          >
            <Download size={14} aria-hidden="true" /> Example file
          </button>
          <label className={`${button} cursor-pointer focus-within:ring-2 focus-within:ring-[#A88739]`}>
            <Upload size={14} aria-hidden="true" /> {busy ? "Checking..." : "Import Excel / CSV"}
            <input accept=".xlsx,.csv,text/csv" aria-label="Import guests from Excel or CSV" className="sr-only" disabled={busy} onChange={upload} type="file" />
          </label>
        </div>
      </div>
      {preview && (
        <div className="mt-4 rounded-xl border border-[#E6E0D4] bg-[#FDFCF9] p-4 text-sm" data-testid="import-preview">
          <p className="font-semibold">Preview of {preview.file}</p>
          <ul className="mt-2 flex flex-wrap gap-2 text-xs">
            <li className="rounded-full bg-emerald-100 px-2.5 py-1 text-emerald-900">{preview.ready} ready to add</li>
            {preview.problems > 0 && <li className="rounded-full bg-red-100 px-2.5 py-1 text-red-800">{preview.problems} with problems (will be left out)</li>}
            {preview.duplicates > 0 && <li className="rounded-full bg-amber-100 px-2.5 py-1 text-amber-900">{preview.duplicates} already on the list</li>}
          </ul>
          {preview.room !== null && preview.ready > preview.room && <p className="mt-2 text-red-700" role="alert">Only {preview.room} more guests fit on the list. Remove some rows and try again.</p>}
          <ul className="mt-3 max-h-64 divide-y divide-[#EEE9E0] overflow-y-auto rounded-lg border border-[#EEE9E0] bg-white">
            {[...preview.rows].sort((x, y) => Number(x.status === "ok") - Number(y.status === "ok")).map((row) => (
              <li className="flex items-start gap-2 px-3 py-2" key={row.row}>
                {row.status === "ok" ? <CheckCircle2 aria-hidden="true" className="mt-0.5 shrink-0 text-emerald-700" size={15} /> : row.status === "duplicate" ? <Copy aria-hidden="true" className="mt-0.5 shrink-0 text-amber-700" size={15} /> : <AlertTriangle aria-hidden="true" className="mt-0.5 shrink-0 text-red-700" size={15} />}
                <span className="min-w-0">
                  <span className="text-xs text-[#81796C]">Row {row.row} · </span>{row.name}
                  {row.status === "error" && <span className="block text-xs text-red-700">{row.problem}</span>}
                  {row.status === "duplicate" && <span className="block text-xs text-amber-800">Already on the list, will be skipped</span>}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="rounded-lg bg-[#302B22] px-4 py-2 text-sm text-white disabled:opacity-50" disabled={busy || preview.ready === 0 || (preview.room !== null && preview.ready > preview.room)} onClick={() => void confirmImport()} type="button">
              {busy ? "Importing..." : `Import ${preview.ready} guest${preview.ready === 1 ? "" : "s"}`}
            </button>
            <button className={button} disabled={busy} onClick={() => setPreview(null)} type="button">Cancel</button>
          </div>
          {preview.problems > 0 && <p className="mt-2 text-xs text-[#70695D]">To include the rows with problems, fix them in your file and import it again; rows already added are skipped.</p>}
        </div>
      )}
      {result && (
        <div className="mt-4 rounded-xl border border-[#D9C99E] bg-[#FBF8EF] p-4 text-sm">
          <p className="font-semibold" role="status">{result.created.length} added, {result.skipped} skipped as duplicates{result.leftOut ? `, ${result.leftOut} left out with problems` : ""}.</p>
          {result.created.length > 0 && (
            <>
              <p className="mt-1">Save the links now. They are shown only once.</p>
              <button
                className={`mt-3 ${button}`}
                onClick={() => download("invitation-links.csv", [["Name", "Phone", "Invitation link"], ...result.created.map((g) => [g.name, g.phone, g.invitationUrl])])}
                type="button"
              >
                <Download size={14} aria-hidden="true" /> Download all links
              </button>
              <ul className="mt-3 max-h-60 divide-y divide-[#EEE9E0] overflow-y-auto">
                {result.created.map((guest) => (
                  <li className="flex items-center justify-between gap-3 py-2" key={guest.invitationUrl}>
                    <span className="min-w-0 truncate">{guest.name}</span>
                    <a className={button} href={whatsAppUrl(guest.phone, wedding, guest.invitationUrl)} rel="noreferrer" target="_blank">
                      <MessageCircle size={14} aria-hidden="true" /> WhatsApp
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </section>
  );
}
