"use client";

import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from "react";
import { saveEditorPreview } from "../services/editorMocks";
import authService from "../services/authService";
import {
  BUILT_IN_THEME_IDS,
  DEFAULT_THEME,
  THEME_PRESETS,
  getThemeFontStack,
  resolveThemeModel,
  type ThemeConfig,
} from "./themeModel";
export type { ThemeConfig } from "./themeModel";

export type PageType =
  | "login"
  | "theme"
  | "repositories"
  | "workspaces"
  | "activity"
  | "deployments"
  | "chat"
  | "editor"
  | "remote-control"
  | "ai-studio"
  | "pricing"
  | "custom-plan"
  | "cloud-core"
  | "api-sandbox"
  | "settings"
  | "payment-methods";

export interface UserProfile {
  name: string;
  email: string;
  handle: string;
  role: string;
  avatar: string;
  isAuthenticated: boolean;
}
export interface Repository {
  id: string;
  name: string;
  description: string;
  language: string;
  languageColor: string;
  stars: number;
  forks: number;
  branch: string;
  lastCommit: string;
  updatedAt: string;
  isStarred: boolean;
  deployStatus?: "live" | "building" | "none";
  devboxReady?: boolean;
}
export interface WorkspaceDevbox {
  id: string;
  name: string;
  repo: string;
  branch: string;
  template: string;
  status: "Running" | "Stopped" | "Building";
  uptime: string;
  vCpu: number;
  ram: string;
  storage: string;
  port: number;
  url: string;
}
export interface Deployment {
  id: string;
  target: string;
  domain: string;
  status: "Ready" | "Building" | "Failed";
  branch: string;
  commitHash: string;
  commitMessage: string;
  author: string;
  timestamp: string;
  duration: string;
}
export interface ActivityEvent {
  id: string;
  timestamp: string;
  category: string;
  title: string;
  detail: string;
  project: string;
  actor: string;
  durationSeconds?: number;
}
export interface EnvVariable {
  id: string;
  key: string;
  value: string;
  scope: string;
  updatedAt: string;
  isRevealed?: boolean;
}
export interface Toast {
  id: string;
  type: "success" | "error" | "warning" | "info";
  title: string;
  description?: string;
  duration?: number;
}
export interface LogLine {
  id: string;
  time: string;
  timestamp?: string;
  tag: string;
  color: string;
  text: string;
}
export interface EditorFile {
  id: string;
  name: string;
  path: string;
  language: string;
  languageOverride?: boolean;
  iconType:
    | "ts"
    | "js"
    | "py"
    | "json"
    | "yml"
    | "env"
    | "html"
    | "css"
    | "txt"
    | "folder";
  isDirty?: boolean;
}

const getEditorLanguageForPath = (path: string): string | null => {
  const filename = path.split(/[\\/]/).pop() || "";
  const extension = filename.includes(".")
    ? filename.split(".").pop()?.toLowerCase()
    : "";
  const languages: Record<string, string> = {
    c: "cpp",
    cc: "cpp",
    cpp: "cpp",
    h: "cpp",
    hh: "cpp",
    hpp: "cpp",
    html: "html",
    css: "css",
    js: "javascript",
    mjs: "javascript",
    cjs: "javascript",
    jsx: "jsx",
    ts: "typescript",
    mts: "typescript",
    cts: "typescript",
    tsx: "tsx",
    json: "json",
    md: "markdown",
    markdown: "markdown",
    py: "python",
    java: "java",
    go: "go",
    php: "php",
    sql: "sql",
    yaml: "yaml",
    yml: "yaml",
    sh: "shell",
    bash: "shell",
    zsh: "shell",
    ps1: "shell",
  };
  return extension ? languages[extension] || null : null;
};

interface AppContextType {
  page: PageType;
  setPage: (page: PageType) => void;
  isClientStorageHydrated: boolean;
  user: UserProfile;
  login: (email?: string, name?: string) => void;
  logout: () => void;
  theme: ThemeConfig;
  setTheme: (theme: ThemeConfig) => void;
  importedThemes: ThemeConfig[];
  addImportedTheme: (theme: ThemeConfig) => void;
  deleteImportedTheme: (themeId: string) => void;
  colorMode: "dark" | "light";
  matchSystemTheme: boolean;
  commandPaletteQuery: string;
  setCommandPaletteQuery: (query: string) => void;
  availableThemes: ThemeConfig[];
  repositories: Repository[];
  searchRepoQuery: string;
  setSearchRepoQuery: (query: string) => void;
  repoFilter: string;
  setRepoFilter: (filter: string) => void;
  addRepository: (
    repo: Omit<
      Repository,
      "id" | "stars" | "forks" | "updatedAt" | "isStarred"
    >,
  ) => Promise<void>;
  deleteRepository: (id: string) => Promise<void>;
  toggleStarRepo: (id: string) => Promise<void>;
  workspaces: WorkspaceDevbox[];
  spinUpDevbox: (
    name: string,
    template: string,
    repoUrl?: string,
    specs?: { vCpu?: number; ram?: string; storage?: string },
  ) => Promise<void>;
  toggleWorkspaceStatus: (id: string) => Promise<void>;
  deleteWorkspace: (id: string) => Promise<void>;
  deployments: Deployment[];
  activityEvents: ActivityEvent[];
  addActivityEvent: (
    event: Omit<ActivityEvent, "id" | "timestamp" | "actor">,
  ) => void;
  isDataLoading: boolean;
  triggerNewRelease: (customMessage?: string) => Promise<void>;
  rerunPipeline: (id?: string) => Promise<void>;
  envVars: EnvVariable[];
  addEnvVar: (key: string, value: string, scope: string) => Promise<void>;
  deleteEnvVar: (id: string) => Promise<void>;
  toggleRevealEnvVar: (id: string) => void;
  revealAllEnvVars: boolean;
  toggleRevealAllEnvVars: () => void;
  deployOnPush: boolean;
  setDeployOnPush: React.Dispatch<React.SetStateAction<boolean>>;
  ephemeralPr: boolean;
  setEphemeralPr: React.Dispatch<React.SetStateAction<boolean>>;
  logs: LogLine[];
  clearLogs: () => void;
  addLog: (tag: string, color: string, text: string) => void;
  isCommandPaletteOpen: boolean;
  setIsCommandPaletteOpen: (open: boolean) => void;
  isEditorProjectOpen: boolean;
  setIsEditorProjectOpen: (open: boolean) => void;
  closeEditorProject: () => void;
  editorProjectId: string;
  isEditorLoading: boolean;
  editorError: string;
  loadEditorProject: () => Promise<void>;
  loadedProjectName: string;
  setLoadedProjectName: (name: string) => void;
  treeFiles: EditorFile[];
  treeFolders: string[];
  createNewFolder: (path: string) => void;
  openFiles: EditorFile[];
  activeFileId: string;
  setActiveFileId: (id: string) => void;
  updateEditorFileLanguage: (
    fileId: string,
    language: string,
    languageOverride?: boolean,
  ) => void;
  fileContents: Record<string, string>;
  savedFileContents: Record<string, string>;
  updateFileContent: (fileId: string, content: string) => void;
  saveFileContent: (fileId: string) => Promise<void>;
  openFileInEditor: (file: EditorFile) => void;
  closeFileFromEditor: (fileId: string) => void;
  reorderOpenFiles: (fromFileId: string, toFileId: string) => void;
  closeOtherFilesFromEditor: (fileId: string) => void;
  closeAllFilesFromEditor: () => void;
  renameEditorFile: (fileId: string, nextName: string) => void;
  moveEditorFile: (fileId: string, nextPath: string) => void;
  renameEditorFolder: (folderPath: string, nextPath: string) => void;
  deleteEditorFolder: (folderPath: string) => Promise<void>;
  createNewFile: (
    name: string,
    path?: string,
    initialContent?: string,
  ) => Promise<EditorFile>;
  deleteFile: (fileId: string) => Promise<void>;
  loadUserLocalFiles: (
    folderName: string,
    files: { name: string; path: string; content: string }[],
  ) => Promise<void>;
  loadSingleLocalFile: (name: string, content: string) => Promise<void>;
  isFileTreeOpen: boolean;
  setIsFileTreeOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isAiDrawerOpen: boolean;
  setIsAiDrawerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isTerminalOpen: boolean;
  setIsTerminalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isTerminalFocused: boolean;
  setIsTerminalFocused: React.Dispatch<React.SetStateAction<boolean>>;
  applyDiffToActiveFile: (snippet: string) => Promise<void>;
  remoteCode: string;
  updateRemoteCode: (code: string) => void;
  isRemoteControlling: boolean;
  setIsRemoteControlling: React.Dispatch<React.SetStateAction<boolean>>;
  isRemoteMuted: boolean;
  setIsRemoteMuted: React.Dispatch<React.SetStateAction<boolean>>;
  isRemoteCameraOn: boolean;
  setIsRemoteCameraOn: React.Dispatch<React.SetStateAction<boolean>>;
  billingCycle: "monthly" | "annual";
  setBillingCycle: React.Dispatch<React.SetStateAction<"monthly" | "annual">>;
  toasts: Toast[];
  addToast: (toast: Omit<Toast, "id">) => void;
  removeToast: (id: string) => void;
  isTourActive: boolean;
  tourStep: number;
  nextTourStep: () => void;
  prevTourStep: () => void;
  dismissTour: () => void;
}

