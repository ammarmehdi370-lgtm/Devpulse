"use client";

import React, { FormEvent, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Code2,
  Eye,
  EyeOff,
  Github,
  KeyRound,
  Layers,
  Loader2,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { AuthProvider, AuthUser, SignUpInput } from "../../services/authService";

const BrandLogo = dynamic(
  () => import("../BrandLogo").then((module) => module.BrandLogo),
  { ssr: false },
);

export type AuthStep =
  | "login"
  | "signup"
  | "verify-signup"
  | "verify-magic"
  | "inbox"
  | "password"
  | "forgot"
  | "reset-confirm"
  | "reset"
  | "reset-success"
  | "sso"
  | "sso-redirecting"
  | "sso-idp"
  | "sso-error"
  | "provider-connecting"
  | "provider-consent"
  | "provider-success"
  | "provider-cancelled"
  | "google-redirect"
  | "google-accounts"
  | "google-email"
  | "google-password"
  | "google-forgot-email"
  | "google-signup"
  | "google-mfa"
  | "google-consent"
  | "github-redirect"
  | "github-accounts"
  | "github-login"
  | "github-signup"
  | "github-mfa"
  | "github-authorize"
  | "gitlab-redirect"
  | "gitlab-accounts"
  | "gitlab-login"
  | "gitlab-signup"
  | "gitlab-mfa"
  | "gitlab-authorize"
  | "provider-return"
  | "provider-reset-confirm"
  | "provider-reset"
  | "sso-domain"
  | "sso-redirect"
  | "sso-login"
  | "sso-mfa"
  | "sso-return"
  | "profile"
  | "onboarding-goal"
  | "transition";

interface AuthFlowProps {
  step: AuthStep;
  email: string;
  setEmail: (email: string) => void;
  busy: boolean;
  error: string;
  clearError: () => void;
  provider: AuthProvider;
  user: AuthUser | null;
  devCode?: string;
  resetToken: string;
  onEmail: (email: string) => void;
  onSignup: (input: SignUpInput) => void;
  onVerify: (code: string) => void;
  onResend: () => void;
  onPassword: (email: string, password: string) => void;
  onForgot: (email: string) => void;
  onReset: (password: string) => void;
  onProvider: (provider: AuthProvider) => void;
  onProviderAllow: () => void;
  onProviderDeny: () => void;
  onSso: (value: string) => void;
  onSsoContinue: () => void;
  onProfile: (profile: { name: string; role: string; company: string }) => void;
  onGoal: (goal: string) => void;
  onNavigate: (step: AuthStep) => void;
  onBack: () => void;
  onRetry: () => void;
}

const buttonClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--ide-radius-md)] px-4 text-sm font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ide-focus-ring disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none";
const primaryClass = `${buttonClass} w-full bg-ide-accent text-ide-accent-fg hover:bg-ide-accent-hover`;
const secondaryClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--ide-radius-md)] border border-ide-border bg-ide-surface px-3 text-sm font-medium text-ide-text-strong transition-colors duration-200 hover:bg-ide-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ide-focus-ring disabled:opacity-60 motion-reduce:transition-none";
const inputClass =
  "min-h-11 w-full rounded-[var(--ide-radius-md)] border border-ide-border-control bg-ide-input-bg px-3 text-sm text-ide-text-strong placeholder:text-ide-text-placeholder focus:border-ide-accent focus:outline-none focus:ring-2 focus:ring-ide-focus-ring/30";
const fieldLabelClass = "mb-1.5 block text-xs font-medium text-ide-text-secondary";
const providerLabel = (provider: AuthProvider) =>
  provider === "github" ? "GitHub" : provider === "gitlab" ? "GitLab" : "Google";

const GoogleIcon = () => (
  <svg className="h-[18px] w-[18px]" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z" />
    <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z" />
    <path fill="#FBBC05" d="M12.6 27.7a12 12 0 0 1 0-7.4V15H5.8a20 20 0 0 0 0 18l6.8-5.3Z" />
    <path fill="#EA4335" d="M24 11.9c3 0 5.7 1 7.8 3.1l5.9-5.9C34.1 5.8 29.5 4 24 4A20 20 0 0 0 5.8 15l6.8 5.3c1.6-4.8 6.1-8.4 11.4-8.4Z" />
  </svg>
);

