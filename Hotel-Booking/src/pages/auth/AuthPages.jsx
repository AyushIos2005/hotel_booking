// Copy to: Hotel-Booking/src/pages/auth/AuthPages.jsx
// Routes:  /login  /register  /forgot-password  /change-password
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api, errMsg } from "../../api/api";
import { useAuth } from "../../context/AuthContext";
import Captcha from "../../components/auth/Captcha";
import OtpInput from "../../components/auth/OtpInput";

const input = "w-full rounded border border-gray-300 px-3 py-2 outline-none focus:border-black";
const btn = "w-full rounded bg-black py-2.5 text-white disabled:opacity-50 cursor-pointer";

const Shell = ({ title, subtitle, children, footer }) => (
  <div className="flex min-h-[80vh] items-center justify-center px-4 py-24">
    <div className="w-full max-w-md space-y-4 rounded-xl bg-white p-8 shadow-lg">
      <div className="text-center">
        <h1 className="text-2xl font-semibold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-gray-500">{subtitle}</p>}
      </div>
      {children}
      {footer && <div className="pt-2 text-center text-sm text-gray-600">{footer}</div>}
    </div>
  </div>
);
const ErrorLine = ({ msg }) => (msg ? <p role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-600">{msg}</p> : null);
const InfoLine = ({ msg }) => (msg ? <p className="rounded bg-green-50 px-3 py-2 text-sm text-green-700">{msg}</p> : null);

// "Resend code (42s)" button with the server's 60s cooldown
const ResendButton = ({ email, purpose, onInfo, onError }) => {
  const [left, setLeft] = useState(60);
  useEffect(() => { if (left <= 0) return; const t = setTimeout(() => setLeft((l) => l - 1), 1000); return () => clearTimeout(t); }, [left]);
  const resend = async () => {
    try { await api.post("/auth/resend-otp", { email, purpose }); onInfo("A new code was sent"); setLeft(60); }
    catch (e) { onError(errMsg(e)); }
  };
  return (
    <button type="button" disabled={left > 0} onClick={resend} className="text-sm underline disabled:no-underline disabled:text-gray-400 cursor-pointer">
      {left > 0 ? `Resend code in ${left}s` : "Resend code"}
    </button>
  );
};

const PasswordField = ({ value, onChange, placeholder = "Password", autoComplete }) => {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder} autoComplete={autoComplete} className={input} required />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-2.5 text-xs text-gray-500 cursor-pointer">
        {show ? "Hide" : "Show"}
      </button>
    </div>
  );
};

// shared "enter the 6-digit code" step
const OtpStep = ({ email, purpose, onSubmit, busy, children }) => {
  const [otp, setOtp] = useState("");
  const [info, setInfo] = useState(""); const [err, setErr] = useState("");
  return (
    <form onSubmit={(e) => { e.preventDefault(); setErr(""); onSubmit(otp, setErr); }} className="space-y-4">
      <p className="text-center text-sm text-gray-600">Enter the 6-digit code we sent to <b>{email}</b></p>
      <OtpInput value={otp} onChange={setOtp} />
      {children}
      <ErrorLine msg={err} /><InfoLine msg={info} />
      <button disabled={busy || otp.length !== 6} className={btn}>{busy ? "Verifying…" : "Verify"}</button>
      <div className="text-center"><ResendButton email={email} purpose={purpose} onInfo={setInfo} onError={setErr} /></div>
    </form>
  );
};

