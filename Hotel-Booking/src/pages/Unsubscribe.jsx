import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api, errMsg } from "../api/api";

// A button, not an automatic call: mail scanners open links on their own
const Unsubscribe = () => {
  const [params] = useSearchParams();
  const email = params.get("email"), token = params.get("token");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const submit = async () => {
    setBusy(true);
    try { setNote((await api.post("/newsletter/unsubscribe", { email, token })).data.message); }
    catch (e) { setNote(errMsg(e)); }
    finally { setBusy(false); }
  };
  return (
    <div className="pt-32 pb-20 px-6 text-center text-gray-600">
      <h1 className="font-playfair text-3xl text-gray-800">Unsubscribe</h1>
      {email && token ? (<>
        <p className="mt-3 break-all">Stop newsletter emails to {email}?</p>
        <button disabled={busy} onClick={submit} className="mt-4 bg-indigo-500 text-white rounded-md px-5 py-2 disabled:opacity-60">{busy ? "Unsubscribing…" : "Unsubscribe"}</button>
      </>) : <p className="mt-3">Open the unsubscribe link from your email.</p>}
      <p role="status" className="mt-4">{note}</p>
    </div>
  );
};
export default Unsubscribe;
