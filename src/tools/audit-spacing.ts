import { z } from "zod/v3";
import { analyzeSpacing } from "../analyzers/spacing.js";
import { createAuditResult, normalizeRawIssues, withPage } from "./utils.js";

export const auditSpacingInputSchema = z.object({
  url: z.string().url(),
  viewport: z
    .object({
      width: z.number().int().positive(),
      height: z.number().int().positive(),
    })
    .optional(),
  grid_base: z.number().positive().optional(),
});

export type AuditSpacingInput = z.infer<typeof auditSpacingInputSchema>;

export async function runAuditSpacing(input: AuditSpacingInput) {
  return withPage({
    url: input.url,
    viewport: input.viewport,
    run: async (page, viewport) => {
      const rawIssues = await page.evaluate(analyzeSpacing, {
        gridBase: input.grid_base,
      });
      const issues = normalizeRawIssues(rawIssues, "spacing");
      return createAuditResult("audit_spacing", input.url, viewport, issues);
    },
  });
}
