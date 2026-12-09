export function getConfig(env = process.env) {
  const { PORT = "4000", CLIENT_URL = "http://localhost:5173", SUPABASE_URL, SUPABASE_ANON_KEY } = env;

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error("SUPABASE_URL and SUPABASE_ANON_KEY must be configured.");
  }

  return {
    port: Number(PORT),
    clientUrl: CLIENT_URL,
    supabaseUrl: SUPABASE_URL,
    supabaseAnonKey: SUPABASE_ANON_KEY
  };
}
