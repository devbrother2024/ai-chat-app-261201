import type { JsonSchema } from "@/lib/inspector/types";

type FieldResult =
  | { include: false }
  | { include: true; value: unknown }
  | { error: string };

export function readArguments(
  schema: JsonSchema,
  values: Record<string, string>,
): { ok: true; value: Record<string, unknown> } | { ok: false; errors: Record<string, string> } {
  const properties = schema.properties ?? {};
  const required = new Set(schema.required ?? []);
  const errors: Record<string, string> = {};
  const value: Record<string, unknown> = {};

  for (const [name, field] of Object.entries(properties)) {
    const parsed = readField(field, values[name] ?? "", required.has(name));
    if ("error" in parsed) errors[name] = parsed.error;
    else if (parsed.include) value[name] = parsed.value;
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value };
}

function readField(field: JsonSchema, raw: string, required: boolean): FieldResult {
  if (field.enum && field.enum.length > 0) {
    if (!raw) return required ? { error: "필수입니다." } : { include: false };
    if (!field.enum.includes(raw)) return { error: "허용된 값이 아닙니다." };
    return { include: true, value: raw };
  }

  if (field.type === "boolean") {
    return { include: true, value: raw === "true" };
  }

  if (field.type === "number" || field.type === "integer") {
    if (!raw.trim()) return required ? { error: "필수입니다." } : { include: false };
    const numeric = Number(raw);
    if (!Number.isFinite(numeric)) return { error: "숫자를 입력하세요." };
    if (field.type === "integer" && !Number.isInteger(numeric)) return { error: "정수를 입력하세요." };
    return { include: true, value: numeric };
  }

  if (field.type === "array" || (field.type === "object" && !field.properties)) {
    if (!raw.trim()) return required ? { error: "필수입니다." } : { include: false };
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (field.type === "array" && !Array.isArray(parsed)) return { error: "JSON 배열이어야 합니다." };
      if (field.type === "object" && !isRecord(parsed)) return { error: "JSON 객체여야 합니다." };
      return { include: true, value: parsed };
    } catch {
      return { error: "JSON 형식이 아닙니다." };
    }
  }

  if (!raw.trim()) return required ? { error: "필수입니다." } : { include: false };
  return { include: true, value: raw };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
