export type McpTransport = "stdio" | "http";

export type ConnectionStatus = "disconnected" | "connected";

export type KeyValueRow = {
  id: string;
  key: string;
  value: string;
};

export type InspectorServer = {
  id: string;
  name: string;
  transport: McpTransport;
  command: string;
  argsText: string;
  cwd: string;
  env: KeyValueRow[];
  url: string;
  headers: KeyValueRow[];
  status: ConnectionStatus;
};

export type JsonSchema = {
  type?: string;
  description?: string;
  enum?: string[];
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
};

export type ServerIdentity = {
  name?: string;
  version?: string;
};

export type McpTool = {
  name: string;
  description: string;
  inputSchema: JsonSchema;
};

export type McpResource = {
  uri: string;
  name: string;
  description?: string;
  mimeType?: string;
};

export type McpResourceTemplate = {
  uriTemplate: string;
  name: string;
  description?: string;
  mimeType?: string;
};

export type McpPromptArgument = {
  name: string;
  description?: string;
  required?: boolean;
};

export type McpPrompt = {
  name: string;
  description?: string;
  arguments?: McpPromptArgument[];
};

export type McpCatalog = {
  tools: McpTool[];
  resources: McpResource[];
  templates: McpResourceTemplate[];
  prompts: McpPrompt[];
};

export type SessionSnapshot = McpCatalog & {
  sessionId: string;
  serverVersion?: ServerIdentity;
  instructions?: string;
};

export type ResourceContent = {
  uri: string;
  mimeType?: string;
  text?: string;
  blob?: string;
};

export type PromptMessageView = {
  role: string;
  content: string;
};
