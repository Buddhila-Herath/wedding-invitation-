import webpush from "web-push";

const vapid = webpush.generateVAPIDKeys();

/** Settings shared by the test server and the tests. The database is thrown away at the start of every run. */
export const E2E_PORT = 3200;
export const REALTIME_PORT = 4200;
const REALTIME_SECRET = "e2e-only-realtime-secret-0123456789-abcdefghij";
export const REALTIME_ENV: Record<string, string> = { REALTIME_SERVER_SECRET: REALTIME_SECRET, PORT: String(REALTIME_PORT) };
const base = (process.env.E2E_MONGODB_URI ?? "mongodb://127.0.0.1:27017").replace(/\/+$/, "");
export const E2E_DB_URI = `${base}/wi_e2e`;
export const ADMIN = { email: "e2e-admin@example.test", password: "E2E-admin-password-1" };
export const E2E_ENV: Record<string, string> = {
  MONGODB_URI: E2E_DB_URI,
  SESSION_SECRET: "e2e-only-session-secret-0123456789-abcdefghij",
  APP_URL: `http://localhost:${E2E_PORT}`,
  ADMIN_NAME: "E2E Admin",
  ADMIN_EMAIL: ADMIN.email,
  ADMIN_PASSWORD: ADMIN.password,
  LOGIN_ATTEMPT_LIMIT: "100",
  // The test addresses are made up, so their domains take no mail.
  EMAIL_DOMAIN_CHECK: "off",
  // Each browser journey signs up a fresh organizer, all from one address.
  COUPLE_REGISTER_LIMIT: "60",
  NODE_ENV: "production",
  // WhatsApp through the linked number. Off until a test pretends the worker is running (tests/e2e/whatsapp-web.spec.ts).
  WHATSAPP_PROVIDER: "web",
  REALTIME_PROVIDER: "ws",
  REALTIME_SERVER_URL: `http://localhost:${REALTIME_PORT}`,
  REALTIME_SERVER_SECRET: REALTIME_SECRET,
  VAPID_PUBLIC_KEY: vapid.publicKey,
  VAPID_PRIVATE_KEY: vapid.privateKey,
  VAPID_SUBJECT: "mailto:e2e@example.test",
};
