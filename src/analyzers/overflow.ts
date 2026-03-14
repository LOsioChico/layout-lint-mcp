import type { RawIssue } from "../types.js";

export function analyzeOverflow(excludeSelectors: string[] = []): RawIssue[] {
  const issues: RawIssue[] = [];
  const excluded = ["[data-carousel]", "[data-swiper]", ".swiper", ...excludeSelectors].join(",");

  document.querySelectorAll<HTMLElement>("*").forEach((el) => {
    const tagName = el.tagName.toLowerCase();
    if (["script", "style", "meta", "link"].includes(tagName)) {
      return;
    }

    if (excluded && el.closest(excluded)) {
      return;
    }

    const styles = window.getComputedStyle(el);
    if (styles.display === "none" || styles.visibility === "hidden") {
      return;
    }

    if (el.offsetWidth === 0 && el.offsetHeight === 0) {
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }

    const baseIssue = {
      tagName,
      className: typeof el.className === "string" ? el.className : (el.className?.baseVal ?? ""),
      id: el.id || undefined,
      dataTestId: el.getAttribute("data-testid") || undefined,
      ariaLabel: el.getAttribute("aria-label") || undefined,
      text: el.textContent?.trim().slice(0, 80),
      rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
    };

    const intentionallyScrollable =
      styles.overflow === "auto" ||
      styles.overflow === "scroll" ||
      styles.overflowX === "auto" ||
      styles.overflowX === "scroll" ||
      styles.overflowY === "auto" ||
      styles.overflowY === "scroll";

    if (!intentionallyScrollable && el.scrollWidth > el.clientWidth + 2) {
      issues.push({
        ...baseIssue,
        type: "horizontal-overflow",
        severity: "critical",
        message: `Content width ${el.scrollWidth}px exceeds container width ${el.clientWidth}px.`,
        suggestion: "Allow wrapping, reduce fixed widths, or adjust overflow rules.",
      });
    }

    if (
      !intentionallyScrollable &&
      el.scrollHeight > el.clientHeight + 2 &&
      (styles.overflow === "hidden" || styles.overflowY === "hidden")
    ) {
      issues.push({
        ...baseIssue,
        type: "vertical-clip",
        severity: "critical",
        message: `Content height ${el.scrollHeight}px exceeds visible height ${el.clientHeight}px and may be clipped.`,
        suggestion: "Increase container height, remove clipping, or refine typography/spacing.",
      });
    }

    const isFixedLike = styles.position === "fixed" || styles.position === "sticky";
    if (!isFixedLike && (rect.right > window.innerWidth + 5 || rect.left < -5)) {
      if (rect.width > 20 && rect.height > 20) {
        issues.push({
          ...baseIssue,
          type: "viewport-overflow",
          severity: "critical",
          message: `Element extends beyond viewport width ${window.innerWidth}px.`,
          suggestion: "Check transforms, margins, and max-width constraints.",
        });
      }
    }
  });

  return issues;
}
