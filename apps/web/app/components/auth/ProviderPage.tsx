"use client";

import React, { FormEvent, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Github,
  Globe2,
  Loader2,
  Mail,
  ShieldCheck,
  Trash2,
  UserRound,
} from "lucide-react";
import type {
  AccountProvider,
  AuthProvider,
  KnownProviderAccount,
  ProviderAccountInput,
} from "../../services/authService";
import type { AuthStep } from "./AuthFlow";

interface ProviderPageProps {
  step: AuthStep;
  provider: AuthProvider;
  domain: string;
  email: string;
  setEmail: (value: string) => void;
  identifier: string;
  setIdentifier: (value: string) => void;
  accounts: KnownProviderAccount[];
  busy: boolean;
  error: string;
  notice: string;
  rateLimitSeconds: number;
  devCode?: string;
  resetToken: string;
  onBack: () => void;
  onNavigate: (step: AuthStep) => void;
  onRetry: () => void;
  onChooseAccount: (email: string) => void;
  onRemoveAccount: (provider: AccountProvider, email: string, domain?: string) => void;
  onUseAnother: () => void;
  onProviderSubmit: (identifier: string, password: string) => void;
  onProviderCreate: (input: ProviderAccountInput) => void;
  onProviderMfa: (code: string) => void;
  onProviderAuthorize: (allowed: boolean, grantOrganizations?: boolean) => void;
  onProviderForgot: (identifier: string) => void;
  onOpenProviderReset: () => void;
  onProviderReset: (password: string) => void;
  onSsoLookup: (value: string) => void;
  onSsoSubmit: (domain: string, identifier: string, password: string) => void;
  onSsoMfaCode: (code: string) => void;
  onSsoPush: () => void;
  onSsoResend: () => void;
}

const button =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--ide-radius-md)] px-4 text-sm font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ide-focus-ring disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none";
const primary =
  `${button} w-full bg-ide-accent text-ide-accent-fg hover:bg-ide-accent-hover`;
const secondary =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-[var(--ide-radius-md)] border border-ide-border bg-ide-surface px-3 text-sm font-medium text-ide-text-strong transition-colors duration-200 hover:bg-ide-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ide-focus-ring disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none";
const input =
  "min-h-11 w-full rounded-[var(--ide-radius-md)] border border-ide-border-control bg-ide-input-bg px-3 text-sm text-ide-text-strong placeholder:text-ide-text-placeholder focus:border-ide-accent focus:outline-none focus:ring-2 focus:ring-ide-focus-ring/30";
const label = "mb-1.5 block text-xs font-medium text-ide-text-secondary";

const labelForProvider = (provider: AuthProvider) =>
  provider === "github" ? "GitHub" : provider === "gitlab" ? "GitLab" : "Google";

const ProviderMark = ({ provider }: { provider: AuthProvider | "sso" }) => {
  if (provider === "google") {
    return (
      <svg className="h-5 w-5" viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z" />
        <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z" />
        <path fill="#FBBC05" d="M12.6 27.7a12 12 0 0 1 0-7.4V15H5.8a20 20 0 0 0 0 18l6.8-5.3Z" />
        <path fill="#EA4335" d="M24 11.9c3 0 5.7 1 7.8 3.1l5.9-5.9C34.1 5.8 29.5 4 24 4A20 20 0 0 0 5.8 15l6.8 5.3c1.6-4.8 6.1-8.4 11.4-8.4Z" />
      </svg>
    );
  }
  if (provider === "github") return <Github className="h-5 w-5 text-ide-text-strong" aria-hidden="true" />;
  if (provider === "gitlab") {
    return (
      <svg className="h-5 w-5 text-[#FC6D26]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="m23.6 9.57-.03-.08-3.48-8.87a.89.89 0 0 0-1.68 0L15.35 8H8.65L5.59.62a.89.89 0 0 0-1.68 0L.43 9.49l-.03.08a5.9 5.9 0 0 0 2.08 6.74L12 23.4l9.52-7.09a5.9 5.9 0 0 0 2.08-6.74Z" />
      </svg>
    );
  }
  return <Building2 className="h-5 w-5 text-ide-accent" aria-hidden="true" />;
};