const ProviderButtons = ({
  onSelect,
  compact = false,
  showGoogle = true,
  disabled = false,
}: {
  onSelect: (provider: AuthProvider) => void;
  compact?: boolean;
  showGoogle?: boolean;
  disabled?: boolean;
}) => (
  <div className={`grid ${showGoogle ? "grid-cols-3" : "grid-cols-2"} gap-2`}>
    {(["google", "github", "gitlab"] as const).filter((provider) => showGoogle || provider !== "google").map((provider) => (
      <button
        key={provider}
        type="button"
        onClick={() => onSelect(provider)}
        disabled={disabled}
        className={`${secondaryClass} min-w-0 px-2 ${compact ? "min-h-9 text-xs" : ""}`}
        aria-label={`Continue with ${provider}`}
      >
        {provider === "google" ? (
          <GoogleIcon />
        ) : provider === "github" ? (
          <Github className="h-4 w-4" aria-hidden="true" />
        ) : (
          <svg className="h-4 w-4 text-[#FC6D26]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="m23.6 9.57-.03-.08-3.48-8.87a.89.89 0 0 0-1.68 0L15.35 8H8.65L5.59.62a.89.89 0 0 0-1.68 0L.43 9.49l-.03.08a5.9 5.9 0 0 0 2.08 6.74L12 23.4l9.52-7.09a5.9 5.9 0 0 0 2.08-6.74Z" />
          </svg>
        )}
        {providerLabel(provider)}
      </button>
    ))}
  </div>
);

const StrengthMeter = ({ password }: { password: string }) => {
  const score =
    Number(password.length >= 8) +
    Number(/\d/.test(password)) +
    Number(/[A-Z]/.test(password)) +
    Number(/[^A-Za-z0-9]/.test(password));
  return (
    <div className="mt-2" aria-live="polite">
      <div className="grid grid-cols-4 gap-1" aria-hidden="true">
        {[0, 1, 2, 3].map((index) => (
          <span
            key={index}
            className={`h-1 rounded-full ${index < score ? "bg-ide-success" : "bg-ide-border"}`}
          />
        ))}
      </div>
      <p className="mt-1 text-[11px] text-ide-muted">
        {password.length === 0 ? "Use at least 8 characters and one number" : score >= 3 ? "Strong password" : "Add a number and more variety"}
      </p>
    </div>
  );
};

