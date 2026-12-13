"use client";

import { useState } from "react";
import { request } from "@/lib/api-client";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";

export default function PhotoCleanup() {
  const confirm = useConfirm();
  const [count, setCount] = useState<number | null>(null);
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const check = () => run(async () => {
    const data = await request<{ count: number }>("/api/admin/images/unused");
    setCount(data.count);
    toast.info(data.count ? `${data.count} unused photo(s) found.` : "Nothing to clean up.");
  });

  const remove = () => run(async () => {
    if (!(await confirm({ title: "Delete unused photos?", message: `${count} unused photo(s) will be deleted for good. This cannot be undone.`, confirmLabel: "Delete photos", tone: "danger" }))) return;
    const data = await request<{ deleted: number }>("/api/admin/images/unused", { method: "DELETE" });
    setCount(null);
    toast.success(`${data.deleted} photo(s) deleted.`);
  });

  const button = "rounded-full border px-4 py-2 text-sm disabled:opacity-60";
  return (
    <section className="rounded-2xl border border-[#E8E1D4] bg-white p-5 sm:p-7">
      <h2 className="font-serif text-2xl">Photo storage</h2>
      <p className="mt-1 text-sm text-[#81796C]">Remove uploaded photos that no wedding uses. Uploads from the last 24 hours are kept.</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button className={`${button} border-[#E6E0D4]`} disabled={busy} onClick={check} type="button">Check for unused photos</button>
        {!!count && <button className={`${button} border-red-200 text-red-700`} disabled={busy} onClick={remove} type="button">Delete {count} unused</button>}
      </div>
    </section>
  );
}