// ------------------------------------------------------------------ LOGIN
export const Login = () => {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const from = useLocation().state?.from || "/";
  const captchaRef = useRef();
  const [form, setForm] = useState({ email: "", password: "" });
  const [captcha, setCaptcha] = useState({});
  const [step, setStep] = useState("credentials"); // credentials | login-otp | verify-email
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");

  const done = (data) => { setSession(data); navigate(from, { replace: true }); };

  const submit = async (e) => {
    e.preventDefault(); setErr(""); setBusy(true);
    try {
      const { data } = await api.post("/auth/login", { ...form, ...captcha });
      if (data.otpRequired) setStep("login-otp"); else done(data);
    } catch (e2) {
      if (e2.response?.data?.code === "EMAIL_NOT_VERIFIED") setStep("verify-email");
      else { setErr(errMsg(e2)); captchaRef.current?.reload(); }
    } finally { setBusy(false); }
  };

  const verify = (path) => async (otp, setError) => {
    setBusy(true);
    try { done((await api.post(path, { email: form.email, otp })).data); }
    catch (e2) { setError(errMsg(e2)); } finally { setBusy(false); }
  };

  if (step !== "credentials")
    return (
      <Shell title={step === "verify-email" ? "Verify your email" : "Two-step verification"}>
        <OtpStep email={form.email} purpose={step === "verify-email" ? "register" : "login"} busy={busy}
          onSubmit={verify(step === "verify-email" ? "/auth/verify-email" : "/auth/login/verify")} />
        <button onClick={() => setStep("credentials")} className="block w-full text-center text-sm text-gray-500 cursor-pointer">← Back</button>
      </Shell>
    );

  return (
    <Shell title="Welcome back" subtitle="Log in to continue"
      footer={<>New here? <Link to="/register" className="underline">Create an account</Link></>}>
      <form onSubmit={submit} className="space-y-3">
        <input type="email" placeholder="Email" autoComplete="email" value={form.email} required
          onChange={(e) => setForm({ ...form, email: e.target.value })} className={input} />
        <PasswordField value={form.password} onChange={(v) => setForm({ ...form, password: v })} autoComplete="current-password" />
        <Captcha ref={captchaRef} onChange={setCaptcha} />
        <ErrorLine msg={err} />
        <button disabled={busy} className={btn}>{busy ? "Please wait…" : "Log in"}</button>
        <div className="text-right"><Link to="/forgot-password" className="text-sm underline">Forgot password?</Link></div>
      </form>
    </Shell>
  );
};

// ------------------------------------------------------------------ REGISTER
export const Register = () => {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const captchaRef = useRef();
  const [form, setForm] = useState({ username: "", email: "", password: "" });
  const [captcha, setCaptcha] = useState({});
  const [otpSent, setOtpSent] = useState(false);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");

  const submit = async (e) => {
    e.preventDefault(); setErr(""); setBusy(true);
    try { await api.post("/auth/register", { ...form, ...captcha }); setOtpSent(true); }
    catch (e2) { setErr(errMsg(e2)); captchaRef.current?.reload(); } finally { setBusy(false); }
  };
  const verify = async (otp, setError) => {
    setBusy(true);
    try { setSession((await api.post("/auth/verify-email", { email: form.email, otp })).data); navigate("/", { replace: true }); }
    catch (e2) { setError(errMsg(e2)); } finally { setBusy(false); }
  };

  if (otpSent)
    return (
      <Shell title="Verify your email">
        <OtpStep email={form.email} purpose="register" busy={busy} onSubmit={verify} />
        <button onClick={() => setOtpSent(false)} className="block w-full text-center text-sm text-gray-500 cursor-pointer">← Edit details</button>
      </Shell>
    );

  return (
    <Shell title="Create your account" footer={<>Already registered? <Link to="/login" className="underline">Log in</Link></>}>
      <form onSubmit={submit} className="space-y-3">
        <input placeholder="Full name" autoComplete="name" value={form.username} required minLength={2} maxLength={50}
          onChange={(e) => setForm({ ...form, username: e.target.value })} className={input} />
        <input type="email" placeholder="Email" autoComplete="email" value={form.email} required
          onChange={(e) => setForm({ ...form, email: e.target.value })} className={input} />
        <PasswordField value={form.password} onChange={(v) => setForm({ ...form, password: v })} placeholder="Password (8+ chars, letters & numbers)" autoComplete="new-password" />
        <Captcha ref={captchaRef} onChange={setCaptcha} />
        <ErrorLine msg={err} />
        <button disabled={busy} className={btn}>{busy ? "Please wait…" : "Send verification code"}</button>
      </form>
    </Shell>
  );
};

