export type AuthProvider = "google" | "github" | "gitlab";
export type AccountProvider = AuthProvider | "sso";

/*
 * Backend replacement points:
 * - Provider account discovery, passwords, MFA, consent grants, and account memory.
 * - SSO domain discovery, identity-provider login, push/MFA approval, and sessions.
 * - Email verification, sign-up, password reset, profile updates, and sign-out.
 * This local mock is for UI development only; it is not authentication or security.
 */

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role?: string;
  company?: string;
  username?: string;
  authProvider?: AccountProvider;
  providerDomain?: string;
  isFirstLogin?: boolean;
}

export interface AuthResult {
  user: AuthUser;
  isNewUser: boolean;
  needsConsent?: boolean;
  requiresMfa?: boolean;
}

export interface KnownProviderAccount {
  provider: AccountProvider;
  domain?: string;
  name: string;
  email: string;
  username: string;
  avatarInitial: string;
  lastUsed: number;
  authorized: boolean;
}

export interface ProviderAccountInput {
  name: string;
  email: string;
  username: string;
  password: string;
  domain?: string;
}

export interface MagicLinkResult {
  exists: boolean;
  requiresVerification: boolean;
}

export interface SignUpInput {
  name: string;
  email: string;
  password?: string;
  company?: string;
}

export interface AuthService {
  lookupSsoDomain(workEmailOrDomain: string): Promise<string>;
  listKnownAccounts(provider: AccountProvider, domain?: string): Promise<KnownProviderAccount[]>;
  removeKnownAccount(provider: AccountProvider, email: string, domain?: string): Promise<void>;
  findProviderAccount(provider: AuthProvider, identifier: string): Promise<AuthUser | null>;
  selectProviderAccount(provider: AuthProvider, email: string): Promise<AuthResult>;
  createProviderAccount(provider: AuthProvider, input: ProviderAccountInput): Promise<AuthResult>;
  signInWithProvider(provider: AuthProvider, identifier: string, password: string): Promise<AuthResult>;
  verifyProviderCode(provider: AuthProvider, email: string, code: string): Promise<AuthResult>;
  completeProviderSignIn(provider: AuthProvider, email: string, authorize?: boolean): Promise<AuthUser>;
  requestProviderPasswordReset(provider: AuthProvider, identifier: string): Promise<{ token: string | null }>;
  resetProviderPassword(token: string, newPassword: string): Promise<void>;
  signInWithSso(workEmailOrDomain: string, identifier: string, password: string): Promise<AuthResult>;
  selectSsoAccount(domain: string, email: string): Promise<AuthResult>;
  verifySsoCode(domain: string, email: string, code: string): Promise<AuthResult>;
  completeSsoSignIn(domain: string, email: string): Promise<AuthUser>;
  requestMagicLink(email: string): Promise<MagicLinkResult>;
  verifyCode(email: string, code: string): Promise<AuthResult>;
  signUp(input: SignUpInput): Promise<{ email: string }>;
  signInWithPassword(email: string, password: string): Promise<AuthResult>;
  requestPasswordReset(email: string): Promise<{ token: string | null }>;
  resetPassword(token: string, newPassword: string): Promise<void>;
  getSession(): Promise<AuthUser | null>;
  signOut(): Promise<void>;
  updateProfile(profile: { name: string; role?: string; company?: string }): Promise<AuthUser>;
}

interface StoredAccount {
  user: AuthUser;
  passwordHash?: string;
  passwordSet?: boolean;
  isVerified?: boolean;
  authorized?: boolean;
}

interface AuthStore {
  accounts: Record<string, StoredAccount>;
  providerAccounts: Record<string, StoredAccount>;
  knownAccounts: KnownProviderAccount[];
  demoSeeded: boolean;
  session: AuthUser | null;
  pendingEmail?: string;
  pendingExpiresAt?: number;
  wrongCodes: number;
  blockedUntil: number;
  providerAttempts: Record<string, { count: number; blockedUntil: number }>;
  resetTokens: Record<string, string>;
  providerResetTokens: Record<string, { provider: AuthProvider; email: string }>;
}

const STORAGE_KEY = "devpulse_mock_auth";
const SESSION_KEY = "devpulse_user_session";
const LOGGED_OUT_KEY = "devpulse_logged_out";
const DEMO_EMAIL = "dev-github@localhost.dev";
const MOCK_CODE = "123456";
const KNOWN_SSO_DOMAINS = ["acme.com", "example.com"];

