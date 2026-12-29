// Theme colours are in styles/global.css.
export const themeNames: Record<string, string> = {
  solarized:    'Solarized Light',
  matrix:       'Dark Matrix',
  macintosh:    'Classic Macintosh',
  'blue-energy':'Blue Energy',
};

export function applyTheme(name: string) {
  if (!themeNames[name]) return;
  document.documentElement.dataset.theme = name;

  // Update dropdown label
  const selected = document.getElementById('theme-selected');
  if (selected) selected.innerHTML = `${themeNames[name]} <span class="dropdown-arrow">▾</span>`;

  // Update active states in menus
  document.querySelectorAll('[data-theme]').forEach(el => {
    if (el.tagName === 'LI' || el.classList.contains('sidebar-theme-item')) {
      el.classList.toggle('active', (el as HTMLElement).dataset.theme === name);
    }
  });

  sessionStorage.setItem('theme', name);
}
