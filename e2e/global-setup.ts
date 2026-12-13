import { execFileSync } from "node:child_process";
import mongoose from "mongoose";
import { E2E_DB_URI, E2E_ENV } from "./env";

/** Starts every run from an empty database with one admin. */
export default async function globalSetup() {
  await mongoose.connect(E2E_DB_URI, { serverSelectionTimeoutMS: 5000 }).catch(() => {
    throw new Error(`No MongoDB at ${E2E_DB_URI}. Start one with "npm run db:local".`);
  });
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  execFileSync(process.execPath, ["scripts/create-admin.mjs"], { env: { ...process.env, ...E2E_ENV }, stdio: "inherit" });
}
