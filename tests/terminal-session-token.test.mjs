import test from "node:test";
import assert from "node:assert/strict";

process.env.TERMINAL_SESSION_SECRET = "test-only-terminal-secret";
const {
  createTerminalSessionToken,
  verifyTerminalSessionToken,
  TERMINAL_SESSION_TTL_SECONDS,
} = await import("../lib/terminal-session-token.ts");

const input = { employeeId: "10001", branchId: "branch-a", userId: "user-1" };
const now = Date.UTC(2026, 11, 16, 8, 0, 0);

test("valid token round-trips", () => {
  const token = createTerminalSessionToken(input, now);
  const payload = verifyTerminalSessionToken(token, now + 1000);
  assert.equal(payload?.eid, "10001");
  assert.equal(payload?.bid, "branch-a");
  assert.equal(payload?.uid, "user-1");
});

test("expired token is rejected", () => {
  const token = createTerminalSessionToken(input, now);
  assert.equal(verifyTerminalSessionToken(token, now + TERMINAL_SESSION_TTL_SECONDS * 1000 + 1), null);
});

test("tampered employee id is rejected", () => {
  const token = createTerminalSessionToken(input, now);
  const [body, sig] = token.split(".");
  const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  payload.eid = "20002";
  const forged = Buffer.from(JSON.stringify(payload)).toString("base64url") + "." + sig;
  assert.equal(verifyTerminalSessionToken(forged, now), null);
});

test("token signed with another secret is rejected", () => {
  const token = createTerminalSessionToken(input, now);
  process.env.TERMINAL_SESSION_SECRET = "different-secret";
  try {
    assert.equal(verifyTerminalSessionToken(token, now), null);
  } finally {
    process.env.TERMINAL_SESSION_SECRET = "test-only-terminal-secret";
  }
});

test("malformed tokens are rejected", () => {
  for (const bad of [undefined, null, "", "abc", "a.b.c", "x.y"]) {
    assert.equal(verifyTerminalSessionToken(bad, now), null);
  }
});
