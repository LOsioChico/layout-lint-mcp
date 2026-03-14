import type { RawIssue } from "../types.js";

export function analyzeSpacing(options?: { gridBase?: number }): RawIssue[] {
  const gridBase = Math.max(1, options?.gridBase ?? 4);
  const issues: RawIssue[] = [];
  const skippedTags = new Set(["script", "style", "meta", "link"]);
  const excludedRoot = "[data-carousel], [data-swiper], .swiper";

  const parsePx = (value: string): number => {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : 0;
  };

  const spacingValues: number[] = [];

  document.querySelectorAll<HTMLElement>("*").forEach((el) => {
    const tagName = el.tagName.toLowerCase();
    if (skippedTags.has(tagName) || el.closest(excludedRoot)) {
      return;
    }

    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") {
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 && rect.height <= 0) {
      return;
    }

    const values = [
      parsePx(style.marginTop),
      parsePx(style.marginRight),
      parsePx(style.marginBottom),
      parsePx(style.marginLeft),
      parsePx(style.paddingTop),
      parsePx(style.paddingRight),
      parsePx(style.paddingBottom),
      parsePx(style.paddingLeft),
    ].filter((v) => v > 0);

    spacingValues.push(...values);

    const hasOffGrid = values.some((v) => Math.abs(v / gridBase - Math.round(v / gridBase)) > 0.15);
    if (hasOffGrid) {
      issues.push({
        type: "off-grid-spacing",
        severity: "warning",
        tagName,
        className: typeof el.className === "string" ? el.className : (el.className?.baseVal ?? ""),
        id: el.id || undefined,
        dataTestId: el.getAttribute("data-testid") || undefined,
        ariaLabel: el.getAttribute("aria-label") || undefined,
        text: el.textContent?.trim().slice(0, 80),
        rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
        message: `Spacing values do not align with ${gridBase}px rhythm.`,
        suggestion: `Prefer spacing tokens based on ${gridBase}px increments.`,
      });
    }
  });

  document.querySelectorAll<HTMLElement>("*").forEach((parent) => {
    const children = Array.from(parent.children).filter(
      (node): node is HTMLElement =>
        node instanceof HTMLElement &&
        getComputedStyle(node).display !== "none" &&
        getComputedStyle(node).visibility !== "hidden",
    );

    if (children.length < 3) {
      return;
    }

    const sorted = children
      .map((child) => ({ child, rect: child.getBoundingClientRect() }))
      .filter((entry) => entry.rect.width > 0 || entry.rect.height > 0)
      .sort((a, b) => a.rect.top - b.rect.top || a.rect.left - b.rect.left);

    if (sorted.length < 3) {
      return;
    }

    const gaps: number[] = [];
    for (let i = 1; i < sorted.length; i += 1) {
      const prev = sorted[i - 1].rect;
      const next = sorted[i].rect;
      const verticalGap = next.top - prev.bottom;
      if (verticalGap > 0 && verticalGap < 500) {
        gaps.push(verticalGap);
      }
    }

    if (gaps.length < 2) {
      return;
    }

    const min = Math.min(...gaps);
    const max = Math.max(...gaps);
    if (max - min > gridBase * 2) {
      const rect = parent.getBoundingClientRect();
      issues.push({
        type: "inconsistent-sibling-gap",
        severity: "info",
        tagName: parent.tagName.toLowerCase(),
        className:
          typeof parent.className === "string" ? parent.className : (parent.className?.baseVal ?? ""),
        id: parent.id || undefined,
        dataTestId: parent.getAttribute("data-testid") || undefined,
        ariaLabel: parent.getAttribute("aria-label") || undefined,
        text: parent.textContent?.trim().slice(0, 80),
        rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
        message: `Sibling gaps vary from ${min.toFixed(1)}px to ${max.toFixed(1)}px.`,
        suggestion: "Normalize sibling spacing rhythm inside the same container.",
      });
    }
  });

  const frequency = new Map<number, number>();
  spacingValues.forEach((v) => {
    const rounded = Math.round(v);
    frequency.set(rounded, (frequency.get(rounded) ?? 0) + 1);
  });

  const rareValues = [...frequency.entries()].filter(([, count]) => count < 3 && count > 0 && spacingValues.length > 30);
  if (rareValues.length > 0) {
    issues.push({
      type: "spacing-outliers",
      severity: "info",
      message: `Detected ${rareValues.length} low-frequency spacing values that may break rhythm.`,
      tagName: "document",
      rect: { x: 0, y: 0, width: 0, height: 0 },
      suggestion: "Consolidate rare spacing values into a shared scale.",
    });
  }

  return issues;
}
