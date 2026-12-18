import path from "path";
import dotenv from "dotenv";
import { Type } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";

dotenv.config({ quiet: true });
dotenv.config({ path: path.resolve(__dirname, "../../.env"), quiet: true });

const envSchema = Type.Object({
  GEMINI_API_KEY: Type.String({ default: "" }),
});

export interface Env {
  GEMINI_API_KEY: string;
}

function validateEnv(): Env {
  const withDefaults = Value.Default(envSchema, { ...process.env });
  const errors = [...Value.Errors(envSchema, withDefaults)];
  if (errors.length > 0) {
    const errorDetails = errors.map((err) => `${err.path}: ${err.message}`).join(", ");
    throw new Error(`Invalid environment configurations: ${errorDetails}`);
  }
  return Value.Decode(envSchema, withDefaults) as Env;
}

export const ENV = validateEnv();