const emptyStore = (): AuthStore => ({
  accounts: {},
  providerAccounts: {},
  knownAccounts: [],
  demoSeeded: false,
  session: null,
  wrongCodes: 0,
  blockedUntil: 0,
  providerAttempts: {},
  resetTokens: {},
  providerResetTokens: {},
});

const wait = (milliseconds = 400 + Math.floor(Math.random() * 501)) =>
  new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

// UI-only hash to avoid storing plaintext; this is not secure password hashing.
const hashPassword = (password: string) => {
  let hash = 2166136261;
  for (let index = 0; index < password.length; index += 1) {
    hash ^= password.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `ui-only-${(hash >>> 0).toString(16)}`;
};

const accountKey = (email: string) => email.trim().toLowerCase();
const providerKey = (provider: AuthProvider, email: string) =>
  `${provider}:${accountKey(email)}`;
const ssoKey = (domain: string, email: string) =>
  `sso:${domain.toLowerCase()}:${accountKey(email)}`;
const isMfaAccount = (user: AuthUser) =>
  `${user.email} ${user.username || ""}`.toLowerCase().includes("2fa");
const userFrom = (account: StoredAccount) => ({ ...account.user });

const mockUserStorage = (user: AuthUser) => ({
  name: user.name,
  email: user.email,
  handle: user.username || user.email.split("@")[0],
  role: user.role || "Developer",
  avatar: "",
  isAuthenticated: true,
});

const writeStore = (store: AuthStore) => {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    if (store.session) {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(mockUserStorage(store.session)));
      window.localStorage.removeItem(LOGGED_OUT_KEY);
    } else {
      window.localStorage.removeItem(SESSION_KEY);
      window.localStorage.setItem(LOGGED_OUT_KEY, "true");
    }
  } catch (error) {
    console.error("Unable to save mock authentication data.", error);
    throw new Error("Your browser could not save this session. Please try again.");
  }
};

const makeKnownAccount = (
  provider: AccountProvider,
  account: StoredAccount,
  domain?: string,
): KnownProviderAccount => ({
  provider,
  domain,
  name: account.user.name || account.user.username || account.user.email,
  email: account.user.email,
  username: account.user.username || account.user.email.split("@")[0] || account.user.email,
  avatarInitial: (account.user.name || account.user.username || account.user.email)
    .trim()
    .slice(0, 1)
    .toUpperCase(),
  lastUsed: Date.now(),
  authorized: Boolean(account.authorized),
});

const readStore = (): AuthStore => {
  if (typeof window === "undefined") return emptyStore();
  let stored: Partial<AuthStore> = {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) stored = JSON.parse(raw) as Partial<AuthStore>;
  } catch (error) {
    console.error("Unable to read mock authentication data.", error);
  }
  const store: AuthStore = {
    ...emptyStore(),
    ...stored,
    accounts: stored.accounts || {},
    providerAccounts: stored.providerAccounts || {},
    knownAccounts: Array.isArray(stored.knownAccounts) ? stored.knownAccounts : [],
    providerAttempts: stored.providerAttempts || {},
    resetTokens: stored.resetTokens || {},
    providerResetTokens: stored.providerResetTokens || {},
  };
  if (!store.demoSeeded) {
    const demo = store.accounts[DEMO_EMAIL] || {
      user: {
        id: "demo-alex",
        name: "Alex",
        email: DEMO_EMAIL,
        username: "alex",
        role: "Developer",
      },
      passwordHash: hashPassword("Devpulse123!"),
      passwordSet: true,
      isVerified: true,
    };
    store.accounts[DEMO_EMAIL] = demo;
    const githubKey = providerKey("github", DEMO_EMAIL);
    if (!store.providerAccounts[githubKey]) {
      store.providerAccounts[githubKey] = {
        ...demo,
        user: { ...demo.user, authProvider: "github", username: "alex" },
        authorized: false,
      };
    }
    if (!store.knownAccounts.some((item) => item.provider === "github" && item.email === DEMO_EMAIL)) {
      store.knownAccounts.push(makeKnownAccount("github", store.providerAccounts[githubKey]));
    }
    store.demoSeeded = true;
  }
  return store;
};

const providerAccountFor = (
  store: AuthStore,
  provider: AuthProvider,
  identifier: string,
) => {
  const normalized = identifier.trim().toLowerCase();
  return Object.values(store.providerAccounts).find(
    (account) =>
      account.user.authProvider === provider &&
      (accountKey(account.user.email) === normalized ||
        account.user.username?.toLowerCase() === normalized),
  );
};

