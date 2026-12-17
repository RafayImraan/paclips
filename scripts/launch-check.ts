import { config } from "dotenv";
import { missingRequiredEnvironmentVariables } from "../lib/required-env";

config({ path: ".env.local" });
config({ path: ".env" });

const missing = missingRequiredEnvironmentVariables(process.env, "production");
if (missing.length) {
  console.error(`Missing or invalid production settings:\n- ${missing.join("\n- ")}`);
  process.exitCode = 1;
} else {
  console.info("Production environment settings are present. This check does not test database connectivity or provider credentials.");
}
