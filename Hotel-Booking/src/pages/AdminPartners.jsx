import React, { useCallback, useEffect, useState } from "react";
import { api, errMsg } from "../api/api";

const AdminPartners = () => {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [list, setList] = useState({ partners: [], pages: 1 });
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);

  const load = useCallback(async () => {
    setBusy(true); setError("");
    try { setList((await api.get("/partner/admin", { params: { status: status || undefined, page } })).data); }
    catch (e) { setError(errMsg(e)); }
    finally { setBusy(false); }
  }, [status, page]);
  useEffect(() => { load(); }, [load]);

  const open = async (id) => {
    try { setSelected((await api.get(`/partner/admin/${id}`)).data.partner); } catch (e) { setError(errMsg(e)); }
  };
  const decide = async (next) => {
    setBusy(true);
    try { setSelected((await api.patch(`/partner/admin/${selected._id}/status`, { status: next })).data.partner); await load(); }
    catch (e) { setError(errMsg(e)); setBusy(false); }
  };

  return (
    <div className="pt-28 pb-16 px-6 md:px-16 lg:px-32 text-gray-600">
      <h1 className="font-playfair text-3xl text-gray-800">Partner applications</h1>
      <select aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); setSelected(null); }} className="mt-4 border border-gray-300 rounded-md px-3 py-2">
        <option value="">All statuses</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option>
      </select>
      {error && <p role="alert" className="mt-3 text-red-600">{error}</p>}
      <div className="mt-6 grid gap-8 lg:grid-cols-2">
        <div>
          {busy && <p>Loading…</p>}
          {!busy && !list.partners.length && <p>No applications here.</p>}
          {list.partners.map((p) => (
            <button key={p._id} onClick={() => open(p._id)} className="flex w-full justify-between gap-3 border-b border-gray-200 py-3 text-left cursor-pointer hover:bg-gray-50">
              <span><b className="text-gray-800">{p.companyName}</b><br />{p.name}, {p.city}</span><span className="capitalize">{p.status}</span>
            </button>
          ))}
          <div className="mt-4 flex gap-4">
            <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="disabled:opacity-40">Previous</button>
            <button disabled={page >= list.pages} onClick={() => setPage(page + 1)} className="disabled:opacity-40">Next</button>
          </div>
        </div>
        {selected && (
          <div className="border border-gray-200 rounded-lg p-5 h-fit break-words">
            {[["Property", "companyName"], ["Owner", "name"], ["Email", "email"], ["Phone", "phone"], ["Website", "website"], ["Rooms", "numberOfRooms"], ["Address", "address"],
              ["City", "city"], ["State", "state"], ["Country", "country"], ["ZIP", "zipCode"], ["Message", "message"], ["Status", "status"]].map(([l, k]) => (
              <p key={k} className="py-1"><b>{l}:</b> {selected[k] || "Not provided"}</p>
            ))}
            <div className="mt-4 flex gap-3">
              <button disabled={busy || selected.status === "approved"} onClick={() => decide("approved")} className="bg-green-600 text-white rounded-md px-4 py-2 disabled:opacity-40">Approve</button>
              <button disabled={busy || selected.status === "rejected"} onClick={() => decide("rejected")} className="bg-red-600 text-white rounded-md px-4 py-2 disabled:opacity-40">Reject</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
export default AdminPartners;
