// The header: the menu of narrow windows, the search dialog, the versions menu, the
// colour themes and the display settings. includes/color_scheme.ejs applies the saved
// settings before the page is painted, and this keeps them up to date. Pages change
// without a reload: the document and <html> stay, and the header is new on each page.

function onRender(callback, options) {
  if (globalThis.PostDoc && globalThis.PostDoc.navigator) {
    globalThis.PostDoc.navigator.registerOnRenderCallback(callback, options);
  } else {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => callback());
    } else {
      callback();
    }
  }
}

const root = document.documentElement;

/* ── Display settings ─────────────────────────────── */

// Only the settings that differ from the defaults are kept. The colour theme's default
// is the site's, appSettings.colorTheme, which the header carries.
const SETTINGS_KEY = 'postdoc-settings';
const DEFAULTS = { size: 'medium', spacing: 'normal', motion: 'system', links: 'default', font: 'default' };
const SYSTEM_FONT = 'system-ui, -apple-system, \'Segoe UI\', Roboto, sans-serif';

// The settings, while there's no storage to keep them in, such as in a private window.
let unstoredSettings = null;

const defaultPalette = () => document.getElementById('pd-header')?.dataset.pdDefaultPalette || 'ocean';
const defaultOf = (key) => key === 'palette' ? defaultPalette() : DEFAULTS[key];

function readSettings() {
  try {
    const settings = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');

    return settings && typeof settings === 'object' ? settings : {};
  } catch {
    return unstoredSettings ?? {};
  }
}

function writeSettings(settings) {
  try {
    if (Object.keys(settings).length) {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } else {
      localStorage.removeItem(SETTINGS_KEY);
    }
  } catch {
    unstoredSettings = settings;
  }
}

// Google Fonts serves every font of the display settings but the theme's own.
const googleFontsUrl = (families) => 'https://fonts.googleapis.com/css2?' +
  families.map((family) => `family=${family.replace(/ /g, '+')}:wght@400;600;700`).join('&') + '&display=swap';

function loadFont(family) {
  let link = document.querySelector('link[data-pd-font]');

  if (link?.dataset.pdFont === family) {
    return;
  }

  link ??= document.createElement('link');
  link.rel = 'stylesheet';
  link.href = googleFontsUrl([family]);
  link.dataset.pdFont = family;
  document.head.append(link);
}

// The dialog shows each font in itself, so they all load when it opens.
function loadFontPreviews(dialog) {
  if (document.querySelector('link[data-pd-font-previews]')) {
    return;
  }

  const families = [...dialog.querySelectorAll('input[data-pd-setting="font"]')]
    .map((input) => input.value)
    .filter((value) => value !== 'default' && value !== 'system');

  if (families.length) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = googleFontsUrl(families);
    link.dataset.pdFontPreviews = '';
    document.head.append(link);
  }
}

function applySettings(settings = readSettings()) {
  for (const key of ['size', 'spacing', 'motion', 'links']) {
    if (settings[key] && settings[key] !== DEFAULTS[key]) {
      root.setAttribute(`data-pd-${key}`, settings[key]);
    } else {
      root.removeAttribute(`data-pd-${key}`);
    }
  }

  root.setAttribute('data-pd-palette', settings.palette || defaultPalette());

  if (settings.font === 'system') {
    root.style.setProperty('--pd-font-family', SYSTEM_FONT);
  } else if (settings.font && settings.font !== 'default') {
    root.style.setProperty('--pd-font-family', `'${settings.font}', system-ui, sans-serif`);
    loadFont(settings.font);
  } else {
    root.style.removeProperty('--pd-font-family');
  }
}

// The radio buttons of the theme menu and of the dialog show the settings.
function showSettings(settings = readSettings()) {
  document.querySelectorAll('input[data-pd-setting]').forEach((input) => {
    const key = input.dataset.pdSetting;

    input.checked = input.value === (settings[key] ?? defaultOf(key));
  });
}

function chooseSetting(key, value) {
  const settings = readSettings();

  if (value === defaultOf(key)) {
    delete settings[key];
  } else {
    settings[key] = value;
  }

  writeSettings(settings);
  applySettings(settings);
  showSettings(settings);
}

// The document stays as pages change, so this listens once.
document.addEventListener('change', ({ target }) => {
  if (target instanceof HTMLInputElement && target.dataset.pdSetting) {
    chooseSetting(target.dataset.pdSetting, target.value);
  }
});

/* ── The header of each page ──────────────────────── */

// The listeners on the document of the page that's shown, removed when the next page is.
let pageEvents;

