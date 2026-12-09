"use client";

import { useState, type ChangeEvent } from "react";
import { Download, MessageCircle, Upload } from "lucide-react";
import { request } from "@/lib/api-client";
import { csvCell } from "@/lib/guests/csv";
import { whatsAppUrl } from "@/lib/guests/share";
import { useStatusToasts, useToast } from "@/components/ui/Toast";

type Created = { name: string; phone: string; invitationUrl: string };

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
  const [result, setResult] = useState<{ created: Created[]; skipped: number } | null>(null);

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
      const data = await request<{ created: Created[]; skipped: number }>(url, {
        method: "POST",
        body: JSON.stringify({ weddingId, csv: await toCsv(file) }),
      });
      setResult(data);
      toast.success(`${data.created.length} guest(s) added, ${data.skipped} skipped as duplicates.`);
      await onImported();
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : "Unable to import guests.");
    } finally {
      setBusy(false);
      input.value = "";
    }
  }

  return (
    <section className="mb-5 rounded-2xl border border-[#E8E1D4] bg-white p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-serif text-xl">Import from a spreadsheet</h2>
          <p className="mt-1 text-xs text-[#81796C]">Add up to 300 guests from an Excel or CSV file. Names already on the list are skipped.</p>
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
            <Upload size={14} aria-hidden="true" /> {busy ? "Importing..." : "Import Excel / CSV"}
            <input accept=".xlsx,.csv,text/csv" aria-label="Import guests from Excel or CSV" className="sr-only" disabled={busy} onChange={upload} type="file" />
          </label>
        </div>
      </div>
      {result && (
        <div className="mt-4 rounded-xl border border-[#D9C99E] bg-[#FBF8EF] p-4 text-sm">
          <p className="font-semibold" role="status">{result.created.length} added, {result.skipped} skipped as duplicates.</p>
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