const AuthFlow: React.FC<AuthFlowProps> = (props) => {
  const {
    step, email, setEmail, busy, error, clearError, provider, user, devCode,
    resetToken, onEmail, onSignup, onVerify, onResend,
    onPassword, onForgot, onReset, onProvider, onProviderAllow, onProviderDeny,
    onSso, onSsoContinue, onProfile, onGoal, onNavigate, onBack, onRetry,
  } = props;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [code, setCode] = useState(Array(6).fill(""));
  const [seconds, setSeconds] = useState(30);
  const [showPassword, setShowPassword] = useState(false);
  const [signup, setSignup] = useState({ name: "", password: "", company: "", accepted: false });
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [ssoValue, setSsoValue] = useState("");
  const [profile, setProfile] = useState({ name: user?.name || "", role: "", company: "" });
  const [goal, setGoal] = useState("");
  const [localError, setLocalError] = useState("");
  const codeRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    headingRef.current?.focus();
    clearError();
    setLocalError("");
    if (step === "profile" && user?.name) {
      setProfile((current) => ({
        ...current,
        name: current.name || user.name,
        company: current.company || user.company || "",
      }));
    }
    if (step === "verify-signup" || step === "verify-magic") {
      setCode(Array(6).fill(""));
      setSeconds(30);
    }
  }, [step, clearError, user]);

  useEffect(() => {
    if (seconds <= 0) return;
    const timer = window.setTimeout(() => setSeconds((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [seconds]);

  const focusHeading = (title: string, children?: React.ReactNode, trailing?: React.ReactNode) => (
    <header className="mb-5">
      <button type="button" onClick={onBack} className="mb-3 inline-flex items-center gap-1.5 text-xs text-ide-muted hover:text-ide-text-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ide-focus-ring">
        <ArrowLeft className="h-3.5 w-3.5" /> Back
      </button>
      <h1 ref={headingRef} tabIndex={-1} className="text-[28px] font-semibold leading-tight tracking-tight text-ide-text-strong">{title}</h1>
      {children && <p className="mt-2 text-sm leading-5 text-ide-muted">{children}</p>}
      {trailing}
    </header>
  );

  const message = error || localError;
  useEffect(() => {
    if (message.includes("30 seconds")) setSeconds(30);
  }, [message]);
  const errorBanner = message && (
    <div className="mb-4 rounded-lg border border-ide-danger/40 bg-ide-surface-danger px-3 py-2.5 text-sm text-ide-text-danger-soft" role="alert" aria-live="assertive">
      {message.includes("30 seconds") ? `Too many incorrect codes. Try again in ${seconds} seconds.` : message}
      {(message.toLowerCase().includes("try again") || message.toLowerCase().includes("network") || message.toLowerCase().includes("connection")) && (
        <button type="button" onClick={onRetry} disabled={message.includes("30 seconds") && seconds > 0} className="ml-2 font-semibold underline underline-offset-2 disabled:cursor-not-allowed disabled:opacity-60">Retry</button>
      )}
    </div>
  );

  const handleCodeChange = (index: number, value: string) => {
    const digits = value.replace(/\D/g, "");
    if (digits.length > 1) {
      const next = Array(6).fill("");
      digits.slice(0, 6).split("").forEach((digit, offset) => (next[offset] = digit));
      setCode(next);
      codeRefs.current[Math.min(digits.length, 6) - 1]?.focus();
      return;
    }
    const next = [...code];
    next[index] = digits;
    setCode(next);
    if (digits && index < 5) codeRefs.current[index + 1]?.focus();
  };

  const renderVerify = (isSignup: boolean) => (
    <>
      {focusHeading("Verify your email", <>Enter the six-digit code sent to <span className="font-medium text-ide-text-strong">{email}</span>.</>)}
      {errorBanner}
      {devCode && <div className="mb-3 inline-flex rounded-full border border-ide-accent/30 bg-ide-accent-soft px-2.5 py-1 text-xs text-ide-accent">Dev code: {devCode}</div>}
      <form onSubmit={(event) => { event.preventDefault(); onVerify(code.join("")); }} className="space-y-4">
        <div className="flex justify-between gap-1.5" role="group" aria-label="Six-digit verification code">
          {code.map((digit, index) => (
            <input
              key={index}
              ref={(element) => { codeRefs.current[index] = element; }}
              type="text"
              inputMode="numeric"
              autoComplete={index === 0 ? "one-time-code" : "off"}
              maxLength={6}
              aria-label={`Verification digit ${index + 1}`}
              value={digit}
              onChange={(event) => handleCodeChange(index, event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Backspace" && !digit && index > 0) codeRefs.current[index - 1]?.focus();
              }}
              onPaste={(event) => {
                const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
                if (pasted) { event.preventDefault(); handleCodeChange(0, pasted); }
              }}
              className="h-12 min-w-0 flex-1 rounded-lg border border-ide-border-control bg-ide-input-bg text-center text-lg font-semibold text-ide-text-strong focus:border-ide-accent focus:outline-none focus:ring-2 focus:ring-ide-focus-ring/30"
            />
          ))}
        </div>
        <button type="submit" className={primaryClass} disabled={busy || code.join("").length !== 6}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          Verify email
        </button>
      </form>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
        <button type="button" onClick={() => onNavigate(isSignup ? "signup" : "login")} className="text-ide-accent hover:underline">Change email</button>
        <button type="button" onClick={onResend} disabled={seconds > 0 || busy} className="text-ide-text-secondary hover:text-ide-text-strong disabled:cursor-default disabled:text-ide-muted">
          {seconds > 0 ? `Resend code in ${seconds}s` : "Resend code"}
        </button>
      </div>
      {isSignup && <p className="mt-4 text-center text-[11px] text-ide-muted">Your account is ready once your email is verified.</p>}
    </>
  );

  const renderForm = (event: FormEvent<HTMLFormElement>, submit: () => void) => {
    event.preventDefault();
    submit();
  };

  let content: React.ReactNode;
  switch (step) {
    case "login":
      content = (
        <>
          <div className="mb-4 flex items-center justify-between gap-3">
            <BrandLogo size="compact" />
            <span className="rounded-full border border-ide-border bg-ide-surface px-2.5 py-1 text-[10px] font-medium text-ide-muted">Cloud workspace</span>
          </div>
          <h1 ref={headingRef} tabIndex={-1} className="text-[30px] font-semibold leading-tight tracking-tight text-ide-text-strong">Welcome back</h1>
          <p className="mb-4 mt-1 text-sm text-ide-muted">Sign in to pick up where you left off.</p>
          {errorBanner}
          <button type="button" onClick={() => onProvider("google")} disabled={busy} className={`${primaryClass} mb-2.5 border border-ide-border bg-[var(--ide-color-google-button-bg)] text-[var(--ide-color-google-button-fg)] shadow-ide-shadow-card hover:brightness-95 active:brightness-90`}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleIcon />} Continue with Google
          </button>
          <div className="mb-1">
            <ProviderButtons compact showGoogle={false} disabled={busy} onSelect={onProvider} />
          </div>
          <button type="button" onClick={() => onNavigate("sso-domain")} className="mb-3 mt-1 flex min-h-9 w-full items-center justify-center gap-2 rounded-lg text-xs font-medium text-ide-text-secondary transition-colors hover:bg-ide-surface-hover hover:text-ide-text-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ide-focus-ring">
            <KeyRound className="h-3.5 w-3.5" /> Sign in with SSO
          </button>
          <div className="mb-3 flex items-center gap-3" aria-hidden="true">
            <span className="h-px flex-1 bg-ide-border" /><span className="text-[10px] uppercase tracking-[0.12em] text-ide-muted">or use work email</span><span className="h-px flex-1 bg-ide-border" />
          </div>
          <form onSubmit={(event) => renderForm(event, () => {
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setLocalError("Enter a valid work email address."); return; }
            onEmail(email.trim());
          })} className="space-y-2.5">
            <label htmlFor="auth-email" className={fieldLabelClass}>Work email</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ide-muted" aria-hidden="true" />
              <input id="auth-email" type="email" autoComplete="email" value={email} onChange={(event) => { setEmail(event.target.value); clearError(); setLocalError(""); }} placeholder="name@company.com" className={`${inputClass} pl-9`} aria-label="Work email" />
            </div>
            <button type="submit" disabled={busy} className={primaryClass}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Continue with email
              {!busy && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>
          <div className="mt-2 flex justify-between text-[11px]">
            <button type="button" onClick={() => onNavigate("password")} className="text-ide-text-secondary hover:text-ide-accent">Use password instead</button>
            <button type="button" onClick={() => onNavigate("forgot")} className="text-ide-text-secondary hover:text-ide-accent">Forgot password?</button>
          </div>
          <p className="mt-3 text-center text-[10px] leading-4 text-ide-muted">
            By continuing, you agree to our <a className="text-ide-text-secondary underline underline-offset-2" href="/terms">Terms</a> and <a className="text-ide-text-secondary underline underline-offset-2" href="/privacy">Privacy Policy</a>.
          </p>
          <p className="mt-2 text-center text-xs text-ide-text-secondary">
            New to Devpulse? <button type="button" onClick={() => onNavigate("signup")} className="font-semibold text-ide-accent hover:underline">Create an account</button>
          </p>
        </>
      );
      break;
    case "signup":
      content = (
        <>
          {focusHeading("Create your account", "Start building in your team's cloud workspace.")}
          {errorBanner}
          <form onSubmit={(event) => renderForm(event, () => {
            if (!signup.name.trim()) { setLocalError("Enter your name."); return; }
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setLocalError("Enter a valid work email address."); return; }
            if (signup.password.length < 8 || !/\d/.test(signup.password)) { setLocalError("Use at least 8 characters and include a number."); return; }
            if (!signup.accepted) { setLocalError("Accept the terms to create an account."); return; }
            onSignup({ name: signup.name, email: email.trim(), password: signup.password, company: signup.company });
          })} className="space-y-3">
            <div><label className={fieldLabelClass} htmlFor="signup-name">Full name</label><input id="signup-name" autoComplete="name" value={signup.name} onChange={(event) => setSignup({ ...signup, name: event.target.value })} className={inputClass} required /></div>
            <div><label className={fieldLabelClass} htmlFor="signup-email">Work email</label><input id="signup-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@company.com" className={inputClass} required /></div>
            <div><label className={fieldLabelClass} htmlFor="signup-password">Password</label><div className="relative"><input id="signup-password" type={showPassword ? "text" : "password"} autoComplete="new-password" value={signup.password} onChange={(event) => setSignup({ ...signup, password: event.target.value })} className={`${inputClass} pr-11`} required /><button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-ide-muted hover:text-ide-text-strong">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div><StrengthMeter password={signup.password} /></div>
            <div><label className={fieldLabelClass} htmlFor="signup-company">Company <span className="text-ide-muted">(optional)</span></label><input id="signup-company" autoComplete="organization" value={signup.company} onChange={(event) => setSignup({ ...signup, company: event.target.value })} className={inputClass} /></div>
            <label className="flex items-start gap-2 text-xs leading-4 text-ide-text-secondary"><input type="checkbox" checked={signup.accepted} onChange={(event) => setSignup({ ...signup, accepted: event.target.checked })} className="mt-0.5 accent-ide-accent" /><span>I agree to the <a href="/terms" className="underline underline-offset-2">Terms</a> and <a href="/privacy" className="underline underline-offset-2">Privacy Policy</a>.</span></label>
            <button type="submit" disabled={busy} className={primaryClass}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}Create account</button>
          </form>
          <div className="my-3 flex items-center gap-3"><span className="h-px flex-1 bg-ide-border" /><span className="text-[10px] text-ide-muted">OR SIGN UP WITH</span><span className="h-px flex-1 bg-ide-border" /></div>
          <ProviderButtons compact disabled={busy} onSelect={onProvider} />
          <p className="mt-3 text-center text-xs text-ide-text-secondary">Already have an account? <button type="button" onClick={() => onNavigate("login")} className="font-semibold text-ide-accent hover:underline">Sign in</button></p>
        </>
      );
      break;
    case "verify-signup":
    case "verify-magic":
      content = renderVerify(step === "verify-signup");
      break;
    case "inbox":
      content = (
        <div className="py-2 text-center">
          {focusHeading("Check your inbox", <>We sent a sign-in link and verification code to <strong className="break-all text-ide-text-strong">{email.replace(/^(.{1,2})[^@]*/, "$1•••")}</strong>.</>)}
          {errorBanner}
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-ide-border bg-ide-surface text-ide-accent"><Mail className="h-8 w-8" /></div>
          <p className="mb-4 text-xs text-ide-muted">For this UI demo, enter the six-digit code instead of opening a real email.</p>
          <a href="mailto:" className="mb-3 inline-flex items-center gap-1 text-xs font-medium text-ide-accent hover:underline">Open mail app <ArrowRight className="h-3 w-3" /></a>
          <button type="button" onClick={() => onNavigate("verify-magic")} className={`${primaryClass} mb-2`}>Enter verification code <ArrowRight className="h-4 w-4" /></button>
          <button type="button" onClick={onResend} disabled={busy || seconds > 0} className="mb-3 text-xs text-ide-text-secondary hover:text-ide-accent disabled:text-ide-muted">{seconds > 0 ? `Resend available in ${seconds}s` : "Resend sign-in link"}</button>
          <p className="text-xs text-ide-text-secondary">Wrong email? <button type="button" onClick={() => onNavigate("login")} className="text-ide-accent hover:underline">Use a different email</button></p>
        </div>
      );
      break;
    case "password":
      content = (
        <>
          {focusHeading("Sign in with password", "Use your work email and password.")}
          {errorBanner}
          <form onSubmit={(event) => renderForm(event, () => onPassword(email.trim(), password))} className="space-y-3">
            <div><label className={fieldLabelClass} htmlFor="password-email">Work email</label><input id="password-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} required /></div>
            <div><label className={fieldLabelClass} htmlFor="password-entry">Password</label><div className="relative"><input id="password-entry" type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className={`${inputClass} pr-11`} required /><button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)} className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-ide-muted">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></div>
            {process.env.NODE_ENV === "development" && <p className="text-[11px] text-ide-muted">Demo: dev-github@localhost.dev · Devpulse123!</p>}
            <div className="text-right"><button type="button" onClick={() => onNavigate("forgot")} className="text-xs text-ide-accent hover:underline">Forgot password?</button></div>
            <button type="submit" disabled={busy} className={primaryClass}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}Sign in</button>
          </form>
        </>
      );
      break;
    case "forgot":
      content = (
        <>
          {focusHeading("Reset your password", "Enter your work email and we'll send a secure reset link.")}
          {errorBanner}
          <form onSubmit={(event) => renderForm(event, () => onForgot(email.trim()))} className="space-y-3">
            <div><label className={fieldLabelClass} htmlFor="forgot-email">Work email</label><input id="forgot-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} required /></div>
            <button type="submit" disabled={busy} className={primaryClass}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}Send reset link</button>
          </form>
        </>
      );
      break;
    case "reset-confirm":
      content = (
        <div className="py-4 text-center">
          {focusHeading("Check your email", <>If an account exists for <strong className="text-ide-text-strong">{email}</strong>, you will receive a reset link.</>)}
          {errorBanner}
          <div className="my-4 rounded-xl border border-ide-border bg-ide-surface p-4 text-left">
            <p className="text-sm text-ide-text-secondary">Mock reset email received.</p>
            {resetToken ? (
              <button type="button" onClick={() => onNavigate("reset")} className="mt-3 text-sm font-semibold text-ide-accent hover:underline">Open password reset <ArrowRight className="ml-1 inline h-4 w-4" /></button>
            ) : <p className="mt-3 text-xs text-ide-muted">If no account exists, there is nothing to reset.</p>}
          </div>
          <button type="button" onClick={() => onNavigate("login")} className="text-xs text-ide-text-secondary hover:text-ide-accent">Back to sign in</button>
        </div>
      );
      break;
    case "reset":
      content = (
        <>
          {focusHeading("Choose a new password", "Make sure it is at least 8 characters and includes a number.")}
          {errorBanner}
          <form onSubmit={(event) => renderForm(event, () => {
            if (password.length < 8 || !/\d/.test(password)) { setLocalError("Use at least 8 characters and include a number."); return; }
            if (password !== confirmPassword) { setLocalError("Passwords do not match."); return; }
            if (!resetToken) { setLocalError("This reset link has expired. Request a new one."); return; }
            onReset(password);
          })} className="space-y-3">
            <div><label className={fieldLabelClass} htmlFor="new-password">New password</label><input id="new-password" type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className={inputClass} required /><StrengthMeter password={password} /></div>
            <div><label className={fieldLabelClass} htmlFor="confirm-password">Confirm password</label><input id="confirm-password" type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className={inputClass} required /></div>
            <button type="submit" disabled={busy} className={primaryClass}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}Save new password</button>
          </form>
        </>
      );
      break;
    case "reset-success":
      content = (
        <div className="py-5 text-center">
          {focusHeading("Password updated", "Your new password is ready to use.")}
          <CheckCircle2 className="mx-auto my-5 h-12 w-12 text-ide-success" />
          <button type="button" onClick={() => onNavigate("login")} className={primaryClass}>Back to sign in</button>
        </div>
      );
      break;
    case "sso":
      content = (
        <>
          {focusHeading("Sign in with SSO", "Enter your work email or your company's domain.")}
          {errorBanner}
          <form onSubmit={(event) => renderForm(event, () => onSso(ssoValue.trim()))} className="space-y-3">
            <div><label className={fieldLabelClass} htmlFor="sso-domain">Work email or domain</label><input id="sso-domain" value={ssoValue} onChange={(event) => setSsoValue(event.target.value)} placeholder="you@company.com" className={inputClass} required /></div>
            <button type="submit" disabled={busy} className={primaryClass}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}Continue with SSO</button>
          </form>
        </>
      );
      break;
    case "sso-redirecting":
      content = (
        <div className="py-8 text-center">
          {focusHeading("Redirecting to your identity provider", "Connecting to your organization's secure sign-in.")}
          <Loader2 className="mx-auto my-6 h-9 w-9 animate-spin text-ide-accent motion-reduce:animate-none" />
          <p className="text-xs text-ide-muted">This demo keeps the sign-in flow on this page.</p>
        </div>
      );
      break;
    case "sso-idp":
      content = (
        <div className="py-4 text-center">
          {focusHeading("Company sign-in", "Your organization uses a secure identity provider.")}
          <div className="mb-4 rounded-xl border border-ide-border bg-ide-surface p-4">
            <ShieldCheck className="mx-auto mb-2 h-8 w-8 text-ide-accent" />
            <p className="text-sm font-medium text-ide-text-strong">{email.split("@").pop() || "Company identity provider"}</p>
            <p className="mt-1 text-xs text-ide-muted">Continue to the mock company identity provider.</p>
          </div>
          <button type="button" onClick={onSsoContinue} disabled={busy} className={`${primaryClass} mb-2`}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}Continue securely</button>
          <button type="button" onClick={() => onNavigate("login")} className="text-xs text-ide-muted hover:text-ide-text-strong">Cancel</button>
        </div>
      );
      break;
    case "sso-error":
      content = (
        <div className="py-4 text-center">
          {focusHeading("We couldn't find your sign-in provider", "Ask your workspace admin to confirm your company domain.")}
          {errorBanner}
          <p className="mb-4 text-sm text-ide-muted">Contact your admin if you think this is a mistake.</p>
          <button type="button" onClick={() => onNavigate("sso")} className={`${primaryClass} mb-2`}>Try another domain</button>
          <button type="button" onClick={() => onNavigate("login")} className="text-xs text-ide-text-secondary hover:text-ide-accent">Back to sign in</button>
        </div>
      );
      break;
    case "provider-connecting":
      content = (
        <div className="py-8 text-center">
          {focusHeading(`Connecting to ${providerLabel(provider)}`, "Preparing a secure authorization request.")}
          <Loader2 className="mx-auto my-6 h-9 w-9 animate-spin text-ide-accent motion-reduce:animate-none" />
          <button type="button" onClick={onProviderDeny} className={secondaryClass}>Cancel</button>
        </div>
      );
      break;
    case "provider-consent":
      content = (
        <div className="py-4">
          {focusHeading("Authorize Devpulse", `${providerLabel(provider)} sign-in`)}
          {errorBanner}
          <div className="mb-4 rounded-xl border border-ide-border bg-ide-surface p-4">
            <div className="mb-3 flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-ide-accent" /><p className="text-sm font-semibold text-ide-text-strong">Devpulse wants to access:</p></div>
            <ul className="space-y-2 text-sm text-ide-text-secondary">
              {["your profile", "your email", "your repositories (read)"].map((item) => <li key={item} className="flex items-center gap-2"><Check className="h-4 w-4 text-ide-success" />{item}</li>)}
            </ul>
          </div>
          <button type="button" onClick={onProviderAllow} disabled={busy} className={`${primaryClass} mb-2`}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}Allow access</button>
          <button type="button" onClick={onProviderDeny} className="w-full py-2 text-xs text-ide-muted hover:text-ide-text-strong">Deny</button>
        </div>
      );
      break;
    case "provider-cancelled":
      content = (
        <div className="py-5 text-center">
          {focusHeading("Sign-in was cancelled", "No access was granted. You can try again whenever you're ready.")}
          <button type="button" onClick={() => onProvider(provider)} className={`${primaryClass} mb-2`}>Try again</button>
          <button type="button" onClick={() => onNavigate("login")} className="text-xs text-ide-text-secondary hover:text-ide-accent">Back to sign in</button>
        </div>
      );
      break;
    case "provider-success":
      content = (
        <div className="py-8 text-center">
          {focusHeading(`Signed in as ${user?.name || "Alex"}`, user?.email)}
          <CheckCircle2 className="mx-auto my-6 h-10 w-10 text-ide-success" />
          <p className="text-xs text-ide-muted">Opening your workspace...</p>
        </div>
      );
      break;
    case "profile":
      content = (
        <>
          {focusHeading("Finish setting up your profile", "A few details help personalize your workspace.", <div className="mt-4 flex items-center gap-2" aria-label="Onboarding step 1 of 2"><span className="h-1.5 flex-1 rounded-full bg-ide-accent" /><span className="h-1.5 flex-1 rounded-full bg-ide-border" /><span className="ml-1 text-[11px] text-ide-muted">Step 1 of 2</span></div>)}
          {errorBanner}
          <form onSubmit={(event) => renderForm(event, () => {
            const name = profile.name.trim() || user?.name?.trim() || "";
            if (!name) { setLocalError("Enter your name."); return; }
            onProfile({ ...profile, name });
          })} className="space-y-3">
            <div><label className={fieldLabelClass} htmlFor="profile-name">Name</label><input id="profile-name" autoComplete="name" value={profile.name || user?.name || ""} onChange={(event) => setProfile({ ...profile, name: event.target.value })} className={inputClass} required /></div>
            <div><label className={fieldLabelClass} htmlFor="profile-role">Role</label><input id="profile-role" value={profile.role} onChange={(event) => setProfile({ ...profile, role: event.target.value })} placeholder="Software engineer" className={inputClass} /></div>
            <div><label className={fieldLabelClass} htmlFor="profile-company">Company <span className="text-ide-muted">(optional)</span></label><input id="profile-company" autoComplete="organization" value={profile.company} onChange={(event) => setProfile({ ...profile, company: event.target.value })} className={inputClass} /></div>
            <div className="flex items-center gap-2"><button type="submit" disabled={busy} className={`${primaryClass} flex-1`}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}Continue</button><button type="button" disabled={busy} onClick={() => onProfile({ ...profile, name: profile.name || user?.name || "Alex" })} className={secondaryClass}>Skip</button></div>
          </form>
        </>
      );
      break;
    case "onboarding-goal":
      content = (
        <>
          {focusHeading("What do you want to do?", "Choose a starting point. You can change this anytime.")}
          {errorBanner}
          <div className="mb-4 flex items-center gap-2" aria-label="Onboarding step 2 of 2"><span className="h-1.5 flex-1 rounded-full bg-ide-accent" /><span className="h-1.5 flex-1 rounded-full bg-ide-accent" /><span className="ml-1 text-[11px] text-ide-muted">Step 2 of 2</span></div>
          <div className="space-y-2">
            {[
              { id: "repository", title: "Start from a repository", icon: Github, detail: "Connect a project and its source." },
              { id: "editor", title: "Open the editor", icon: Code2, detail: "Jump into a development environment." },
              { id: "workspaces", title: "Explore workspaces", icon: Layers, detail: "See your cloud workspace overview." },
            ].map((item) => {
              const Icon = item.icon;
              return <button type="button" key={item.id} onClick={() => setGoal(item.id)} className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors ${goal === item.id ? "border-ide-accent bg-ide-accent-soft" : "border-ide-border bg-ide-surface hover:bg-ide-surface-hover"}`} aria-pressed={goal === item.id}><Icon className="h-5 w-5 shrink-0 text-ide-accent" /><span className="min-w-0 flex-1"><span className="block text-sm font-medium text-ide-text-strong">{item.title}</span><span className="block text-xs text-ide-muted">{item.detail}</span></span>{goal === item.id && <Check className="h-4 w-4 text-ide-accent" />}</button>;
            })}
          </div>
          <div className="mt-4 flex items-center justify-between gap-3">
            <button type="button" onClick={onBack} className={secondaryClass}><ArrowLeft className="h-4 w-4" />Back</button>
            <button type="button" onClick={() => onGoal(goal || "workspaces")} disabled={busy} className={`${primaryClass} w-auto flex-1`}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}Skip and continue<ArrowRight className="h-4 w-4" /></button>
          </div>
        </>
      );
      break;
    case "transition":
      content = (
        <div className="py-12 text-center">
          <Sparkles className="mx-auto mb-4 h-9 w-9 animate-pulse text-ide-accent motion-reduce:animate-none" />
          <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold text-ide-text-strong">Preparing your workspace</h1>
          <p className="mt-2 text-sm text-ide-muted">Getting everything ready for you...</p>
          <div className="mx-auto mt-6 h-1.5 max-w-xs overflow-hidden rounded-full bg-ide-border"><span className="block h-full w-3/4 animate-pulse rounded-full bg-ide-accent motion-reduce:animate-none" /></div>
        </div>
      );
      break;
    default:
      content = null;
  }

  return (
    <div className="relative flex h-full min-h-0 min-w-0 flex-col overflow-y-auto overscroll-contain px-5 py-5 text-ide-text-strong sm:px-7 md:px-8" aria-busy={busy}>
      <div className="mx-auto flex w-full max-w-[390px] flex-1 flex-col justify-center">
        {content}
        {step === "signup" && error.includes("already exists") && (
          <button type="button" onClick={() => onNavigate("password")} className="mt-2 text-xs text-ide-accent hover:underline">Sign in with this email instead</button>
        )}
      </div>
    </div>
  );
};

export default AuthFlow;
