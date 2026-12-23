import React, { useState } from "react";
import { api, errMsg } from "../api/api";

const NewsletterForm = () => {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setNote({ ok: false, text: "Enter a valid email address" });
    setBusy(true); setNote(null);
    try {
      const { data } = await api.post("/newsletter/subscribe", { email: email.trim() });
      setNote({ ok: true, text: data.message }); setEmail("");
    } catch (err) {
      setNote({ ok: false, text: errMsg(err) });
    } finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} noValidate className="mt-4 w-full">
      <div className="flex flex-wrap gap-2">
        <input type="email" aria-label="Email address" placeholder="Your email" value={email} onChange={(e) => setEmail(e.target.value)}
          className="flex-1 min-w-0 bg-white border border-gray-300 rounded-md px-3 py-2 focus:border-indigo-500 outline-none" />
        <button disabled={busy} className="bg-indigo-500 hover:bg-indigo-600 disabled:opacity-60 text-white rounded-md px-4 py-2 cursor-pointer">
          {busy ? "Subscribing…" : "Subscribe"}
        </button>
      </div>
      {note && <p role="status" className={`mt-2 text-sm ${note.ok ? "text-green-600" : "text-red-600"}`}>{note.text}</p>}
    </form>
  );
};
export default NewsletterForm;
