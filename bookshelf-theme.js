const themeKey = 'pocket-planet-bookshelf-theme';
const themeColors = {
  mint: '#a1dcd7',
  violet: '#9f8297',
  wood: '#e8e1d3',
};

export function setupBookshelfTheme() {
  const picker = document.getElementById('bookshelf-theme');
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const params = new URLSearchParams(location.search);
  let savedTheme;
  try {
    savedTheme = localStorage.getItem(themeKey);
  } catch {
    // The selector also works when browser storage is disabled.
  }

  const selected = [params.get('theme'), savedTheme]
    .map(theme => theme === 'floral' ? 'violet' : theme)
    .find(theme => Object.hasOwn(themeColors, theme));
  function applyTheme(theme) {
    picker.value = theme;
    document.body.dataset.bookshelfTheme = theme;
    themeColor.content = themeColors[theme];
    document.body.style.background = themeColors[theme];
  }

  applyTheme(selected ?? 'violet');
  picker.addEventListener('change', () => {
    const theme = picker.value;
    applyTheme(theme);
    try {
      localStorage.setItem(themeKey, theme);
    } catch {
      // The URL still carries the selected theme.
    }
    const url = new URL(location.href);
    url.searchParams.set('theme', theme);
    history.replaceState(history.state, '', url);
  });
}
