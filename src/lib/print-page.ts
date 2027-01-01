import { useEffect } from 'react';

/**
 * Sets the printed page's size and margin from user options.
 * `@page` can't read inline styles or custom properties, so the rule goes in a constructed
 * stylesheet, which works whether or not the CSP allows inline <style> elements.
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
