export function safeParseJson(rawText: string): unknown | null {
  try {
    const cleaned = rawText
      .trim()
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .trim();
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}

export function sanitizeFileName(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? "photo.jpg";
  return base.slice(0, 120);
}
