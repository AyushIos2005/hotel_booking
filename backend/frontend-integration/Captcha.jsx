// Copy to: Hotel-Booking/src/components/auth/Captcha.jsx
// const captchaRef = useRef();  <Captcha ref={captchaRef} onChange={setCaptcha} />
// body: { ...form, ...captcha }   |   on any failed submit: captchaRef.current.reload()
import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useState } from "react";
import { api } from "../../api/api";

const Captcha = forwardRef(({ onChange }, ref) => {
  const [data, setData] = useState(null);
  const [text, setText] = useState("");

  const load = useCallback(async () => {
    setText("");
    try {
      const { data } = await api.get("/auth/captcha");
      setData(data);
      onChange?.(data.enabled ? { captchaId: data.captchaId, captchaText: "" } : {});
    } catch { setData(null); }
  }, [onChange]);

  useEffect(() => { load(); }, []); // eslint-disable-line
  useImperativeHandle(ref, () => ({ reload: load }));

  if (!data?.enabled) return null;
  return (
    <div className="flex items-center gap-2">
      <div className="h-[50px] w-[150px] overflow-hidden rounded border" dangerouslySetInnerHTML={{ __html: data.svg }} />
      <button type="button" onClick={load} title="New captcha" className="text-xl cursor-pointer">⟳</button>
      <input
        value={text} maxLength={8} placeholder="Type the text" autoComplete="off"
        onChange={(e) => { setText(e.target.value); onChange?.({ captchaId: data.captchaId, captchaText: e.target.value }); }}
        className="w-full rounded border border-gray-300 px-3 py-2 outline-none"
      />
    </div>
  );
});

export default Captcha;