const CodeInputs = ({
  onSubmit,
  disabled,
}: {
  onSubmit: (code: string) => void;
  disabled: boolean;
}) => {
  const [digits, setDigits] = useState(Array(6).fill(""));
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const setDigit = (index: number, value: string) => {
    const text = value.replace(/\D/g, "");
    if (text.length > 1) {
      const next = Array(6).fill("");
      text.slice(0, 6).split("").forEach((digit, offset) => (next[offset] = digit));
      setDigits(next);
      refs.current[Math.min(text.length, 6) - 1]?.focus();
      return;
    }
    const next = [...digits];
    next[index] = text;
    setDigits(next);
    if (text && index < 5) refs.current[index + 1]?.focus();
  };
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(digits.join(""));
      }}
    >
      <div className="flex justify-between gap-1.5" role="group" aria-label="Six-digit verification code">
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(element) => { refs.current[index] = element; }}
            aria-label={`Verification digit ${index + 1}`}
            autoComplete={index === 0 ? "one-time-code" : "off"}
            inputMode="numeric"
            maxLength={6}
            value={digit}
            onChange={(event) => setDigit(index, event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Backspace" && !digit && index > 0) refs.current[index - 1]?.focus();
            }}
            onPaste={(event) => {
              const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
              if (pasted) {
                event.preventDefault();
                setDigit(0, pasted);
              }
            }}
            className="h-12 min-w-0 flex-1 rounded-lg border border-ide-border-control bg-ide-input-bg text-center text-lg font-semibold text-ide-text-strong focus:border-ide-accent focus:outline-none focus:ring-2 focus:ring-ide-focus-ring/30"
          />
        ))}
      </div>
      <button type="submit" className={primary} disabled={disabled || digits.join("").length !== 6}>
        {disabled ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : <Check className="h-4 w-4" />}
        Verify code
      </button>
    </form>
  );
};

const AccountChooser = ({
  accounts,
  provider,
  domain,
  onChoose,
  onRemove,
}: {
  accounts: KnownProviderAccount[];
  provider: AccountProvider;
  domain?: string;
  onChoose: (email: string) => void;
  onRemove: (provider: AccountProvider, email: string, domain?: string) => void;
}) => (
  <div className="space-y-2">
    {accounts.map((account) => (
      <div
        key={`${account.provider}:${account.domain || ""}:${account.email}`}
        className="group flex min-w-0 items-center gap-2 rounded-xl border border-ide-border bg-ide-surface p-2.5 transition-colors hover:bg-ide-surface-hover focus-within:bg-ide-surface-hover"
      >
        <button type="button" onClick={() => onChoose(account.email)} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ide-focus-ring">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ide-accent-soft text-sm font-semibold text-ide-accent">{account.avatarInitial || "U"}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-ide-text-strong">{account.name}</span>
            <span className="block truncate text-xs text-ide-muted">{account.email}</span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-ide-muted" />
        </button>
        <button
          type="button"
          onClick={() => onRemove(provider, account.email, domain)}
          className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-md px-2 text-[11px] text-ide-muted opacity-100 transition-opacity hover:text-ide-danger focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ide-focus-ring sm:opacity-0 sm:group-hover:opacity-100"
          aria-label={`Remove ${account.email}`}
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Remove</span>
        </button>
      </div>
    ))}
  </div>
);

