import { z } from "zod/v3";
import type { AuditResult, Issue } from "../types.js";
import { runAuditLayout } from "./audit-layout.js";
import { runAuditSpacing } from "./audit-spacing.js";
import { runAuditTouchTargets } from "./audit-touch-targets.js";
import { runAuditTypography } from "./audit-typography.js";

const auditNameSchema = z.enum(["layout", "typography", "spacing", "touch-targets"]);
type AuditName = z.infer<typeof auditNameSchema>;

export const auditAllInputSchema = z.object({
  url: z.string().url(),
  viewport: z
    .object({
      width: z.number().int().positive(),
      height: z.number().int().positive(),
    })
    .optional(),
  include: z.array(auditNameSchema).optional(),
});

export type AuditAllInput = z.infer<typeof auditAllInputSchema>;

const defaultIncluded: NonNullable<AuditAllInput["include"]> = [
  "layout",
  "typography",
  "spacing",
  "touch-targets",
];

function dedupeIssues(issues: Issue[]): Issue[] {
  const seen = new Set<string>();
  const out: Issue[] = [];

  for (const issue of issues) {
    const key = [
      issue.category,
      issue.message,
      issue.element.selector,
      Math.round(issue.element.rect.x),
      Math.round(issue.element.rect.y),
      Math.round(issue.element.rect.width),
      Math.round(issue.element.rect.height),
    ].join("|");

    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    out.push(issue);
  }

  return out;
}

export async function runAuditAll(input: AuditAllInput) {
  const include: NonNullable<AuditAllInput["include"]> =
    input.include && input.include.length > 0 ? input.include : defaultIncluded;

  const breakdown: Partial<Record<AuditName, AuditResult>> = {};
  const allIssues: Issue[] = [];

  for (const audit of include) {
    if (audit === "layout") {
      const result = await runAuditLayout({ url: input.url, viewport: input.viewport, wait_until: "domcontentloaded" });
      breakdown.layout = result;
      allIssues.push(...result.issues);
    }

    if (audit === "typography") {
      const result = await runAuditTypography({ url: input.url, viewport: input.viewport });
      breakdown.typography = result;
      allIssues.push(...result.issues);
    }

    if (audit === "spacing") {
      const result = await runAuditSpacing({ url: input.url, viewport: input.viewport });
      breakdown.spacing = result;
      allIssues.push(...result.issues);
    }

    if (audit === "touch-targets") {
      const result = await runAuditTouchTargets({
        url: input.url,
        viewport: input.viewport ?? { width: 375, height: 812 },
      });
      breakdown["touch-targets"] = result;
      allIssues.push(...result.issues);
    }
  }

  const issues = dedupeIssues(allIssues);
  const summary = {
    total: issues.length,
    critical: issues.filter((i) => i.severity === "critical").length,
    warning: issues.filter((i) => i.severity === "warning").length,
    info: issues.filter((i) => i.severity === "info").length,
  };

  return {
    tool: "audit_all",
    url: input.url,
    viewport: input.viewport ?? { width: 1440, height: 900 },
    timestamp: new Date().toISOString(),
    include,
    summary,
    issues,
    breakdown,
  };
}
