import { z } from "zod/v3";
import { analyzeOverflow } from "../analyzers/overflow.js";
import { createAuditResult, normalizeRawIssues, withPage } from "./utils.js";

export const auditLayoutInputSchema = z.object({
  url: z.string().url(),
  viewport: z
    .object({
      width: z.number().int().positive(),
      height: z.number().int().positive(),
    })
    .optional(),
  wait_until: z.enum(["load", "domcontentloaded", "networkidle", "commit"]).optional(),
  exclude_selectors: z.array(z.string()).optional(),
});

export type AuditLayoutInput = z.infer<typeof auditLayoutInputSchema>;

export async function runAuditLayout(input: AuditLayoutInput) {
  return withPage({
    url: input.url,
    viewport: input.viewport,
    wait_until: input.wait_until,
    run: async (page, viewport) => {
      const rawIssues = await page.evaluate(analyzeOverflow, input.exclude_selectors ?? []);
      const issues = normalizeRawIssues(rawIssues, "layout");
      return createAuditResult("audit_layout", input.url, viewport, issues);
    },
  });
}
