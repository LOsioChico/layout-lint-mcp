import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { closeBrowser } from "./lib/browser.js";
import { runAuditAll, auditAllInputSchema } from "./tools/audit-all.js";
import { runAuditLayout, auditLayoutInputSchema } from "./tools/audit-layout.js";
import { runAuditResponsive, auditResponsiveInputSchema } from "./tools/audit-responsive.js";
import { runAuditSpacing, auditSpacingInputSchema } from "./tools/audit-spacing.js";
import { runAuditTouchTargets, auditTouchTargetsInputSchema } from "./tools/audit-touch-targets.js";
import { runAuditTypography, auditTypographyInputSchema } from "./tools/audit-typography.js";
import { runHighlightIssues, highlightIssuesInputSchema } from "./tools/highlight-issues.js";

function toToolResponse(result: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
    structuredContent: result as Record<string, unknown>,
  };
}

function toErrorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return {
    isError: true,
    content: [{ type: "text" as const, text: `Error: ${message}` }],
  };
}

function registerTools(server: McpServer): void {
  server.registerTool(
    "audit_layout",
    {
      description: "Run full structural layout scan for overflow and clipping issues.",
      inputSchema: auditLayoutInputSchema.shape as any,
    },
    async (args: unknown) => {
      try {
        const input = auditLayoutInputSchema.parse(args);
        return toToolResponse(await runAuditLayout(input));
      } catch (error) {
        return toErrorResponse(error);
      }
    },
  );

  server.registerTool(
    "audit_responsive",
    {
      description: "Run layout scans across multiple viewports to detect responsive regressions.",
      inputSchema: auditResponsiveInputSchema.shape as any,
    },
    async (args: unknown) => {
      try {
        const input = auditResponsiveInputSchema.parse(args);
        return toToolResponse(await runAuditResponsive(input));
      } catch (error) {
        return toErrorResponse(error);
      }
    },
  );

  server.registerTool(
    "audit_typography",
    {
      description: "Audit text readability, hierarchy, and contrast quality.",
      inputSchema: auditTypographyInputSchema.shape as any,
    },
    async (args: unknown) => {
      try {
        const input = auditTypographyInputSchema.parse(args);
        return toToolResponse(await runAuditTypography(input));
      } catch (error) {
        return toErrorResponse(error);
      }
    },
  );

  server.registerTool(
    "audit_spacing",
    {
      description: "Audit spacing rhythm consistency using margin and padding patterns.",
      inputSchema: auditSpacingInputSchema.shape as any,
    },
    async (args: unknown) => {
      try {
        const input = auditSpacingInputSchema.parse(args);
        return toToolResponse(await runAuditSpacing(input));
      } catch (error) {
        return toErrorResponse(error);
      }
    },
  );

  server.registerTool(
    "audit_touch_targets",
    {
      description: "Audit interactive element sizes for mobile touch accessibility.",
      inputSchema: auditTouchTargetsInputSchema.shape as any,
    },
    async (args: unknown) => {
      try {
        const input = auditTouchTargetsInputSchema.parse(args);
        return toToolResponse(await runAuditTouchTargets(input));
      } catch (error) {
        return toErrorResponse(error);
      }
    },
  );

  server.registerTool(
    "highlight_issues",
    {
      description: "Inject visual overlays for detected issues and return a screenshot.",
      inputSchema: highlightIssuesInputSchema.shape as any,
    },
    async (args: unknown) => {
      try {
        const input = highlightIssuesInputSchema.parse(args);
        return toToolResponse(await runHighlightIssues(input));
      } catch (error) {
        return toErrorResponse(error);
      }
    },
  );

  server.registerTool(
    "audit_all",
    {
      description: "Run all selected audits and return a deduplicated combined report.",
      inputSchema: auditAllInputSchema.shape as any,
    },
    async (args: unknown) => {
      try {
        const input = auditAllInputSchema.parse(args);
        return toToolResponse(await runAuditAll(input));
      } catch (error) {
        return toErrorResponse(error);
      }
    },
  );
}

export async function startServer(): Promise<void> {
  const server = new McpServer(
    {
      name: "layout-lint-mcp",
      version: "0.1.0",
    },
    {
      capabilities: {
        tools: {},
      },
    },
  );

  registerTools(server);

  const transport = new StdioServerTransport();
  await server.connect(transport);

  const cleanup = async () => {
    await closeBrowser();
    await server.close();
  };

  process.on("SIGINT", () => {
    void cleanup().finally(() => process.exit(0));
  });
  process.on("SIGTERM", () => {
    void cleanup().finally(() => process.exit(0));
  });
}

export const toolSchemas = {
  audit_layout: auditLayoutInputSchema,
  audit_responsive: auditResponsiveInputSchema,
  audit_typography: auditTypographyInputSchema,
  audit_spacing: auditSpacingInputSchema,
  audit_touch_targets: auditTouchTargetsInputSchema,
  highlight_issues: highlightIssuesInputSchema,
  audit_all: auditAllInputSchema,
};