onRender(
  () => {
    pageEvents?.abort();
    pageEvents = new AbortController();

    const { signal } = pageEvents;

    applySettings();
    showSettings();

    // The menu of narrow windows. While it's open over the page, the page behind it is
    // inert, so the keyboard and assistive technology stay in the menu. Headers of your
    // own with the theme's earlier markup have .menuButton and .docThemeContainer.
    const menuButton = document.querySelector('[data-pd-menu-toggle], .menuButton');
    const menu = document.querySelector('[data-pd-menu], .docThemeContainer');
    const openClass = menu?.matches('[data-pd-menu]') ? 'is-open' : 'docThemeContainerVisible';
    const isMenuOpen = () => Boolean(menu?.classList.contains(openClass));

    const setMenuOpen = (open) => {
      menu.classList.toggle(openClass, open);
      menuButton.setAttribute('aria-expanded', String(open));

      if (menuButton.matches('[data-pd-menu-toggle]')) {
        menuButton.setAttribute('aria-label', open ? 'Close the menu' : 'Open the menu');
      }

      root.classList.toggle('pd-menu-open', open);

      [...document.body.children]
        .filter((element) => !element.contains(menu) && !['dialog', 'script'].includes(element.localName) && !element.classList.contains('skip-link'))
        .forEach((element) => {
          element.inert = open;
        });
    };

    const closeMenu = () => {
      if (isMenuOpen()) {
        setMenuOpen(false);
      }
    };

    if (menuButton && menu) {
      menuButton.addEventListener('click', () => setMenuOpen(!isMenuOpen()), { signal });
      menu.querySelectorAll('nav a').forEach((link) => link.addEventListener('click', closeMenu, { signal }));

      // On a wider window, the menu is part of the header, so it's no longer open over
      // the page.
      const wide = matchMedia(menu.matches('[data-pd-menu]') ? '(min-width: 1081px)' : '(min-width: 992px)');

      wide.addEventListener('change', (event) => {
        if (event.matches) {
          closeMenu();
        }
      }, { signal });
    }

    // A dialog opens with the focus in it, and Escape or a click beside its box closes
    // it, with the focus back on the button that opened it, or on the menu's button when
    // that one is in the closed menu.
    const setUpDialog = (dialog, openers, onOpen) => {
      let opener = null;

      openers.forEach((button) => {
        button.addEventListener('click', () => {
          opener = button;
          onOpen?.(button);
          closeMenu();

          if (typeof dialog.showModal === 'function') {
            dialog.showModal();
          } else {
            // A header of your own with an older search box, which isn't a dialog.
            dialog.style.display = 'block';
          }

          (dialog.querySelector('input:checked') ?? dialog.querySelector('input'))?.focus();
        }, { signal });
      });

      dialog.addEventListener('click', (event) => {
        if (event.target !== dialog) {
          return;
        }

        const box = dialog.firstElementChild?.getBoundingClientRect();
        const isBeside = !box || event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;

        if (isBeside) {
          if (typeof dialog.close === 'function') {
            dialog.close();
          } else {
            dialog.style.display = 'none';
          }
        }
      }, { signal });

      dialog.addEventListener('close', () => {
        (opener?.getClientRects().length ? opener : menuButton)?.focus();
      }, { signal });
    };

    const searchDialog = document.getElementById('mySearchModal');

    if (searchDialog) {
      setUpDialog(searchDialog, document.querySelectorAll('[data-pd-search-open], .searchBtn, .searchBarMobile'));
    }

    const settingsDialog = document.getElementById('pd-display-settings');

    if (settingsDialog) {
      setUpDialog(settingsDialog, document.querySelectorAll('[data-pd-settings-open]'), () => {
        showSettings();
        loadFontPreviews(settingsDialog);
      });

      settingsDialog.querySelector('[data-pd-settings-reset]')?.addEventListener('click', () => {
        writeSettings({});
        applySettings({});
        showSettings({});

        // Light or dark goes back to the system's too: js/base.js keeps that choice.
        const system = settingsDialog.querySelector('.themeSwitch input[value="system"]');

        if (system && !system.checked) {
          system.checked = true;
          system.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }, { signal });
    }

    // The colour themes open under their button, or under the header when the button is
    // in the menu of narrow windows, which closes.
    const themeDialog = document.getElementById('pd-theme-options');

    if (themeDialog) {
      setUpDialog(themeDialog, document.querySelectorAll('[data-pd-theme-menu-toggle]'), (button) => {
        const box = button.getBoundingClientRect();
        const header = document.getElementById('pd-header')?.getBoundingClientRect();
        const isInHeader = header && box.bottom <= header.bottom;

        showSettings();
        themeDialog.style.setProperty('--pd-popover-top', `${Math.round((isInHeader ? box.bottom : header?.bottom ?? 0) + 8)}px`);
        themeDialog.style.setProperty('--pd-popover-right', `${Math.round(isInHeader ? Math.max(12, innerWidth - box.right) : 12)}px`);
      });
    }

    // The versions menu opens under its button. A click elsewhere closes it.
    const popovers = [document.getElementById('dropdownBtn')]
      .filter(Boolean)
      .map((button) => ({ button, panel: document.getElementById(button.getAttribute('aria-controls')) }))
      .filter(({ panel }) => panel);

    const setPopoverOpen = ({ button, panel }, open) => {
      panel.hidden = !open;
      button.setAttribute('aria-expanded', String(open));
    };

    popovers.forEach((popover) => {
      popover.button.addEventListener('click', () => setPopoverOpen(popover, popover.panel.hidden), { signal });
    });

    document.addEventListener('click', (event) => {
      popovers.forEach((popover) => {
        if (!popover.panel.hidden && !popover.button.parentElement.contains(event.target)) {
          setPopoverOpen(popover, false);
        }
      });
    }, { signal });

    // Escape closes an open menu under its button, or else the menu of narrow windows.
    // The dialogs close themselves.
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') {
        return;
      }

      const openPopover = popovers.find(({ panel }) => !panel.hidden);

      if (openPopover) {
        setPopoverOpen(openPopover, false);
        openPopover.button.focus();
      } else if (isMenuOpen()) {
        setMenuOpen(false);
        menuButton.focus();
      }
    }, { signal });
  },
  {
    forPage() {
      return true;
    }
  }
);

// The header stays at the top of the window on most pages, and its height depends on
// what's in it. Content that sticks to the top of the window, like a storymap's map,
// goes below it.
let headerObserver;

onRender(
  () => {
    const header = document.querySelector('#pd-header, #topHeaderComponent');

    headerObserver?.disconnect();

    if (!header) {
      return;
    }

    headerObserver = new ResizeObserver(() => {
      const height = getComputedStyle(header).position === 'fixed' ? header.offsetHeight : 0;

      root.style.setProperty('--pd-header-height', `${height}px`);
    });
    headerObserver.observe(header);
  },
  {
    forPage() {
      return true;
    }
  }
);