const ssoAccountFor = (store: AuthStore, domain: string, identifier: string) => {
  const normalized = identifier.trim().toLowerCase();
  return Object.values(store.providerAccounts).find(
    (account) =>
      account.user.authProvider === "sso" &&
      account.user.providerDomain === domain.toLowerCase() &&
      (accountKey(account.user.email) === normalized ||
        account.user.username?.toLowerCase() === normalized),
  );
};

const recordKnownAccount = (
  store: AuthStore,
  provider: AccountProvider,
  account: StoredAccount,
  domain?: string,
) => {
  const known = makeKnownAccount(provider, account, domain);
  const existingIndex = store.knownAccounts.findIndex(
    (entry) =>
      entry.provider === provider &&
      entry.domain === domain &&
      accountKey(entry.email) === accountKey(account.user.email),
  );
  if (existingIndex < 0) store.knownAccounts.push(known);
  else store.knownAccounts[existingIndex] = known;
};

const providerResult = (account: StoredAccount): AuthResult => ({
  user: userFrom(account),
  isNewUser: Boolean(account.user.isFirstLogin),
  needsConsent: !account.authorized,
  requiresMfa: isMfaAccount(account.user),
});

const updateProviderAttempt = (
  store: AuthStore,
  key: string,
  valid: boolean,
) => {
  const current = store.providerAttempts[key] || { count: 0, blockedUntil: 0 };
  if (Date.now() < current.blockedUntil) throw new Error("PROVIDER_RATE_LIMITED");
  if (valid) {
    delete store.providerAttempts[key];
    return;
  }
  current.count += 1;
  if (current.count >= 5) {
    current.count = 0;
    current.blockedUntil = Date.now() + 30_000;
    store.providerAttempts[key] = current;
    writeStore(store);
    throw new Error("PROVIDER_RATE_LIMITED");
  }
  store.providerAttempts[key] = current;
  writeStore(store);
};

const persistSession = (store: AuthStore, user: AuthUser | null) => {
  store.session = user;
  writeStore(store);
};

