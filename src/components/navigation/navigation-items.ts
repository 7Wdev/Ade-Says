export type NavigationSection = 'home' | 'blog' | 'photography' | 'portfolio';

interface NavigationItem {
  accent: 'blue' | 'green' | 'red' | 'yellow';
  href: string;
  label: string;
  section: NavigationSection;
}

export const NAVIGATION_ITEMS: readonly NavigationItem[] = [
  { accent: 'blue', href: '/', label: 'Home', section: 'home' },
  { accent: 'red', href: '/blog', label: 'Blog', section: 'blog' },
  { accent: 'yellow', href: '/photography', label: 'Photography', section: 'photography' },
  { accent: 'green', href: '/portfolio', label: 'Portfolio', section: 'portfolio' },
];
