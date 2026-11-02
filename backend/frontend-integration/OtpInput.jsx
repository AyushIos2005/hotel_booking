// Copy to: Hotel-Booking/src/components/auth/OtpInput.jsx
import React, { useRef } from "react";

const OtpInput = ({ value, onChange, length = 6 }) => {
  const refs = useRef([]);
  const digits = value.padEnd(length, " ").split("");

  const set = (i, ch) => {
    const arr = value.padEnd(length, " ").split("");
    arr[i] = ch || " ";
    onChange(arr.join("").replace(/\s+$/, ""));
  };
  return (
    <div className="flex justify-center gap-2" onPaste={(e) => {
      const p = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
      if (p) { e.preventDefault(); onChange(p); refs.current[Math.min(p.length, length - 1)]?.focus(); }
    }}>
      {digits.map((d, i) => (
        <input
          key={i} ref={(el) => (refs.current[i] = el)} inputMode="numeric" maxLength={1} autoComplete="one-time-code"
          value={d.trim()} aria-label={`Digit ${i + 1}`}
          onChange={(e) => { const ch = e.target.value.replace(/\D/g, ""); set(i, ch); if (ch && i < length - 1) refs.current[i + 1]?.focus(); }}
          onKeyDown={(e) => { if (e.key === "Backspace" && !d.trim() && i > 0) refs.current[i - 1]?.focus(); }}
          className="h-12 w-11 rounded border border-gray-300 text-center text-xl outline-none focus:border-black"
        />
      ))}
    </div>
  );
};

export default OtpInput;
