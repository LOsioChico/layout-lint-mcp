import { chromium, type Browser, type Page } from "playwright";
import type { Viewport, WaitUntil } from "../types.js";

let browserSingleton: Browser | null = null;
let browserLaunching: Promise<Browser> | null = null;

export async function launchBrowser(): Promise<Browser> {
  if (browserSingleton) {
    return browserSingleton;
  }

  if (browserLaunching) {
    return browserLaunching;
  }

  browserLaunching = chromium.launch({ headless: true });
  browserSingleton = await browserLaunching;
  browserLaunching = null;
  return browserSingleton;
}

export async function createPage(viewport?: Viewport): Promise<Page> {
  const browser = await launchBrowser();
  const context = await browser.newContext({ viewport: viewport ?? { width: 1440, height: 900 } });
  return context.newPage();
}

export async function navigateTo(
  page: Page,
  url: string,
  options?: { wait_until?: WaitUntil; timeout_ms?: number },
): Promise<void> {
  await page.goto(url, {
    waitUntil: options?.wait_until ?? "domcontentloaded",
    timeout: options?.timeout_ms ?? 30_000,
  });
}

export async function closeBrowser(browser?: Browser | null): Promise<void> {
  const target = browser ?? browserSingleton;
  if (!target) {
    return;
  }

  await target.close();
  if (target === browserSingleton) {
    browserSingleton = null;
  }
}