const DEFAULT_EDITOR_FILES: EditorFile[] = [
  {
    id: "file-1",
    name: "index.ts",
    path: "src/index.ts",
    language: "typescript",
    iconType: "ts",
  },
  {
    id: "file-2",
    name: "server.ts",
    path: "src/server.ts",
    language: "typescript",
    iconType: "ts",
  },
  {
    id: "file-3",
    name: "agent.py",
    path: "src/workers/agent.py",
    language: "python",
    iconType: "py",
  },
  {
    id: "file-4",
    name: "package.json",
    path: "package.json",
    language: "json",
    iconType: "json",
  },
  {
    id: "file-5",
    name: "README.md",
    path: "README.md",
    language: "markdown",
    iconType: "txt",
  },
];

const DEFAULT_FILE_CONTENTS: Record<string, string> = {
  "file-1": `import { createServer } from 'http';
import { processQueue } from './workers/telemetry.js';

const PORT = process.env.PORT || 3000;

export async function startRuntime() {
  console.log(\`[DEVPULSE] Initializing isolated microkernel on port \${PORT}...\`);
  const server = createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      status: 'healthy',
      cluster: 'us-east-nitro-4',
      uptime: process.uptime(),
      instances: 1482
    }));
  });

  server.listen(PORT, () => {
    console.log(\`[DEVPULSE] Cloud devbox online at http://localhost:\${PORT}\`);
  });
}

startRuntime();
`,
  "file-2": `// Devpulse WebSocket & Mesh Network Layer
export interface MeshNode {
  id: string;
  ip: string;
  latencyMs: number;
}

export function pingMesh(nodes: MeshNode[]): Promise<MeshNode[]> {
  return Promise.resolve(nodes.map(n => ({ ...n, latencyMs: Math.floor(Math.random() * 15) + 5 })));
}
`,
  "file-3": `# Autonomous Neural Coding Agent Daemon
import sys
import time

def run_agent():
    print("[AI-AGENT] PyTorch CUDA 12.4 worker initialized.")
    print("[AI-AGENT] KV Cache memory mapped: 32GB ECC RAM.")
    for step in range(1, 4):
        time.sleep(0.1)
        print(f"[AI-AGENT] Step {step}/3: AST mutation verified. Zero syntax faults.")
    print("[AI-AGENT] Ready for developer instructions.")

if __name__ == '__main__':
    run_agent()
`,
  "file-4": `{
  "name": "devpulse-core",
  "version": "2.4.0",
  "description": "Hyper-optimized microVM runtime and ephemeral orchestration layer.",
  "type": "module",
  "scripts": {
    "dev": "tsx src/index.ts",
    "build": "tsc"
  },
  "dependencies": {
    "typescript": "^5.6.0"
  }
}
`,
  "file-5": `# devpulse-core

Hyper-optimized microVM runtime, ephemeral orchestration layer, and LSP bridge.

## Quick Start
1. Click **Run Code** to execute this file in the cloud Devbox.
2. Ask the **AI Assistant** on the right to optimize or rewrite functions.
3. Switch files in the explorer tree on the left.
`,
};

const EMPTY_REPOSITORIES: Repository[] = [];
const EMPTY_WORKSPACES: WorkspaceDevbox[] = [];
const EMPTY_DEPLOYMENTS: Deployment[] = [];
const EMPTY_ENV_VARS: EnvVariable[] = [];
const EMPTY_LOGS: LogLine[] = [];
const WORKSPACES_STORAGE_KEY = "devpulse_workspaces";
const ACTIVITY_STORAGE_KEY = "devpulse_activity_events";
const EDITOR_SESSION_STORAGE_KEY = "devpulse_editor_session";
const PAGE_STORAGE_KEY = "devpulse_active_page";
const USER_STORAGE_KEY = "devpulse_user_session";
const LOGGED_OUT_STORAGE_KEY = "devpulse_logged_out";
const THEME_STORAGE_KEY = "devpulse_theme";
const IMPORTED_THEMES_STORAGE_KEY = "devpulse_imported_themes";
const THEME_SELECTED_KEY = "devpulse_theme_selected";
const COLOR_MODE_STORAGE_KEY = "devpulse_color_mode";
const MATCH_SYSTEM_THEME_STORAGE_KEY = "devpulse_match_system_theme";
const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

const applyThemeToDocument = (
  theme: ThemeConfig,
  mode: "dark" | "light",
) => {
  const resolvedTheme = resolveThemeModel(theme, mode);
  const root = document.documentElement;
  root.setAttribute("data-theme-mode", mode);
  root.setAttribute("data-theme-type", resolvedTheme.type);
  root.classList.toggle("dark", mode === "dark");
  root.style.colorScheme =
    mode === "light" || resolvedTheme.type === "light" ? "light" : "dark";
  document.body.setAttribute("data-theme", resolvedTheme.id);

  Object.entries(resolvedTheme.ui).forEach(([token, value]) => {
    root.style.setProperty(`--ide-color-${token}`, value);
  });
  Object.entries(resolvedTheme.syntax).forEach(([token, value]) => {
    root.style.setProperty(`--ide-syntax-${token}`, value);
  });
  Object.entries(resolvedTheme.terminal.ansi).forEach(([token, value]) => {
    root.style.setProperty(`--ide-terminal-ansi-${token}`, value);
  });
  root.style.setProperty("--ide-terminal-fg", resolvedTheme.terminal.fg);
  root.style.setProperty("--ide-terminal-bg", resolvedTheme.terminal.bg);
  root.style.setProperty("--ide-terminal-cursor", resolvedTheme.terminal.cursor);
  root.style.setProperty(
    "--ide-terminal-selection",
    resolvedTheme.terminal.selection,
  );

  root.style.setProperty("--primary", resolvedTheme.ui.accent);
  root.style.setProperty("--primary-hover", resolvedTheme.ui["accent-hover"]);
  root.style.setProperty("--primary-glow", resolvedTheme.ui["accent-soft"]);
  root.style.setProperty("--secondary", resolvedTheme.ui.secondary);
  root.style.setProperty(
    "--secondary-glow",
    `color-mix(in srgb, ${resolvedTheme.ui.secondary} 20%, transparent)`,
  );
  root.style.setProperty("--tertiary", resolvedTheme.ui.tertiary);
  root.style.setProperty(
    "--tertiary-glow",
    `color-mix(in srgb, ${resolvedTheme.ui.tertiary} 20%, transparent)`,
  );
  root.style.setProperty("--neutral-dark", resolvedTheme.ui.bg);
  root.style.setProperty("--neutral-panel", resolvedTheme.ui.panel);
  root.style.setProperty("--neutral-surface", resolvedTheme.ui.surface);
  root.style.setProperty(
    "--neutral-border",
    resolvedTheme.ui["border-strong"],
  );
  root.style.setProperty("--app-bg", resolvedTheme.ui.bg);
  root.style.setProperty(
    "--font-family-base",
    getThemeFontStack(resolvedTheme.font),
  );
  root.style.setProperty("--font-family-mono", '"JetBrains Mono", monospace');
  root.style.setProperty("--ide-font-ui", getThemeFontStack(resolvedTheme.font));
  root.style.setProperty("--radius", "8px");
};

const hasCompletedThemeSelection = () => {
  try {
    return window.localStorage.getItem(THEME_SELECTED_KEY) === "true";
  } catch (error) {
    console.error("Unable to read theme onboarding state.", error);
    return false;
  }
};

const isThemeConfig = (value: unknown): value is ThemeConfig => {
  if (typeof value !== "object" || value === null) return false;
  return (
    "id" in value &&
    typeof value.id === "string" &&
    "name" in value &&
    typeof value.name === "string" &&
    "primary" in value &&
    typeof value.primary === "string" &&
    "secondary" in value &&
    typeof value.secondary === "string" &&
    "tertiary" in value &&
    typeof value.tertiary === "string" &&
    "neutral" in value &&
    typeof value.neutral === "string" &&
    "font" in value &&
    typeof value.font === "string" &&
    "mode" in value &&
    typeof value.mode === "string" &&
    "roundness" in value &&
    typeof value.roundness === "string"
  );
};

const isFullThemeConfig = (value: unknown): value is ThemeConfig =>
  isThemeConfig(value) &&
  "ui" in value &&
  typeof value.ui === "object" &&
  value.ui !== null &&
  "syntax" in value &&
  typeof value.syntax === "object" &&
  value.syntax !== null &&
  "terminal" in value &&
  typeof value.terminal === "object" &&
  value.terminal !== null;

const getStoredImportedThemes = (): ThemeConfig[] => {
  try {
    const stored = window.localStorage.getItem(IMPORTED_THEMES_STORAGE_KEY);
    if (!stored) return [];
    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isFullThemeConfig);
  } catch (error) {
    console.error("Unable to restore imported themes.", error);
    return [];
  }
};

const getStoredTheme = () => {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (!stored) return DEFAULT_THEME;
    const parsed: unknown = JSON.parse(stored);
    if (!isThemeConfig(parsed)) return DEFAULT_THEME;
    const preset = THEME_PRESETS.find((item) => item.id === parsed.id);
    if (!preset) {
      if (
        BUILT_IN_THEME_IDS.some((id) => id === parsed.id) &&
        isFullThemeConfig(parsed)
      ) {
        return resolveThemeModel(
          parsed,
          parsed.type === "light" ? "light" : "dark",
        );
      }
      const importedTheme = getStoredImportedThemes().find(
        (item) => item.id === parsed.id,
      );
      if (!importedTheme || !isFullThemeConfig(parsed)) return DEFAULT_THEME;
      const customModel = {
        ...importedTheme,
        group: importedTheme.group ?? "Custom",
      };
      return resolveThemeModel(
        customModel,
        customModel.type === "light" ? "light" : "dark",
      );
    }
    const storedModel = parsed as Partial<ThemeConfig>;
    const normalized = {
      ...preset,
      ...parsed,
      group: preset.group,
      type:
        storedModel.type === "light" || storedModel.type === "hc"
          ? storedModel.type
          : preset.type,
      ui: {
        ...preset.ui,
        ...(typeof storedModel.ui === "object" && storedModel.ui !== null
          ? storedModel.ui
          : {}),
      },
      syntax: {
        ...preset.syntax,
        ...(typeof storedModel.syntax === "object" &&
        storedModel.syntax !== null
          ? storedModel.syntax
          : {}),
      },
      terminal: {
        ...preset.terminal,
        ...(typeof storedModel.terminal === "object" &&
        storedModel.terminal !== null
          ? storedModel.terminal
          : {}),
      },
    } as ThemeConfig;
    return resolveThemeModel(
      normalized,
      normalized.type === "light" ? "light" : "dark",
    );
  } catch (error) {
    console.error("Unable to restore the saved theme.", error);
    return DEFAULT_THEME;
  }
};

