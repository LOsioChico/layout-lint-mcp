import type { Page } from "playwright";
import { createPage, navigateTo } from "../lib/browser.js";
import { generateSelector } from "../lib/selectors.js";
import type { AuditResult, Issue, RawIssue, Severity, Viewport, WaitUntil } from "../types.js";

export const DEFAULT_VIEWPORT: Viewport = { width: 1440, height: 900 };

export function summarizeIssues(issues: Issue[]): AuditResult["summary"] {
  const summary = {
    total: issues.length,
    critical: 0,
    warning: 0,
    info: 0,
  };

  for (const issue of issues) {
    summary[issue.severity] += 1;
  }

  return summary;
}

export function normalizeRawIssues(rawIssues: RawIssue[], categoryFallback: string): Issue[] {
  return rawIssues.map((raw) => {
    const severity: Severity = raw.severity;
    return {
      severity,
      category: raw.type || categoryFallback,
      message: raw.message ?? raw.type,
      element: {
        selector: generateSelector(raw),
        tagName: raw.tagName,
        text: raw.text,
        rect: raw.rect,
      },
      suggestion: raw.suggestion,
    };
  });
}

export function createAuditResult(
  tool: string,
  url: string,
  viewport: Viewport,
  issues: Issue[],
): AuditResult {
  return {
    tool,
    url,
    viewport,
    timestamp: new Date().toISOString(),
    summary: summarizeIssues(issues),
    issues,
  };
}

export async function withPage<T>(params: {
  url: string;
  viewport?: Viewport;
  wait_until?: WaitUntil;
  run: (page: Page, resolvedViewport: Viewport) => Promise<T>;
}): Promise<T> {
  const viewport = params.viewport ?? DEFAULT_VIEWPORT;
  const page = await createPage(viewport);

  try {
    await navigateTo(page, params.url, { wait_until: params.wait_until });
    return await params.run(page, viewport);
  } finally {
    await page.context().close();
  }
}

export async function detectHorizontalScrollbar(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const root = document.documentElement;
    const body = document.body;
    const width = Math.max(root.scrollWidth, body?.scrollWidth ?? 0);
    return width > window.innerWidth + 1;
  });
}

type WidthRecord = { key: string; width: number; viewportWidth: number };

export async function collectResizableElements(page: Page): Promise<WidthRecord[]> {
  return page.evaluate(() => {
    const records: WidthRecord[] = [];
    const isVisible = (el: HTMLElement): boolean => {
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") {
        return false;
      }
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    };

    const makeKey = (el: HTMLElement): string => {
      const id = el.id?.trim();
      if (id) return `#${id}`;
      const testId = el.getAttribute("data-testid")?.trim();
      if (testId) return `[data-testid=${testId}]`;
      const aria = el.getAttribute("aria-label")?.trim();
      if (aria) return `[aria-label=${aria}]`;
      const classStr = typeof el.className === "string" ? el.className : (el.className?.baseVal ?? "");
      const cls = classStr
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .join(".");
      return `${el.tagName.toLowerCase()}${cls ? `.${cls}` : ""}`;
    };

    document.querySelectorAll<HTMLElement>("body *").forEach((el) => {
      if (["script", "style", "meta", "link"].includes(el.tagName.toLowerCase())) {
        return;
      }
      if (el.closest("[data-carousel], [data-swiper], .swiper")) {
        return;
      }
      if (!isVisible(el)) {
        return;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width < 40 || rect.height < 20) {
        return;
      }
      records.push({
        key: makeKey(el),
        width: Math.round(rect.width * 100) / 100,
        viewportWidth: window.innerWidth,
      });
    });

    return records;
  });
}
