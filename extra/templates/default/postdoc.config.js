import {sep} from 'node:path';
import {readFileSync} from 'node:fs';

// appSettings.version is the one in package.json, so npm version changes it.
const {version} = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

export default {
  pwa: {
    enabled: false
  },

  baseDir: '.',
  contentPath: './content',
  testsPath: './test',
  outputPath: './out',

  directories: {
    layouts: './src/layouts',
    includes: './src/includes',
    vitePublic: './src/public'
  },

  apidocs: {
    tags: {},
    source: null,
    layoutName: 'apidocs.ejs',

    createUrl(filePath) {
      return filePath.split(sep).join('/').replace(/\.js$/, '.html');
    }
  },

  ignore: {
    pages: [],
    apidocs: [],
    layouts: []
  },

  logger: {
    quiet: false,
    noColors: false
  },

  nightwatch: {
    headless: true,
    browser: 'chrome',
    watch: false,
    parallel: false
  },

  // The theme's layouts read the site's name and navigation from here. Its header and
  // footer link to `headerNav`, the guide's sidebar lists `nav`, and the API reference's
  // lists `apiNav`. An item with `children` is a section that opens and closes.
  appSettings: {
    name: '${project_name}',
    version,
    // On the home page and in the footer, and at the top of llms.txt.
    description: 'A simple substance, without parts, which enters into compounds.',

    // The colours: ocean, forest, ember, dusk or graphite, in light and dark mode. The
    // header has a menu to try the others while the site runs; readers keep their own
    // choice. `themeSelector: false` leaves the menu out.
    colorTheme: 'ocean',
    themeSelector: true,

    // A link with `button: true` shows as a button. `github: 'owner/repo'` adds a link
    // to the repository to the header and the footer.
    headerNav: [
      { title: 'Guide', url: '/guide/index.html' },
      { title: 'API Reference', url: '/api_reference/index.html' },
      { title: 'About', url: '/about/index.html' },
      { title: 'Try it →', url: '/guide/playground/index.html', button: true }
    ],

    nav: [
      {
        title: 'Getting started',
        children: [
          { title: 'Introduction', url: '/guide/index.html' },
          { title: 'Installation', url: '/guide/installation/index.html' },
          { title: 'Usage', url: '/guide/usage/index.html' },
          { title: 'Try it in your browser', url: '/guide/playground/index.html' }
        ]
      },
      {
        title: 'Learn more',
        children: [
          { title: 'Concepts', url: '/guide/concepts/index.html' },
          { title: 'Changelog', url: '/changelog.html' }
        ]
      }
    ],

    apiNav: [
      {
        title: 'Reference',
        children: [
          { title: 'Implementation details', url: '/api_reference/index.html' },
          { title: 'Configuration', url: '/api_reference/configuration/index.html' },
          { title: 'API documentation', url: '/api_reference/docs/index.html' }
        ]
      }
    ]
  },

  markdown: {
    extensions: []
  },

  vite: {
    logLevel: 'silent',
    server: {
      // The playground on /guide/playground/ runs Node.js in the page, which the browser
      // allows only in a page it isolates. These two headers do it, in the dev server and
      // in `postdoc preview`. The host of the built site has to send them too. They also
      // stop pages from embedding frames of other sites that don't send them.
      headers: {
        'Cross-Origin-Opener-Policy': 'same-origin',
        'Cross-Origin-Embedder-Policy': 'credentialless'
      }
    }
  }
};
