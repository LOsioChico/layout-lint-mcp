import type { RawIssue } from "../types.js";

function cssEscape(value: string): string {
  return value.replace(/([ !"#$%&'()*+,./:;<=>?@[\\\]^`{|}~])/g, "\\$1");
}

export function generateSelector(element: Partial<RawIssue>): string {
  const id = element.id?.trim();
  if (id) {
    return `#${cssEscape(id)}`;
  }

  const testId = element.dataTestId?.trim();
  if (testId) {
    return `[data-testid="${cssEscape(testId)}"]`;
  }

  const ariaLabel = element.ariaLabel?.trim();
  if (ariaLabel) {
    return `[aria-label="${cssEscape(ariaLabel)}"]`;
  }

  const tag = (element.tagName || "div").toLowerCase();
  const rawClassName = (element as { className?: string | { baseVal?: string } }).className;
  const classStr = typeof rawClassName === "string" ? rawClassName : String(rawClassName?.baseVal ?? "");
  const className = classStr
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => `.${cssEscape(part)}`)
    .join("");

  return `${tag}${className}:nth-of-type(1)`;
}
