import { z } from "zod/v3";
import { analyzeTypography } from "../analyzers/typography.js";
import { createAuditResult, normalizeRawIssues, withPage } from "./utils.js";

export const auditTypographyInputSchema = z.object({
  url: z.string().url(),
  viewport: z
    .object({
      width: z.number().int().positive(),
      height: z.number().int().positive(),
    })
    .optional(),
  min_body_font_px: z.number().positive().optional(),
  min_line_height_ratio: z.number().positive().optional(),
});

export type AuditTypographyInput = z.infer<typeof auditTypographyInputSchema>;

export async function runAuditTypography(input: AuditTypographyInput) {
  return withPage({
    url: input.url,
    viewport: input.viewport,
    run: async (page, viewport) => {
      const rawIssues = await page.evaluate(analyzeTypography, {
        minBodyFontPx: input.min_body_font_px,
        minLineHeightRatio: input.min_line_height_ratio,
      });
      const issues = normalizeRawIssues(rawIssues, "typography");
      return createAuditResult("audit_typography", input.url, viewport, issues);
    },
  });
}
