import type { Client } from "@modelcontextprotocol/client";

import type {
  JsonSchema,
  McpCatalog,
  McpPrompt,
  McpResource,
  McpResourceTemplate,
  McpTool,
  ServerIdentity,
  SessionSnapshot,
} from "@/lib/inspector/types";

export type { SessionSnapshot };

export async function readCatalog(client: Client): Promise<McpCatalog> {
  const capabilities = client.getServerCapabilities() ?? {};
  const [tools, resources, templates, prompts] = await Promise.all([
    capabilities.tools ? client.listTools() : Promise.resolve({ tools: [] }),
    capabilities.resources ? client.listResources() : Promise.resolve({ resources: [] }),
    capabilities.resources ? client.listResourceTemplates() : Promise.resolve({ resourceTemplates: [] }),
    capabilities.prompts ? client.listPrompts() : Promise.resolve({ prompts: [] }),
  ]);

  return {
    tools: tools.tools.map(mapTool),
    resources: resources.resources.map(mapResource),
    templates: templates.resourceTemplates.map(mapTemplate),
    prompts: prompts.prompts.map(mapPrompt),
  };
}

export function serverIdentity(client: Client): ServerIdentity | undefined {
  const info = client.getServerVersion();
  if (!info) return undefined;
  return { name: info.name, version: info.version };
}

function mapTool(tool: { name: string; description?: string; inputSchema: unknown }): McpTool {
  return {
    name: tool.name,
    description: tool.description ?? "",
    inputSchema: toJsonSchema(tool.inputSchema),
  };
}

function mapResource(resource: {
  uri: string;
  name: string;
  description?: string;
  mimeType?: string;
}): McpResource {
  return {
    uri: resource.uri,
    name: resource.name,
    description: resource.description,
    mimeType: resource.mimeType,
  };
}

function mapTemplate(template: {
  uriTemplate: string;
  name: string;
  description?: string;
  mimeType?: string;
}): McpResourceTemplate {
  return {
    uriTemplate: template.uriTemplate,
    name: template.name,
    description: template.description,
    mimeType: template.mimeType,
  };
}

function mapPrompt(prompt: {
  name: string;
  description?: string;
  arguments?: { name: string; description?: string; required?: boolean }[];
}): McpPrompt {
  return {
    name: prompt.name,
    description: prompt.description,
    arguments: prompt.arguments?.map((argument) => ({
      name: argument.name,
      description: argument.description,
      required: argument.required,
    })),
  };
}

function toJsonSchema(value: unknown): JsonSchema {
  if (!isRecord(value)) return { type: "object" };
  const properties = value.properties;
  const items = value.items;
  return {
    type: typeof value.type === "string" ? value.type : "object",
    description: typeof value.description === "string" ? value.description : undefined,
    enum: Array.isArray(value.enum) ? value.enum.filter((item) => typeof item === "string") : undefined,
    properties: isRecord(properties)
      ? Object.fromEntries(Object.entries(properties).map(([key, entry]) => [key, toJsonSchema(entry)]))
      : undefined,
    required: Array.isArray(value.required) ? value.required.filter((item) => typeof item === "string") : undefined,
    items: items === undefined ? undefined : toJsonSchema(items),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
