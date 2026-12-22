/** Light or dark. `public/theme.js` decides, remembers and applies it before the page is drawn; this is how the pages ask. */
export const isDark = () => document.documentElement.dataset.theme === 'dark';
export const flipTheme = () => { dispatchEvent(new CustomEvent('themepick', { detail: isDark() ? 'light' : 'dark' })); };
export function onTheme(then: () => void) { addEventListener('themechange', then); return () => removeEventListener('themechange', then); }
