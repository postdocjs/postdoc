import assert from 'node:assert/strict';
import { monacoTheme, readTheme, toHex } from '../../client/playground/theme.js';

describe('Playground theme', function () {
  const { getComputedStyle } = globalThis;

  after(function () {
    globalThis.getComputedStyle = getComputedStyle;
  });

  test('should give the colours that a build shortened all their digits', function () {
    const names = { red: '#ff0000' };
    const read = (color) => toHex(color, (name) => names[name]);

    assert.equal(read('#ccc'), '#cccccc');
    assert.equal(read('#1aF'), '#11aaFF');
    assert.equal(read('#1234'), '#11223344');
    assert.equal(read('red'), '#ff0000');
  });

  test('should keep the colours that have all their digits', function () {
    assert.equal(toHex('#1f1f1f'), '#1f1f1f');
    assert.equal(toHex('#264f7880'), '#264f7880');
  });

  test('should give Monaco the colours of a minified stylesheet with six digits', function () {
    globalThis.getComputedStyle = () => ({
      getPropertyValue: (property) => property === '--pg-code-font' ? ' Menlo, monospace' : ' #ccc'
    });

    const theme = readTheme({});
    const { rules, colors } = monacoTheme(theme);

    assert.equal(theme.codeFont, 'Menlo, monospace');

    for (const { token, foreground } of rules.filter((rule) => rule.foreground)) {
      assert.equal(foreground, 'cccccc', token);
    }

    assert.equal(colors['editor.foreground'], '#cccccc');
    assert.equal(colors['scrollbarSlider.background'], '#cccccc40');
  });
});
