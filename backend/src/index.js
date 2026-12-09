import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import { createApp } from "./app.js";
import { getConfig } from "./config.js";

const config = getConfig();
const authClient = createClient(config.supabaseUrl, config.supabaseAnonKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});

function createUserClient(accessToken) {
  return createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    ...(accessToken && {
      global: { headers: { Authorization: `Bearer ${accessToken}` } }
    })
  });
}

const app = createApp({ authClient, createUserClient, clientUrl: config.clientUrl });
app.listen(config.port, () => {
  console.log(`API listening on http://localhost:${config.port}`);
});