// ------------------------------------------------------------------ FORGOT / RESET PASSWORD
export const ForgotPassword = () => {
  const navigate = useNavigate();
  const captchaRef = useRef();
  const [email, setEmail] = useState("");
  const [captcha, setCaptcha] = useState({});
  const [sent, setSent] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");

  const request = async (e) => {
    e.preventDefault(); setErr(""); setBusy(true);
    try { await api.post("/auth/forgot-password", { email, ...captcha }); setSent(true); }
    catch (e2) { setErr(errMsg(e2)); captchaRef.current?.reload(); } finally { setBusy(false); }
  };
  const reset = async (otp, setError) => {
    setBusy(true);
    try { await api.post("/auth/reset-password", { email, otp, newPassword }); navigate("/login", { replace: true, state: {} }); }
    catch (e2) { setError(errMsg(e2)); } finally { setBusy(false); }
  };

  if (sent)
    return (
      <Shell title="Reset password" subtitle="If an account exists, we emailed a code.">
        <OtpStep email={email} purpose="reset" busy={busy} onSubmit={reset}>
          <PasswordField value={newPassword} onChange={setNewPassword} placeholder="New password" autoComplete="new-password" />
        </OtpStep>
      </Shell>
    );
  return (
    <Shell title="Forgot password?" subtitle="We'll email you a verification code" footer={<Link to="/login" className="underline">Back to login</Link>}>
      <form onSubmit={request} className="space-y-3">
        <input type="email" placeholder="Email" value={email} required onChange={(e) => setEmail(e.target.value)} className={input} />
        <Captcha ref={captchaRef} onChange={setCaptcha} />
        <ErrorLine msg={err} />
        <button disabled={busy} className={btn}>{busy ? "Please wait…" : "Send code"}</button>
      </form>
    </Shell>
  );
};

// ------------------------------------------------------------------ CHANGE PASSWORD (logged in)
export const ChangePassword = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [current, setCurrent] = useState(""); const [next, setNext] = useState("");
  const [sent, setSent] = useState(false); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [done, setDone] = useState(false);

  const request = async (e) => {
    e.preventDefault(); setErr(""); setBusy(true);
    try { await api.post("/auth/change-password/request", { currentPassword: current }); setSent(true); }
    catch (e2) { setErr(errMsg(e2)); } finally { setBusy(false); }
  };
  const confirm = async (otp, setError) => {
    setBusy(true);
    try { await api.post("/auth/change-password/confirm", { currentPassword: current, newPassword: next, otp }); setDone(true); }
    catch (e2) { setError(errMsg(e2)); } finally { setBusy(false); }
  };

  if (done)
    return (
      <Shell title="Password changed ✅" subtitle="Your other devices were signed out.">
        <button onClick={() => navigate("/")} className={btn}>Go home</button>
      </Shell>
    );
  if (sent)
    return (
      <Shell title="Confirm password change">
        <OtpStep email={user?.email} purpose="change-password" busy={busy} onSubmit={confirm}>
          <PasswordField value={next} onChange={setNext} placeholder="New password" autoComplete="new-password" />
        </OtpStep>
      </Shell>
    );
  return (
    <Shell title="Change password" subtitle="We'll email you a code to confirm">
      <form onSubmit={request} className="space-y-3">
        <PasswordField value={current} onChange={setCurrent} placeholder="Current password" autoComplete="current-password" />
        <ErrorLine msg={err} />
        <button disabled={busy} className={btn}>{busy ? "Please wait…" : "Send code"}</button>
      </form>
    </Shell>
  );
};
