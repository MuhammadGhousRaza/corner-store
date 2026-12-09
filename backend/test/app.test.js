import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import { createApp } from "../src/app.js";

async function startTestServer() {
  const userClients = [];
  const authClient = {
    auth: {
      async getUser(token) {
        return token === "valid-token"
          ? { data: { user: { id: "user-1" } }, error: null }
          : { data: { user: null }, error: new Error("Invalid token") };
      }
    }
  };
  const app = createApp({
    authClient,
    clientUrl: "http://localhost:5173",
    createUserClient(token) {
      userClients.push(token);
      return {
        from() {
          return {
            select() { return this; },
            order: async () => ({ data: [], error: null })
          };
        }
      };
    }
  });
  const server = app.listen(0);
  await once(server, "listening");
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    server,
    userClients
  };
}

test("health endpoint is public and responds with API status", async (t) => {
  const { url, server } = await startTestServer();
  t.after(() => server.close());

  const response = await fetch(`${url}/api/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok" });
});

test("protected API routes reject requests without a valid bearer token", async (t) => {
  const { url, server, userClients } = await startTestServer();
  t.after(() => server.close());

  const response = await fetch(`${url}/api/orders`);
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "Please sign in to continue." });
  assert.deepEqual(userClients, []);
});

test("authenticated API requests pass the verified token to the Supabase client", async (t) => {
  const { url, server, userClients } = await startTestServer();
  t.after(() => server.close());

  const response = await fetch(`${url}/api/orders`, {
    headers: { authorization: "Bearer valid-token" }
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), []);
  assert.deepEqual(userClients, ["valid-token"]);
});
