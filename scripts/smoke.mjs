import { randomUUID } from "node:crypto";

const apiURL = process.env.API_URL ?? "http://localhost:4000";
const socketURL = process.env.SOCKET_URL ?? "http://localhost:4001";
const aiURL = process.env.AI_URL ?? "http://localhost:4002";
const timeoutMs = 10_000;

async function request(baseURL, pathname, options = {}) {
  const response = await fetch(new URL(pathname, baseURL), {
    ...options,
    signal: AbortSignal.timeout(timeoutMs),
  });
  return response;
}

async function waitForHealth(label, baseURL) {
  const deadline = Date.now() + 60_000;
  let lastError;

  while (Date.now() < deadline) {
    try {
      const response = await request(baseURL, "/health");
      if (response.ok) {
        console.log(`${label} health: ok`);
        return;
      }
      lastError = new Error(`HTTP ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }

  throw new Error(`${label} health check failed: ${lastError}`);
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function authHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}

async function readJson(response, label) {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${label} returned invalid JSON: ${text}`);
  }
}

async function main() {
  await Promise.all([
    waitForHealth("API", apiURL),
    waitForHealth("Socket", socketURL),
    waitForHealth("AI", aiURL),
  ]);

  const runId = process.env.SMOKE_RUN_ID ?? randomUUID();
  const email = `smoke-${runId}@devpulse.local`;
  const loginResponse = await request(apiURL, "/api/auth/magic-link/send", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  assert(
    loginResponse.ok,
    `Dev login request failed: HTTP ${loginResponse.status}`,
  );
  const login = await readJson(loginResponse, "Dev login");
  assert(
    typeof login.token === "string" && login.mode === "development",
    "Dev login did not return a development sign-in token",
  );

  const verifyResponse = await request(apiURL, "/api/auth/magic-link/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: login.token }),
  });
  assert(
    verifyResponse.ok,
    `Dev login verification failed: HTTP ${verifyResponse.status}`,
  );
  const verified = await readJson(verifyResponse, "Dev login verification");
  assert(
    typeof verified.accessToken === "string",
    "Dev login returned no access token",
  );
  const headers = authHeaders(verified.accessToken);
  console.log("Dev login: ok");

  const listResponse = await request(apiURL, "/v1/projects", {
    headers: authHeaders(verified.accessToken),
  });
  assert(
    listResponse.ok,
    `Project listing failed: HTTP ${listResponse.status}`,
  );
  const listing = await readJson(listResponse, "Project listing");
  assert(
    Array.isArray(listing.projects),
    "Project listing response has no projects array",
  );
  console.log(`Project listing: ok (${listing.projects.length} existing)`);

  const projectResponse = await request(apiURL, "/v1/projects", {
    method: "POST",
    headers,
    body: JSON.stringify({
      name: `smoke-${runId}`,
      template: "blank",
    }),
  });
  assert(
    projectResponse.ok,
    `Project creation failed: HTTP ${projectResponse.status}`,
  );
  const project = await readJson(projectResponse, "Project creation");
  assert(typeof project.id === "string", "Project creation response has no ID");
  console.log(`Smoke project: ${project.name}`);

  const fileResponse = await request(
    apiURL,
    `/v1/projects/${encodeURIComponent(project.id)}/files`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        path: "smoke.txt",
        content: "version one",
        language: "text",
      }),
    },
  );
  assert(fileResponse.ok, `File creation failed: HTTP ${fileResponse.status}`);
  const file = await readJson(fileResponse, "File creation");
  assert(
    typeof file.id === "string" && file.version === 1,
    "New file did not start at version 1",
  );

  const patchResponse = await request(
    apiURL,
    `/v1/files/${encodeURIComponent(file.id)}`,
    {
      method: "PATCH",
      headers,
      body: JSON.stringify({
        content: "version two",
        expectedVersion: file.version,
      }),
    },
  );
  assert(patchResponse.ok, `File patch failed: HTTP ${patchResponse.status}`);
  const patchedFile = await readJson(patchResponse, "File patch");
  assert(
    patchedFile.version === file.version + 1,
    `File version did not increment: expected ${file.version + 1}, got ${patchedFile.version}`,
  );

  const stalePatchResponse = await request(
    apiURL,
    `/v1/files/${encodeURIComponent(file.id)}`,
    {
      method: "PATCH",
      headers,
      body: JSON.stringify({
        content: "stale write",
        expectedVersion: file.version,
      }),
    },
  );
  assert(
    stalePatchResponse.status === 409,
    `Stale file patch should return 409, got ${stalePatchResponse.status}`,
  );
  console.log(
    `File versioning: ok (${file.version} -> ${patchedFile.version}; stale write rejected)`,
  );

  const aiResponse = await request(apiURL, "/v1/ai/chat", {
    method: "POST",
    headers: { ...headers, Accept: "text/event-stream" },
    body: JSON.stringify({
      messages: [
        { role: "user", content: "Reply with a short smoke-test response." },
      ],
      projectId: project.id,
      fileId: file.id,
    }),
  });
  const aiBody = await aiResponse.text();
  const notConfigured = /not configured|AI_NOT_CONFIGURED/i.test(aiBody);
  const streamed =
    aiResponse.ok &&
    /data:\s*\{/.test(aiBody) &&
    /"type":"(token|done)"/.test(aiBody);
  assert(
    streamed || notConfigured,
    `AI chat neither streamed a response nor reported not configured (HTTP ${aiResponse.status}): ${aiBody}`,
  );
  console.log(
    `AI chat: ${notConfigured ? "not configured (accepted)" : "streamed response ok"}`,
  );
}

main().catch((error) => {
  console.error(
    `Smoke check failed: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exitCode = 1;
});
