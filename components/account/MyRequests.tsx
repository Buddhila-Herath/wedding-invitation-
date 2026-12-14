"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useToast } from "@/components/ui/Toast";
import { coupleRequest } from "@/lib/couple-client";
import { isOpenRequest, KIND_LABELS, STATUS_LABELS, type RequestView } from "@/lib/wedding/requests";

/** The account's custom requests with the admin's replies. `version` goes up when one changes. */
export default function MyRequests({ version }: { version: number }) {
  const toast = useToast();
  const [requests, setRequests] = useState<RequestView[]>([]);

  const load = useCallback(() => {
    coupleRequest<{ requests: RequestView[] }>("/api/account/requests").then((data) => setRequests(data.requests)).catch(() => undefined);
  }, []);
  useEffect(load, [load, version]);

  async function reply(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      await coupleRequest(`/api/account/requests/${id}`, { method: "POST", body: JSON.stringify({ text: String(new FormData(form).get("text") ?? "") }) });
      form.reset();
      load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to send your message.");
    }
  }

  return (
    <section className="rounded-2xl border border-[#E8E1D4] bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-xl">{requests.length ? "My requests" : "Something different?"}</h2>
        <Link className="rounded-full border border-[#E6E0D4] px-4 py-2 text-sm" href="/couple/custom">Custom event or request</Link>
      </div>
      {!requests.length && <p className="mt-2 text-sm text-[#70695D]">No category fits? Build your own website or ask us to design it.</p>}
      <ul className="mt-4 space-y-4">
        {requests.map((item) => (
          <li className="rounded-xl border border-[#E8E1D4] p-4 text-sm" key={item.id}>
            <p className="font-medium">{item.eventName} <span className="ml-2 rounded-full bg-[#F1ECE2] px-2 py-0.5 text-xs" data-testid="request-status">{STATUS_LABELS[item.status]}</span></p>
            <p className="text-xs text-[#81796C]">{KIND_LABELS[item.kind]} · {item.eventType} · sent {new Date(item.createdAt).toLocaleDateString()}</p>
            {item.quotedPrice !== null && <p className="mt-2 font-semibold">Price: {item.currency} {item.quotedPrice.toLocaleString("en-US")}</p>}
            {item.assigned && item.status !== "completed" && <p className="mt-1 text-emerald-800">Your design is ready. Pay and upload your receipt above to unlock it.</p>}
            {item.files.length > 0 && <p className="mt-1 text-xs">{item.files.map((file, index) => <a className="mr-3 underline" href={`/api/account/requests/${item.id}/files/${file}`} key={file} rel="noreferrer" target="_blank">File {index + 1}</a>)}</p>}
            {item.messages.length > 0 && (
              <ul className="mt-3 space-y-2">
                {item.messages.map((message, index) => <li className={`rounded-lg px-3 py-2 ${message.from === "admin" ? "bg-[#FBF8EF]" : "bg-[#F1F4F6]"}`} key={index}><span className="text-xs font-semibold">{message.from === "admin" ? "Our team" : "You"}: </span>{message.text}</li>)}
              </ul>
            )}
            {isOpenRequest(item.status) && (
              <form className="mt-3 flex gap-2" onSubmit={(event) => void reply(event, item.id)}>
                <input aria-label={`Message about ${item.eventName}`} className="min-w-0 flex-1 rounded-full border border-[#E6E0D4] px-4 py-2" maxLength={1000} name="text" placeholder="Write a message" required />
                <button className="rounded-full bg-[#302B22] px-4 py-2 text-white" type="submit">Send</button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
