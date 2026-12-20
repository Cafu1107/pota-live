// WebMCP as Meta Ray-Ban Display ships it (off by default, enabled per device).
// No type package is published, so the part this app uses is declared here.

export interface ModelContextTool {
  name: string;
  description: string;
  inputSchema?: Record<string, unknown>;
  annotations?: { readOnlyHint?: boolean; untrustedContentHint?: boolean };
  execute: (input: Record<string, unknown>, client?: { signal?: AbortSignal }) => Promise<unknown>;
}

export interface ModelContext {
  registerTool(tool: ModelContextTool, options?: { signal?: AbortSignal }): Promise<void>;
  getTools?: () => Promise<Array<{ name: string }>>;
}

declare global {
  interface Document {
    modelContext?: ModelContext;
  }
}
