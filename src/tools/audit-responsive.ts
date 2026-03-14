import { z } from "zod/v3";
import { runAuditLayout } from "./audit-layout.js";
import { collectResizableElements, detectHorizontalScrollbar } from "./utils.js";
import { createPage, navigateTo } from "../lib/browser.js";

const viewportSchema = z.object({
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  label: z.string(),
});

export const auditResponsiveInputSchema = z.object({
  url: z.string().url(),
  viewports: z.array(viewportSchema).optional(),
});

export type AuditResponsiveInput = z.infer<typeof auditResponsiveInputSchema>;

const defaultViewports: NonNullable<AuditResponsiveInput["viewports"]> = [
  { width: 375, height: 812, label: "mobile" },
  { width: 768, height: 1024, label: "tablet" },
  { width: 1024, height: 768, label: "laptop" },
  { width: 1440, height: 900, label: "desktop" },
];

export async function runAuditResponsive(input: AuditResponsiveInput) {
  const viewports: NonNullable<AuditResponsiveInput["viewports"]> =
    input.viewports && input.viewports.length > 0 ? input.viewports : defaultViewports;

  const perViewport = [] as Array<{
    label: string;
    result: Awaited<ReturnType<typeof runAuditLayout>>;
    hasHorizontalScrollbar: boolean;
    nonResizingElements: string[];
  }>;

  const widthMatrix = new Map<string, Array<{ label: string; viewportWidth: number; width: number }>>();

  for (const viewport of viewports) {
    const result = await runAuditLayout({
      url: input.url,
      viewport: { width: viewport.width, height: viewport.height },
      wait_until: "domcontentloaded",
    });

    const page = await createPage({ width: viewport.width, height: viewport.height });
    try {
      await navigateTo(page, input.url, { wait_until: "domcontentloaded" });
      const hasHorizontalScrollbar = await detectHorizontalScrollbar(page);
      const records = await collectResizableElements(page);

      for (const record of records) {
        const current = widthMatrix.get(record.key) ?? [];
        current.push({ label: viewport.label, viewportWidth: record.viewportWidth, width: record.width });
        widthMatrix.set(record.key, current);
      }

      perViewport.push({
        label: viewport.label,
        result,
        hasHorizontalScrollbar,
        nonResizingElements: [],
      });
    } finally {
      await page.context().close();
    }
  }

  const nonResizing = new Set<string>();
  for (const [key, values] of widthMatrix.entries()) {
    if (values.length < 2) {
      continue;
    }
    const sorted = values.sort((a, b) => a.viewportWidth - b.viewportWidth);
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    if (first.viewportWidth === last.viewportWidth) {
      continue;
    }
    const widthDelta = Math.abs(last.width - first.width);
    const viewportDelta = Math.abs(last.viewportWidth - first.viewportWidth);
    if (viewportDelta > 200 && widthDelta < 4) {
      nonResizing.add(key);
    }
  }

  for (const item of perViewport) {
    item.nonResizingElements = [...nonResizing].slice(0, 25);
  }

  const results = perViewport.map((item) => item.result);
  const totalIssues = results.reduce((acc, result) => acc + result.summary.total, 0);
  const regressionSummary = {
    scannedViewports: perViewport.length,
    withHorizontalScrollbar: perViewport.filter((entry) => entry.hasHorizontalScrollbar).map((entry) => entry.label),
    nonResizingElements: [...nonResizing].slice(0, 100),
    totalIssues,
  };

  return {
    tool: "audit_responsive",
    url: input.url,
    timestamp: new Date().toISOString(),
    results,
    perViewport: perViewport.map((item) => ({
      label: item.label,
      viewport: item.result.viewport,
      summary: item.result.summary,
      hasHorizontalScrollbar: item.hasHorizontalScrollbar,
      nonResizingElements: item.nonResizingElements,
    })),
    regressionSummary,
  };
}