const getStoredColorMode = (): "dark" | "light" => {
  try {
    return window.localStorage.getItem(COLOR_MODE_STORAGE_KEY) === "light"
      ? "light"
      : "dark";
  } catch (error) {
    console.error("Unable to restore the saved color mode.", error);
    return "dark";
  }
};

const getStoredMatchSystemTheme = () => {
  try {
    return window.localStorage.getItem(MATCH_SYSTEM_THEME_STORAGE_KEY) === "true";
  } catch (error) {
    console.error("Unable to restore system theme preference.", error);
    return false;
  }
};

const readStoredPage = (): PageType => {
  if (typeof window === "undefined") return "workspaces";
  try {
    const stored = window.localStorage.getItem(PAGE_STORAGE_KEY);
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
    const savedPage = validPages.find((page) => page === stored);
    if (savedPage === "remote-control") return "chat";
    if (savedPage) return savedPage;
  } catch (error) {
    console.error("Unable to restore the selected page.", error);
  }
  return "workspaces";
};

const getDefaultUser = (): UserProfile => ({
  name: "Alex",
  email: "dev-github@localhost.dev",
  handle: "dev-github",
  role: "Developer",
  avatar:
    "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop&crop=faces",
  isAuthenticated: false,
});

const readStoredUser = (): UserProfile => {
  const defaultUser = getDefaultUser();
  if (typeof window === "undefined") return defaultUser;
  try {
    if (window.localStorage.getItem(LOGGED_OUT_STORAGE_KEY) === "true") {
      return { ...defaultUser, isAuthenticated: false };
    }
    const stored = window.localStorage.getItem(USER_STORAGE_KEY);
    if (stored) {
      const parsed: unknown = JSON.parse(stored);
      if (
        typeof parsed === "object" &&
        parsed !== null &&
        "isAuthenticated" in parsed &&
        parsed.isAuthenticated === true &&
        "email" in parsed &&
        typeof parsed.email === "string" &&
        "name" in parsed &&
        typeof parsed.name === "string"
      ) {
        return { ...defaultUser, ...(parsed as Partial<UserProfile>) };
      }
    }
  } catch (error) {
    console.error("Unable to restore the signed-in user.", error);
  }
  return defaultUser;
};

interface EditorSessionSnapshot {
  isEditorProjectOpen: boolean;
  editorProjectId: string;
  loadedProjectName: string;
  treeFiles: EditorFile[];
  treeFolders: string[];
  openFiles: EditorFile[];
  activeFileId: string;
  fileContents: Record<string, string>;
  savedFileContents: Record<string, string>;
}

const EMPTY_EDITOR_SESSION: EditorSessionSnapshot = {
  isEditorProjectOpen: false,
  editorProjectId: "",
  loadedProjectName: "",
  treeFiles: [],
  treeFolders: [],
  openFiles: [],
  activeFileId: "",
  fileContents: {},
  savedFileContents: {},
};

const readStoredEditorSession = (): EditorSessionSnapshot => {
  if (typeof window === "undefined") return EMPTY_EDITOR_SESSION;
  try {
    const storedSession = JSON.parse(
      window.localStorage.getItem(EDITOR_SESSION_STORAGE_KEY) || "null",
    ) as Partial<EditorSessionSnapshot> | null;
    if (!storedSession || !Array.isArray(storedSession.treeFiles)) {
      return EMPTY_EDITOR_SESSION;
    }
    return {
      ...EMPTY_EDITOR_SESSION,
      ...storedSession,
      treeFolders: Array.isArray(storedSession.treeFolders)
        ? storedSession.treeFolders
        : [],
      openFiles: Array.isArray(storedSession.openFiles)
        ? storedSession.openFiles
        : [],
      fileContents:
        storedSession.fileContents &&
        typeof storedSession.fileContents === "object"
          ? storedSession.fileContents
          : {},
      savedFileContents:
        storedSession.savedFileContents &&
        typeof storedSession.savedFileContents === "object"
          ? storedSession.savedFileContents
          : {},
    };
  } catch (error) {
    console.error("Unable to restore the editor session.", error);
    return EMPTY_EDITOR_SESSION;
  }
};

const readStoredWorkspaces = (): WorkspaceDevbox[] => {
  if (typeof window === "undefined") return EMPTY_WORKSPACES;
  try {
    const storedWorkspaces = JSON.parse(
      window.localStorage.getItem(WORKSPACES_STORAGE_KEY) || "[]",
    ) as unknown;
    return Array.isArray(storedWorkspaces)
      ? (storedWorkspaces as WorkspaceDevbox[])
      : EMPTY_WORKSPACES;
  } catch {
    return EMPTY_WORKSPACES;
  }
};

const readStoredActivityEvents = (): ActivityEvent[] => {
  if (typeof window === "undefined") return [];
  try {
    const storedEvents = JSON.parse(
      window.localStorage.getItem(ACTIVITY_STORAGE_KEY) || "[]",
    ) as unknown;
    return Array.isArray(storedEvents) ? (storedEvents as ActivityEvent[]) : [];
  } catch {
    return [];
  }
};

const INITIAL_REPOSITORIES: Repository[] = [
  {
    id: "repo-1",
    name: "devpulse-core",
    description:
      "Hyper-optimized microVM runtime, ephemeral orchestration layer, and LSP bridge.",
    language: "TypeScript",
    languageColor: "#3178c6",
    stars: 124,
    forks: 38,
    branch: "staging",
    lastCommit: "feat: add auto branch detection",
    updatedAt: "12m ago",
    isStarred: true,
    deployStatus: "live",
    devboxReady: true,
  },
  {
    id: "repo-2",
    name: "neural-coder-daemon",
    description:
      "Autonomous multi-modal coding subagent with real-time AST mutation validation.",
    language: "Python",
    languageColor: "#3572A5",
    stars: 89,
    forks: 14,
    branch: "main",
    lastCommit: "optimize: KV cache compression for CUDA 12.4",
    updatedAt: "2h ago",
    isStarred: true,
    deployStatus: "building",
    devboxReady: true,
  },
  {
    id: "repo-3",
    name: "wireguard-mesh-router",
    description:
      "Zero-config tunnel fabric connecting developer laptops with cloud devbox clusters.",
    language: "Go",
    languageColor: "#00ADD8",
    stars: 45,
    forks: 9,
    branch: "v1.4-stable",
    lastCommit: "fix(tunnel): mtu handshake negotiation",
    updatedAt: "1d ago",
    isStarred: false,
    deployStatus: "live",
    devboxReady: false,
  },
  {
    id: "repo-4",
    name: "microkernel-hypervisor",
    description:
      "Firecracker-based sub-350ms warm boot snapshot manager with NVMe direct-IO.",
    language: "Rust",
    languageColor: "#dea584",
    stars: 210,
    forks: 42,
    branch: "master",
    lastCommit: "perf: direct page table remapping on resume",
    updatedAt: "3d ago",
    isStarred: true,
    deployStatus: "none",
    devboxReady: true,
  },
];

const INITIAL_DEPLOYMENTS: Deployment[] = [
  {
    id: "dep-1",
    target: "devpulse-core-preview-pr162.cpnv.app",
    domain: "staging-edge-v4-vector",
    status: "Ready",
    branch: "feat:hooks",
    commitHash: "c8ff3e8",
    commitMessage: "feat: add vector embedding cache",
    author: "alex",
    timestamp: "20s ago",
    duration: "24s",
  },
  {
    id: "dep-2",
    target: "devpulse-core-production.edge",
    domain: "global-sub10ms-ingress",
    status: "Ready",
    branch: "main",
    commitHash: "a5df141",
    commitMessage: "bump dashboard deps & telemetry",
    author: "alex",
    timestamp: "52m ago",
    duration: "31s",
  },
  {
    id: "dep-3",
    target: "devpulse-core-qa-pr164.app",
    domain: "ephemeral-mesh-network-3",
    status: "Building",
    branch: "fix(auth)-tokens",
    commitHash: "1e523f2",
    commitMessage: "fix(auth): rotate session secret",
    author: "alex",
    timestamp: "1m ago",
    duration: "18s",
  },
];

const INITIAL_ENV_VARS: EnvVariable[] = [
  {
    id: "env-1",
    key: "DATABASE_CLUSTER_URL",
    value: "postgres://admin:REDACTED@db-us-east.internal:5432/devpulse",
    scope: "Production, Staging",
    updatedAt: "2d ago",
    isRevealed: false,
  },
  {
    id: "env-2",
    key: "OPENAI_API_KEY",
    value: "REDACTED_IN_CLIENT_PREVIEW",
    scope: "Production, Preview",
    updatedAt: "5d ago",
    isRevealed: false,
  },
  {
    id: "env-3",
    key: "JWT_SECRET_KEY",
    value: "c8f76d41a99823f6e1003ba4128f77aa91bca772",
    scope: "Global All Workspaces",
    updatedAt: "1w ago",
    isRevealed: false,
  },
  {
    id: "env-4",
    key: "VECTOR_EMBEDDING_MODEL",
    value: "text-embedding-3-small",
    scope: "Preview / Staging",
    updatedAt: "3h ago",
    isRevealed: true,
  },
];

