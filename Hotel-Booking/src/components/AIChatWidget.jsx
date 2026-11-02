// Copy to: Hotel-Booking/src/components/AIChatWidget.jsx
// Then in App.jsx (inside the non-owner part):  {!isOwnerPath && <AIChatWidget />}
import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useApi } from "../api/api";
import { useSocket } from "../api/socket";

const AIChatWidget = () => {
  const api = useApi();
  const socket = useSocket();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    { role: "model", text: "Hi! Tell me what kind of stay you want — city, budget, amenities. Hinglish bhi chalega 🙂" },
  ]);
  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, open]);

  const patchLast = (fn) => setMessages((m) => m.map((x, i) => (i === m.length - 1 ? fn(x) : x)));

  const send = async (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;
    const history = messages.slice(1).map(({ role, text }) => ({ role, text })); // skip greeting
    setMessages((m) => [...m, { role: "user", text }]);
    setInput("");
    setLoading(true);

    // Live streaming over Socket.IO (words appear as they are generated)
    if (socket?.connected) {
      setMessages((m) => [...m, { role: "model", text: "" }]);
      const off = () => { socket.off("chat:chunk", onChunk); socket.off("chat:done", onDone); socket.off("chat:error", onErr); setLoading(false); };
      const onChunk = ({ text: t }) => patchLast((x) => ({ ...x, text: x.text + t }));
      const onDone = ({ rooms }) => { patchLast((x) => ({ ...x, rooms })); off(); };
      const onErr = ({ message }) => { patchLast((x) => ({ ...x, text: x.text || message })); off(); };
      socket.on("chat:chunk", onChunk); socket.on("chat:done", onDone); socket.on("chat:error", onErr);
      socket.emit("chat:send", { message: text, history });
      return;
    }

    // Fallback: normal HTTP request
    try {
      const { data } = await api.post("/ai/chat", { message: text, history });
      setMessages((m) => [...m, { role: "model", text: data.reply, rooms: data.rooms }]);
    } catch (err) {
      setMessages((m) => [...m, { role: "model", text: err.response?.data?.message || "Something went wrong. Try again." }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {open && (
        <div className="mb-3 flex h-[28rem] w-80 flex-col overflow-hidden rounded-xl bg-white shadow-2xl sm:w-96">
          <div className="flex items-center justify-between bg-black px-4 py-3 text-white">
            <p className="font-medium">QuickStay Concierge</p>
            <button onClick={() => setOpen(false)} className="text-xl leading-none cursor-pointer">×</button>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto p-3 text-sm">
            {messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? "text-right" : ""}>
                <p className={`inline-block max-w-[85%] whitespace-pre-wrap rounded-lg px-3 py-2 ${m.role === "user" ? "bg-black text-white" : "bg-gray-100 text-gray-800"}`}>
                  {m.text}
                </p>
                {m.rooms?.length > 0 && (
                  <div className="mt-2 space-y-2">
                    {m.rooms.slice(0, 3).map((r) => (
                      <Link key={r._id} to={`/rooms/${r._id}`} onClick={() => { setOpen(false); scrollTo(0, 0); }}
                        className="flex items-center gap-3 rounded-lg border p-2 text-left hover:bg-gray-50">
                        {r.image && <img src={r.image} alt="" className="h-12 w-16 rounded object-cover" />}
                        <span>
                          <span className="block font-medium">{r.hotel} <span className="text-xs text-gray-500">({r.roomType})</span></span>
                          <span className="text-xs text-gray-500">{r.city} · ₹{r.pricePerNight}/night</span>
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {loading && !messages.at(-1)?.text && <p className="text-gray-400">Typing…</p>}
            <div ref={endRef} />
          </div>
          <form onSubmit={send} className="flex gap-2 border-t p-2">
            <input value={input} onChange={(e) => setInput(e.target.value)} maxLength={500}
              placeholder="e.g. Dubai me pool wala room under 300"
              className="flex-1 rounded border border-gray-200 px-3 py-2 text-sm outline-none" />
            <button disabled={loading} className="rounded bg-black px-4 text-sm text-white disabled:opacity-50 cursor-pointer">Send</button>
          </form>
        </div>
      )}
      <button onClick={() => setOpen((o) => !o)}
        className="ml-auto flex h-14 w-14 items-center justify-center rounded-full bg-black text-2xl text-white shadow-lg cursor-pointer">
        {open ? "×" : "✦"}
      </button>
    </div>
  );
};

export default AIChatWidget;
