export const SERVER_CONFIG = {
  port: 4000,
  host: "0.0.0.0",
  corsOrigin: "http://localhost:3000",
} as const;

export const GEMINI_CONFIG = {
  model: "gemini-3.5-flash-lite",
  timeoutMs: 15000,
  apiBaseUrl: "https://generativelanguage.googleapis.com/v1beta/models",
} as const;

export const UPLOAD_CONSTRAINTS = {
  maxFileSizeBytes: 8 * 1024 * 1024,
  allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"] as const,
  heicMimeTypes: ["image/heic", "image/heif"] as const,
  geminiMaxWidth: 1024,
  geminiMaxHeight: 1024,
  comparePhotoCount: 3,
} as const;
