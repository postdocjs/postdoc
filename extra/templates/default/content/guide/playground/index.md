---
title: Try it in your browser
---

<!-- A Node.js playground runs only in a page that the browser isolates.
postdoc.config.js has the dev server send the two headers that do it, and the host of the
built site has to send them too:
https://postdoc.dev/guide/node-playgrounds.html#postdoc-hosting
A Python notebook works without them. -->

# Try it in your browser

The examples on this page run in your browser, with nothing to install: Node.js in a WebContainer, and Python in Pyodide. Nothing is kept when you leave the page.

## A server in Node.js

Press Run. Node.js starts in the page, runs `npm start`, and the preview shows what the server sends back. Change a section in `server.js`, and Node.js restarts the server: the reload button of the preview shows the change.

::: playground
```yaml
title: A server in Node.js
files:
  package.json:
    content: |
      {
        "name": "monadology-server",
        "type": "module",
        "scripts": {
          "start": "node --watch server.js"
        }
      }
  server.js:
    content: |
      import { createServer } from 'node:http';

      // Three of the ninety sections of the Monadology.
      const sections = {
        1: 'The Monad, of which we shall here speak, is nothing but a simple substance, which enters into compounds.',
        7: 'The Monads have no windows, through which anything could come in or go out.',
        22: 'Every present state of a simple substance is naturally a consequence of its preceding state, in such a way that its present is big with its future.'
      };

      const links = Object.keys(sections).map((number) => `<a href="/${number}">§${number}</a>`).join(' · ');

      const page = (number) => `<!doctype html>
      <html lang="en">
      <title>Monadology, §${number}</title>
      <body style="font: 18px/1.6 Georgia, serif; max-width: 36em; margin: 3rem auto; padding: 0 1rem">
        <p>${sections[number]}</p>
        <p style="font: 14px/1.6 system-ui, sans-serif">${links}</p>
      </body>
      </html>`;

      createServer((request, response) => {
        const number = request.url.slice(1) || '1';

        if (!sections[number]) {
          response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          response.end(`There is no §${number} here.`);

          return;
        }

        response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        response.end(page(number));
      }).listen(3000, () => console.log('Listening on port 3000'));
commands:
  - npm start
open: server.js
```

It takes a few seconds the first time.
:::

## Python in a notebook

Press Run all, or the button of a cell. The first run loads Python, which the browser keeps for the next time.

::: notebook
```yaml
title: Counting in base two
```

Leibniz wrote out arithmetic in base two, with nothing but 0 and 1, in 1703. Every number is a sum of powers of two:

```python
for number in range(16):
    print(f'{number:>2}  {number:04b}')
```

Adding carries at 2, where base ten carries at 10:

```python
a, b = 0b1011, 0b0110
print(f'{a:b} + {b:b} = {a + b:b}')
```

Each column of the table repeats: the last digit every 2 numbers, the one before it every 4, then every 8 and every 16:

```python
for place in range(4):
    print(f'{2 ** place:>2}:', ''.join(str(number >> place & 1) for number in range(16)))
```
:::
