import { z } from "zod/v3";
import { analyzeOverflow } from "../analyzers/overflow.js";
import { analyzeSpacing } from "../analyzers/spacing.js";
import { analyzeTouchTargets } from "../analyzers/touch-targets.js";
import { analyzeTypography } from "../analyzers/typography.js";
import { normalizeRawIssues, withPage } from "./utils.js";

export const highlightIssuesInputSchema = z.object({
  url: z.string().url(),
  viewport: z
    .object({
      width: z.number().int().positive(),
      height: z.number().int().positive(),
    })
    .optional(),
  categories: z.array(z.string()).optional(),
});

export type HighlightIssuesInput = z.infer<typeof highlightIssuesInputSchema>;

function categoryColor(category: string): string {
  if (category.includes("overflow") || category.includes("viewport")) return "#ef4444";
  if (category.includes("touch")) return "#f97316";
  if (category.includes("spacing")) return "#3b82f6";
  if (category.includes("overlap") || category.includes("z-index")) return "#9333ea";
  return "#ef4444";
}

export async function runHighlightIssues(input: HighlightIssuesInput) {
  return withPage({
    url: input.url,
    viewport: input.viewport,
    run: async (page, viewport) => {
      const [overflowRaw, typographyRaw, spacingRaw, touchRaw] = await Promise.all([
        page.evaluate(analyzeOverflow, []),
        page.evaluate(analyzeTypography, {}),
        page.evaluate(analyzeSpacing, {}),
        page.evaluate(analyzeTouchTargets, {}),
      ]);

      const overlapRaw = await page.evaluate(() => {
        const result: Array<{
          type: string;
          severity: "warning";
          tagName: string;
          className?: string;
          id?: string;
          dataTestId?: string;
          ariaLabel?: string;
          text?: string;
          rect: { x: number; y: number; width: number; height: number };
          message: string;
          suggestion: string;
        }> = [];

        const elements = Array.from(document.querySelectorAll<HTMLElement>("body *")).filter((el) => {
          const style = getComputedStyle(el);
          if (style.display === "none" || style.visibility === "hidden") return false;
          if (["script", "style", "meta", "link"].includes(el.tagName.toLowerCase())) return false;
          const rect = el.getBoundingClientRect();
          return rect.width > 10 && rect.height > 10;
        });

        for (let i = 0; i < elements.length && i < 300; i += 1) {
          const el = elements[i];
          const rect = el.getBoundingClientRect();
          const centerX = rect.left + rect.width / 2;
          const centerY = rect.top + rect.height / 2;
          if (centerX < 0 || centerY < 0 || centerX > window.innerWidth || centerY > window.innerHeight) {
            continue;
          }

          const topEl = document.elementFromPoint(centerX, centerY) as HTMLElement | null;
          if (!topEl || topEl === el || el.contains(topEl) || topEl.contains(el)) {
            continue;
          }

          const topStyle = getComputedStyle(topEl);
          const zTop = Number.parseInt(topStyle.zIndex || "0", 10);
          const zCurrent = Number.parseInt(getComputedStyle(el).zIndex || "0", 10);
          if (!Number.isNaN(zTop) && !Number.isNaN(zCurrent) && zTop >= zCurrent) {
            result.push({
              type: "z-index-overlap",
              severity: "warning",
              tagName: el.tagName.toLowerCase(),
              className: typeof el.className === "string" ? el.className : (el.className?.baseVal ?? ""),
              id: el.id || undefined,
              dataTestId: el.getAttribute("data-testid") || undefined,
              ariaLabel: el.getAttribute("aria-label") || undefined,
              text: el.textContent?.trim().slice(0, 80),
              rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
              message: "Element appears covered by another element.",
              suggestion: "Inspect stacking contexts and z-index values.",
            });
          }
        }

        return result;
      });

      let combined = [
        ...normalizeRawIssues(overflowRaw, "layout"),
        ...normalizeRawIssues(typographyRaw, "typography"),
        ...normalizeRawIssues(spacingRaw, "spacing"),
        ...normalizeRawIssues(touchRaw, "touch-targets"),
        ...normalizeRawIssues(overlapRaw, "overlap"),
      ];

      if (input.categories?.length) {
        const set = new Set(input.categories.map((c) => c.toLowerCase()));
        combined = combined.filter((issue) => set.has(issue.category.toLowerCase()));
      }

      await page.evaluate((issues) => {
        const existing = document.getElementById("layout-lint-overlay-root");
        if (existing) existing.remove();

        const root = document.createElement("div");
        root.id = "layout-lint-overlay-root";
        root.style.position = "absolute";
        root.style.left = "0";
        root.style.top = "0";
        root.style.width = "100%";
        root.style.height = "100%";
        root.style.pointerEvents = "none";
        root.style.zIndex = "2147483647";

        const colorFor = (category: string): string => {
          if (category.includes("overflow") || category.includes("viewport")) return "#ef4444";
          if (category.includes("touch")) return "#f97316";
          if (category.includes("spacing")) return "#3b82f6";
          if (category.includes("overlap") || category.includes("z-index")) return "#9333ea";
          return "#ef4444";
        };

        for (const issue of issues) {
          const box = document.createElement("div");
          const rect = issue.element.rect;
          const color = colorFor(issue.category);

          box.style.position = "fixed";
          box.style.left = `${rect.x}px`;
          box.style.top = `${rect.y}px`;
          box.style.width = `${Math.max(1, rect.width)}px`;
          box.style.height = `${Math.max(1, rect.height)}px`;
          box.style.outline = `2px solid ${color}`;
          box.style.outlineOffset = "-1px";
          box.style.pointerEvents = "none";

          const label = document.createElement("div");
          label.textContent = issue.category;
          label.style.position = "absolute";
          label.style.left = "0";
          label.style.top = "0";
          label.style.transform = "translateY(-100%)";
          label.style.background = color;
          label.style.color = "white";
          label.style.font = "12px/1.2 monospace";
          label.style.padding = "2px 4px";
          label.style.whiteSpace = "nowrap";
          box.appendChild(label);
          root.appendChild(box);
        }

        document.body.appendChild(root);
      }, combined);

      const screenshot = await page.screenshot({ type: "png", fullPage: true });

      const highlightedByCategory = combined.reduce<Record<string, number>>((acc, issue) => {
        acc[issue.category] = (acc[issue.category] ?? 0) + 1;
        return acc;
      }, {});

      return {
        tool: "highlight_issues",
        url: input.url,
        viewport,
        timestamp: new Date().toISOString(),
        highlightedCount: combined.length,
        highlightedByCategory,
        issues: combined,
        screenshotBase64: screenshot.toString("base64"),
        screenshotMimeType: "image/png",
        legend: {
          overflow: categoryColor("overflow"),
          touchTargets: categoryColor("touch"),
          overlap: categoryColor("overlap"),
          spacing: categoryColor("spacing"),
        },
      };
    },
  });
}
