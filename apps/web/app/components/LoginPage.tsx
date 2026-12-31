"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  ArrowUpRight,
  Cloud,
  Code2,
  GitBranch,
  Layers,
  Loader2,
  Terminal,
} from "lucide-react";
import { useApp, type PageType } from "../context/AppContext";
import authService, {
  type AccountProvider,
  type AuthProvider,
  type AuthResult,
  type AuthUser,
  type KnownProviderAccount,
  type ProviderAccountInput,
  type SignUpInput,
  DEV_AUTH_CODE,
} from "../services/authService";
import type { AuthStep } from "./auth/AuthFlow";

const AuthFlow = dynamic(() => import("./auth/AuthFlow"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center text-ide-muted" aria-busy="true">
      <Loader2 className="h-5 w-5 animate-spin" />
      <span className="sr-only">Loading sign-in</span>
    </div>
  ),
});

const ProviderPage = dynamic(() => import("./auth/ProviderPage"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[100dvh] items-center justify-center bg-ide-app-content-bg text-ide-muted" aria-busy="true">
      <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" />
      <span className="sr-only">Loading provider sign-in</span>
    </div>
  ),
});

const validPages: readonly PageType[] = [
  "login",
  "theme",
  "repositories",
  "workspaces",
  "activity",
  "deployments",
  "chat",
  "editor",
  "remote-control",
  "ai-studio",
  "pricing",
  "custom-plan",
  "cloud-core",
  "api-sandbox",
  "settings",
  "payment-methods",
];
const validAuthSteps: readonly AuthStep[] = [
  "login", "signup", "verify-signup", "verify-magic", "inbox", "password",
  "forgot", "reset-confirm", "reset", "reset-success", "sso",
  "sso-redirecting", "sso-idp", "sso-error", "provider-connecting",
  "provider-consent", "provider-success", "provider-cancelled", "profile",
  "onboarding-goal", "transition", "google-redirect", "google-accounts",
  "google-email", "google-password", "google-forgot-email", "google-signup",
  "google-mfa", "google-consent", "github-redirect", "github-accounts",
  "github-login", "github-signup", "github-mfa", "github-authorize",
  "gitlab-redirect", "gitlab-accounts", "gitlab-login", "gitlab-signup",
  "gitlab-mfa", "gitlab-authorize", "provider-return", "provider-reset-confirm",
  "provider-reset", "sso-domain", "sso-redirect", "sso-login", "sso-mfa",
  "sso-return",
];

const providerStepForHash = (provider: AuthProvider | "sso", suffix: string): AuthStep | null => {
  if (suffix === "return") return provider === "sso" ? "sso-return" : "provider-return";
  if (suffix === "reset-confirm" || suffix === "reset") {
    return provider === "sso" ? null : suffix === "reset-confirm" ? "provider-reset-confirm" : "provider-reset";
  }
  const step = `${provider}-${suffix}` as AuthStep;
  return validAuthSteps.includes(step) ? step : null;
};

const authHashForStep = (step: AuthStep, provider: AuthProvider) => {
  if (step === "provider-return") return `#auth/${provider}/return`;
  if (step === "provider-reset-confirm") return `#auth/${provider}/reset-confirm`;
  if (step === "provider-reset") return `#auth/${provider}/reset`;
  if (step.startsWith("sso-")) return `#auth/sso/${step.slice(4)}`;
  if (step.startsWith("google-")) return `#auth/google/${step.slice(7)}`;
  if (step.startsWith("github-")) return `#auth/github/${step.slice(7)}`;
  if (step.startsWith("gitlab-")) return `#auth/gitlab/${step.slice(7)}`;
  return "";
};

