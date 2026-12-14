"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/Toast";
import { coupleRequest } from "@/lib/couple-client";

/** At the foot of the dashboard. Two steps and the password, because it cannot be undone. */
export default function DeleteAccount() {
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function remove(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await coupleRequest("/api/account/delete", { method: "POST", body: JSON.stringify({ password }) });
      router.replace("/");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to delete the account.");
      setBusy(false);
    }
  }

  if (!open) return <p className="text-center"><button className="text-sm text-red-700 underline" onClick={() => setOpen(true)} type="button">Delete my account</button></p>;
  return (
    <form className="rounded-2xl border border-red-200 bg-white p-5 text-sm" onSubmit={remove}>
      <h2 className="font-serif text-xl">Delete my account</h2>
      <p className="mt-2">This removes your invitation website, guest list, replies, wishes and requests. Every invitation link stops working. <b>It cannot be undone</b>, and the payment is not refunded automatically.</p>
      <p className="mt-2 text-[#70695D]">Records of payments we approved are kept for our accounts. Download your guest list first if you want a copy.</p>
      <label className="mt-3 block font-medium">Your password<input autoComplete="current-password" className="mt-1 w-full max-w-sm rounded-xl border border-[#E6E0D4] px-4 py-2.5 font-normal" onChange={(event) => setPassword(event.target.value)} required type="password" value={password} /></label>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="rounded-full bg-red-700 px-5 py-2.5 text-white disabled:opacity-60" disabled={busy} type="submit">{busy ? "Deleting..." : "Delete permanently"}</button>
        <button className="rounded-full border border-[#E6E0D4] px-5 py-2.5" onClick={() => { setOpen(false); setPassword(""); }} type="button">Keep my account</button>
      </div>
    </form>
  );
}