const ProviderPage: React.FC<ProviderPageProps> = (props) => {
  const {
    step, provider, domain, email, setEmail, identifier, setIdentifier, accounts,
    busy, error, notice, rateLimitSeconds, devCode, resetToken, onBack, onChooseAccount,
    onNavigate, onRetry,
    onRemoveAccount, onUseAnother, onProviderSubmit, onProviderCreate,
    onProviderMfa, onProviderAuthorize, onProviderForgot, onOpenProviderReset, onProviderReset,
    onSsoLookup, onSsoSubmit, onSsoMfaCode, onSsoPush, onSsoResend,
  } = props;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstInputRef = useRef<HTMLInputElement>(null);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createEmail, setCreateEmail] = useState("");
  const [createUsername, setCreateUsername] = useState("");
  const [createPassword, setCreatePassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [grantOrganizations, setGrantOrganizations] = useState(false);
  const [useCode, setUseCode] = useState(false);
  const [localError, setLocalError] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [resetConfirm, setResetConfirm] = useState("");
  const [ssoDomainInput, setSsoDomainInput] = useState(domain);
  const [pushSent, setPushSent] = useState(false);

  useEffect(() => {
    headingRef.current?.focus();
    setLocalError("");
    setPassword("");
    setUseCode(false);
    if (step === "google-email" || step === "google-password" || step === "github-login" || step === "gitlab-login" || step === "sso-login") {
      window.setTimeout(() => firstInputRef.current?.focus(), 0);
    }
  }, [step]);

  const providerName = labelForProvider(provider);
  const isSso = step.startsWith("sso-");
  const providerForPage: AuthProvider = step.startsWith("github-")
    ? "github"
    : step.startsWith("gitlab-")
      ? "gitlab"
      : provider;
  const screenName = isSso ? "SSO" : providerName;
  const firstAccount = accounts[0];
  const companyName = domain.split(".")[0] || "";
  const message = rateLimitSeconds > 0
    ? `Too many attempts. Try again in ${rateLimitSeconds} seconds.`
    : error || localError;
  const errorBanner = message && (
    <div role="alert" aria-live="assertive" className="mb-4 rounded-lg border border-ide-danger/40 bg-ide-surface-danger px-3 py-2.5 text-sm text-ide-text-danger-soft">
      <p>{message}</p>
      {error && <button type="button" onClick={onRetry} disabled={rateLimitSeconds > 0} className="mt-1 font-semibold underline underline-offset-2 disabled:cursor-not-allowed disabled:opacity-60">Retry</button>}
    </div>
  );

  const heading = (
    title: string,
    description?: React.ReactNode,
  ) => (
    <header className="mb-5 text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-ide-border bg-ide-surface">
        {isSso ? (
          <span className="text-lg font-semibold text-ide-accent">{(domain || "S").slice(0, 1).toUpperCase()}</span>
        ) : <ProviderMark provider={providerForPage} />}
      </div>
      <h1 ref={headingRef} tabIndex={-1} className="text-[26px] font-semibold leading-tight tracking-tight text-ide-text-strong">{title}</h1>
      {description && <p className="mt-2 text-sm leading-5 text-ide-muted">{description}</p>}
    </header>
  );

  const submitForm = (event: FormEvent<HTMLFormElement>, submit: () => void) => {
    event.preventDefault();
    setLocalError("");
    submit();
  };

  const googlePasswordForm = (
    <>
      <div className="mb-4 flex items-center justify-between gap-3 rounded-full border border-ide-border bg-ide-surface px-3 py-2">
        <button type="button" onClick={onBack} aria-label="Choose another Google account" className="rounded-full p-1 text-ide-muted hover:bg-ide-surface-hover hover:text-ide-text-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ide-focus-ring"><ArrowLeft className="h-4 w-4" /></button>
        <span className="min-w-0 truncate text-xs text-ide-text-secondary">{identifier || email}</span>
        <UserRound className="h-4 w-4 shrink-0 text-ide-muted" />
      </div>
      {errorBanner}
      <form onSubmit={(event) => submitForm(event, () => onProviderSubmit(identifier || email, password))} className="space-y-3">
        <div>
          <label htmlFor="provider-password" className={label}>Password</label>
          <div className="relative">
            <input ref={firstInputRef} id="provider-password" type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className={`${input} pr-11`} required />
            <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((value) => !value)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-ide-muted hover:text-ide-text-strong">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
          </div>
        </div>
        <button type="button" onClick={() => onProviderForgot(identifier || email)} className="text-xs font-medium text-ide-accent hover:underline">Forgot password?</button>
        <button type="submit" disabled={busy} className={primary}>{busy && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />}Next</button>
      </form>
    </>
  );

  let content: React.ReactNode;
  switch (step) {
    case "google-redirect":
    case "github-redirect":
    case "gitlab-redirect":
    case "sso-redirect":
      content = (
        <div className="py-8 text-center">
          {heading(`Redirecting to ${step === "sso-redirect" ? "your identity provider" : providerName}...`, "Preparing a secure sign-in preview.")}
          <Loader2 className="mx-auto my-6 h-9 w-9 animate-spin text-ide-accent motion-reduce:animate-none" />
          <button type="button" onClick={onBack} className={secondary}>Cancel</button>
        </div>
      );
      break;
    case "google-accounts":
      content = (
        <>
          {heading("Choose an account", "Continue to Devpulse with a remembered Google account.")}
          {errorBanner}
          <AccountChooser accounts={accounts} provider="google" onChoose={onChooseAccount} onRemove={onRemoveAccount} />
          <button type="button" onClick={onUseAnother} className={`${secondary} mt-3 w-full`}><UserRound className="h-4 w-4" />Use another account</button>
        </>
      );
      break;
    case "github-accounts":
    case "gitlab-accounts":
      content = (
        <>
          {heading(`${providerName} account`, "Choose an account to continue.")}
          {errorBanner}
          {firstAccount && (
            <div className="group mb-3 rounded-xl border border-ide-border bg-ide-surface p-4">
              <button type="button" onClick={() => onChooseAccount(firstAccount.email)} className="flex w-full items-center gap-3 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ide-focus-ring">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-ide-accent-soft font-semibold text-ide-accent">{firstAccount.avatarInitial}</span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-ide-text-strong">Continue as @{firstAccount.username}</span><span className="block truncate text-xs text-ide-muted">{firstAccount.email}</span></span>
                <ArrowRight className="h-4 w-4 text-ide-muted" />
              </button>
              <button type="button" onClick={() => onRemoveAccount(providerForPage, firstAccount.email)} className="mt-3 text-xs text-ide-muted opacity-100 transition-opacity hover:text-ide-danger focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100">Remove account</button>
            </div>
          )}
          {accounts.length > 1 && <AccountChooser accounts={accounts.slice(1)} provider={providerForPage} onChoose={onChooseAccount} onRemove={onRemoveAccount} />}
          <button type="button" onClick={onUseAnother} className={`${secondary} mt-3 w-full`}><UserRound className="h-4 w-4" />Use a different account</button>
        </>
      );
      break;
    case "google-email":
      content = (
        <>
          {heading("Sign in", "Use your Google account to continue to Devpulse.")}
          {errorBanner}
          <form onSubmit={(event) => submitForm(event, () => {
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier.trim())) {
              setLocalError("Enter a valid email address.");
              return;
            }
            onProviderSubmit(identifier.trim(), "");
          })} className="space-y-3">
            <div><label className={label} htmlFor="google-email">Email or phone</label><input ref={firstInputRef} id="google-email" type="email" autoComplete="email" value={identifier} onChange={(event) => setIdentifier(event.target.value)} className={input} required /></div>
            <button type="button" onClick={() => onNavigate("google-forgot-email")} className="text-xs font-medium text-ide-accent hover:underline">Forgot email?</button>
            <button type="submit" disabled={busy} className={primary}>{busy && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />}Next</button>
          </form>
          <button type="button" onClick={() => onNavigate("google-signup")} className="mt-4 text-xs font-medium text-ide-accent hover:underline">Create account</button>
        </>
      );
      break;
    case "google-forgot-email":
      content = (
        <>
          {heading("Find your Google account", "Enter a recovery email address or phone number you may have used.")}
          {errorBanner}
          <form onSubmit={(event) => submitForm(event, () => {
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier.trim())) {
              setLocalError("Enter a valid recovery email address.");
              return;
            }
            onProviderSubmit(identifier.trim(), "");
          })} className="space-y-3">
            <div><label className={label} htmlFor="google-recovery-email">Recovery email</label><input ref={firstInputRef} id="google-recovery-email" type="email" value={identifier} onChange={(event) => setIdentifier(event.target.value)} className={input} required /></div>
            <button type="submit" className={primary}>Next</button>
          </form>
        </>
      );
      break;
    case "google-password":
      content = (
        <>
          {heading("Welcome", "Enter your password to continue.")}
          {googlePasswordForm}
        </>
      );
      break;
    case "github-login":
    case "gitlab-login":
      content = (
        <>
          {heading(step === "github-login" ? "Sign in to GitHub" : "Sign in to GitLab", "Use your account credentials to continue.")}
          {errorBanner}
          <form onSubmit={(event) => submitForm(event, () => {
            if (!identifier.trim() || !password) {
              setLocalError("Enter your username or email and password.");
              return;
            }
            onProviderSubmit(identifier.trim(), password);
          })} className="space-y-3">
            <div><label className={label} htmlFor="provider-identifier">Username or email</label><input ref={firstInputRef} id="provider-identifier" autoComplete="username" value={identifier} onChange={(event) => setIdentifier(event.target.value)} className={input} required /></div>
            <div>
              <label className={label} htmlFor="provider-password">{providerName} password</label>
              <div className="relative">
                <input id="provider-password" type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className={`${input} pr-11`} required />
                <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((value) => !value)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-ide-muted hover:text-ide-text-strong">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
              </div>
            </div>
            {providerForPage === "gitlab" && <label className="flex items-center gap-2 text-xs text-ide-text-secondary"><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} className="accent-ide-accent" />Remember me</label>}
            <div className="text-right"><button type="button" onClick={() => onProviderForgot(identifier)} className="text-xs font-medium text-ide-accent hover:underline">{providerForPage === "gitlab" ? "Forgot your password?" : "Forgot password?"}</button></div>
            <button type="submit" disabled={busy} className={primary}>{busy && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />}{providerForPage === "gitlab" ? "Sign in" : "Sign in"}</button>
          </form>
          <p className="mt-4 text-center text-xs text-ide-muted">
            {providerForPage === "gitlab" ? "New to GitLab? " : "New here? "}
            <button type="button" onClick={() => onNavigate(providerForPage === "gitlab" ? "gitlab-signup" : "github-signup")} className="font-semibold text-ide-accent hover:underline">{providerForPage === "gitlab" ? "Register now" : "Create an account"}</button>
          </p>
        </>
      );
      break;
    case "google-signup":
    case "github-signup":
    case "gitlab-signup":
      content = (
        <>
          {heading(`Create a ${providerName} account`, "This simulated account stays in this browser only.")}
          {errorBanner}
          <form onSubmit={(event) => submitForm(event, () => {
            const name = createName.trim() || createUsername.trim();
            if (!name || !createEmail.trim() || createPassword.length < 8) {
              setLocalError("Enter a name, valid email, and password with at least 8 characters.");
              return;
            }
            onProviderCreate({
              name,
              email: createEmail.trim(),
              username: createUsername.trim() || createEmail.split("@")[0] || createEmail,
              password: createPassword,
            });
          })} className="space-y-3">
            {providerForPage !== "google" && <div><label className={label} htmlFor="provider-new-username">Username</label><input ref={firstInputRef} id="provider-new-username" autoComplete="username" value={createUsername} onChange={(event) => setCreateUsername(event.target.value)} className={input} required /></div>}
            <div><label className={label} htmlFor="provider-new-name">Name</label><input ref={providerForPage === "google" ? firstInputRef : undefined} id="provider-new-name" autoComplete="name" value={createName} onChange={(event) => setCreateName(event.target.value)} className={input} required /></div>
            <div><label className={label} htmlFor="provider-new-email">Email</label><input id="provider-new-email" type="email" autoComplete="email" value={createEmail} onChange={(event) => setCreateEmail(event.target.value)} className={input} required /></div>
            <div><label className={label} htmlFor="provider-new-password">Password</label><input id="provider-new-password" type="password" autoComplete="new-password" value={createPassword} onChange={(event) => setCreatePassword(event.target.value)} className={input} minLength={8} required /></div>
            <button type="submit" disabled={busy} className={primary}>{busy && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />}Create account</button>
          </form>
        </>
      );
      break;
    case "provider-reset-confirm":
      content = (
        <>
          {heading("Check your email", <>If an account exists for <strong className="text-ide-text-strong">{identifier}</strong>, a reset link is ready.</>)}
          {errorBanner}
          <div className="rounded-xl border border-ide-border bg-ide-surface p-4">
            <Mail className="mb-2 h-5 w-5 text-ide-accent" />
            {resetToken ? <button type="button" onClick={onOpenProviderReset} className="text-sm font-semibold text-ide-accent hover:underline">Open password reset</button> : <p className="text-xs text-ide-muted">No account was found for this sign-in name.</p>}
          </div>
        </>
      );
      break;
    case "provider-reset":
      content = (
        <>
          {heading("Set a new password", "Choose a secure password with at least eight characters.")}
          {errorBanner}
          <form onSubmit={(event) => submitForm(event, () => {
            if (!resetToken) {
              setLocalError("This reset link has expired. Request a new one.");
              return;
            }
            if (resetPassword.length < 8 || resetPassword !== resetConfirm) {
              setLocalError("Enter matching passwords with at least 8 characters.");
              return;
            }
            onProviderReset(resetPassword);
          })} className="space-y-3">
            <div><label className={label} htmlFor="provider-reset-password">New password</label><input ref={firstInputRef} id="provider-reset-password" type="password" value={resetPassword} onChange={(event) => setResetPassword(event.target.value)} className={input} required minLength={8} /></div>
            <div><label className={label} htmlFor="provider-reset-confirm">Confirm password</label><input id="provider-reset-confirm" type="password" value={resetConfirm} onChange={(event) => setResetConfirm(event.target.value)} className={input} required minLength={8} /></div>
            <button type="submit" disabled={busy} className={primary}>{busy && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />}Save password</button>
          </form>
        </>
      );
      break;
    case "google-mfa":
    case "github-mfa":
    case "gitlab-mfa":
      content = (
        <>
          {heading(step === "google-mfa" ? "2-Step Verification" : "Two-factor authentication", `Enter the code for ${identifier || email}.`)}
          {errorBanner}
          {devCode && <div className="mb-3 inline-flex rounded-full border border-ide-accent/30 bg-ide-accent-soft px-2.5 py-1 text-xs text-ide-accent">Dev code: {devCode}</div>}
          <CodeInputs onSubmit={onProviderMfa} disabled={busy} />
          <div className="mt-3 flex items-center justify-between gap-3 text-xs">
            <button type="button" onClick={() => setUseCode((value) => !value)} className="text-ide-accent hover:underline">
              {step === "google-mfa" ? "Try another way" : "Use a recovery code"}
            </button>
            {useCode && devCode && <button type="button" onClick={() => onProviderMfa("DEVRECOVERY")} className="text-ide-text-secondary hover:text-ide-text-strong">Use demo recovery code</button>}
          </div>
        </>
      );
      break;
    case "google-consent":
      content = (
        <>
          {heading("Devpulse wants to access your account", email)}
          {errorBanner}
          <ul className="mb-4 space-y-3 rounded-xl border border-ide-border bg-ide-surface p-4 text-sm text-ide-text-secondary">
            <li className="flex items-center gap-2"><UserRound className="h-4 w-4 text-ide-accent" />View your profile</li>
            <li className="flex items-center gap-2"><Mail className="h-4 w-4 text-ide-accent" />View your email address</li>
          </ul>
          <button type="button" onClick={() => onProviderAuthorize(true)} disabled={busy} className={`${primary} mb-2`}>{busy && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />}Allow</button>
          <button type="button" onClick={() => onProviderAuthorize(false)} className="w-full py-2 text-xs text-ide-muted hover:text-ide-text-strong">Cancel</button>
        </>
      );
      break;
    case "github-authorize":
      content = (
        <>
          {heading("Authorize Devpulse", "Devpulse wants to access your account.")}
          {errorBanner}
          <ul className="mb-4 space-y-3 rounded-xl border border-ide-border bg-ide-surface p-4 text-sm text-ide-text-secondary">
            <li className="flex items-center gap-2"><UserRound className="h-4 w-4 text-ide-accent" />Read user profile</li>
            <li className="flex items-center gap-2"><Mail className="h-4 w-4 text-ide-accent" />Read email addresses</li>
            <li className="flex items-center gap-2"><Github className="h-4 w-4 text-ide-accent" />Read repositories</li>
          </ul>
          <button type="button" onClick={() => setGrantOrganizations((value) => !value)} aria-pressed={grantOrganizations} className="mb-4 flex w-full items-center justify-between rounded-lg border border-ide-border bg-ide-surface px-3 py-2.5 text-left text-xs text-ide-text-secondary">
            <span><span className="block font-medium text-ide-text-strong">Grant access to organizations</span><span className="mt-1 block">Acme Engineering · Acme Labs</span></span>
            <span className={`flex h-5 w-9 items-center rounded-full p-0.5 ${grantOrganizations ? "bg-ide-accent" : "bg-ide-border"}`}><span className={`h-4 w-4 rounded-full bg-ide-panel transition-transform ${grantOrganizations ? "translate-x-4" : ""}`} /></span>
          </button>
          {grantOrganizations && <p className="mb-3 text-xs text-ide-muted" aria-live="polite">Organization access enabled for the mock account.</p>}
          <button type="button" onClick={() => onProviderAuthorize(true, grantOrganizations)} disabled={busy} className={`${primary} mb-2`}>{busy && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />}Authorize</button>
          <button type="button" onClick={() => onProviderAuthorize(false)} className="w-full py-2 text-xs text-ide-muted hover:text-ide-text-strong">Cancel</button>
        </>
      );
      break;
    case "gitlab-authorize":
      content = (
        <>
          {heading("Authorize Devpulse to use your account?", email)}
          {errorBanner}
          <ul className="mb-4 space-y-3 rounded-xl border border-ide-border bg-ide-surface p-4 text-sm text-ide-text-secondary">
            <li><strong className="font-mono text-ide-text-strong">read_user</strong> <span className="text-ide-muted">— View your profile details</span></li>
            <li><strong className="font-mono text-ide-text-strong">read_api</strong> <span className="text-ide-muted">— Read basic project information</span></li>
            <li><strong className="font-mono text-ide-text-strong">read_repository</strong> <span className="text-ide-muted">— Read repository contents</span></li>
          </ul>
          <button type="button" onClick={() => onProviderAuthorize(true)} disabled={busy} className={`${primary} mb-2`}>{busy && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />}Authorize</button>
          <button type="button" onClick={() => onProviderAuthorize(false)} className="w-full py-2 text-xs text-ide-muted hover:text-ide-text-strong">Deny</button>
        </>
      );
      break;
    case "sso-domain":
      content = (
        <>
          {heading("Sign in with SSO", "Enter your company email or domain.")}
          {errorBanner}
          <form onSubmit={(event) => submitForm(event, () => {
            if (!ssoDomainInput.trim()) {
              setLocalError("Enter your company email or domain.");
              return;
            }
            onSsoLookup(ssoDomainInput.trim());
          })} className="space-y-3">
            <div><label className={label} htmlFor="sso-domain">Company email or domain</label><input ref={firstInputRef} id="sso-domain" value={ssoDomainInput} onChange={(event) => setSsoDomainInput(event.target.value)} className={input} placeholder="you@company.com" required /></div>
            <button type="submit" disabled={busy} className={primary}>{busy && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />}Continue</button>
          </form>
          <p className="mt-3 text-center text-xs text-ide-muted">Demo domains: acme.com and example.com</p>
        </>
      );
      break;
    case "sso-login":
      content = (
        <>
          {heading(`Sign in to ${companyName ? `${companyName.charAt(0).toUpperCase()}${companyName.slice(1)}` : "your company"}`, `Company identity provider · ${domain}`)}
          {errorBanner}
          {accounts.length > 0 && (
            <div className="mb-4">
              <p className="mb-2 text-xs font-medium text-ide-text-secondary">Remembered accounts</p>
              <AccountChooser accounts={accounts} provider="sso" domain={domain} onChoose={onChooseAccount} onRemove={onRemoveAccount} />
              <button type="button" onClick={onUseAnother} className="mt-2 text-xs font-medium text-ide-accent hover:underline">Use another account</button>
            </div>
          )}
          <form onSubmit={(event) => submitForm(event, () => {
            if (!identifier.trim() || !password) {
              setLocalError("Enter your company username and password.");
              return;
            }
            onSsoSubmit(domain, identifier.trim(), password);
          })} className="space-y-3">
            <div><label className={label} htmlFor="sso-identifier">Username or work email</label><input ref={firstInputRef} id="sso-identifier" autoComplete="username" value={identifier} onChange={(event) => setIdentifier(event.target.value)} className={input} required /></div>
            <div><label className={label} htmlFor="sso-password">Password</label><input id="sso-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className={input} required /></div>
            <button type="submit" disabled={busy} className={primary}>{busy && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />}Continue securely</button>
          </form>
        </>
      );
      break;
    case "sso-mfa":
      content = (
        <>
          {heading("Check your authenticator", `Approve the sign-in request for ${domain}.`)}
          {errorBanner}
          <div className="mb-4 rounded-xl border border-ide-border bg-ide-surface p-4 text-center">
            <ShieldCheck className="mx-auto mb-2 h-8 w-8 text-ide-accent" />
            <p className="text-sm font-medium text-ide-text-strong">{pushSent ? "A new approval request was sent." : "A sign-in request is waiting for approval."}</p>
            <p className="mt-1 text-xs text-ide-muted" aria-live="polite">{notice || "Approve the mock notification to continue."}</p>
          </div>
          <button type="button" onClick={onSsoPush} disabled={busy} className={`${primary} mb-2`}>{busy ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : <CheckCircle2 className="h-4 w-4" />}Approve</button>
          <button type="button" onClick={() => { setUseCode((value) => !value); setPushSent(false); }} className="mb-3 w-full py-2 text-xs font-medium text-ide-accent hover:underline">Use a 6-digit code instead</button>
          {useCode && (
            <>
              {devCode && <div className="mb-3 inline-flex rounded-full border border-ide-accent/30 bg-ide-accent-soft px-2.5 py-1 text-xs text-ide-accent">Dev code: {devCode}</div>}
              <CodeInputs onSubmit={onSsoMfaCode} disabled={busy} />
            </>
          )}
          <button type="button" onClick={() => { onSsoResend(); setPushSent(true); }} disabled={busy} className="mt-3 text-xs text-ide-text-secondary hover:text-ide-accent">Resend approval request</button>
        </>
      );
      break;
    case "provider-return":
    case "sso-return":
      content = (
        <div className="py-8 text-center">
          {heading("Returning to Devpulse...", "Finishing your sign-in.")}
          <Loader2 className="mx-auto my-6 h-9 w-9 animate-spin text-ide-accent motion-reduce:animate-none" />
        </div>
      );
      break;
    case "sso-error":
      content = (
        <>
          {heading("Domain not found", "Contact your admin to confirm your organization’s sign-in domain.")}
          {errorBanner}
          <button type="button" onClick={() => onNavigate("sso-domain")} className={`${primary} mb-2`}>Try another domain</button>
        </>
      );
      break;
    default:
      content = (
        <div className="py-8 text-center">
          {heading("Sign-in was cancelled", "No access was granted. You can try another account.")}
          <button type="button" onClick={onUseAnother} className={primary}>Try again</button>
        </div>
      );
  }

  const transitional = step.endsWith("-redirect") || step.endsWith("-return");
  return (
    <main className="flex h-[100dvh] w-full items-center justify-center overflow-hidden bg-ide-app-content-bg p-4 text-ide-text-strong">
      <section className="flex max-h-[calc(100dvh-32px)] w-full max-w-[440px] flex-col overflow-y-auto overscroll-contain rounded-[var(--ide-radius-xl)] border border-ide-border bg-ide-panel p-5 shadow-[0_24px_70px_var(--ide-color-shadow-strong)] sm:p-8">
        {!transitional && (
          <button type="button" onClick={onBack} aria-label="Go back" className="mb-4 inline-flex min-h-8 w-fit items-center gap-1.5 rounded px-2 text-xs text-ide-muted transition-colors hover:bg-ide-surface-hover hover:text-ide-text-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ide-focus-ring">
            <ArrowLeft className="h-3.5 w-3.5" />Back
          </button>
        )}
        {content}
        <div className="mt-6 border-t border-ide-border pt-3 text-center">
          {!transitional && (
            <button type="button" onClick={onUseAnother} className="mb-3 inline-flex items-center gap-1 text-xs font-medium text-ide-text-secondary hover:text-ide-accent">
              <Globe2 className="h-3.5 w-3.5" />Use another account
            </button>
          )}
          <p className="text-[10px] text-ide-muted">Simulated {screenName} screen (UI preview)</p>
        </div>
      </section>
    </main>
  );
};

export default ProviderPage;
