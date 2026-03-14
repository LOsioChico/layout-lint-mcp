import type { RawIssue } from "../types.js";

export function analyzeTouchTargets(options?: { minSize?: number }): RawIssue[] {
  const minSize = options?.minSize ?? 44;
  const issues: RawIssue[] = [];

  if (window.innerWidth >= 768) {
    return issues;
  }

  const selectors = [
    "a[href]",
    "button",
    "input",
    "select",
    "textarea",
    "[role='button']",
    "[tabindex]",
    "[onclick]",
  ];

  document.querySelectorAll<HTMLElement>(selectors.join(",")).forEach((el) => {
    const tagName = el.tagName.toLowerCase();
    if (["script", "style", "meta", "link"].includes(tagName)) {
      return;
    }

    if (el.closest("[data-carousel], [data-swiper], .swiper")) {
      return;
    }

    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || style.pointerEvents === "none") {
      return;
    }

    if (el.hasAttribute("disabled") || el.getAttribute("aria-hidden") === "true") {
      return;
    }

    const tabIndex = el.getAttribute("tabindex");
    if (tabIndex === "-1") {
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }

    if (rect.width < minSize || rect.height < minSize) {
      issues.push({
        type: "small-touch-target",
        severity: "warning",
        tagName,
        className: typeof el.className === "string" ? el.className : (el.className?.baseVal ?? ""),
        id: el.id || undefined,
        dataTestId: el.getAttribute("data-testid") || undefined,
        ariaLabel: el.getAttribute("aria-label") || undefined,
        text: el.textContent?.trim().slice(0, 80),
        rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
        message: `Touch target is ${rect.width.toFixed(1)}x${rect.height.toFixed(1)}px, below ${minSize}px minimum.`,
        suggestion: "Increase clickable area for mobile accessibility.",
      });
    }
  });

  return issues;
}
