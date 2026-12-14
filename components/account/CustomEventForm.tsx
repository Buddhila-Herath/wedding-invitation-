"use client";

import { MAX_RECEIPT_UPLOAD_BYTES, shrinkReceipt } from "@/components/account/shrink-receipt";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { CUSTOM_PATHS } from "@/components/wedding/CustomEventChoices";
import { useToast } from "@/components/ui/Toast";
import { coupleFetch, coupleRequest } from "@/lib/couple-client";
import { CUSTOM_STARTER_ID, MAX_REQUEST_FILES } from "@/lib/wedding/requests";

type Path = (typeof CUSTOM_PATHS)[number]["id"];

const field = "mt-1 w-full rounded-xl border border-[#E6E0D4] bg-white px-4 py-2.5 outline-none focus:border-[#A88739]";

/** One form for the three custom-event paths: the request paths ask for more. */
export default function CustomEventForm() {
  const router = useRouter();
  const toast = useToast();
  const [path, setPath] = useState<Path>("build");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("path");
    try { sessionStorage.removeItem("customPath"); } catch { /* storage may be blocked */ }
    queueMicrotask(() => { if (CUSTOM_PATHS.some((item) => item.id === wanted)) setPath(wanted as Path); });
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "").trim();
    const files = form.getAll("files").filter((file): file is File => file instanceof File && file.size > 0);
    if (files.length > MAX_REQUEST_FILES) return toast.error(`Choose at most ${MAX_REQUEST_FILES} files.`);
    if (files.some((file) => !file.type.startsWith("image/") && file.size > MAX_RECEIPT_UPLOAD_BYTES)) return toast.error("Each PDF must be smaller than 4 MB.");
    const details = { eventName: value("eventName"), eventType: value("eventType"), description: value("description") };
    setBusy(true);
    try {
      if (path === "build") {
        await coupleRequest("/api/account/wedding", { method: "POST", body: JSON.stringify({ templateId: CUSTOM_STARTER_ID, custom: details }) });
        toast.success("Your website is started. Pay to unlock editing.");
      } else {
        const { id } = await coupleRequest<{ id: string }>("/api/account/requests", {
          method: "POST",
          body: JSON.stringify({
            kind: path, ...details, features: value("features"), style: value("style"), colours: value("colours"), extra: value("extra"),
            links: value("links").split(/\s+/).filter(Boolean),
          }),
        });
        let failed = 0;
        for (const file of files) {
          const body = await shrinkReceipt(file);
          const response = await coupleFetch(`/api/account/requests/${id}/files`, { method: "POST", body, headers: { "Content-Type": body.type || "application/octet-stream" } });
          if (!response.ok) failed += 1;
        }
        if (failed) toast.error(`Your request was sent, but ${failed} file(s) could not be uploaded.`);
        else toast.success("Your request is sent. We will reply in your dashboard.");
      }
      router.push("/couple/dashboard");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to continue.");
      setBusy(false);
    }
  }

  const request = path !== "build";
  return (
    <main className="min-h-screen bg-[#F7F4EE] px-4 py-8 text-[#29251F] sm:px-6">
      <div className="mx-auto max-w-2xl">
        <Link className="inline-flex items-center gap-2 text-sm text-[#70695D]" href="/couple/dashboard"><ArrowLeft size={15} />Dashboard</Link>
        <h1 className="mt-3 font-serif text-3xl">Other / Custom Event</h1>
        <div aria-label="How do you want your website?" className="mt-5 grid gap-2 sm:grid-cols-3" role="group">
          {CUSTOM_PATHS.map((item) => (
            <button aria-pressed={path === item.id} className={`rounded-xl border px-3 py-3 text-sm ${path === item.id ? "border-[#302B22] bg-[#302B22] text-white" : "border-[#E6E0D4] bg-white"}`} key={item.id} onClick={() => setPath(item.id)} type="button">{item.title}</button>
          ))}
        </div>
        <p className="mt-3 text-sm text-[#70695D]">{CUSTOM_PATHS.find((item) => item.id === path)?.text}</p>

        <form className="mt-6 space-y-4 rounded-2xl border border-[#E8E1D4] bg-white p-5 text-sm sm:p-6" onSubmit={submit}>
          <label className="block font-medium">Event name<input className={field} maxLength={150} name="eventName" placeholder="Kandy Art Night 2027" required /></label>
          <label className="block font-medium">Kind of event<input className={field} maxLength={60} name="eventType" placeholder="Art exhibition" required /></label>
          <label className="block font-medium">What is it about?<textarea className={`${field} min-h-28`} maxLength={2000} name="description" required /></label>
          {request && (
            <>
              <label className="block font-medium">Website features you need<textarea className={`${field} min-h-20`} maxLength={1000} name="features" placeholder="Programme, photo gallery, RSVP, map" /></label>
              <label className="block font-medium">Preferred design or style<input className={field} maxLength={500} name="style" /></label>
              <label className="block font-medium">Colours you like<input className={field} maxLength={200} name="colours" /></label>
              <label className="block font-medium">Reference websites (https links, one per line)<textarea className={field} name="links" rows={2} /></label>
              <label className="block font-medium">Reference images (up to {MAX_REQUEST_FILES}; JPG, PNG, WebP or PDF; PDFs up to 4 MB)<input accept="image/jpeg,image/png,image/webp,application/pdf" className={field} multiple name="files" type="file" /></label>
              <label className="block font-medium">Anything else<textarea className={`${field} min-h-20`} maxLength={2000} name="extra" /></label>
              <p className="text-xs text-[#81796C]">We review your request and send a price in your dashboard. You pay only after that.</p>
            </>
          )}
          <button className="w-full rounded-full bg-[#302B22] px-5 py-3 text-white disabled:opacity-60" disabled={busy} type="submit">{busy ? "Please wait..." : request ? "Send request" : "Create my website"}</button>
        </form>
      </div>
    </main>
  );
}
