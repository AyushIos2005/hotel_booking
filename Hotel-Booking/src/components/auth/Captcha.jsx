import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { api, errMsg } from "../../api/api";

const Captcha = forwardRef(({ onChange }, ref) => {
  const [data, setData] = useState(null);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const latest = useRef(0); // ignore responses from older requests

  const load = useCallback(async () => {
    const id = ++latest.current;
    setText(""); setData(null); setError(""); setLoading(true);
    onChange?.({}); // drop the consumed captchaId immediately
    try {
      const { data } = await api.get("/auth/captcha");
      if (id !== latest.current) return;
      setData(data);
      onChange?.(data.enabled ? { captchaId: data.captchaId, captchaText: "" } : {});
    } catch (e) {
      if (id === latest.current) setError(errMsg(e));
    } finally {
      if (id === latest.current) setLoading(false);
    }
  }, [onChange]);

  useEffect(() => { load(); }, [load]);
  useImperativeHandle(ref, () => ({ reload: load }), [load]);

  if (loading) return <p className="text-sm text-gray-500">Loading captcha…</p>;
  if (error) return (
    <p role="alert" className="text-sm text-red-600">Captcha did not load: {error}{" "}
      <button type="button" onClick={load} className="underline cursor-pointer">Try again</button>
    </p>
  );
  if (!data?.enabled) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="h-[50px] w-[150px] overflow-hidden rounded border" dangerouslySetInnerHTML={{ __html: data.svg }} />
      <button type="button" onClick={load} aria-label="New captcha" className="text-xl cursor-pointer">⟳</button>
      <input value={text} maxLength={8} placeholder="Type the text" aria-label="Captcha text" autoComplete="off" required
        onChange={(e) => { setText(e.target.value); onChange?.({ captchaId: data.captchaId, captchaText: e.target.value }); }}
        className="min-w-0 flex-1 rounded border border-gray-300 px-3 py-2 outline-none" />
    </div>
  );
});

export default Captcha;
