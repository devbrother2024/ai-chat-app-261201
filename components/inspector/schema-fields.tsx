import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { JsonSchema } from "@/lib/inspector/types";
import { cn } from "@/lib/utils";

type SchemaFieldsProps = {
  schema: JsonSchema;
  values: Record<string, string>;
  errors: Record<string, string>;
  onChange: (name: string, value: string) => void;
};

const controlClass =
  "h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

export function SchemaFields({ schema, values, errors, onChange }: SchemaFieldsProps) {
  const properties = schema.properties ?? {};
  const required = new Set(schema.required ?? []);
  const names = Object.keys(properties);

  if (names.length === 0) {
    return <p className="text-sm text-muted-foreground">인자가 없습니다.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {names.map((name) => {
        const field = properties[name];
        if (!field) return null;
        return (
          <SchemaField
            key={name}
            name={name}
            field={field}
            required={required.has(name)}
            value={values[name] ?? ""}
            error={errors[name]}
            onChange={onChange}
          />
        );
      })}
    </div>
  );
}

function SchemaField({
  name,
  field,
  required,
  value,
  error,
  onChange,
}: {
  name: string;
  field: JsonSchema;
  required: boolean;
  value: string;
  error?: string;
  onChange: (name: string, value: string) => void;
}) {
  const id = `arg-${name}`;
  const json = field.type === "array" || (field.type === "object" && !field.properties);

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        <span className="font-mono text-foreground">{name}</span>
        {required ? <span className="text-destructive">*</span> : null}
      </Label>
      {field.enum && field.enum.length > 0 ? (
        <select
          id={id}
          value={value}
          aria-invalid={Boolean(error)}
          className={cn(controlClass, error && "border-destructive")}
          onChange={(event) => onChange(name, event.target.value)}
        >
          <option value="">선택</option>
          {field.enum.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ) : field.type === "boolean" ? (
        <label htmlFor={id} className="flex items-center gap-2 text-sm">
          <input
            id={id}
            type="checkbox"
            className="size-4 accent-foreground"
            checked={value === "true"}
            onChange={(event) => onChange(name, event.target.checked ? "true" : "false")}
          />
          {field.description ?? name}
        </label>
      ) : json ? (
        <Textarea
          id={id}
          value={value}
          spellCheck={false}
          aria-invalid={Boolean(error)}
          placeholder={field.type === "array" ? "[]" : "{}"}
          className="min-h-20 field-sizing-fixed font-mono text-xs"
          onChange={(event) => onChange(name, event.target.value)}
        />
      ) : (
        <Input
          id={id}
          type={field.type === "number" || field.type === "integer" ? "number" : "text"}
          step={field.type === "integer" ? 1 : undefined}
          value={value}
          spellCheck={false}
          aria-invalid={Boolean(error)}
          onChange={(event) => onChange(name, event.target.value)}
        />
      )}
      {field.type === "boolean" ? null : field.description ? (
        <p className="text-xs text-muted-foreground">{field.description}</p>
      ) : null}
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