const INITIAL_LOGS: LogLine[] = [
  {
    id: "1",
    time: "[11:42:01]",
    tag: "[PIPELINE]",
    color: "text-violet-400",
    text: "Initializing automated edge manifest for repository: devpulse-core",
  },
  {
    id: "2",
    time: "[11:42:04]",
    tag: "[GIT]",
    color: "text-cyan-400",
    text: 'Fetching ref "root/tree" (c8ff3e8b4a) from upstream git origin...',
  },
  {
    id: "3",
    time: "[11:42:08]",
    tag: "[BUILD]",
    color: "text-amber-400",
    text: "Restored 486MB layers from Devpulse Turbo Layer Cache [cache key: pnpm-modules-v2]",
  },
  {
    id: "4",
    time: "[11:42:18]",
    tag: "[STEP 1/5]",
    color: "text-blue-400",
    text: "pnpm run build:core --workspace packages/server",
  },
  {
    id: "5",
    time: "[11:42:26]",
    tag: "[STEP 2/5]",
    color: "text-blue-400",
    text: "Emitting optimized WASM artifacts for vector indexing... (14ms)",
  },
  {
    id: "6",
    time: "[11:42:32]",
    tag: "[CONTAINER]",
    color: "text-emerald-400",
    text: "Devbox container built in 11.2s",
  },
  {
    id: "7",
    time: "[11:42:34]",
    tag: "[NETWORK]",
    color: "text-pink-400",
    text: "Provisioning mesh proxy listener on unix:/var/run/devpulse.sock",
  },
  {
    id: "8",
    time: "[11:42:35]",
    tag: "[HEALTH]",
    color: "text-emerald-400",
    text: "Healthcheck passed on port 3000 (HTTP 200)",
  },
  {
    id: "9",
    time: "[11:42:36]",
    tag: "[PROPAGATE]",
    color: "text-emerald-400",
    text: "Edge routing propagation complete across 32 points of presence.",
  },
  {
    id: "10",
    time: "[11:42:37]",
    tag: "[SUCCESS]",
    color: "text-emerald-300 font-bold",
    text: "✓ Deployment available at https://devpulse-core-preview-pr162.cpnv.app",
  },
];

const INITIAL_REMOTE_INDEX_JS = `import { createServer } from 'http';
import { redisClient } from './lib/redis.js';
import { processQueue } from './workers/telemetry.js';

const PORT = process.env.PORT || 8080;

export async function handleConnection(req, res) {
  const sessionToken = req.headers['x-devpulse-auth'];

  if (!sessionToken) {
    return res.writeHead(401).end(JSON.stringify({ error: 'Unauthorized' }));
  }

  // Fetch session context from distributed cache
  const session = await redisClient.get(\`session:\${sessionToken}\`);
  const payload = JSON.parse(session);

  console.log(\`[AUTH] Peer connection validated: \${payload.userId}\`);

  const workerStream = await processQueue(payload.clusterId);
}`;