const authService: AuthService = {
  async lookupSsoDomain(workEmailOrDomain) {
    await wait();
    // TODO: Replace mock domain discovery with the backend SSO discovery endpoint.
    const submitted = workEmailOrDomain.trim().toLowerCase();
    const domain = submitted.includes("@") ? submitted.split("@").pop() || "" : submitted;
    if (!KNOWN_SSO_DOMAINS.includes(domain)) throw new Error("SSO_DOMAIN_NOT_FOUND");
    return domain;
  },

  async listKnownAccounts(provider, domain) {
    await wait();
    // TODO: Replace local account memory lookup with provider session discovery.
    const store = readStore();
    return store.knownAccounts
      .filter((account) => account.provider === provider && account.domain === domain)
      .sort((left, right) => right.lastUsed - left.lastUsed)
      .map((account) => ({ ...account }));
  },

  async removeKnownAccount(provider, email, domain) {
    await wait();
    // TODO: Replace local chooser dismissal with the provider's account chooser API.
    const store = readStore();
    store.knownAccounts = store.knownAccounts.filter(
      (account) =>
        !(
          account.provider === provider &&
          account.domain === domain &&
          accountKey(account.email) === accountKey(email)
        ),
    );
    writeStore(store);
  },

  async findProviderAccount(provider, identifier) {
    await wait();
    // TODO: Replace account lookup with the provider authentication endpoint.
    const account = providerAccountFor(readStore(), provider, identifier);
    return account ? userFrom(account) : null;
  },

  async selectProviderAccount(provider, email) {
    await wait();
    // TODO: Replace remembered-account selection with provider authentication.
    const store = readStore();
    const account = providerAccountFor(store, provider, email);
    if (!account) throw new Error("PROVIDER_ACCOUNT_NOT_FOUND");
    recordKnownAccount(store, provider, account);
    writeStore(store);
    return providerResult(account);
  },

  async createProviderAccount(provider, input) {
    await wait();
    // TODO: Replace mock provider account creation with the provider sign-up flow.
    const store = readStore();
    const key = providerKey(provider, input.email);
    const duplicate = providerAccountFor(store, provider, input.email) ||
      providerAccountFor(store, provider, input.username);
    if (duplicate) throw new Error("PROVIDER_ACCOUNT_EXISTS");
    const account: StoredAccount = {
      user: {
        id: `mock-${provider}-${Date.now()}`,
        name: input.name.trim() || input.username.trim(),
        email: accountKey(input.email),
        username: input.username.trim(),
        authProvider: provider,
        isFirstLogin: true,
      },
      passwordHash: hashPassword(input.password),
      passwordSet: true,
      isVerified: true,
      authorized: false,
    };
    store.providerAccounts[key] = account;
    recordKnownAccount(store, provider, account);
    writeStore(store);
    return providerResult(account);
  },

  async signInWithProvider(provider, identifier, password) {
    await wait();
    // TODO: Replace mock credentials and password throttling with provider authentication.
    const store = readStore();
    const account = providerAccountFor(store, provider, identifier);
    const attemptKey = providerKey(provider, identifier);
    const attempt = store.providerAttempts[attemptKey];
    if (attempt && Date.now() < attempt.blockedUntil) throw new Error("PROVIDER_RATE_LIMITED");
    const valid = Boolean(
      account?.passwordSet && account.passwordHash === hashPassword(password),
    );
    updateProviderAttempt(store, attemptKey, valid);
    if (!account) throw new Error("PROVIDER_ACCOUNT_NOT_FOUND");
    if (!valid) throw new Error("PROVIDER_WRONG_PASSWORD");
    recordKnownAccount(store, provider, account);
    writeStore(store);
    return providerResult(account);
  },

  async verifyProviderCode(provider, email, code) {
    await wait();
    // TODO: Replace the mock MFA code check with provider MFA verification.
    const store = readStore();
    const account = providerAccountFor(store, provider, email);
    if (!account) throw new Error("PROVIDER_ACCOUNT_NOT_FOUND");
    const attemptKey = `mfa:${providerKey(provider, email)}`;
    if (code !== MOCK_CODE && code !== "DEVRECOVERY") {
      updateProviderAttempt(store, attemptKey, false);
      throw new Error("INVALID_CODE");
    }
    updateProviderAttempt(store, attemptKey, true);
    recordKnownAccount(store, provider, account);
    writeStore(store);
    return providerResult(account);
  },

  async completeProviderSignIn(provider, email, authorize = false) {
    await wait();
    // TODO: Replace mock consent persistence and session creation with provider callback handling.
    const store = readStore();
    const account = providerAccountFor(store, provider, email);
    if (!account) throw new Error("PROVIDER_ACCOUNT_NOT_FOUND");
    if (authorize) account.authorized = true;
    if (!account.authorized) throw new Error("PROVIDER_CONSENT_REQUIRED");
    const signedInUser = { ...account.user, authProvider: provider, isFirstLogin: false };
    account.user.isFirstLogin = false;
    recordKnownAccount(store, provider, { ...account, user: signedInUser });
    persistSession(store, signedInUser);
    return signedInUser;
  },

  async requestProviderPasswordReset(provider, identifier) {
    await wait();
    // TODO: Replace mock provider password recovery with provider recovery links.
    const store = readStore();
    const account = providerAccountFor(store, provider, identifier);
    if (!account) return { token: null };
    const token = `mock-provider-reset-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    store.providerResetTokens[token] = { provider, email: account.user.email };
    writeStore(store);
    return { token };
  },

  async resetProviderPassword(token, newPassword) {
    await wait();
    // TODO: Replace mock provider password reset with the provider recovery endpoint.
    const store = readStore();
    const request = store.providerResetTokens[token];
    if (!request) throw new Error("RESET_TOKEN_EXPIRED");
    const account = providerAccountFor(store, request.provider, request.email);
    if (!account) throw new Error("PROVIDER_ACCOUNT_NOT_FOUND");
    account.passwordHash = hashPassword(newPassword);
    account.passwordSet = true;
    delete store.providerResetTokens[token];
    writeStore(store);
  },

  async signInWithSso(workEmailOrDomain, identifier, password) {
    await wait();
    // TODO: Replace domain lookup and mock credentials with the backend SSO/IdP API.
    const submitted = workEmailOrDomain.trim().toLowerCase();
    const domain = submitted.includes("@") ? submitted.split("@").pop() || "" : submitted;
    if (!KNOWN_SSO_DOMAINS.includes(domain)) throw new Error("SSO_DOMAIN_NOT_FOUND");
    const userIdentifier = identifier.trim().toLowerCase();
    const email = userIdentifier.includes("@") ? userIdentifier : `${userIdentifier}@${domain}`;
    const store = readStore();
    const existingAccount = ssoAccountFor(store, domain, userIdentifier) ||
      ssoAccountFor(store, domain, email);
    let account: StoredAccount;
    if (existingAccount) {
      account = existingAccount;
      const attemptKey = ssoKey(domain, userIdentifier);
      const attempt = store.providerAttempts[attemptKey];
      if (attempt && Date.now() < attempt.blockedUntil) throw new Error("PROVIDER_RATE_LIMITED");
      const valid = Boolean(account.passwordSet && account.passwordHash === hashPassword(password));
      updateProviderAttempt(store, attemptKey, valid);
      if (!valid) throw new Error("PROVIDER_WRONG_PASSWORD");
    } else {
      if (!userIdentifier || password.length < 1) throw new Error("SSO_ACCOUNT_NOT_FOUND");
      const username = userIdentifier.split("@")[0] || userIdentifier;
      account = {
        user: {
          id: `mock-sso-${Date.now()}`,
          name: username,
          email: accountKey(email),
          username,
          authProvider: "sso",
          providerDomain: domain,
          isFirstLogin: true,
        },
        passwordHash: hashPassword(password),
        passwordSet: true,
        isVerified: true,
        authorized: true,
      };
      store.providerAccounts[ssoKey(domain, account.user.email)] = account;
    }
    recordKnownAccount(store, "sso", account, domain);
    writeStore(store);
    return { user: userFrom(account), isNewUser: Boolean(account.user.isFirstLogin), requiresMfa: isMfaAccount(account.user) };
  },

  async selectSsoAccount(domain, email) {
    await wait();
    // TODO: Replace remembered identity-provider accounts with the SSO API.
    const store = readStore();
    const account = ssoAccountFor(store, domain, email);
    if (!account) throw new Error("SSO_ACCOUNT_NOT_FOUND");
    recordKnownAccount(store, "sso", account, domain);
    writeStore(store);
    return {
      user: userFrom(account),
      isNewUser: Boolean(account.user.isFirstLogin),
      requiresMfa: isMfaAccount(account.user),
    };
  },

  async verifySsoCode(domain, email, code) {
    await wait();
    // TODO: Replace mock SSO MFA verification with the identity-provider MFA API.
    const store = readStore();
    const account = ssoAccountFor(store, domain, email);
    if (!account) throw new Error("SSO_ACCOUNT_NOT_FOUND");
    const attemptKey = `mfa:${ssoKey(domain, email)}`;
    if (code !== MOCK_CODE && code !== "DEVRECOVERY") {
      updateProviderAttempt(store, attemptKey, false);
      throw new Error("INVALID_CODE");
    }
    updateProviderAttempt(store, attemptKey, true);
    recordKnownAccount(store, "sso", account, domain);
    writeStore(store);
    return {
      user: userFrom(account),
      isNewUser: Boolean(account.user.isFirstLogin),
      requiresMfa: false,
    };
  },

  async completeSsoSignIn(domain, email) {
    await wait();
    // TODO: Replace mock SSO session creation with the backend SSO callback.
    const store = readStore();
    const account = ssoAccountFor(store, domain, email);
    if (!account) throw new Error("SSO_ACCOUNT_NOT_FOUND");
    const signedInUser: AuthUser = {
      ...account.user,
      authProvider: "sso",
      providerDomain: domain,
      isFirstLogin: false,
    };
    account.user.isFirstLogin = false;
    recordKnownAccount(store, "sso", { ...account, user: signedInUser }, domain);
    persistSession(store, signedInUser);
    return signedInUser;
  },

  async requestMagicLink(email) {
    await wait();
    // TODO: Replace mock account lookup and code delivery with the backend API.
    const store = readStore();
    if (Date.now() < store.blockedUntil) throw new Error("RATE_LIMITED");
    const key = accountKey(email);
    store.pendingEmail = key;
    store.pendingExpiresAt = Date.now() + 10 * 60 * 1000;
    store.wrongCodes = 0;
    store.blockedUntil = 0;
    writeStore(store);
    const account = store.accounts[key];
    return {
      exists: Boolean(account?.isVerified),
      requiresVerification: Boolean(account && !account.isVerified),
    };
  },

  async verifyCode(email, code) {
    await wait();
    // TODO: Replace mock verification and rate limiting with the backend API.
    const store = readStore();
    if (Date.now() < store.blockedUntil) throw new Error("RATE_LIMITED");
    const key = accountKey(email);
    if (store.pendingEmail !== key || !store.pendingExpiresAt || Date.now() > store.pendingExpiresAt) {
      throw new Error("CODE_EXPIRED");
    }
    if (code !== MOCK_CODE) {
      store.wrongCodes += 1;
      if (store.wrongCodes >= 5) {
        store.blockedUntil = Date.now() + 30_000;
        store.wrongCodes = 0;
        writeStore(store);
        throw new Error("RATE_LIMITED");
      }
      writeStore(store);
      throw new Error("INVALID_CODE");
    }
    const account = store.accounts[key];
    if (!account) throw new Error("ACCOUNT_NOT_FOUND");
    account.isVerified = true;
    persistSession(store, account.user);
    store.pendingEmail = undefined;
    store.pendingExpiresAt = undefined;
    store.wrongCodes = 0;
    writeStore(store);
    return { user: userFrom(account), isNewUser: false };
  },

  async signUp(input) {
    await wait();
    // TODO: Replace mock account creation and verification delivery with the backend API.
    const store = readStore();
    const email = accountKey(input.email);
    if (store.accounts[email]) throw new Error("EMAIL_ALREADY_EXISTS");
    const user: AuthUser = {
      id: `mock-user-${Date.now()}`,
      name: input.name.trim(),
      email,
      company: input.company?.trim() || undefined,
      isFirstLogin: true,
    };
    store.accounts[email] = {
      user,
      passwordHash: input.password ? hashPassword(input.password) : undefined,
      passwordSet: Boolean(input.password),
      isVerified: false,
    };
    store.pendingEmail = email;
    store.pendingExpiresAt = Date.now() + 10 * 60 * 1000;
    store.wrongCodes = 0;
    store.blockedUntil = 0;
    writeStore(store);
    return { email };
  },

  async signInWithPassword(email, password) {
    await wait();
    // TODO: Replace mock password comparison with the backend authentication API.
    const store = readStore();
    const account = store.accounts[accountKey(email)];
    if (!account?.isVerified) throw new Error("EMAIL_NOT_VERIFIED");
    if (!account.passwordSet || account.passwordHash !== hashPassword(password)) {
      throw new Error("WRONG_PASSWORD");
    }
    persistSession(store, account.user);
    return { user: userFrom(account), isNewUser: false };
  },

  async requestPasswordReset(email) {
    await wait();
    // TODO: Replace mock reset-token creation and email delivery with the backend API.
    const store = readStore();
    const key = accountKey(email);
    if (!store.accounts[key]) return { token: null };
    const token = `mock-reset-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    store.resetTokens[token] = key;
    writeStore(store);
    return { token };
  },

  async resetPassword(token, newPassword) {
    await wait();
    // TODO: Replace mock password reset with the backend API.
    const store = readStore();
    const key = store.resetTokens[token];
    if (!key || !store.accounts[key]) throw new Error("RESET_TOKEN_EXPIRED");
    store.accounts[key].passwordHash = hashPassword(newPassword);
    store.accounts[key].passwordSet = true;
    delete store.resetTokens[token];
    writeStore(store);
  },

  async getSession() {
    // TODO: Replace local session lookup with the backend current-session API.
    await wait();
    try {
      if (window.localStorage.getItem(LOGGED_OUT_KEY) === "true") return null;
    } catch (error) {
      console.error("Unable to read mock sign-in state.", error);
    }
    const store = readStore();
    return store.session ? userFrom({ user: store.session }) : null;
  },

  async signOut() {
    // TODO: Replace local session removal with the backend sign-out API.
    const store = readStore();
    persistSession(store, null);
    await wait();
  },

  async updateProfile(profile) {
    await wait();
    // TODO: Replace mock profile persistence with the backend profile API.
    const store = readStore();
    if (!store.session) throw new Error("SESSION_NOT_FOUND");
    let account: StoredAccount | undefined;
    if (store.session.authProvider === "sso" && store.session.providerDomain) {
      account = store.providerAccounts[ssoKey(store.session.providerDomain, store.session.email)];
    } else if (store.session.authProvider && store.session.authProvider !== "sso") {
      account = store.providerAccounts[providerKey(store.session.authProvider, store.session.email)];
    } else {
      account = store.accounts[accountKey(store.session.email)];
    }
    if (!account) throw new Error("ACCOUNT_NOT_FOUND");
    account.user = {
      ...account.user,
      name: profile.name.trim(),
      role: profile.role?.trim() || undefined,
      company: profile.company?.trim() || undefined,
      isFirstLogin: false,
    };
    persistSession(store, account.user);
    return userFrom(account);
  },
};

export const DEV_AUTH_CODE = process.env.NODE_ENV === "development" ? MOCK_CODE : undefined;
export const DEMO_ACCOUNT_EMAIL = DEMO_EMAIL;
export default authService;
