"use client";

import { useState } from "react";
import { Cloud, LoaderCircle, LockKeyhole, Mail, UserRound } from "lucide-react";

export function AuthScreen({
  onSubmit,
  notice,
}: {
  onSubmit: (mode: "login" | "register", name: string, email: string, password: string) => Promise<void>;
  notice?: string;
}) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await onSubmit(mode, name, email, password);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not authenticate.");
    } finally {
      setSubmitting(false);
    }
  };

  return <main className="flex min-h-screen items-center justify-center bg-[#f7f8fa] px-4 py-10 dark:bg-[#11141b]">
    <div className="w-full max-w-[410px] rounded-2xl border line surface p-7 shadow-panel sm:p-9">
      <div className="mb-7 flex items-center gap-2.5">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#625bf6] text-white"><Cloud size={22} /></span>
        <span className="text-[17px] font-semibold tracking-[-.4px] ink">CloudVault</span>
      </div>
      <h1 className="text-[21px] font-semibold tracking-[-.5px] ink">{mode === "login" ? "Welcome back" : "Create your account"}</h1>
      <p className="mt-1.5 text-[12px] muted">{mode === "login" ? "Sign in to access your cloud workspace." : "Create an account to start organizing your files."}</p>
      {notice && <p role="status" className="mt-4 rounded-lg bg-[#fff7e8] px-3 py-2 text-[10px] leading-5 text-[#956213] dark:bg-[#342c1d] dark:text-[#f3ca79]">{notice}</p>}
      <form onSubmit={submit} className="mt-6 space-y-4">
        {mode === "register" && <label className="block"><span className="mb-1.5 block text-[11px] font-medium ink">Full name</span><span className="flex h-10 items-center gap-2 rounded-lg border line px-3 focus-within:border-[#aaa5ff]"><UserRound size={15} className="muted" /><input autoComplete="name" required minLength={2} maxLength={80} value={name} onChange={(event) => setName(event.target.value)} className="min-w-0 flex-1 bg-transparent text-[12px] outline-none ink" placeholder="Your name" /></span></label>}
        <label className="block"><span className="mb-1.5 block text-[11px] font-medium ink">Email address</span><span className="flex h-10 items-center gap-2 rounded-lg border line px-3 focus-within:border-[#aaa5ff]"><Mail size={15} className="muted" /><input autoComplete="email" required type="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className="min-w-0 flex-1 bg-transparent text-[12px] outline-none ink" placeholder="you@example.com" /></span></label>
        <label className="block"><span className="mb-1.5 block text-[11px] font-medium ink">Password</span><span className="flex h-10 items-center gap-2 rounded-lg border line px-3 focus-within:border-[#aaa5ff]"><LockKeyhole size={15} className="muted" /><input autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={mode === "register" ? 12 : 1} maxLength={128} type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="min-w-0 flex-1 bg-transparent text-[12px] outline-none ink" placeholder={mode === "register" ? "At least 12 characters" : "Your password"} /></span>{mode === "register" && <span className="mt-1 block text-[10px] muted">Include an uppercase letter, a lowercase letter, and a number.</span>}</label>
        {error && <p role="alert" className="rounded-lg bg-[#fff1f1] px-3 py-2 text-[11px] leading-5 text-[#b23c3c] dark:bg-[#3b2528] dark:text-[#ffaaaa]">{error}</p>}
        <button disabled={submitting} className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#625bf6] text-[12px] font-semibold text-white hover:bg-[#554de5] disabled:cursor-not-allowed disabled:opacity-65">{submitting && <LoaderCircle size={15} className="animate-spin" />}{mode === "login" ? "Sign in" : "Create account"}</button>
      </form>
      <p className="mt-5 text-center text-[11px] muted">{mode === "login" ? "New to CloudVault?" : "Already have an account?"}{" "}<button onClick={() => { setError(""); setMode(mode === "login" ? "register" : "login"); }} className="font-semibold text-[#625bf6] hover:underline">{mode === "login" ? "Create an account" : "Sign in"}</button></p>
      <p className="mt-6 border-t line pt-4 text-center text-[10px] leading-5 muted">Connected to your configured CloudVault API. Use HTTPS for non-local deployments to protect your sign-in details in transit.</p>
    </div>
  </main>;
}
