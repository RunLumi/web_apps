import { useEffect } from 'react';

/**
 * Sets the printed page's size and margin from user options.
 * `@page` can't read inline styles or custom properties, and the CSP blocks inline <style> elements,
 * so the rule goes in a constructed stylesheet, which the CSP allows.
 */
export function usePrintPage(size: string, margin: string): void {
  useEffect(() => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(`@page { size: ${size}; margin: ${margin}; }`);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    return () => {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== sheet);
    };
  }, [size, margin]);
}
