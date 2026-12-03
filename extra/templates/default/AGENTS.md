# Working on this site

This is a [PostDoc](https://github.com/PostDocJS/postdoc) site: pages in Markdown, laid out by EJS templates, built into static HTML.

## Where things are

| Path | What it is |
| --- | --- |
| `content/` | The pages, in Markdown. `content/guide/setup.md` becomes `/guide/setup.html`. |
| `content/changelog.md` | What changed in each version. Add an entry when the version in `package.json` changes. |
| `src/layouts/` | EJS layouts: `home.ejs` and `about.ejs`, which `content/index.md` and `content/about/index.md` name in their front matter (`layout: home`), and every other page's from PostDoc's default theme. A page uses the most specific one for its path: `guide/setup.ejs`, then `guide/index.ejs`, up to `index.ejs`. |
| `src/includes/`, `src/public/` | Your own partials and files served as they are. The theme has the header, sidebars, footer, styles and scripts. A file here with the same name as one of the theme's replaces it. |
| `src/css/` | The styles of the home and about pages. They use the theme's colours, the `--pd-*` custom properties, and its buttons and sections, the `pd-` classes of its `css/theme.css`. |
| `test/` | Nightwatch tests of your own. |
| `postdoc.config.js` | The configuration. Its `appSettings` has the site's name and the links of the header (`headerNav`) and of the sidebars (`nav` for the guide, `apiNav` for the API reference), so a new page needs a link there. |

The text of the example pages is from Leibniz's Monadology, in Robert Latta's translation of 1898, which is in the public domain, and `monadology` in their code is a placeholder package name. Both are for the project's own to replace.

`content/guide/playground/index.md` runs Node.js in the page, in a WebContainer, and Python in Pyodide. The Node.js playground needs the page isolated by the browser: `vite.server.headers` in `postdoc.config.js` has the dev server send the two headers that do it, and the host of the built site has to send them too.

`appSettings.colorTheme` in `postdoc.config.js` picks the colours: `ocean`, `forest`, `ember`, `dusk` or `graphite`. The header's palette button shows the others on the running site. Its display settings, kept in the reader's browser, change the text size, light or dark mode, the font, the line spacing, the animations and the links' underlines, so check a change with larger text and in dark mode too.

Pages change without a reload, so a script in a layout runs once. Code that has to run for every page goes in `onRender()`, from `postdoc/page`. A page with `draft: true` in its front matter shows in the dev server and is left out of builds.

## Commands

| Command | What it does |
| --- | --- |
| `npx postdoc check` | Checks the configuration, compiles every page and checks every link and anchor, in seconds. Add `--json` for the problems as JSON. Exits with 1 on a problem. |
| `npx postdoc run --port <port>` | The dev server. Choose a port of your own: someone may have one running already. |
| `npx postdoc screenshot <path> --url http://localhost:<port>` | Screenshots of a page, to look at a change. `--width 1280,390`, `--theme light,dark` and `--selector <css>` choose what. |
| `npx postdoc test --pages '<glob>' --report checks.json` | Builds the site and checks its pages in Chrome: accessibility rules, dark mode, the keyboard, larger text. It takes minutes. The report lists each problem with its page. |
| `npx postdoc build --out-dir <dir>` | Builds the site into a folder of your own, leaving `out/` as it is. |

## Before you call a change done

1. `npx postdoc check` passes.
2. You've looked at the pages you changed with `npx postdoc screenshot`, at a wide and a narrow width, and in dark mode.
3. `npx postdoc test --pages` on those pages passes.

Every page made from Markdown has an `.md` copy in the build, and `llms.txt` lists them, for reading the site as text.
