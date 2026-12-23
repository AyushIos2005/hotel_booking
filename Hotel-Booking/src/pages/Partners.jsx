import React, { useState } from "react";
import { api, errMsg } from "../api/api";

// [key, label, type, required, maxLength]
const FIELDS = [["name", "Owner name", "text", true, 100], ["email", "Email", "email", true, 254], ["phone", "Phone", "tel", true, 25],
  ["companyName", "Property name", "text", true, 150], ["website", "Website (optional)", "url", false, 200], ["numberOfRooms", "Number of rooms", "number", true],
  ["address", "Address", "text", true, 300], ["city", "City", "text", true, 100], ["state", "State", "text", true, 100],
  ["country", "Country", "text", true, 100], ["zipCode", "ZIP code", "text", true, 20], ["message", "Additional message (optional)", "textarea", false, 2000]];
const EMPTY = Object.fromEntries(FIELDS.map(([k]) => [k, ""]));

const validate = (f) => {
  const e = {};
  FIELDS.forEach(([k, , , req]) => { if (req && !f[k].trim()) e[k] = "This field is required"; });
  if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = "Enter a valid email address";
  const digits = f.phone.replace(/\D/g, "").length;
  if (f.phone && (!/^\+?[\d\s().-]+$/.test(f.phone.trim()) || digits < 7 || digits > 15)) e.phone = "Enter a valid phone number";
  if (f.numberOfRooms && !(Number.isInteger(+f.numberOfRooms) && +f.numberOfRooms > 0)) e.numberOfRooms = "Enter a whole number of 1 or more";
  if (f.website && !/^https?:\/\/[^\s]+\.[^\s]+$/i.test(f.website.trim())) e.website = "Start with http:// or https://";
  return e;
};

const Partners = () => {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [note, setNote] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const found = validate(form);
    setErrors(found); setNote(null);
    if (Object.keys(found).length) return setNote({ ok: false, text: "Please correct the highlighted fields" });
    setBusy(true);
    try {
      const { data } = await api.post("/partner/register", form);
      setNote({ ok: true, text: data.message }); setForm(EMPTY);
    } catch (err) {
      setErrors(err.response?.data?.errors || {}); setNote({ ok: false, text: errMsg(err) });
    } finally { setBusy(false); }
  };

  return (
    <div className="pt-24 pb-16 text-gray-600">
      <header className="bg-gray-900 text-white px-6 md:px-16 lg:px-32 py-16">
        <h1 className="font-playfair text-4xl md:text-5xl">Partner with QuickStay</h1>
        <p className="mt-4 max-w-xl text-gray-300">Tell us about your property and apply to work with us.</p>
      </header>
      <div className="max-w-5xl mx-auto px-6 mt-12 grid gap-10 lg:grid-cols-[1fr_2fr]">
        <section>
          <h2 className="font-playfair text-2xl text-gray-800">Why partner</h2>
          <ul className="mt-4 space-y-3 list-disc pl-5">
            <li>List your rooms with photos, prices and amenities.</li>
            <li>See bookings for your hotel on an owner dashboard.</li>
            <li>Turn room availability on or off yourself.</li>
          </ul>
          <p className="mt-6 text-sm">Approval does not create a hotel listing. You still register your hotel through your QuickStay account.</p>
        </section>
        <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
          {FIELDS.map(([k, label, type, , max]) => {
            const Tag = type === "textarea" ? "textarea" : "input";
            return (
              <label key={k} className={`text-sm ${k === "message" || k === "address" ? "sm:col-span-2" : ""}`}>
                {label}
                <Tag type={type === "textarea" ? undefined : type} rows={type === "textarea" ? 4 : undefined} min={type === "number" ? 1 : undefined}
                  maxLength={max} value={form[k]} aria-invalid={!!errors[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                  className={`mt-1 w-full rounded-md border px-3 py-2 outline-none focus:border-indigo-500 ${errors[k] ? "border-red-400" : "border-gray-300"}`} />
                {errors[k] && <span className="text-red-600">{errors[k]}</span>}
              </label>
            );
          })}
          <div className="sm:col-span-2">
            <button disabled={busy} className="bg-indigo-500 hover:bg-indigo-600 disabled:opacity-60 text-white rounded-md px-6 py-2.5 cursor-pointer">{busy ? "Sending…" : "Send application"}</button>
            {note && <p role="status" className={`mt-3 ${note.ok ? "text-green-600" : "text-red-600"}`}>{note.text}</p>}
          </div>
        </form>
      </div>
    </div>
  );
};
export default Partners;
