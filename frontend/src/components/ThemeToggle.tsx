import React, { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

export const getTheme = () => (localStorage.getItem('evio_theme') === 'dark' ? 'dark' : 'light');
export const applyTheme = (theme: 'light' | 'dark') => {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem('evio_theme', theme);
};

export const ThemeToggle: React.FC<{ className?: string }> = ({ className = '' }) => {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(getTheme() === 'dark'), []);
  return <button type="button" aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} onClick={() => { const next = dark ? 'light' : 'dark'; setDark(next === 'dark'); applyTheme(next); }} className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border border-current/20 transition hover:bg-black/5 ${className}`}>{dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}</button>;
};
