export type Severity = "critical" | "warning" | "info";

export interface Issue {
  severity: Severity;
  category: string;
  message: string;
  element: {
    selector: string;
    tagName: string;
    text?: string;
    rect: { x: number; y: number; width: number; height: number };
  };
  suggestion?: string;
}

export interface AuditResult {
  tool: string;
  url: string;
  viewport: { width: number; height: number };
  timestamp: string;
  summary: {
    total: number;
    critical: number;
    warning: number;
    info: number;
  };
  issues: Issue[];
}

export interface RawIssue {
  type: string;
  severity: Severity;
  message?: string;
  suggestion?: string;
  tagName: string;
  className?: string;
  id?: string;
  dataTestId?: string;
  ariaLabel?: string;
  text?: string;
  rect: { x: number; y: number; width: number; height: number };
}

export interface Viewport {
  width: number;
  height: number;
}

export type WaitUntil = "load" | "domcontentloaded" | "networkidle" | "commit";
