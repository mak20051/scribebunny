"use client";

import Link from "next/link";
import { CheckoutButton } from "@/components/checkout-button";
import { videoPackages, formatUsd } from "@/lib/packages";
import { PartyPopper } from "lucide-react";
import { useRef, useState } from "react";
import { gtag } from "@/components/google-analytics";
import { getLeadSource } from "@/components/lead-source-tracker";

type ConceptLead = {
  email: string;
  phone: string;
  website: string;
  details: string;
  company: string;
};

export function ConceptForm() {
  const [form, setForm] = useState<ConceptLead>({
    email: "",
    phone: "",
    website: "",
    details: "",
    company: "",
  });
  const submissionId = useRef("");
  const [reminders, setReminders] = useState(false);
  const single = videoPackages[0];
  const [sending, setSending] = useState(false);
  const [preview, setPreview] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const update = (field: keyof ConceptLead, value: string) =>
    setForm((current) => ({ ...current, [field]: value }));

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!/^\S+\.\S+$/.test(form.website.trim())) {
      setError("Please enter your website address, like yourcompany.com.");
      return;
    }
    setError("");
    setSending(true);
    try {
      submissionId.current ||= crypto.randomUUID();
      const response = await fetch("/api/concepts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          reminders,
          submissionId: submissionId.current,
          attribution: getLeadSource(),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        preview?: boolean;
      };
      if (response.ok) {
        // The honeypot makes the API reply ok without saving: not a lead.
        if (data.preview) setPreview(true);
        if (!data.preview && !form.company.trim()) {
          gtag("event", "generate_lead", { form: "free_concepts" });
        }
        setSent(true);
      } else {
        setError(data.error ?? "Something went wrong. Please try again.");
      }
    } catch {
      setError("Something went wrong. Please try again.");
    }
    setSending(false);
  };

  if (sent) {
    return (
      <div className="flex flex-col items-center gap-4 py-8 text-center">
        <PartyPopper
          className="h-16 w-16 text-[#FF3333]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <h3 className="font-display text-3xl font-bold text-gray-800">
          {preview ? "Preview complete" : "Your request is in!"}
        </h3>
        <p className="max-w-md text-gray-700">
          {preview
            ? "This test didn’t store your details or send an email. See what a customer receives in the bakery example."
            : `We’ll send three ideas and a storyboard to ${form.email} within 24 hours. You can also start a full video today.`}
        </p>
        {preview ? (
          <Link className="btn-primary" href="/free-concepts/sample">
            View the sample
          </Link>
        ) : (
          <CheckoutButton
            packageId="single"
            label={`Order a video for ${formatUsd(single.priceCents)}`}
          />
        )}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block font-semibold">
        Website
        <input
          value={form.website}
          onChange={(e) => update("website", e.target.value)}
          type="text"
          inputMode="url"
          autoComplete="url"
          placeholder="yourcompany.com"
          className="form-input mt-1 font-normal"
          required
          maxLength={300}
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <label className="block min-w-0 font-semibold">
          Business email
          <input
            value={form.email}
            onChange={(e) => update("email", e.target.value)}
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            className="form-input mt-1 font-normal"
            required
            maxLength={200}
          />
        </label>
        <label className="block min-w-0 font-semibold">
          Phone number <span className="font-normal text-sm">(optional)</span>
          <input
            value={form.phone}
            onChange={(e) => update("phone", e.target.value)}
            name="phone"
            type="tel"
            autoComplete="tel"
            placeholder="+1 202 555 0147"
            className="form-input mt-1 font-normal"
            maxLength={40}
          />
        </label>
      </div>
      <label className="block font-semibold">
        What should we explain?{" "}
        <span className="font-normal text-sm">(optional)</span>
        <textarea
          value={form.details}
          onChange={(e) => update("details", e.target.value)}
          rows={3}
          maxLength={2000}
          placeholder="For example, how customers place their first order."
          className="form-input mt-1 font-normal"
        />
      </label>
      <label className="flex items-start gap-2 text-sm text-gray-700">
        <input
          type="checkbox"
          className="mt-1"
          checked={reminders}
          onChange={(e) => setReminders(e.target.checked)}
        />
        Send me an example and up to two reminders about these ideas. I can
        unsubscribe anytime.
      </label>
      <input
        value={form.company}
        onChange={(e) => update("company", e.target.value)}
        type="text"
        name="company"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="hidden"
      />
      {error ? (
        <p role="alert" className="text-base font-medium text-red-600">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={sending}
        className="btn-primary w-full text-lg disabled:opacity-60"
      >
        {sending ? "Sending…" : "Get My Free Concepts"}
      </button>
      <p className="text-center text-sm text-gray-600">
        Your storyboard is free. A finished video starts at{" "}
        {formatUsd(single.priceCents)}.
      </p>
    </form>
  );
}
