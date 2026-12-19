import type { InventoryActor } from "@/domains/admin/inventory/services/inventory_context";
import type { z } from "zod";
import type { McpTokenScopeValue } from "../types/mcp_token";
import type { McpActor } from "./mcp_auth";

export type McpToolGroup =
  | "catalog"
  | "publication"
  | "inventory"
  | "orders"
  | "media"
  | "analysis"
  | "guide"
  | "store"
  | "social";

/**
 * Handlers receive exactly the audit actor the admin panel passes to services
 * (`{ id, label }`); token metadata and scopes never leave the MCP layer.
 */
export interface McpToolContext {
  actor: InventoryActor;
  /**
   * Read-only facts about the connection (never passed to domain services):
   * only the guidance tools use it to describe the session to its owner.
   */
  session: McpToolSession;
}

export type McpToolSession = Pick<
  McpActor,
  "label" | "role" | "scopes" | "expiresAt"
>;

/** Behavioral hints published to MCP clients (MCP `ToolAnnotations`). */
export interface McpToolAnnotations {
  title: string;
  readOnlyHint: boolean;
  destructiveHint: boolean;
  idempotentHint: boolean;
  openWorldHint: boolean;
}

/**
 * Registered tool. The generic input type is erased behind `run`, which
 * validates the raw arguments with the tool's zod schema before delegating to
 * the domain service, so no cast is needed to store heterogeneous tools.
 */
export interface McpToolDefinition {
  fileParams?: string[];
  name: string;
  group: McpToolGroup;
  title: string;
  description: string;
  scope: McpTokenScopeValue;
  annotations: McpToolAnnotations;
  inputSchema: z.ZodType;
  run: (rawInput: unknown, context: McpToolContext) => Promise<unknown>;
}

interface McpToolSpec<TSchema extends z.ZodType> {
  fileParams?: (keyof z.output<TSchema> & string)[];
  openWorld?: boolean;
  name: string;
  group: McpToolGroup;
  title: string;
  description: string;
  inputSchema: TSchema;
  handler: (
    input: z.output<TSchema>,
    context: McpToolContext,
  ) => Promise<unknown>;
}

interface ReadToolSpec<TSchema extends z.ZodType> extends McpToolSpec<TSchema> {
  idempotent?: never;
  destructive?: never;
}

interface WriteToolSpec<TSchema extends z.ZodType>
  extends McpToolSpec<TSchema> {
  /** True when the tool can remove, cancel or reduce existing data. */
  destructive: boolean;
  /** True when repeating the same call has no further effect. */
  idempotent?: boolean;
}

/** Read tools never change data and never need an explicit destructive flag. */
export function defineReadTool<TSchema extends z.ZodType>(
  spec: ReadToolSpec<TSchema>,
): McpToolDefinition {
  return {
    name: spec.name,
    group: spec.group,
    title: spec.title,
    description: spec.description,
    scope: "read",
    fileParams: spec.fileParams,
    annotations: {
      title: spec.title,
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: spec.openWorld ?? false,
    },
    inputSchema: spec.inputSchema,
    run: (rawInput, context) =>
      spec.handler(spec.inputSchema.parse(rawInput), context),
  };
}

/**
 * Write tools always state `destructive` explicitly: per the MCP spec an
 * absent destructiveHint means "true" for non read-only tools.
 */
export function defineWriteTool<TSchema extends z.ZodType>(
  spec: WriteToolSpec<TSchema>,
): McpToolDefinition {
  return {
    name: spec.name,
    group: spec.group,
    title: spec.title,
    description: spec.description,
    scope: "write",
    fileParams: spec.fileParams,
    annotations: {
      title: spec.title,
      readOnlyHint: false,
      destructiveHint: spec.destructive,
      idempotentHint: spec.idempotent ?? false,
      openWorldHint: spec.openWorld ?? false,
    },
    inputSchema: spec.inputSchema,
    run: (rawInput, context) =>
      spec.handler(spec.inputSchema.parse(rawInput), context),
  };
}