const parseAuthHash = (): { step: AuthStep; provider: AuthProvider } | null => {
  const match = window.location.hash.match(/^#auth\/(google|github|gitlab|sso)\/([a-z-]+)$/);
  if (!match) return null;
  const hashProvider = match[1] as AuthProvider | "sso";
  const suffix = match[2];
  if (!suffix) return null;
  const step = providerStepForHash(hashProvider, suffix);
  return step ? { step, provider: hashProvider === "sso" ? "google" : hashProvider } : null;
};

const isFullScreenAuthStep = (step: AuthStep) =>
  step.startsWith("google-") || step.startsWith("github-") ||
  step.startsWith("gitlab-") || step.startsWith("sso-") ||
  step === "provider-return" || step === "provider-reset-confirm" || step === "provider-reset";

const providerLoginStep = (provider: AuthProvider): AuthStep =>
  provider === "google" ? "google-email" : `${provider}-login` as AuthStep;

const providerConsentStep = (provider: AuthProvider): AuthStep =>
  provider === "google" ? "google-consent" : `${provider}-authorize` as AuthStep;

const providerMfaStep = (provider: AuthProvider): AuthStep => `${provider}-mfa` as AuthStep;

const messageForError = (error: unknown) => {
  const code = error instanceof Error ? error.message : "";
  const messages: Record<string, string> = {
    INVALID_CODE: "That code doesn't look right. Check it and try again.",
    CODE_EXPIRED: "That code has expired. Request a new one to continue.",
    RATE_LIMITED: "Too many incorrect codes. Try again in 30 seconds.",
    WRONG_PASSWORD: "That password doesn't match this account.",
    EMAIL_ALREADY_EXISTS: "An account already exists for this email.",
    SSO_DOMAIN_NOT_FOUND: "We couldn't find an identity provider for this domain.",
    ACCOUNT_NOT_FOUND: "No account was found for that email address.",
    RESET_TOKEN_EXPIRED: "This reset link has expired. Request a new one.",
    SESSION_NOT_FOUND: "Your session has expired. Please sign in again.",
    EMAIL_NOT_VERIFIED: "Verify your email before signing in.",
    PROVIDER_ACCOUNT_NOT_FOUND: "Couldn't find your account.",
    PROVIDER_ACCOUNT_EXISTS: "An account already exists for that email or username.",
    PROVIDER_WRONG_PASSWORD: "That password doesn't match this account.",
    PROVIDER_RATE_LIMITED: "Too many attempts.",
    SSO_ACCOUNT_NOT_FOUND: "That company account could not be found.",
    PROVIDER_CONSENT_REQUIRED: "Please authorize Devpulse to continue.",
  };
  return messages[code] || "Something went wrong. Check your connection and try again.";
};

const featureRows = [
  { title: "Workspaces", detail: "Cloud environments", icon: Cloud },
  { title: "Projects", detail: "Repository context", icon: GitBranch },
  { title: "Tooling", detail: "Code and releases", icon: Code2 },
];

export const LoginPage: React.FC = () => {
  const { login, setPage } = useApp();
  const [step, setStep] = useState<AuthStep>("login");
  const [email, setEmail] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [domain, setDomain] = useState("");
  const [providerAccounts, setProviderAccounts] = useState<KnownProviderAccount[]>([]);
  const [notice, setNotice] = useState("");
  const [rateLimitSeconds, setRateLimitSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [provider, setProvider] = useState<AuthProvider>("google");
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [providerResult, setProviderResult] = useState<AuthResult | null>(null);
  const [ssoResult, setSsoResult] = useState<AuthResult | null>(null);
  const [resetToken, setResetToken] = useState("");
  const [fromSignup, setFromSignup] = useState(false);
  const providerInProgress = useRef(false);
  const backStack = useRef<AuthStep[]>([]);
  const skipHistoryPush = useRef(false);
  const previousStep = useRef<AuthStep>("login");
  const lastAttempt = useRef<(() => Promise<void>) | null>(null);
  const transitionTimer = useRef<number | null>(null);
  const cancelProviderRef = useRef<() => void>(() => {});
  const resumeReturn = useRef(false);
  const finishSignInRef = useRef<(result: AuthResult, firstLogin: boolean) => void>(() => {});
  const skipRedirectResume = useRef(false);
  const flowGeneration = useRef(0);

  const clearError = useCallback(() => setError(""), []);
  const navigate = useCallback((next: AuthStep) => {
    if (next !== step) backStack.current.push(step);
    setError("");
    setStep(next);
  }, [step]);

  const back = useCallback(() => {
    if (backStack.current.length) {
      setError("");
      setStep(backStack.current.pop() || "login");
    } else {
      setError("");
      setStep("login");
    }
  }, []);

  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      setError("");
      flowGeneration.current += 1;
      if (transitionTimer.current !== null) {
        window.clearTimeout(transitionTimer.current);
        transitionTimer.current = null;
      }
      if (previousStep.current === "provider-return" || previousStep.current === "sso-return") {
        void authService.signOut().catch((caught) => setError(messageForError(caught)));
      }
      const hashed = parseAuthHash();
      if (hashed) setProvider(hashed.provider);
      const previous = (event.state as { authStep?: unknown } | null)?.authStep;
      const next = hashed?.step || validAuthSteps.find((candidate) => candidate === previous) || "login";
      if (next.endsWith("-redirect")) skipRedirectResume.current = true;
      skipHistoryPush.current = true;
      setStep(next);
      backStack.current = [];
    };
    window.addEventListener("popstate", handlePopState);
    const initialHash = parseAuthHash();
    if (initialHash) {
      setProvider(initialHash.provider);
      previousStep.current = initialHash.step;
      try {
        const saved = window.sessionStorage.getItem("devpulse_mock_auth_flow");
        if (saved) {
          const flow = JSON.parse(saved) as { email?: string; identifier?: string; domain?: string };
          if (flow.email) setEmail(flow.email);
          if (flow.identifier) setIdentifier(flow.identifier);
          if (flow.domain) setDomain(flow.domain);
        }
        if (initialHash.step.startsWith("sso-")) {
          const savedDomain = window.sessionStorage.getItem("devpulse_mock_sso_domain");
          if (savedDomain) setDomain(savedDomain);
        }
      } catch (storageError) {
        console.error("Unable to restore the mock authentication flow.", storageError);
      }
      if (initialHash.step === "provider-return" || initialHash.step === "sso-return") resumeReturn.current = true;
      setStep(initialHash.step);
      skipHistoryPush.current = true;
    }
    return () => {
      window.removeEventListener("popstate", handlePopState);
      if (transitionTimer.current !== null) window.clearTimeout(transitionTimer.current);
    };
  }, []);

  useEffect(() => {
    if (previousStep.current !== step && !skipHistoryPush.current && step !== "transition") {
      const hash = isFullScreenAuthStep(step) ? authHashForStep(step, provider) : "";
      const url = hash || `${window.location.pathname}${window.location.search}`;
      window.history.pushState({ authStep: step }, "", url);
    }
    previousStep.current = step;
    skipHistoryPush.current = false;
  }, [step, provider]);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (isFullScreenAuthStep(step)) {
        event.preventDefault();
        if (
          step.endsWith("-redirect") ||
          step.endsWith("-return") ||
          step === "google-consent" ||
          step === "github-authorize" ||
          step === "gitlab-authorize"
        ) cancelProviderRef.current();
        else if (window.history.state?.authStep && window.history.length > 1) window.history.back();
        else back();
      }
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [step, back]);

  useEffect(() => {
    if (step !== "google-accounts" && step !== "github-accounts" && step !== "gitlab-accounts" && step !== "sso-login") return;
    const accountProvider: AccountProvider = step === "sso-login" ? "sso" : provider;
    let active = true;
    void authService.listKnownAccounts(accountProvider, step === "sso-login" ? domain : undefined)
      .then((accounts) => { if (active) setProviderAccounts(accounts); })
      .catch((caught) => { if (active) setError(messageForError(caught)); });
    return () => { active = false; };
  }, [step, provider, domain]);

  useEffect(() => {
    if (skipRedirectResume.current && step.endsWith("-redirect")) {
      skipRedirectResume.current = false;
      return;
    }
    if (!step.endsWith("-redirect") || providerInProgress.current) return;
    providerInProgress.current = true;
    void run(async () => {
      await new Promise<void>((resolve) => window.setTimeout(resolve, 600));
      if (!providerInProgress.current) return;
      if (step === "sso-redirect") {
        const companyDomain = domain;
        try {
          const verifiedDomain = await authService.lookupSsoDomain(companyDomain);
          if (!providerInProgress.current) return;
          const accounts = await authService.listKnownAccounts("sso", verifiedDomain);
          if (!providerInProgress.current) return;
          setDomain(verifiedDomain);
          setProviderAccounts(accounts);
          providerInProgress.current = false;
          setStep("sso-login");
        } catch (caught) {
          if (!providerInProgress.current) return;
          providerInProgress.current = false;
          setStep("sso-error");
          throw caught;
        }
      } else {
        const selected = step.startsWith("github-") ? "github" : step.startsWith("gitlab-") ? "gitlab" : "google";
        const accounts = await authService.listKnownAccounts(selected);
        if (!providerInProgress.current) return;
        setProviderAccounts(accounts);
        providerInProgress.current = false;
        setStep(accounts.length ? `${selected}-accounts` as AuthStep : providerLoginStep(selected));
      }
    });
  }, [step, domain]);

  useEffect(() => {
    if (!isFullScreenAuthStep(step)) return;
    try {
      window.sessionStorage.setItem(
        "devpulse_mock_auth_flow",
        JSON.stringify({ email, identifier, domain }),
      );
    } catch (storageError) {
      console.error("Unable to save the mock authentication flow.", storageError);
    }
  }, [step, email, identifier, domain]);

  useEffect(() => {
    if (rateLimitSeconds <= 0) return;
    const timer = window.setTimeout(() => {
      setRateLimitSeconds((remaining) => Math.max(remaining - 1, 0));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [rateLimitSeconds]);

  useEffect(() => {
    const needsConsent =
      step === "google-consent" || step === "github-authorize" || step === "gitlab-authorize";
    if (!needsConsent || providerResult || !email) return;
    let active = true;
    void authService.selectProviderAccount(provider, email)
      .then((result) => { if (active) setProviderResult(result); })
      .catch((caught) => { if (active) setError(messageForError(caught)); });
    return () => { active = false; };
  }, [step, provider, email, providerResult]);

  const restorePage = () => {
    try {
      const stored = window.localStorage.getItem("devpulse_last_authenticated_page");
      const page = validPages.find((candidate) => candidate === stored);
      if (page && page !== "login") return page;
    } catch (storageError) {
      console.error("Unable to restore the previous workspace page.", storageError);
    }
    return "workspaces" as PageType;
  };

  const setOnboardingComplete = (userEmail: string, complete: boolean) => {
    try {
      window.localStorage.setItem(
        `devpulse_auth_onboarding_complete:${userEmail.toLowerCase()}`,
        String(complete),
      );
    } catch (storageError) {
      console.error("Unable to save onboarding state.", storageError);
      throw new Error("Unable to save your onboarding progress. Please try again.");
    }
  };

  const transitionToApp = (nextPage: PageType, userToLogin?: AuthUser) => {
    setError("");
    setStep("transition");
    window.setTimeout(() => {
      if (userToLogin) login(userToLogin.email, userToLogin.name || "Alex");
      setPage(nextPage);
    }, 1200);
  };

  const finishSignIn = (result: AuthResult, firstLogin: boolean) => {
    try {
      window.sessionStorage.removeItem("devpulse_mock_auth_flow");
      window.sessionStorage.removeItem("devpulse_mock_auth_return_new");
      if (window.location.hash.startsWith("#auth/")) {
        window.history.replaceState(
          { authStep: "transition" },
          "",
          `${window.location.pathname}${window.location.search}`,
        );
      }
    } catch (storageError) {
      console.error("Unable to clear the completed authentication flow.", storageError);
    }
    let destination: PageType = restorePage();
    if (firstLogin) {
      setOnboardingComplete(result.user.email, false);
      setCurrentUser(result.user);
      setStep("profile");
      return;
    } else {
      try {
        const onboardingComplete = window.localStorage.getItem(
          `devpulse_auth_onboarding_complete:${result.user.email.toLowerCase()}`,
        );
        if (onboardingComplete === "false") {
          setCurrentUser(result.user);
          setStep("onboarding-goal");
          return;
        }
        destination = restorePage();
      } catch (storageError) {
        console.error("Unable to restore onboarding state.", storageError);
      }
    }
    transitionToApp(destination, result.user);
  };
  finishSignInRef.current = finishSignIn;

  useEffect(() => {
    if (!resumeReturn.current || (step !== "provider-return" && step !== "sso-return")) return;
    resumeReturn.current = false;
    let active = true;
    void authService.getSession()
      .then((user) => {
        if (!active) return;
        if (!user) {
          setError("Your sign-in session could not be restored. Please sign in again.");
          setStep("provider-cancelled");
          return;
        }
        let isFirstLogin = false;
        try {
          isFirstLogin = window.sessionStorage.getItem("devpulse_mock_auth_return_new") === "true";
        } catch (storageError) {
          console.error("Unable to restore the mock authentication result.", storageError);
        }
        finishSignInRef.current({ user, isNewUser: isFirstLogin }, isFirstLogin);
      })
      .catch((caught) => { if (active) setError(messageForError(caught)); });
    return () => { active = false; };
  }, [step]);

  const run = async (action: () => Promise<void>, remember = true) => {
    if (remember) lastAttempt.current = action;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (caught) {
      if (caught instanceof Error && (caught.message === "RATE_LIMITED" || caught.message === "PROVIDER_RATE_LIMITED")) {
        setRateLimitSeconds(30);
      }
      setError(messageForError(caught));
    } finally {
      setBusy(false);
    }
  };

  const submitEmail = (value: string) => {
    setEmail(value);
    void run(async () => {
      const result = await authService.requestMagicLink(value);
      if (result.requiresVerification) {
        setFromSignup(true);
        setStep("verify-signup");
      } else if (result.exists) setStep("inbox");
      else setStep("signup");
    });
  };

  const submitSignup = (input: SignUpInput) => {
    setEmail(input.email);
    void run(async () => {
      await authService.signUp(input);
      setOnboardingComplete(input.email, false);
      setFromSignup(true);
      setStep("verify-signup");
    });
  };

  const verify = (code: string) => {
    void run(async () => {
      const result = await authService.verifyCode(email, code);
      if (fromSignup) {
        setCurrentUser(result.user);
        setStep("profile");
      } else {
        finishSignIn(result, Boolean(result.user.isFirstLogin));
      }
    });
  };

  const resend = () => {
    void run(async () => {
      await authService.requestMagicLink(email);
      setError("");
    });
  };

  const signInPassword = (value: string, password: string) => {
    void run(async () => {
      try {
        const result = await authService.signInWithPassword(value, password);
        setFromSignup(false);
        finishSignIn(result, false);
      } catch (caught) {
        if (caught instanceof Error && caught.message === "EMAIL_NOT_VERIFIED") {
          await authService.requestMagicLink(value);
          setEmail(value);
          setFromSignup(true);
          setStep("verify-signup");
          return;
        }
        throw caught;
      }
    });
  };

  const requestReset = (value: string) => {
    setEmail(value);
    void run(async () => {
      const result = await authService.requestPasswordReset(value);
      setResetToken(result.token || "");
      setStep("reset-confirm");
    });
  };

  const resetPassword = (password: string) => {
    void run(async () => {
      await authService.resetPassword(resetToken, password);
      setResetToken("");
      setStep("reset-success");
    });
  };

  const startProvider = (selected: AuthProvider) => {
    setProvider(selected);
    setProviderResult(null);
    setIdentifier("");
    setEmail("");
    setProviderAccounts([]);
    providerInProgress.current = true;
    setError("");
    setStep(`${selected}-redirect` as AuthStep);
    void run(async () => {
      await new Promise<void>((resolve) => window.setTimeout(resolve, 600));
      const accounts = await authService.listKnownAccounts(selected);
      if (!providerInProgress.current) return;
      setProviderAccounts(accounts);
      providerInProgress.current = false;
      setStep(accounts.length ? `${selected}-accounts` as AuthStep : providerLoginStep(selected));
    });
  };

  const cancelProvider = async () => {
    const clearSession = step === "provider-return" || step === "sso-return";
    flowGeneration.current += 1;
    providerInProgress.current = false;
    if (transitionTimer.current !== null) window.clearTimeout(transitionTimer.current);
    setProviderResult(null);
    setBusy(false);
    setError("");
    setStep("provider-cancelled");
    if (clearSession) {
      try {
        await authService.signOut();
      } catch (caught) {
        setError(messageForError(caught));
      }
    }
  };
  cancelProviderRef.current = () => { void cancelProvider(); };

  const finishProviderReturn = async (result: AuthResult, authorized = false) => {
    const user = await authService.completeProviderSignIn(provider, result.user.email, authorized);
    const completed = { ...result, user };
    try {
      window.sessionStorage.setItem("devpulse_mock_auth_return_new", String(completed.isNewUser));
    } catch (storageError) {
      console.error("Unable to save the mock sign-in result.", storageError);
    }
    setProviderResult(completed);
    setCurrentUser(user);
    setStep("provider-return");
    transitionTimer.current = window.setTimeout(() => {
      providerInProgress.current = false;
      finishSignIn(completed, Boolean(completed.isNewUser));
    }, 650);
  };

  const routeProviderResult = async (result: AuthResult) => {
    setProviderResult(result);
    setEmail(result.user.email);
    setIdentifier(result.user.username || result.user.email);
    if (result.requiresMfa) setStep(providerMfaStep(provider));
    else if (result.needsConsent) setStep(providerConsentStep(provider));
    else await finishProviderReturn(result);
  };

  const chooseProviderAccount = (accountEmail: string) => {
    void run(async () => {
      const result = await authService.selectProviderAccount(provider, accountEmail);
      await routeProviderResult(result);
    });
  };

  const removeKnownAccount = (accountProvider: AccountProvider, accountEmail: string, accountDomain?: string) => {
    void run(async () => {
      await authService.removeKnownAccount(accountProvider, accountEmail, accountDomain);
      setProviderAccounts((accounts) => accounts.filter(
        (account) => !(account.provider === accountProvider && account.email.toLowerCase() === accountEmail.toLowerCase() && account.domain === accountDomain),
      ));
    });
  };

  const useAnotherProviderAccount = () => {
    setError("");
    setIdentifier("");
    if (step === "sso-domain" || step === "sso-error") setStep("sso-domain");
    else if (step.startsWith("sso-")) setStep("sso-login");
    else setStep(providerLoginStep(provider));
  };

  const submitProvider = (submittedIdentifier: string, password: string) => {
    setIdentifier(submittedIdentifier);
    void run(async () => {
      if (provider === "google" && !password) {
        const account = await authService.findProviderAccount("google", submittedIdentifier);
        if (!account) throw new Error("PROVIDER_ACCOUNT_NOT_FOUND");
        setEmail(account.email);
        setIdentifier(account.username || account.email);
        setStep("google-password");
        return;
      }
      const result = await authService.signInWithProvider(provider, submittedIdentifier, password);
      await routeProviderResult(result);
    });
  };

  const createProviderAccount = (input: ProviderAccountInput) => {
    void run(async () => {
      const result = await authService.createProviderAccount(provider, input);
      await routeProviderResult(result);
    });
  };

  const verifyProviderMfa = (code: string) => {
    void run(async () => {
      const result = await authService.verifyProviderCode(provider, email, code);
      if (result.needsConsent) setStep(providerConsentStep(provider));
      else await finishProviderReturn(result);
    });
  };

  const authorizeProvider = (allowed: boolean) => {
    if (!allowed) {
      void cancelProvider();
      return;
    }
    if (!providerResult) {
      setError("We couldn't complete sign-in. Please try again.");
      return;
    }
    void run(() => finishProviderReturn(providerResult, true));
  };

  const requestProviderReset = (value: string) => {
    setIdentifier(value);
    void run(async () => {
      const result = await authService.requestProviderPasswordReset(provider, value);
      setResetToken(result.token || "");
      setStep("provider-reset-confirm");
    });
  };

  const saveProviderReset = (password: string) => {
    void run(async () => {
      await authService.resetProviderPassword(resetToken, password);
      setResetToken("");
      setError("");
      setStep(providerLoginStep(provider));
    });
  };

  const submitSsoDomain = (value: string) => {
    setError("");
    setIdentifier("");
    providerInProgress.current = true;
    try {
      const submittedDomain = value.includes("@") ? value.split("@").pop() || "" : value;
      window.sessionStorage.setItem("devpulse_mock_sso_domain", submittedDomain.trim().toLowerCase());
    } catch (storageError) {
      console.error("Unable to save the mock SSO domain.", storageError);
    }
    setStep("sso-redirect");
    void run(async () => {
      await new Promise<void>((resolve) => window.setTimeout(resolve, 600));
      if (!providerInProgress.current) return;
      try {
        const companyDomain = await authService.lookupSsoDomain(value);
        if (!providerInProgress.current) return;
        setDomain(companyDomain);
        const accounts = await authService.listKnownAccounts("sso", companyDomain);
        if (!providerInProgress.current) return;
        setProviderAccounts(accounts);
        providerInProgress.current = false;
        setStep("sso-login");
      } catch (caught) {
        if (!providerInProgress.current) return;
        providerInProgress.current = false;
        setStep("sso-error");
        throw caught;
      }
    });
  };

  const finishSsoReturn = async (result: AuthResult) => {
    const user = await authService.completeSsoSignIn(domain, result.user.email);
    const completed = { ...result, user };
    try {
      window.sessionStorage.setItem("devpulse_mock_auth_return_new", String(completed.isNewUser));
    } catch (storageError) {
      console.error("Unable to save the mock sign-in result.", storageError);
    }
    setSsoResult(completed);
    setCurrentUser(user);
    setStep("sso-return");
    transitionTimer.current = window.setTimeout(() => {
      finishSignIn(completed, Boolean(completed.isNewUser));
    }, 650);
  };

  const submitSso = (companyDomain: string, userIdentifier: string, password: string) => {
    void run(async () => {
      const result = await authService.signInWithSso(companyDomain, userIdentifier, password);
      setSsoResult(result);
      setEmail(result.user.email);
      setIdentifier(result.user.username || result.user.email);
      if (result.requiresMfa) setStep("sso-mfa");
      else await finishSsoReturn(result);
    });
  };

  const chooseSsoAccount = (accountEmail: string) => {
    void run(async () => {
      const result = await authService.selectSsoAccount(domain, accountEmail);
      setSsoResult(result);
      setEmail(result.user.email);
      setIdentifier(result.user.username || result.user.email);
      if (result.requiresMfa) setStep("sso-mfa");
      else await finishSsoReturn(result);
    });
  };

  const verifySsoCode = (code: string) => {
    void run(async () => {
      const result = await authService.verifySsoCode(domain, email, code);
      await finishSsoReturn(result);
    });
  };

  const approveSsoPush = () => {
    const generation = flowGeneration.current;
    void run(async () => {
      await new Promise<void>((resolve) => window.setTimeout(resolve, 2000));
      if (generation !== flowGeneration.current) return;
      if (!ssoResult) throw new Error("SSO_ACCOUNT_NOT_FOUND");
      await finishSsoReturn(ssoResult);
    });
  };

  const resendSsoPush = () => {
    setNotice("A new approval request was sent.");
  };

  const continueLegacySso = () => {
    if (!ssoResult) {
      setError("We couldn't complete your company sign-in. Please try again.");
      return;
    }
    void run(async () => {
      const user = await authService.completeSsoSignIn(domain, ssoResult.user.email);
      finishSignIn({ ...ssoResult, user }, Boolean(ssoResult.isNewUser));
    });
  };

  const saveProfile = (profile: { name: string; role: string; company: string }) => {
    void run(async () => {
      const updated = await authService.updateProfile(profile);
      setCurrentUser(updated);
      setStep("onboarding-goal");
    });
  };

  const saveGoal = (goal: string) => {
    void run(async () => {
      try {
        window.localStorage.setItem("devpulse_onboarding_goal", goal);
        if (!currentUser) throw new Error("Your profile is missing. Please sign in again.");
        window.localStorage.setItem(
          `devpulse_auth_onboarding_complete:${currentUser.email.toLowerCase()}`,
          "true",
        );
      } catch (storageError) {
        console.error("Unable to save onboarding preferences.", storageError);
        throw new Error("Unable to save your preference. Please try again.");
      }
      transitionToApp("theme", currentUser || undefined);
    });
  };

  const retry = () => {
    setError("");
    if (step === "verify-signup" || step === "verify-magic" || step === "inbox") resend();
    else if (lastAttempt.current) void run(lastAttempt.current, false);
    else setStep("login");
  };

  const goBack = () => {
    if (step === "onboarding-goal") {
      setStep("profile");
      return;
    }
    if (step === "profile") {
      setStep(fromSignup ? "verify-signup" : "login");
      return;
    }
    back();
  };

  const codeEmailDifferent = (next: AuthStep) => {
    if (next === "signup" || next === "login") setFromSignup(false);
    navigate(next);
  };

  if (isFullScreenAuthStep(step)) {
    return (
      <ProviderPage
        step={step}
        provider={provider}
        domain={domain}
        email={email}
        setEmail={(value) => { setEmail(value); setError(""); }}
        identifier={identifier}
        setIdentifier={(value) => { setIdentifier(value); setError(""); }}
        accounts={providerAccounts}
        busy={busy}
        error={error}
        notice={notice}
        rateLimitSeconds={rateLimitSeconds}
        devCode={process.env.NODE_ENV === "development" ? DEV_AUTH_CODE : undefined}
        resetToken={resetToken}
        onBack={() => {
          if (step.endsWith("-redirect")) {
            void cancelProvider();
            return;
          }
          if (window.history.state?.authStep && window.history.length > 1) window.history.back();
          else goBack();
        }}
        onNavigate={navigate}
        onRetry={retry}
        onChooseAccount={step === "sso-login" ? chooseSsoAccount : chooseProviderAccount}
        onRemoveAccount={removeKnownAccount}
        onUseAnother={useAnotherProviderAccount}
        onProviderSubmit={submitProvider}
        onProviderCreate={createProviderAccount}
        onProviderMfa={verifyProviderMfa}
        onProviderAuthorize={authorizeProvider}
        onProviderForgot={requestProviderReset}
        onOpenProviderReset={() => setStep("provider-reset")}
        onProviderReset={saveProviderReset}
        onSsoLookup={submitSsoDomain}
        onSsoSubmit={submitSso}
        onSsoMfaCode={verifySsoCode}
        onSsoPush={approveSsoPush}
        onSsoResend={resendSsoPush}
      />
    );
  }

  return (
    <main className="h-[100dvh] w-full overflow-hidden bg-[var(--ide-color-login-bg)] bg-grid-pattern p-3 text-ide-text-strong sm:p-6">
      <div className="mx-auto grid h-full max-h-[calc(100dvh-24px)] w-full max-w-[1180px] grid-cols-1 overflow-hidden rounded-[var(--ide-radius-xl)] border border-[var(--ide-color-login-border)] bg-[var(--ide-color-login-panel)] shadow-[0_24px_70px_var(--ide-color-shadow-strong),inset_0_1px_0_color-mix(in_srgb,var(--ide-color-text-strong)_8%,transparent)] sm:max-h-[calc(100dvh-48px)] min-[900px]:grid-cols-[0.94fr_1.06fr]">
        <section className="min-h-0 min-w-0 overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <AuthFlow
            step={step}
            email={email}
            setEmail={(value) => { setEmail(value); setError(""); }}
            busy={busy}
            error={error}
            clearError={clearError}
            provider={provider}
            user={currentUser}
            devCode={process.env.NODE_ENV === "development" ? DEV_AUTH_CODE : undefined}
            resetToken={resetToken}
            onEmail={submitEmail}
            onSignup={submitSignup}
            onVerify={verify}
            onResend={resend}
            onPassword={signInPassword}
            onForgot={requestReset}
            onReset={resetPassword}
            onProvider={startProvider}
            onProviderAllow={() => authorizeProvider(true)}
            onProviderDeny={() => { void cancelProvider(); }}
            onSso={submitSsoDomain}
            onSsoContinue={continueLegacySso}
            onProfile={saveProfile}
            onGoal={saveGoal}
            onNavigate={codeEmailDifferent}
            onBack={goBack}
            onRetry={retry}
          />
        </section>

        <aside className="relative hidden min-h-0 min-w-0 flex-col overflow-hidden border-l border-[var(--ide-color-login-border)] bg-[var(--ide-color-login-aside)] p-7 min-[900px]:flex xl:p-9">
          <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-[color-mix(in_srgb,var(--ide-color-accent)_12%,transparent)] blur-3xl" />
          <div className="pointer-events-none absolute -bottom-28 -left-20 h-64 w-64 rounded-full bg-[color-mix(in_srgb,var(--ide-color-secondary)_10%,transparent)] blur-3xl" />
          <div className="relative flex min-h-0 flex-1 flex-col justify-between">
            <header>
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-ide-border bg-ide-surface/70 px-3 py-1.5 text-[11px] font-medium text-ide-text-secondary">
                <span className="h-1.5 w-1.5 rounded-full bg-ide-success" />
                Your cloud development workspace
              </div>
              <h2 className="max-w-lg text-[30px] font-semibold leading-tight tracking-tight text-ide-text-strong xl:text-[32px]">
                Build momentum from a workspace that moves with you.
              </h2>
              <p className="mt-2 max-w-lg text-sm leading-5 text-ide-muted">
                Repositories, environments, and developer tools—together in one focused place.
              </p>
            </header>

            <div className="my-5 min-h-0 overflow-hidden rounded-xl border border-ide-border bg-[var(--ide-color-login-code-bg)] shadow-[0_18px_42px_var(--ide-color-shadow-card)]">
              <div className="flex h-10 items-center justify-between border-b border-ide-border px-3.5">
                <div className="flex items-center gap-2 text-xs text-ide-text-secondary">
                  <Terminal className="h-3.5 w-3.5 text-ide-accent" aria-hidden="true" />
                  devpulse-core
                </div>
                <span className="rounded border border-ide-border px-2 py-0.5 font-mono text-[10px] text-ide-muted">main</span>
              </div>
              <div className="grid min-h-[190px] grid-cols-[116px_minmax(0,1fr)]">
                <div className="space-y-3 border-r border-ide-border p-3 text-[10px] text-ide-muted">
                  <div className="flex items-center gap-2 text-ide-text-strong"><Layers className="h-3.5 w-3.5 text-ide-accent" />Workspace</div>
                  <div className="flex items-center gap-2"><GitBranch className="h-3.5 w-3.5" />Repository</div>
                  <div className="flex items-center gap-2"><Code2 className="h-3.5 w-3.5" />Editor</div>
                </div>
                <div className="min-w-0 overflow-hidden p-3 font-mono text-[10px] leading-5 sm:text-[11px]">
                  <p className="mb-1.5 truncate text-ide-muted">src / runtime.ts</p>
                  <p className="truncate"><span className="mr-3 text-ide-muted">01</span><span className="text-ide-accent">export async function</span> <span className="text-ide-text-strong">startRuntime</span>() {"{"}</p>
                  <p className="truncate"><span className="mr-3 text-ide-muted">02</span><span className="text-ide-accent">const</span> workspace = <span className="text-ide-success">await</span> connect();</p>
                  <p className="truncate"><span className="mr-3 text-ide-muted">03</span><span className="text-ide-accent">return</span> workspace.ready;</p>
                  <p><span className="mr-3 text-ide-muted">04</span>{"}"}</p>
                  <div className="my-2 h-px bg-ide-border" />
                  <p className="flex items-center gap-2 truncate text-ide-muted"><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-ide-success" />Ready for your next session</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 border-t border-ide-border pt-3">
              {featureRows.map((feature) => {
                const Icon = feature.icon;
                return (
                  <div key={feature.title} className="min-w-0 rounded-lg border border-ide-border/70 bg-ide-surface/50 px-2.5 py-2">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-ide-text-strong"><Icon className="h-3.5 w-3.5 shrink-0 text-ide-accent" />{feature.title}</div>
                    <p className="mt-1 truncate text-[10px] text-ide-muted">{feature.detail}</p>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 flex items-center justify-between text-[10px] text-ide-muted">
              <span>One connected space for your best work.</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </div>
          </div>
        </aside>
      </div>
      <span className="sr-only" aria-live="polite">{busy ? "Authentication in progress" : ""}</span>
    </main>
  );
};
