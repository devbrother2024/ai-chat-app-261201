export function isImageMime(mime?: string): mime is string {
  return typeof mime === "string" && mime.startsWith("image/");
}

export function isAudioMime(mime?: string): mime is string {
  return typeof mime === "string" && mime.startsWith("audio/");
}

export function mediaSrc(mime: string, data: string) {
  const trimmed = data.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("data:")) return trimmed;
  return `data:${mime};base64,${trimmed.replace(/\s/g, "")}`;
}
