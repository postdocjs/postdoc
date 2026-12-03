/**
 * Runs the notebooks of the site in Chrome, as a reader's browser runs them, and saves
 * what their cells showed: the notebooks with an `outputs` setting, into the Jupyter
 * notebook that the setting names. The pages then show those outputs, and readers
 * run the cells again when they like.
 *
 * Without pages, it runs every notebook with an `outputs` setting. A notebook whose cells
 * fail isn't saved: the command names the cell and its error.
 *
 * Without `--url`, it builds the site and serves the build, like `postdoc screenshot`.
 * With it, it uses a site that's already running, such as the dev server.
 *
 * Options:
 *
 * - `--changed` - only the notebooks whose outputs are missing or older than their code,
 *   the ones `postdoc check` warns about.
 * - `--url <address>` - the address of a running site, such as `http://localhost:5173`.
 * - `--out-dir <dir>` - without `--url`, builds into this directory instead of the
 *   configured `outputPath`, which is then left as it is.
 * - `--timeout <seconds>` - how long a notebook may take to run. Defaults to `600`.
 *
 * It needs Chrome, `selenium-webdriver`, which comes with Nightwatch, and the internet,
 * where Pyodide and the packages come from.
 *
 * @example
 * ```sh
 * npx postdoc notebooks /guide/notebooks/first-look.html
 * ```
 *
 * @name notebooks
 * @since 1.1.0
 */

/* global document */

import process from 'node:process';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, relative } from 'node:path';

import Logger from '../logger.js';
import Collector from '../collector.js';
import Configuration, { resolvePublicDirectory } from '../configuration.js';
import PostDocCommand from '../command.js';
import { resolvePublicPath } from '../md-plugins/public-files.js';
import { useOutputDirectory } from './build.js';
import { serveBuild } from './preview.js';
import { loadSelenium, waitUntilReady } from './screenshot.js';

const CONFIGURATION_PATTERN = /<script type="application\/json" class="notebook-configuration">([\s\S]*?)<\/script>/g;

// The notebooks with saved outputs in a page's HTML, by their place on the page.
function findSavedNotebooks(html) {
  return [...html.matchAll(CONFIGURATION_PATTERN)]
    .map(([, json], index) => {
      try {
        return { index, ...JSON.parse(json) };
      } catch {
        return null;
      }
    })
    .filter((notebook) => notebook?.outputs && !notebook.outputs.src);
}

// The pages with notebooks to run, as their paths, compiled as `postdoc check` does.
async function findPages({ changed }) {
  const collector = new Collector(true);

  await Logger.capture(() => collector.collectPages());

  const pagePaths = [];

  for (const page of collector.pages) {
    let html;

    await Logger.capture(async () => {
      try {
        html = await page.compile(collector.pages, true);
      } catch {
        // `postdoc check` reports the pages that don't compile.
      }
    });

    const notebooks = html ? findSavedNotebooks(html) : [];

    if (notebooks.some(({ outputs }) => !changed || outputs.missing || outputs.staleFrom)) {
      pagePaths.push(page.url);
    }
  }

  return pagePaths;
}

// Runs in the browser. The notebooks on the page once PostDoc has set them up, with the
// index of each on the page, or null when they aren't set up after the timeout.
function listNotebooks(timeout, done) {
  const start = Date.now();

  (function check() {
    const elements = [...document.querySelectorAll('.notebook')];

    if (elements.every((element) => element.postdocNotebook)) {
      done(elements.map((element, index) => {
        const configuration = JSON.parse(element.querySelector('.notebook-configuration')?.textContent || '{}');

        return { index, title: configuration.title ?? null, outputs: configuration.outputs ?? null };
      }));
    } else if (Date.now() - start >= timeout) {
      done(null);
    } else {
      setTimeout(check, 100);
    }
  })();
}

// Runs in the browser. Runs every cell of a notebook, and calls back with how it went.
function runNotebook(index, done) {
  document.querySelectorAll('.notebook')[index].postdocNotebook.runAll().then(done, (error) => done({ ok: false, cell: null, message: error.message }));
}

// Runs in the browser. The notebook, with the outputs of the run, in Jupyter's format.
function readNotebook(index) {
  return JSON.stringify(document.querySelectorAll('.notebook')[index].postdocNotebook.toJupyter());
}

