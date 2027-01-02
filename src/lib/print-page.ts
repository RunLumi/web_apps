import { useEffect, useLayoutEffect } from 'react';

const SAFE_CSS_VALUE = /^[A-Za-z0-9 .%-]+$/;
const useClientLayoutEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect;

/** Builds a validated `@page` rule for a constructed stylesheet. */
export function printPageRule(size: string, margin: string): string {
  const s = size.trim();
  const m = margin.trim();
  if (!s || !SAFE_CSS_VALUE.test(s)) throw new RangeError(`Invalid @page size: ${size}`);
  if (!m || !SAFE_CSS_VALUE.test(m)) throw new RangeError(`Invalid @page margin: ${margin}`);
  return `@page { size: ${s}; margin: ${m}; }`;
}

/**
 * Sets the printed page's size and margin from user options.
 * `@page` can't read inline styles or custom properties, so the rule goes in a constructed
 * stylesheet, which works whether or not the CSP allows inline <style> elements.
 * Uses `useLayoutEffect` on the client so the rule is active before paint or print.
 */
export function usePrintPage(size: string, margin: string): void {
  useClientLayoutEffect(() => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(printPageRule(size, margin));
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    return () => {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== sheet);
    };
  }, [size, margin]);
}
