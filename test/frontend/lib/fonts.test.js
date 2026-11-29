import { assert, suite, test } from '../../harness.js';
import { FONT_PROPERTIES, applyFontProperties, fontProperties } from '../../../src/frontend/lib/fonts.js';
import { FakeElement } from './fake-element.js';

suite('frontend/fonts');

test('a font becomes the variables the stylesheet reads', () => {
    assert.deepEqual(fontProperties(
        { families: ['Cantarell', 'Noto Sans'], size: '12pt', weight: 700, style: 'italic' },
        { families: ['Source Code Pro'], size: '10pt' }), {
        '--font-family': '"Cantarell", "Noto Sans"',
        '--font-size': '12pt',
        '--font-weight': '700',
        '--font-style': 'italic',
        '--monospace-font-family': '"Source Code Pro"',
        '--monospace-font-size': '10pt',
    });
});

test('a family\'s quotes and backslashes are escaped', () => {
    assert.equal(fontProperties({ families: ['A "B" \\C'] })['--font-family'], '"A \\"B\\" \\\\C"');
});

test('no font leaves every variable to the stylesheet', () => {
    const properties = fontProperties(null, null);
    assert.deepEqual(Object.keys(properties), FONT_PROPERTIES);
    assert.ok(Object.values(properties).every((value) => value === null));
});

test('the variables are set on the element, and removed when gone', () => {
    const element = new FakeElement();
    element.style.removeProperty = function (name) { delete this.properties[name]; };
    applyFontProperties(element, fontProperties({ families: ['Cantarell'], size: '12pt' }, null));
    assert.deepEqual(element.style.properties, { '--font-family': '"Cantarell"', '--font-size': '12pt' });
    applyFontProperties(element, fontProperties(null, null));
    assert.deepEqual(element.style.properties, {});
});
