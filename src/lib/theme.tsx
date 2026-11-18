import { useEffect, type ReactNode } from 'react';

/** The app stays on the light theme. A previous dark choice in the browser is cleared. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    document.documentElement.classList.remove('dark');
    localStorage.setItem('theme', 'light');
  }, []);

  return children;
}