async function runPage(driver, { address, pagePath, changed, timeout, readyTimeout, publicDirectory }) {
  await driver.get(address);
  await driver.executeAsyncScript(waitUntilReady, readyTimeout);

  const notebooks = await driver.executeAsyncScript(listNotebooks, readyTimeout);

  if (!notebooks) {
    throw new Error(`The notebooks on ${pagePath} weren't set up within ${readyTimeout / 1000} s.`);
  }

  const toRun = notebooks.filter(({ outputs }) => outputs && !outputs.src && (!changed || outputs.missing || outputs.staleFrom));

  if (!toRun.length) {
    Logger.log(`${pagePath} has no notebook with an outputs setting${changed ? ' whose outputs are out of date' : ''}.`, Logger.WarningLevel);
  }

  let failures = 0;

  for (const { index, title, outputs } of toRun) {
    const name = title ? `"${title}"` : `notebook ${index + 1}`;
    const started = Date.now();

    Logger.log(`Running ${name} on ${pagePath}…`);
    await driver.manage().setTimeouts({ script: timeout });

    let result;

    try {
      result = await driver.executeAsyncScript(runNotebook, index);
    } catch (error) {
      result = { ok: false, cell: null, message: error.name === 'ScriptTimeoutError' ? `It didn't finish within ${timeout / 1000} s.` : error.message };
    }

    const seconds = Math.round((Date.now() - started) / 1000);

    if (!result.ok) {
      const where = result.cell ? `cell ${result.cell} failed after ${seconds} s` : `it failed after ${seconds} s`;

      Logger.log(`${name} on ${pagePath}: ${where}, so its outputs weren't saved. ${result.message ?? ''}`.trim(), Logger.ErrorLevel);
      failures += 1;
      continue;
    }

    const filePath = resolvePublicPath(outputs.url, publicDirectory);
    const notebook = JSON.parse(await driver.executeScript(readNotebook, index));

    await mkdir(dirname(filePath), { recursive: true });
    await writeFile(filePath, JSON.stringify(notebook, null, 1) + '\n', 'utf8');

    const cellCount = notebook.cells.filter((cell) => cell.cell_type === 'code' && cell.metadata?.postdoc?.role !== 'setup').length;

    Logger.log(`${name} on ${pagePath}: ${cellCount} cells ran in ${seconds} s. Saved ${relative(process.cwd(), filePath)}.`, Logger.SuccessLevel);
  }

  return failures;
}

export default function createNotebooksCommand() {
  return new PostDocCommand('notebooks')
    .argument('[pages...]', 'The paths of the pages, such as /guide/first-look.html. Every page with a notebook to save, without them.')
    .option('--changed', 'Only the notebooks whose outputs are missing or older than their code.')
    .option('--url <address>', 'The address of a running site, instead of building one.')
    .option('--out-dir <dir>', 'Without --url, build into this directory instead of the configured outputPath.')
    .option('--timeout <seconds>', 'How long a notebook may take to run.', '600')
    .description('Runs the notebooks in Chrome and saves the outputs of their cells for the pages.')
    .action(async (pageArguments, options) => {
      const selenium = loadSelenium();

      if (!selenium) {
        Logger.log((typography) => `
            Running notebooks needs selenium-webdriver, which comes with Nightwatch. Install it with:
              ${typography.cyan('npm i -D nightwatch')}
          `, Logger.ErrorLevel);
        process.exitCode = 1;

        return;
      }

      const configuration = Configuration.get();
      const publicDirectory = resolvePublicDirectory(configuration);
      const pagePaths = pageArguments.length ? pageArguments : await findPages({ changed: options.changed });

      if (!pagePaths.length) {
        Logger.log(options.changed ? 'Every notebook\'s outputs are up to date.' : 'No page has a notebook with an outputs setting.', Logger.SuccessLevel);

        return;
      }

      if (!options.url) {
        useOutputDirectory(options.outDir);
      }

      const site = options.url
        ? { baseUrl: options.url.endsWith('/') ? options.url : options.url + '/', stop: async () => {} }
        : await serveBuild();

      if (!site) {
        process.exitCode = 1;

        return;
      }

      const { webdriver, chrome } = selenium;
      const browserOptions = new chrome.Options().addArguments('--headless=new', '--window-size=1280,1000');
      let driver;
      let failures = 0;

      try {
        driver = await new webdriver.Builder().forBrowser('chrome').setChromeOptions(browserOptions).build();

        for (const pagePath of pagePaths) {
          const address = new URL(pagePath.replace(/^\//, ''), site.baseUrl).href;
          const status = await fetch(address).then((response) => response.status, (error) => error.cause?.code ?? error.message);

          if (status !== 200) {
            Logger.log((typography) => `${typography.bold(pagePath)} doesn't load from ${site.baseUrl} (${status}).`, Logger.ErrorLevel);
            failures += 1;
            continue;
          }

          try {
            failures += await runPage(driver, {
              address,
              pagePath,
              changed: options.changed,
              timeout: Number(options.timeout) * 1000,
              readyTimeout: configuration.nightwatch?.pageChecks?.readyTimeout ?? 10000,
              publicDirectory
            });
          } catch (error) {
            Logger.log(error.message, Logger.ErrorLevel);
            failures += 1;
          }
        }
      } finally {
        await driver?.quit();
        await site.stop();
      }

      process.exitCode = failures ? 1 : 0;
    });
}
