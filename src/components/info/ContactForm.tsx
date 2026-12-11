"use client";

import { useState, type FormEvent } from "react";
import { SUPPORT_EMAIL } from "../LegalPage";

const TOPICS = ["General enquiry", "Plans & payments", "Technical issue", "Content & partnerships", "Press", "Careers"];

const field =
  "w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-white placeholder:text-white/35 focus:border-[var(--brand-1)]/70 focus:outline-none";

// No backend yet: on submit we open the visitor's mail app with the message pre-filled.
export function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState(TOPICS[0]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !message.trim()) return setError("Please fill in your name and message.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError("Please enter a valid email address.");
    setError("");
    const body = `${message}\n\n— ${name} (${email})`;
    window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`[${topic}] Message from ${name}`)}&body=${encodeURIComponent(body)}`;
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-sm text-white/70">Your name</span>
          <input className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" autoComplete="name" />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm text-white/70">Email</span>
          <input className={field} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
        </label>
      </div>
      <label className="block">
        <span className="mb-1.5 block text-sm text-white/70">Topic</span>
        <select className={field} value={topic} onChange={(e) => setTopic(e.target.value)}>
          {TOPICS.map((t) => (
            <option key={t} className="bg-[#111]">{t}</option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm text-white/70">Message</span>
        <textarea className={`${field} min-h-36 resize-y`} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="How can we help?" />
      </label>
      {error && <p className="text-sm text-rose-400">{error}</p>}
      <button type="submit" className="btn-brand w-full rounded-full px-6 py-3 font-semibold sm:w-auto">
        Send message
      </button>
    </form>
  );
}
