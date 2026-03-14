import type { RawIssue } from "../types.js";

export function analyzeTypography(options?: {
  minBodyFontPx?: number;
  minLineHeightRatio?: number;
}): RawIssue[] {
  const minBodyFontPx = options?.minBodyFontPx ?? 14;
  const minLineHeightRatio = options?.minLineHeightRatio ?? 1.2;
  const issues: RawIssue[] = [];

  const skippedTags = new Set(["script", "style", "meta", "link"]);
  const excludedRoot = "[data-carousel], [data-swiper], .swiper";

  const parsePx = (value: string): number => {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : 0;
  };

  const parseRgb = (value: string): [number, number, number] | null => {
    const normalized = value.trim().toLowerCase();
    if (normalized === "transparent") {
      return null;
    }
    const rgbMatch = normalized.match(/rgba?\(([^)]+)\)/);
    if (!rgbMatch) {
      return null;
    }
    const parts = rgbMatch[1].split(",").map((part) => Number.parseFloat(part.trim()));
    if (parts.length < 3 || parts.some((n) => Number.isNaN(n))) {
      return null;
    }
    return [parts[0], parts[1], parts[2]];
  };

  const toLuminance = (rgb: [number, number, number]): number => {
    const transform = (v: number): number => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    const [r, g, b] = rgb;
    return 0.2126 * transform(r) + 0.7152 * transform(g) + 0.0722 * transform(b);
  };

  const contrastRatio = (fg: [number, number, number], bg: [number, number, number]): number => {
    const l1 = toLuminance(fg);
    const l2 = toLuminance(bg);
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
  };

  const resolveBackground = (el: HTMLElement): [number, number, number] => {
    let current: HTMLElement | null = el;
    while (current) {
      const bg = parseRgb(getComputedStyle(current).backgroundColor);
      if (bg) {
        return bg;
      }
      current = current.parentElement;
    }
    return [255, 255, 255];
  };

  const fontFamilies = new Set<string>();
  const fontSizes = new Set<number>();
  const headingOrder: number[] = [];

  document.querySelectorAll<HTMLElement>("*").forEach((el) => {
    const tagName = el.tagName.toLowerCase();
    if (skippedTags.has(tagName)) {
      return;
    }
    if (el.closest(excludedRoot)) {
      return;
    }

    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") {
      return;
    }

    const text = (el.textContent || "").trim();
    if (!text) {
      if (/^h[1-6]$/.test(tagName)) {
        headingOrder.push(Number(tagName[1]));
      }
      return;
    }

    if (el.offsetWidth === 0 && el.offsetHeight === 0) {
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }

    const selectorData = {
      tagName,
      className: typeof el.className === "string" ? el.className : (el.className?.baseVal ?? ""),
      id: el.id || undefined,
      dataTestId: el.getAttribute("data-testid") || undefined,
      ariaLabel: el.getAttribute("aria-label") || undefined,
      text: text.slice(0, 80),
      rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
    };

    const fontSize = parsePx(style.fontSize);
    const lineHeightRaw = style.lineHeight;
    const lineHeightPx = lineHeightRaw === "normal" ? fontSize * 1.2 : parsePx(lineHeightRaw);
    const lineHeightRatio = fontSize > 0 ? lineHeightPx / fontSize : 0;

    fontFamilies.add(style.fontFamily.split(",")[0].trim().replace(/['"]/g, ""));
    if (fontSize > 0) {
      fontSizes.add(Math.round(fontSize));
    }

    if (fontSize > 0 && fontSize < minBodyFontPx && !/^h[1-6]$/.test(tagName)) {
      issues.push({
        ...selectorData,
        type: "small-font",
        severity: "warning",
        message: `Font size ${fontSize.toFixed(1)}px is below recommended ${minBodyFontPx}px.`,
        suggestion: "Increase body font size for readability.",
      });
    }

    if (lineHeightRatio > 0 && lineHeightRatio < minLineHeightRatio) {
      issues.push({
        ...selectorData,
        type: "tight-line-height",
        severity: "warning",
        message: `Line-height ratio ${lineHeightRatio.toFixed(2)} is below ${minLineHeightRatio}.`,
        suggestion: "Increase line-height for better legibility.",
      });
    }

    const fg = parseRgb(style.color);
    if (fg) {
      const bg = resolveBackground(el);
      const ratio = contrastRatio(fg, bg);
      if (ratio < 4.5) {
        issues.push({
          ...selectorData,
          type: "low-contrast",
          severity: ratio < 3 ? "critical" : "warning",
          message: `Contrast ratio ${ratio.toFixed(2)}:1 is below WCAG target 4.5:1.`,
          suggestion: "Increase text/background contrast.",
        });
      }
    }

    if (/^h[1-6]$/.test(tagName)) {
      headingOrder.push(Number(tagName[1]));
    }
  });

  for (let i = 1; i < headingOrder.length; i += 1) {
    if (headingOrder[i] - headingOrder[i - 1] > 1) {
      issues.push({
        type: "heading-skip",
        severity: "warning",
        message: `Heading level skips from h${headingOrder[i - 1]} to h${headingOrder[i]}.`,
        tagName: "document",
        rect: { x: 0, y: 0, width: 0, height: 0 },
        suggestion: "Maintain sequential heading hierarchy.",
      });
      break;
    }
  }

  if (fontFamilies.size > 2) {
    issues.push({
      type: "font-family-variance",
      severity: "info",
      message: `Detected ${fontFamilies.size} font families; consider using 2 or fewer.`,
      tagName: "document",
      rect: { x: 0, y: 0, width: 0, height: 0 },
      suggestion: "Reduce typeface count for stronger visual consistency.",
    });
  }

  if (fontSizes.size > 4) {
    issues.push({
      type: "font-size-variance",
      severity: "info",
      message: `Detected ${fontSizes.size} font sizes; consider a tighter type scale.`,
      tagName: "document",
      rect: { x: 0, y: 0, width: 0, height: 0 },
      suggestion: "Standardize typography scale tokens.",
    });
  }

  return issues;
}