const AppContext = createContext<AppContextType | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [page, setPageState] = useState<PageType>("api-sandbox");
  const [theme, setThemeState] = useState<ThemeConfig>(DEFAULT_THEME);
  const [importedThemes, setImportedThemes] = useState<ThemeConfig[]>([]);
  const [commandPaletteQuery, setCommandPaletteQuery] = useState("");
  const [user, setUser] = useState<UserProfile>(getDefaultUser);
  const [isClientStorageHydrated, setIsClientStorageHydrated] = useState(false);

  const setPage = (newPage: PageType) => {
    const resolvedPage = newPage === "remote-control" ? "chat" : newPage;
    setPageState(resolvedPage);
    try {
      window.localStorage.setItem(PAGE_STORAGE_KEY, resolvedPage);
      if (
        user.isAuthenticated &&
        resolvedPage !== "login" &&
        resolvedPage !== "theme"
      ) {
        window.localStorage.setItem("devpulse_last_authenticated_page", resolvedPage);
      }
    } catch {}
  };

  const [repositories, setRepositories] =
    useState<Repository[]>(INITIAL_REPOSITORIES);
  const [searchRepoQuery, setSearchRepoQuery] = useState("");
  const [repoFilter, setRepoFilter] = useState("all");

  const [workspaces, setWorkspaces] =
    useState<WorkspaceDevbox[]>(EMPTY_WORKSPACES);
  const [deployments, setDeployments] =
    useState<Deployment[]>(INITIAL_DEPLOYMENTS);
  const [activityEvents, setActivityEvents] = useState<ActivityEvent[]>([]);
  const [isDataLoading, setIsDataLoading] = useState(true);
  const [envVars, setEnvVars] = useState<EnvVariable[]>(INITIAL_ENV_VARS);
  const [revealAllEnvVars, setRevealAllEnvVars] = useState(false);

  const [deployOnPush, setDeployOnPush] = useState(true);
  const [ephemeralPr, setEphemeralPr] = useState(true);

  const [logs, setLogs] = useState<LogLine[]>(INITIAL_LOGS);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

  // Editor State: preserve the current project and open tabs across reloads.
  const [editorSession] = useState(EMPTY_EDITOR_SESSION);
  const [isEditorProjectOpen, setIsEditorProjectOpen] = useState(
    editorSession.isEditorProjectOpen,
  );
  const [editorProjectId, setEditorProjectId] = useState(
    editorSession.editorProjectId,
  );
  const [isEditorLoading, setIsEditorLoading] = useState(false);
  const [editorError, setEditorError] = useState("");
  const [loadedProjectName, setLoadedProjectName] = useState(
    editorSession.loadedProjectName,
  );
  const [treeFiles, setTreeFiles] = useState<EditorFile[]>(
    editorSession.treeFiles,
  );
  const [treeFolders, setTreeFolders] = useState<string[]>(
    editorSession.treeFolders,
  );
  const [openFiles, setOpenFiles] = useState<EditorFile[]>(
    editorSession.openFiles,
  );
  const [activeFileId, setActiveFileId] = useState<string>(
    editorSession.activeFileId,
  );
  const [isFileTreeOpen, setIsFileTreeOpen] = useState(true);
  const [isAiDrawerOpen, setIsAiDrawerOpen] = useState(true);
  const [isTerminalOpen, setIsTerminalOpen] = useState(false);
  const [isTerminalFocused, setIsTerminalFocused] = useState(false);
  const [isPanelLayoutHydrated, setIsPanelLayoutHydrated] = useState(false);
  const [fileContents, setFileContents] = useState<Record<string, string>>(
    editorSession.fileContents,
  );
  const [savedFileContents, setSavedFileContents] = useState<
    Record<string, string>
  >(editorSession.savedFileContents);

  // Remote Control Pairing State
  const [remoteCode, setRemoteCode] = useState<string>("");
  const [isRemoteControlling, setIsRemoteControlling] = useState(true);
  const [isRemoteMuted, setIsRemoteMuted] = useState(true);
  const [isRemoteCameraOn, setIsRemoteCameraOn] = useState(true);

  // Pricing State
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">(
    "monthly",
  );

  // Toast State
  const [toasts, setToasts] = useState<Toast[]>([]);

  const addToast = (toast: Omit<Toast, "id">) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    const duration = toast.duration ?? (toast.type === "error" ? 6000 : 4000);
    setTimeout(() => removeToast(id), duration);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Onboarding Tour State
  const [isTourActive, setIsTourActive] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  const TOTAL_TOUR_STEPS = 3;

  useEffect(() => {
    const restoredUser = readStoredUser();
    const storedPage = readStoredPage();
    setUser(restoredUser);
    if (!restoredUser.isAuthenticated) {
      setPageState("login");
    } else if (storedPage === "login") {
      try {
        const lastPage = window.localStorage.getItem(
          "devpulse_last_authenticated_page",
        );
        const validPages: readonly PageType[] = [
          "theme",
          "repositories",
          "workspaces",
          "activity",
          "deployments",
          "chat",
          "editor",
          "ai-studio",
          "pricing",
          "custom-plan",
          "cloud-core",
          "api-sandbox",
          "settings",
          "payment-methods",
        ];
        setPageState(validPages.find((candidate) => candidate === lastPage) ?? "workspaces");
      } catch (error) {
        console.error("Unable to restore the previous workspace page.", error);
        setPageState("workspaces");
      }
    } else {
      setPageState(storedPage);
    }
    setImportedThemes(getStoredImportedThemes());
    getStoredColorMode();
    getStoredMatchSystemTheme();
    const storedTheme = getStoredTheme();
    const themeMode = storedTheme.type === "light" ? "light" : "dark";
    const resolvedTheme = resolveThemeModel(storedTheme, themeMode);
    setThemeState(resolvedTheme);
    applyThemeToDocument(resolvedTheme, themeMode);
    setWorkspaces(readStoredWorkspaces());
    setActivityEvents(readStoredActivityEvents());
    try {
      setIsTourActive(
        window.localStorage.getItem("devpulse_tour_done") !== "true",
      );
    } catch (error) {
      console.error("Unable to restore onboarding state.", error);
    }

    const storedEditorSession = readStoredEditorSession();
    setIsEditorProjectOpen(storedEditorSession.isEditorProjectOpen);
    setEditorProjectId(storedEditorSession.editorProjectId);
    setLoadedProjectName(storedEditorSession.loadedProjectName);
    const restoreLanguage = (file: EditorFile): EditorFile => {
      if (file.languageOverride) return file;
      return {
        ...file,
        language: getEditorLanguageForPath(file.path) || file.language || "plaintext",
      };
    };
    setTreeFiles(storedEditorSession.treeFiles.map(restoreLanguage));
    setTreeFolders(storedEditorSession.treeFolders);
    setOpenFiles(storedEditorSession.openFiles.map(restoreLanguage));
    setActiveFileId(storedEditorSession.activeFileId);
    setFileContents(storedEditorSession.fileContents);
    setSavedFileContents(storedEditorSession.savedFileContents);
    setIsClientStorageHydrated(true);
  }, []);

  useEffect(() => {
    if (!isClientStorageHydrated) return;
    try {
      const stored = window.localStorage.getItem("devpulse-editor-panels");
      if (stored) {
        const layout = JSON.parse(stored) as {
          explorerOpen?: boolean;
          aiOpen?: boolean;
          terminalOpen?: boolean;
        };
        if (typeof layout.explorerOpen === "boolean") setIsFileTreeOpen(layout.explorerOpen);
        if (typeof layout.aiOpen === "boolean") setIsAiDrawerOpen(layout.aiOpen);
        if (typeof layout.terminalOpen === "boolean") setIsTerminalOpen(layout.terminalOpen);
      }
    } catch (error) {
      console.error("Unable to restore editor panel layout.", error);
    }
    setIsPanelLayoutHydrated(true);
  }, [isClientStorageHydrated]);

  useEffect(() => {
    if (!isPanelLayoutHydrated) return;
    try {
      window.localStorage.setItem(
        "devpulse-editor-panels",
        JSON.stringify({
          explorerOpen: isFileTreeOpen,
          aiOpen: isAiDrawerOpen,
          terminalOpen: isTerminalOpen,
        }),
      );
    } catch (error) {
      console.error("Unable to persist editor panel layout.", error);
    }
  }, [isAiDrawerOpen, isFileTreeOpen, isPanelLayoutHydrated, isTerminalOpen]);

  useEffect(() => {
    if (!isClientStorageHydrated) return;
    try {
      window.localStorage.setItem(
        WORKSPACES_STORAGE_KEY,
        JSON.stringify(workspaces),
      );
    } catch {
      // Keep workspace actions usable when browser storage is unavailable.
    }
  }, [workspaces, isClientStorageHydrated]);

  useEffect(() => {
    if (!isClientStorageHydrated) return;
    try {
      window.localStorage.setItem(
        ACTIVITY_STORAGE_KEY,
        JSON.stringify(activityEvents.slice(0, 500)),
      );
    } catch (error) {
      console.error("Unable to persist activity history.", error);
    }
  }, [activityEvents, isClientStorageHydrated]);

  useEffect(() => {
    if (!isClientStorageHydrated) return;
    try {
      window.localStorage.setItem(
        EDITOR_SESSION_STORAGE_KEY,
        JSON.stringify({
          isEditorProjectOpen,
          editorProjectId,
          loadedProjectName,
          treeFiles,
          treeFolders,
          openFiles,
          activeFileId,
          fileContents,
          savedFileContents,
        } satisfies EditorSessionSnapshot),
      );
    } catch (error) {
      console.error("Unable to persist the editor session.", error);
    }
  }, [
    isEditorProjectOpen,
    editorProjectId,
    loadedProjectName,
    treeFiles,
    treeFolders,
    openFiles,
    activeFileId,
    fileContents,
    savedFileContents,
    isClientStorageHydrated,
  ]);

  const addActivityEvent = (
    event: Omit<ActivityEvent, "id" | "timestamp" | "actor">,
  ) => {
    setActivityEvents((previous) =>
      [
        {
          ...event,
          id: `activity-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          timestamp: new Date().toISOString(),
          actor: user.handle,
        },
        ...previous,
      ].slice(0, 500),
    );
  };

  const nextTourStep = () => {
    if (tourStep >= TOTAL_TOUR_STEPS - 1) {
      setIsTourActive(false);
      localStorage.setItem("devpulse_tour_done", "true");
    } else {
      setTourStep((prev) => prev + 1);
    }
  };

  const prevTourStep = () => setTourStep((prev) => Math.max(0, prev - 1));

  const dismissTour = () => {
    setIsTourActive(false);
    localStorage.setItem("devpulse_tour_done", "true");
  };

  // Sync theme to DOM
  const setTheme = (newTheme: ThemeConfig) => {
    const mode = newTheme.type === "light" ? "light" : "dark";
    const resolvedTheme = resolveThemeModel(newTheme, mode);
    setThemeState(resolvedTheme);
    try {
      window.localStorage.setItem(
        THEME_STORAGE_KEY,
        JSON.stringify(resolvedTheme),
      );
      window.localStorage.setItem(THEME_SELECTED_KEY, "true");
    } catch (error) {
      console.error("Unable to save the selected theme.", error);
    }
    if (typeof document !== "undefined") {
      applyThemeToDocument(resolvedTheme, mode);
    }
  };

  const addImportedTheme = (newTheme: ThemeConfig) => {
    const next = [
      ...importedThemes.filter((item) => item.id !== newTheme.id),
      newTheme,
    ];
    try {
      window.localStorage.setItem(
        IMPORTED_THEMES_STORAGE_KEY,
        JSON.stringify(next),
      );
    } catch (error) {
      console.error("Unable to save imported themes.", error);
      throw new Error("Unable to save imported themes to browser storage.");
    }
    setImportedThemes(next);
  };

  const deleteImportedTheme = (themeId: string) => {
    const next = importedThemes.filter((item) => item.id !== themeId);
    try {
      window.localStorage.setItem(
        IMPORTED_THEMES_STORAGE_KEY,
        JSON.stringify(next),
      );
    } catch (error) {
      console.error("Unable to delete imported theme.", error);
      throw new Error("Unable to save the imported theme changes.");
    }
    setImportedThemes(next);
    if (theme.id === themeId) setTheme(DEFAULT_THEME);
  };

  const login = (email?: string, name?: string) => {
    let profile = user;
    try {
      const stored = window.localStorage.getItem(USER_STORAGE_KEY);
      if (stored) {
        const parsed: unknown = JSON.parse(stored);
        if (
          typeof parsed === "object" &&
          parsed !== null &&
          "email" in parsed &&
          typeof parsed.email === "string" &&
          "name" in parsed &&
          typeof parsed.name === "string"
        ) {
          profile = { ...user, ...(parsed as Partial<UserProfile>) };
        }
      }
    } catch (error) {
      console.error("Unable to restore the mock profile before sign-in.", error);
    }
    const updatedUser: UserProfile = {
      ...profile,
      email: email || "alex@devpulse.dev",
      name: name || "Alex",
      isAuthenticated: true,
    };
    setUser(updatedUser);
    try {
      window.localStorage.setItem(
        USER_STORAGE_KEY,
        JSON.stringify(updatedUser),
      );
      window.localStorage.removeItem(LOGGED_OUT_STORAGE_KEY);
    } catch {}
    setPage(hasCompletedThemeSelection() ? "workspaces" : "theme");
  };

  const logout = () => {
    void authService.signOut().catch((error: unknown) => {
      console.error("Unable to clear the mock authentication session.", error);
    });
    const loggedOutUser: UserProfile = { ...user, isAuthenticated: false };
    setUser(loggedOutUser);
    try {
      window.localStorage.removeItem(USER_STORAGE_KEY);
      window.localStorage.setItem(LOGGED_OUT_STORAGE_KEY, "true");
      window.localStorage.setItem(PAGE_STORAGE_KEY, "login");
    } catch {}
    setPage("login");
  };

  const addRepository = async (
    repoData: Omit<
      Repository,
      "id" | "stars" | "forks" | "updatedAt" | "isStarred"
    >,
  ) => {
    try {
      const repository = await apiJson<{
        id: string;
        name: string;
        description: string;
        language: string;
        stars: number;
        forks: number;
        isStarred: boolean;
        defaultBranch: string;
        deployStatus: string;
        devboxReady: boolean;
        updatedAt: string;
      }>("/v1/repositories", {
        method: "POST",
        body: JSON.stringify({
          name: repoData.name,
          description: repoData.description,
          language: repoData.language,
          branch: repoData.branch,
        }),
      });
      setRepositories((previous) => [
        {
          ...repoData,
          id: repository.id,
          stars: repository.stars,
          forks: repository.forks,
          updatedAt: repository.updatedAt,
          isStarred: repository.isStarred,
          branch: repository.defaultBranch,
          deployStatus: repository.deployStatus as Repository["deployStatus"],
          devboxReady: repository.devboxReady,
        },
        ...previous,
      ]);
      addActivityEvent({
        category: "Project",
        title: "Project added",
        detail: `Added ${repository.name} to your projects.`,
        project: repository.name,
      });
      return;
    } catch {
      // Keep the prototype usable when the API is unavailable.
    }
    const newRepo: Repository = {
      ...repoData,
      id: `repo-${Date.now()}`,
      stars: 0,
      forks: 0,
      updatedAt: "Just now",
      isStarred: false,
      devboxReady: true,
    };
    setRepositories((previous) => [newRepo, ...previous]);
    addActivityEvent({
      category: "Project",
      title: "Project added",
      detail: `Added ${newRepo.name} to your projects.`,
      project: newRepo.name,
    });
  };

  const deleteRepository = async (id: string) => {
    const repository = repositories.find((item) => item.id === id);
    try {
      await apiJson(`/v1/repositories/${id}`, { method: "DELETE" });
    } catch {
      /* local fallback */
    }
    setRepositories((prev) => prev.filter((r) => r.id !== id));
    if (repository)
      addActivityEvent({
        category: "Project",
        title: "Project removed",
        detail: `Removed ${repository.name} from your projects.`,
        project: repository.name,
      });
  };

  const toggleStarRepo = async (id: string) => {
    const current = repositories.find((repository) => repository.id === id);
    try {
      await apiJson(`/v1/repositories/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ isStarred: !current?.isStarred }),
      });
    } catch {
      /* local fallback */
    }
    setRepositories((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              isStarred: !r.isStarred,
              stars: r.isStarred ? r.stars - 1 : r.stars + 1,
            }
          : r,
      ),
    );
    if (current)
      addActivityEvent({
        category: "Project",
        title: current.isStarred ? "Project unstarred" : "Project starred",
        detail: `${current.name} was ${current.isStarred ? "removed from" : "added to"} your starred projects.`,
        project: current.name,
      });
  };

  const spinUpDevbox = async (
    name: string,
    template: string,
    repoUrl?: string,
    specs?: { vCpu?: number; ram?: string; storage?: string },
  ) => {
    try {
      const response = await apiJson<WorkspaceDevbox>("/v1/devboxes", {
        method: "POST",
        body: JSON.stringify({
          name: name || `devbox-${Math.floor(Math.random() * 900) + 100}`,
          template,
          repo: repoUrl
            ? repoUrl.split("/").pop()?.replace(".git", "")
            : "devpulse-core",
          vCpu: specs?.vCpu || 8,
          ram: specs?.ram || "32 GB ECC",
          storage: specs?.storage || "100 GB NVMe",
        }),
      });
      setWorkspaces((previous) => [response, ...previous]);
      addActivityEvent({
        category: "Workspace",
        title: "Workspace started",
        detail: `Started ${response.name} from the ${response.template} template.`,
        project: response.repo,
      });
      return;
    } catch {
      // Keep the prototype usable when the API is unavailable.
    }
    const newWs: WorkspaceDevbox = {
      id: `ws-${Date.now()}`,
      name: name || `devbox-${Math.floor(Math.random() * 900) + 100}`,
      repo: repoUrl
        ? repoUrl.split("/").pop()?.replace(".git", "") || "custom-repo"
        : "devpulse-core",
      branch: "main",
      template,
      status: "Running",
      uptime: "1m",
      vCpu: specs?.vCpu || 8,
      ram: specs?.ram || "32 GB ECC",
      storage: specs?.storage || "100 GB NVMe",
      port: 3000 + Math.floor(Math.random() * 5000),
      url: `https://ws-boot-${Math.floor(Math.random() * 9000) + 1000}.devpulse.dev`,
    };
    setWorkspaces((previous) => [newWs, ...previous]);
    addActivityEvent({
      category: "Workspace",
      title: "Workspace started",
      detail: `Started ${newWs.name} from the ${newWs.template} template.`,
      project: newWs.repo,
    });
  };

  const toggleWorkspaceStatus = async (id: string) => {
    const workspace = workspaces.find((item) => item.id === id);
    const status = workspace?.status === "Running" ? "Stopped" : "Running";
    try {
      await apiJson(`/v1/devboxes/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
    } catch {
      /* local fallback */
    }
    setWorkspaces((prev) =>
      prev.map((ws) =>
        ws.id === id
          ? {
              ...ws,
              status: ws.status === "Running" ? "Stopped" : "Running",
            }
          : ws,
      ),
    );
    if (workspace)
      addActivityEvent({
        category: "Workspace",
        title: `Workspace ${status.toLowerCase()}`,
        detail: `${workspace.name} was ${status.toLowerCase()}.`,
        project: workspace.repo,
      });
  };

  const deleteWorkspace = async (id: string) => {
    const workspace = workspaces.find((item) => item.id === id);
    try {
      await apiJson(`/v1/devboxes/${id}`, { method: "DELETE" });
    } catch {
      /* local fallback */
    }
    setWorkspaces((prev) => prev.filter((ws) => ws.id !== id));
    if (workspace)
      addActivityEvent({
        category: "Workspace",
        title: "Workspace deleted",
        detail: `Deleted ${workspace.name}.`,
        project: workspace.repo,
      });
  };

  const addLog = (tag: string, color: string, text: string) => {
    const now = new Date();
    const timeStr = `[${now.toTimeString().split(" ")[0]}]`;
    const newLog: LogLine = {
      id: `log-${Date.now()}-${Math.random()}`,
      time: timeStr,
      timestamp: now.toISOString(),
      tag,
      color,
      text,
    };
    setLogs((prev) => [...prev, newLog]);
  };

  const clearLogs = () => {
    setLogs([]);
  };

  const triggerNewRelease = async (customMessage?: string) => {
    try {
      const deployment = await apiJson<Deployment>("/v1/deployments", {
        method: "POST",
        body: JSON.stringify({
          commitMessage: customMessage,
          author: user.handle,
        }),
      });
      setDeployments((previous) => [deployment, ...previous]);
      addActivityEvent({
        category: "Release",
        title: "Release started",
        detail: `Started a release for ${deployment.target}.`,
        project: deployment.target,
      });
      addLog(
        "[PIPELINE]",
        "text-violet-400",
        `Triggered release pipeline for target ${deployment.target}`,
      );
      return;
    } catch {
      // Keep the prototype usable when the API is unavailable.
    }
    const commitHashes = ["7fe32b1", "9c8821a", "e09a32c", "33fa89b"];
    const randomHash =
      commitHashes[Math.floor(Math.random() * commitHashes.length)];
    const newDep: Deployment = {
      id: `dep-${Date.now()}`,
      target: `devpulse-core-prod-release-${Math.floor(Math.random() * 900) + 100}.cpnv.app`,
      domain: "global-sub10ms-ingress",
      status: "Building",
      branch: "main",
      commitHash: randomHash || "c8ff3e8",
      commitMessage:
        customMessage ||
        `release: deploy cluster v2.4.${Math.floor(Math.random() * 90) + 10}`,
      author: user.handle,
      timestamp: "Just now",
      duration: "In progress",
    };

    setDeployments([newDep, ...deployments]);
    addActivityEvent({
      category: "Release",
      title: "Release started",
      detail: `Started a release for ${newDep.target}.`,
      project: newDep.target,
    });

    addLog(
      "[PIPELINE]",
      "text-violet-400",
      `Triggered release pipeline for target ${newDep.target}`,
    );
    addLog(
      "[GIT]",
      "text-cyan-400",
      `Checking out commit ${newDep.commitHash} on branch ${newDep.branch}...`,
    );

    setTimeout(() => {
      addLog(
        "[BUILD]",
        "text-amber-400",
        "Turbo cache hit: 84% layers reused. Compiling optimized edge binaries...",
      );
    }, 1200);

    setTimeout(() => {
      addLog(
        "[NETWORK]",
        "text-pink-400",
        "Warm container pool allocated. Associating TLS certificates...",
      );
    }, 2400);

    setTimeout(() => {
      addLog(
        "[HEALTH]",
        "text-emerald-400",
        "Passed cluster synthetic probes in 12ms. Zero 5xx errors.",
      );
      addLog(
        "[SUCCESS]",
        "text-emerald-300 font-bold",
        `✓ Release live at https://${newDep.target}`,
      );
      setDeployments((prev) =>
        prev.map((d) =>
          d.id === newDep.id ? { ...d, status: "Ready", duration: "28s" } : d,
        ),
      );
    }, 3800);
  };

  const rerunPipeline = async (id?: string) => {
    const deployment = id
      ? deployments.find((item) => item.id === id)
      : deployments[0];
    if (id) {
      try {
        await apiJson(`/v1/deployments/${id}/rerun`, { method: "POST" });
      } catch {
        /* local fallback */
      }
    }
    addLog(
      "[PIPELINE]",
      "text-violet-400",
      `Re-running pipeline for ${id || "latest deployment"}...`,
    );
    addActivityEvent({
      category: "Release",
      title: "Release pipeline rerun",
      detail: `Re-running the pipeline for ${deployment?.target || "latest deployment"}.`,
      project: deployment?.target || "Devpulse",
    });
    setTimeout(() => {
      addLog(
        "[SUCCESS]",
        "text-emerald-400",
        "✓ Pipeline re-run completed with status HEALTHY.",
      );
    }, 1500);
  };

  const addEnvVar = async (key: string, value: string, scope: string) => {
    try {
      const variable = await apiJson<EnvVariable>("/v1/environment-variables", {
        method: "POST",
        body: JSON.stringify({ key, value, scope }),
      });
      setEnvVars((previous) => [variable, ...previous]);
      addActivityEvent({
        category: "Project",
        title: "Environment variable added",
        detail: `Added ${variable.key} to the ${variable.scope} scope.`,
        project: variable.scope,
      });
      return;
    } catch {
      // Keep the prototype usable when the API is unavailable.
    }
    const newVar: EnvVariable = {
      id: `env-${Date.now()}`,
      key: key.toUpperCase().trim(),
      value: value.trim(),
      scope: scope || "Production, Staging",
      updatedAt: "Just now",
      isRevealed: false,
    };
    setEnvVars((previous) => [newVar, ...previous]);
    addActivityEvent({
      category: "Project",
      title: "Environment variable added",
      detail: `Added ${newVar.key} to the ${newVar.scope} scope.`,
      project: newVar.scope,
    });
  };

  const deleteEnvVar = async (id: string) => {
    const variable = envVars.find((item) => item.id === id);
    try {
      await apiJson(`/v1/environment-variables/${id}`, { method: "DELETE" });
    } catch {
      /* local fallback */
    }
    setEnvVars((prev) => prev.filter((v) => v.id !== id));
    if (variable)
      addActivityEvent({
        category: "Project",
        title: "Environment variable deleted",
        detail: `Deleted ${variable.key}.`,
        project: variable.scope,
      });
  };

  const toggleRevealEnvVar = (id: string) => {
    setEnvVars((prev) =>
      prev.map((v) => (v.id === id ? { ...v, isRevealed: !v.isRevealed } : v)),
    );
  };

  const toggleRevealAllEnvVars = () => {
    setRevealAllEnvVars((prev) => {
      const next = !prev;
      setEnvVars((vars) => vars.map((v) => ({ ...v, isRevealed: next })));
      return next;
    });
  };

  // Dynamic Editor Functions
  const getIconType = (fileName: string): EditorFile["iconType"] => {
    const ext = fileName.split(".").pop()?.toLowerCase() || "";
    if (ext === "ts" || ext === "tsx") return "ts";
    if (ext === "js" || ext === "jsx") return "js";
    if (ext === "py") return "py";
    if (ext === "json") return "json";
    if (ext === "yml" || ext === "yaml") return "yml";
    if (ext === "html") return "html";
    if (ext === "css") return "css";
    if (ext.includes("env")) return "env";
    return "txt";
  };

  const getParentFolderPaths = (paths: string[]) => {
    const folders = new Set<string>();
    paths.forEach((path) => {
      const segments = path.split("/").filter(Boolean);
      for (let index = 1; index < segments.length; index++) {
        folders.add(segments.slice(0, index).join("/"));
      }
    });
    return Array.from(folders);
  };

  const apiJson = async <T,>(
    path: string,
    options?: RequestInit,
  ): Promise<T> => {
    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options?.headers || {}),
      },
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(
        body.error || `Request failed with status ${response.status}`,
      );
    }
    return response.status === 204 ? (undefined as T) : response.json();
  };

  useEffect(() => {
    void Promise.all([
      apiJson<{
        repositories: Array<{
          id: string;
          name: string;
          description: string;
          language: string;
          stars: number;
          forks: number;
          isStarred: boolean;
          defaultBranch: string;
          deployStatus: string;
          devboxReady: boolean;
          updatedAt: string;
        }>;
      }>("/v1/repositories"),
      apiJson<{ devboxes: WorkspaceDevbox[] }>("/v1/devboxes"),
      apiJson<{ deployments: Deployment[] }>("/v1/deployments"),
      apiJson<{ variables: EnvVariable[] }>("/v1/environment-variables"),
    ])
      .then(
        ([
          repositoryResponse,
          devboxResponse,
          deploymentResponse,
          variableResponse,
        ]) => {
          if (repositoryResponse.repositories.length > 0)
            setRepositories(
              repositoryResponse.repositories.map((repository) => ({
                id: repository.id,
                name: repository.name,
                description: repository.description,
                language: repository.language,
                languageColor: "#3178c6",
                stars: repository.stars,
                forks: repository.forks,
                branch: repository.defaultBranch,
                lastCommit: "Persisted project",
                updatedAt: new Date(repository.updatedAt).toLocaleString(),
                isStarred: repository.isStarred,
                deployStatus:
                  repository.deployStatus as Repository["deployStatus"],
                devboxReady: repository.devboxReady,
              })),
            );
          if (devboxResponse.devboxes.length > 0)
            setWorkspaces(devboxResponse.devboxes);
          if (deploymentResponse.deployments.length > 0)
            setDeployments(deploymentResponse.deployments);
          if (variableResponse.variables.length > 0)
            setEnvVars(variableResponse.variables);
        },
      )
      .catch(() => undefined)
      .finally(() => setIsDataLoading(false));
  }, []);

  const editorFileFromApi = (file: {
    id: string;
    path: string;
    language?: string | null;
  }): EditorFile => ({
    id: file.id,
    name: file.path.split("/").pop() || file.path,
    path: file.path,
    language: getEditorLanguageForPath(file.path) || file.language || "plaintext",
    iconType: getIconType(file.path),
  });

  const createLocalEditorFile = (path: string) => {
    return editorFileFromApi({
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      path,
    });
  };

  const loadEditorProject = async () => {
    setIsEditorLoading(true);
    setEditorError("");
    try {
      setEditorProjectId("local-workspace");
      setLoadedProjectName("Local workspace");
      setTreeFiles(DEFAULT_EDITOR_FILES);
      setTreeFolders(
        getParentFolderPaths(DEFAULT_EDITOR_FILES.map((file) => file.path)),
      );
      setFileContents(DEFAULT_FILE_CONTENTS);
      setSavedFileContents(DEFAULT_FILE_CONTENTS);
      setOpenFiles([DEFAULT_EDITOR_FILES[0]!, DEFAULT_EDITOR_FILES[1]!]);
      setActiveFileId(DEFAULT_EDITOR_FILES[0]!.id);
      setIsEditorProjectOpen(true);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to open editor preview.";
      setEditorError(message);
      throw error;
    } finally {
      setIsEditorLoading(false);
    }
  };

  const updateFileContent = (fileId: string, content: string) => {
    const isDirty = content !== (savedFileContents[fileId] ?? "");
    setFileContents((prev) => ({ ...prev, [fileId]: content }));
    setOpenFiles((prev) =>
      prev.map((f) => (f.id === fileId ? { ...f, isDirty } : f)),
    );
    setTreeFiles((prev) =>
      prev.map((file) => (file.id === fileId ? { ...file, isDirty } : file)),
    );
  };

  const updateEditorFileLanguage = (
    fileId: string,
    language: string,
    languageOverride = true,
  ) => {
    setOpenFiles((previous) =>
      previous.map((file) =>
        file.id === fileId
          ? { ...file, language, languageOverride }
          : file,
      ),
    );
    setTreeFiles((previous) =>
      previous.map((file) =>
        file.id === fileId
          ? { ...file, language, languageOverride }
          : file,
      ),
    );
  };

  const saveFileContent = async (fileId: string) => {
    const content = fileContents[fileId] ?? "";
    const targetFile = treeFiles.find((file) => file.id === fileId);
    await saveEditorPreview({
      path: targetFile?.path || fileId,
      content,
    });
    const saved = { id: fileId };
    setSavedFileContents((previous) => ({ ...previous, [fileId]: content }));
    setOpenFiles((prev) =>
      prev.map((file) =>
        file.id === saved.id ? { ...file, isDirty: false } : file,
      ),
    );
    setTreeFiles((prev) =>
      prev.map((file) =>
        file.id === saved.id ? { ...file, isDirty: false } : file,
      ),
    );
    const file = treeFiles.find((item) => item.id === fileId);
    addActivityEvent({
      category: "Code",
      title: "File saved",
      detail: `Saved ${file?.path || fileId}.`,
      project: loadedProjectName || "Editor",
    });
  };

  const closeEditorProject = () => {
    setIsEditorProjectOpen(false);
    setEditorProjectId("");
    setLoadedProjectName("");
    setTreeFiles([]);
    setTreeFolders([]);
    setOpenFiles([]);
    setActiveFileId("");
    setFileContents({});
    setSavedFileContents({});
  };

  const openFileInEditor = (file: EditorFile) => {
    const openedFile = file.languageOverride
      ? file
      : {
          ...file,
          language: getEditorLanguageForPath(file.path) || file.language || "plaintext",
        };
    setIsEditorProjectOpen(true);
    setOpenFiles((previous) => {
      const existing = previous.some((item) => item.id === openedFile.id);
      return existing
        ? previous.map((item) => item.id === openedFile.id ? openedFile : item)
        : [...previous, openedFile];
    });
    setTreeFiles((previous) =>
      previous.map((item) => item.id === openedFile.id ? openedFile : item),
    );
    setActiveFileId(openedFile.id);
  };

  const closeFileFromEditor = (fileId: string) => {
    const remaining = openFiles.filter((f) => f.id !== fileId);
    setOpenFiles(remaining);
    if (activeFileId === fileId && remaining.length > 0) {
      setActiveFileId(remaining[remaining.length - 1]!.id);
    }
  };

  const closeOtherFilesFromEditor = (fileId: string) => {
    const retained = openFiles.find((file) => file.id === fileId);
    setOpenFiles(retained ? [retained] : []);
    if (retained) setActiveFileId(retained.id);
  };

  const closeAllFilesFromEditor = () => {
    setOpenFiles([]);
    setActiveFileId("");
  };

  const reorderOpenFiles = (fromFileId: string, toFileId: string) => {
    setOpenFiles((previous) => {
      const fromIndex = previous.findIndex((file) => file.id === fromFileId);
      const toIndex = previous.findIndex((file) => file.id === toFileId);
      if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) return previous;
      const next = [...previous];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved!);
      return next;
    });
  };

  const renameEditorFile = (fileId: string, nextName: string) => {
    const name = nextName.trim();
    if (!name || name.includes("/") || name.includes("\\")) return;
    const update = (file: EditorFile): EditorFile => {
      if (file.id !== fileId) return file;
      const pathParts = file.path.split("/");
      pathParts[pathParts.length - 1] = name;
      return {
        ...file,
        name,
        path: pathParts.join("/"),
        language: file.languageOverride
          ? file.language
          : getEditorLanguageForPath(pathParts.join("/")) || file.language,
        iconType: getIconType(name),
      };
    };
    setTreeFiles((previous) => previous.map(update));
    setOpenFiles((previous) => previous.map(update));
  };

  const moveEditorFile = (fileId: string, nextPath: string) => {
    const update = (file: EditorFile): EditorFile => {
      if (file.id !== fileId) return file;
      const name = nextPath.split("/").pop() ?? file.name;
      return {
        ...file,
        name,
        path: nextPath,
        language: file.languageOverride
          ? file.language
          : getEditorLanguageForPath(nextPath) || file.language,
        iconType: getIconType(name),
      };
    };
    setTreeFiles((previous) => previous.map(update));
    setOpenFiles((previous) => previous.map(update));
    setTreeFolders((previous) =>
      Array.from(new Set([...previous, ...getParentFolderPaths([nextPath])])),
    );
  };

  const renameEditorFolder = (folderPath: string, nextPath: string) => {
    const updatePath = (path: string) =>
      path === folderPath || path.startsWith(`${folderPath}/`)
        ? `${nextPath}${path.slice(folderPath.length)}`
        : path;
    const updateFile = (file: EditorFile): EditorFile => {
      if (file.path !== folderPath && !file.path.startsWith(`${folderPath}/`)) {
        return file;
      }
      const path = updatePath(file.path);
      const name = path.split("/").pop() ?? file.name;
      return {
        ...file,
        name,
        path,
        language: file.languageOverride
          ? file.language
          : getEditorLanguageForPath(path) || file.language,
        iconType: getIconType(name),
      };
    };
    setTreeFiles((previous) => previous.map(updateFile));
    setOpenFiles((previous) => previous.map(updateFile));
    setTreeFolders((previous) =>
      Array.from(new Set(previous.map(updatePath))),
    );
  };

  const deleteEditorFolder = async (folderPath: string) => {
    const removedFiles = treeFiles.filter(
      (file) => file.path.startsWith(`${folderPath}/`),
    );
    const removedIds = new Set(removedFiles.map((file) => file.id));
    const remainingOpenFiles = openFiles.filter((file) => !removedIds.has(file.id));
    setTreeFiles((previous) => previous.filter((file) => !removedIds.has(file.id)));
    setOpenFiles(remainingOpenFiles);
    if (removedIds.has(activeFileId)) {
      setActiveFileId(remainingOpenFiles[remainingOpenFiles.length - 1]?.id ?? "");
    }
    setTreeFolders((previous) =>
      previous.filter(
        (path) => path !== folderPath && !path.startsWith(`${folderPath}/`),
      ),
    );
    setFileContents((previous) => {
      const next = { ...previous };
      removedIds.forEach((id) => delete next[id]);
      return next;
    });
    setSavedFileContents((previous) => {
      const next = { ...previous };
      removedIds.forEach((id) => delete next[id]);
      return next;
    });
    addActivityEvent({
      category: "Code",
      title: "Folder deleted",
      detail: `Deleted ${folderPath}.`,
      project: loadedProjectName || "Editor",
    });
  };

  const createNewFile = async (
    name: string,
    path?: string,
    initialContent?: string,
  ) => {
    const newFile = createLocalEditorFile(path || name);
    setTreeFiles((prev) => [...prev, newFile]);
    setTreeFolders((prev) =>
      Array.from(new Set([...prev, ...getParentFolderPaths([newFile.path])])),
    );
    setFileContents((prev) => ({
      ...prev,
      [newFile.id]: initialContent || "",
    }));
    setSavedFileContents((prev) => ({
      ...prev,
      [newFile.id]: initialContent || "",
    }));
    if (!editorProjectId) setEditorProjectId("local-workspace");
    setIsEditorProjectOpen(true);
    openFileInEditor(newFile);
    addActivityEvent({
      category: "Code",
      title: "File created",
      detail: `Created ${newFile.path}.`,
      project: loadedProjectName || "Editor",
    });
    return newFile;
  };

  const createNewFolder = (path: string) => {
    setTreeFolders((prev) =>
      Array.from(
        new Set([...prev, ...getParentFolderPaths([`${path}/.folder`]), path]),
      ),
    );
    addActivityEvent({
      category: "Code",
      title: "Folder created",
      detail: `Created ${path}.`,
      project: loadedProjectName || "Editor",
    });
  };

  const deleteFile = async (fileId: string) => {
    const file = treeFiles.find((item) => item.id === fileId);
    const remainingOpenFiles = openFiles.filter((item) => item.id !== fileId);
    setTreeFiles((prev) => prev.filter((f) => f.id !== fileId));
    setOpenFiles(remainingOpenFiles);
    if (activeFileId === fileId) {
      setActiveFileId(remainingOpenFiles[remainingOpenFiles.length - 1]?.id ?? "");
    }
    setFileContents((prev) => {
      const copy = { ...prev };
      delete copy[fileId];
      return copy;
    });
    setSavedFileContents((prev) => {
      const copy = { ...prev };
      delete copy[fileId];
      return copy;
    });
    addActivityEvent({
      category: "Code",
      title: "File deleted",
      detail: `Deleted ${file?.path || fileId}.`,
      project: loadedProjectName || "Editor",
    });
  };

  // Import local files directly; the API does not provide editor-file routes.
  const loadSingleLocalFile = async (name: string, content: string) => {
    const newFile = createLocalEditorFile(name);
    setTreeFiles([newFile]);
    setTreeFolders([]);
    setFileContents({ [newFile.id]: content });
    setSavedFileContents({ [newFile.id]: content });
    setOpenFiles([newFile]);
    setActiveFileId(newFile.id);
    setEditorProjectId("local-file");
    setLoadedProjectName(name.split(".")[0] || "local-file");
    setIsEditorProjectOpen(true);
    addActivityEvent({
      category: "Code",
      title: "File imported",
      detail: `Imported ${name}.`,
      project: name.split(".")[0] || "local-file",
    });
  };

  // Import a local folder directly; the API does not provide editor-file routes.
  const loadUserLocalFiles = async (
    folderName: string,
    files: { name: string; path: string; content: string }[],
  ) => {
    const imported = files.map((file) => ({
      file: createLocalEditorFile(file.path),
      content: file.content,
    }));
    const newTree = imported.map(({ file }) => file);
    const newContents = Object.fromEntries(
      imported.map(({ file, content }) => [file.id, content]),
    );

    setLoadedProjectName(folderName);
    setTreeFiles(newTree);
    setTreeFolders(getParentFolderPaths(files.map((file) => file.path)));
    setFileContents(newContents);
    setSavedFileContents(newContents);
    setEditorProjectId("local-folder");
    if (newTree.length > 0) {
      setOpenFiles([newTree[0]!]);
      setActiveFileId(newTree[0]!.id);
    }
    setIsEditorProjectOpen(true);
    addActivityEvent({
      category: "Code",
      title: "Project imported",
      detail: `Imported ${files.length} files from ${folderName}.`,
      project: folderName,
    });
  };

  const applyDiffToActiveFile = async (newSnippet: string) => {
    if (!activeFileId) return;
    const current = fileContents[activeFileId] || "";
    const nextContent = newSnippet
      ? `${current}\n\n// Added by AI Assistant:\n${newSnippet}`
      : current;
    updateFileContent(activeFileId, nextContent);
    const file = treeFiles.find((item) => item.id === activeFileId);
    addActivityEvent({
      category: "Code",
      title: "AI edit applied",
      detail: `Applied an AI-assisted edit to ${file?.path || activeFileId}.`,
      project: loadedProjectName || "Editor",
    });
  };

  const updateRemoteCode = (code: string) => {
    setRemoteCode(code);
  };

  return (
    <AppContext.Provider
      value={{
        page,
        setPage,
        isClientStorageHydrated,
        user,
        login,
        logout,
        theme,
        setTheme,
        importedThemes,
        addImportedTheme,
        deleteImportedTheme,
        colorMode: theme.type === "light" ? "light" : "dark",
        matchSystemTheme: false,
        commandPaletteQuery,
        setCommandPaletteQuery,
        availableThemes: THEME_PRESETS,
        repositories,
        searchRepoQuery,
        setSearchRepoQuery,
        repoFilter,
        setRepoFilter,
        addRepository,
        deleteRepository,
        toggleStarRepo,
        workspaces,
        spinUpDevbox,
        toggleWorkspaceStatus,
        deleteWorkspace,
        deployments,
        activityEvents,
        addActivityEvent,
        isDataLoading,
        triggerNewRelease,
        rerunPipeline,
        envVars,
        addEnvVar,
        deleteEnvVar,
        toggleRevealEnvVar,
        revealAllEnvVars,
        toggleRevealAllEnvVars,
        deployOnPush,
        setDeployOnPush,
        ephemeralPr,
        setEphemeralPr,
        logs,
        clearLogs,
        addLog,
        isCommandPaletteOpen,
        setIsCommandPaletteOpen,
        isEditorProjectOpen,
        setIsEditorProjectOpen,
        closeEditorProject,
        editorProjectId,
        isEditorLoading,
        editorError,
        loadEditorProject,
        loadedProjectName,
        setLoadedProjectName,
        treeFiles,
        treeFolders,
        createNewFolder,
        openFiles,
        activeFileId,
        setActiveFileId,
        updateEditorFileLanguage,
        fileContents,
        savedFileContents,
        updateFileContent,
        saveFileContent,
        openFileInEditor,
        closeFileFromEditor,
        reorderOpenFiles,
        closeOtherFilesFromEditor,
        closeAllFilesFromEditor,
        renameEditorFile,
        moveEditorFile,
        renameEditorFolder,
        deleteEditorFolder,
        createNewFile,
        deleteFile,
        loadUserLocalFiles,
        loadSingleLocalFile,
        isFileTreeOpen,
        setIsFileTreeOpen,
        isAiDrawerOpen,
        setIsAiDrawerOpen,
        isTerminalOpen,
        setIsTerminalOpen,
        isTerminalFocused,
        setIsTerminalFocused,
        applyDiffToActiveFile,
        remoteCode,
        updateRemoteCode,
        isRemoteControlling,
        setIsRemoteControlling,
        isRemoteMuted,
        setIsRemoteMuted,
        isRemoteCameraOn,
        setIsRemoteCameraOn,
        billingCycle,
        setBillingCycle,
        toasts,
        addToast,
        removeToast,
        isTourActive,
        tourStep,
        nextTourStep,
        prevTourStep,
        dismissTour,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp must be used within an AppProvider");
  }
  return context;
};
