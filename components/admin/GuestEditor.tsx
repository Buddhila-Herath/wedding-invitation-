"use client";

import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import type { Guest, GuestFormValues, GuestType } from "@/components/admin/guest-types";

const emptyGuestForm: GuestFormValues = {
  guestType: "individual",
  primaryGuestName: "",
  secondaryGuestName: "",
  familyName: "",
  email: "",
  phone: "",
};

export default function GuestEditor({
  guest,
  onClose,
  onSave,
}: {
  guest: Guest | null;
  onClose: () => void;
  onSave: (values: GuestFormValues) => Promise<void>;
}) {
  const [values, setValues] = useState<GuestFormValues>(
    guest
      ? {
          guestType: guest.guestType,
          primaryGuestName: guest.primaryGuestName,
          secondaryGuestName: guest.secondaryGuestName || "",
          familyName: guest.familyName || "",
          email: guest.email || "",
          phone: guest.phone || "",
        }
      : emptyGuestForm,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSave(values);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save guest.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#211D17]/50 p-4"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <section
        aria-labelledby="guest-editor-title"
        aria-modal="true"
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-7"
        role="dialog"
      >
        <div className="mb-6 flex items-start justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#A88739]">
              Guest invitation
            </p>
            <h2 className="mt-1 font-serif text-2xl" id="guest-editor-title">
              {guest ? "Edit guest" : "Add a guest"}
            </h2>
          </div>
          <button aria-label="Close guest form" className="rounded-full p-2 hover:bg-[#F7F4EE]" onClick={onClose} type="button">
            <X size={19} />
          </button>
        </div>
        <form className="space-y-4" onSubmit={handleSubmit}>
          {error && (
            <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
              {error}
            </p>
          )}
          <label className="block text-sm font-medium">
            Invitation type
            <select
              className="mt-2 w-full rounded-xl border border-[#E6E0D4] bg-[#FDFCF9] px-4 py-3"
              onChange={(event) => setValues({ ...values, guestType: event.target.value as GuestType })}
              value={values.guestType}
            >
              <option value="individual">Individual</option>
              <option value="couple">Couple</option>
              <option value="family">Family</option>
            </select>
          </label>
          <EditorField
            label={values.guestType === "family" ? "Primary guest name" : "Guest name"}
            required
            value={values.primaryGuestName}
            onChange={(primaryGuestName) => setValues({ ...values, primaryGuestName })}
          />
          {values.guestType === "couple" && (
            <EditorField
              label="Second guest name"
              required
              value={values.secondaryGuestName}
              onChange={(secondaryGuestName) => setValues({ ...values, secondaryGuestName })}
            />
          )}
          {values.guestType === "family" && (
            <EditorField
              label="Family name (optional)"
              value={values.familyName}
              onChange={(familyName) => setValues({ ...values, familyName })}
            />
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <EditorField label="Email (optional)" type="email" value={values.email} onChange={(email) => setValues({ ...values, email })} />
            <EditorField label="Phone (optional)" type="tel" value={values.phone} onChange={(phone) => setValues({ ...values, phone })} />
          </div>
          <div className="flex justify-end gap-3 pt-3">
            <button className="rounded-full border border-[#E6E0D4] px-5 py-2.5 text-sm" onClick={onClose} type="button">
              Cancel
            </button>
            <button className="rounded-full bg-[#302B22] px-5 py-2.5 text-sm font-medium text-white disabled:opacity-60" disabled={saving} type="submit">
              {saving ? "Saving..." : guest ? "Save changes" : "Create invitation"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function EditorField({
  label,
  value,
  onChange,
  required = false,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  type?: string;
}) {
  const id = `guest-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <label className="block text-sm font-medium" htmlFor={id}>
      {label}
      <input
        className="mt-2 w-full rounded-xl border border-[#E6E0D4] bg-[#FDFCF9] px-4 py-3 outline-none focus:border-[#A88739] focus:ring-2 focus:ring-[#A88739]/15"
        id={id}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        type={type}
        value={value}
      />
    </label>
  );
}
