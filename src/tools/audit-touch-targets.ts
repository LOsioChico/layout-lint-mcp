import { z } from "zod/v3";
import { analyzeTouchTargets } from "../analyzers/touch-targets.js";
import { createAuditResult, normalizeRawIssues, withPage } from "./utils.js";

export const auditTouchTargetsInputSchema = z.object({
  url: z.string().url(),
  viewport: z
    .object({
      width: z.number().int().positive(),
      height: z.number().int().positive(),
    })
    .optional()
    .default({ width: 375, height: 812 }),
  min_size: z.number().positive().optional(),
});

export type AuditTouchTargetsInput = z.infer<typeof auditTouchTargetsInputSchema>;

export async function runAuditTouchTargets(input: AuditTouchTargetsInput) {
  return withPage({
    url: input.url,
    viewport: input.viewport,
    run: async (page, viewport) => {
      const rawIssues = await page.evaluate(analyzeTouchTargets, {
        minSize: input.min_size,
      });
      const issues = normalizeRawIssues(rawIssues, "touch-targets");
      return createAuditResult("audit_touch_targets", input.url, viewport, issues);
    },
  });
}
