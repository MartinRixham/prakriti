import { FONT_PROPERTIES, applyFontProperties, fontProperties } from '../../../src/frontend/lib/fonts.js';
import { FakeElement } from './fake-element.js';

describe('frontend/lib/fonts', () => {
    it('a font becomes the variables the stylesheet reads', () => {
        expect(fontProperties(
            { families: ['Cantarell', 'Noto Sans'], size: '12pt', weight: 700, style: 'italic' },
            { families: ['Source Code Pro'], size: '10pt' })).toEqual({
            '--font-family': '"Cantarell", "Noto Sans"',
            '--font-size': '12pt',
            '--font-weight': '700',
            '--font-style': 'italic',
            '--monospace-font-family': '"Source Code Pro"',
            '--monospace-font-size': '10pt',
        });
    });

    it('a family\'s quotes and backslashes are escaped', () => {
        expect(fontProperties({ families: ['A "B" \\C'] })['--font-family']).toBe('"A \\"B\\" \\\\C"');
    });

    it('no font leaves every variable to the stylesheet', () => {
        const properties = fontProperties(null, null);
        expect(Object.keys(properties)).toEqual(FONT_PROPERTIES);
        expect(Object.values(properties).every((value) => value === null)).toBeTruthy();
    });

    it('the variables are set on the element, and removed when gone', () => {
        const element = new FakeElement();
        element.style.removeProperty = function (name) { delete this.properties[name]; };
        applyFontProperties(element, fontProperties({ families: ['Cantarell'], size: '12pt' }, null));
        expect(element.style.properties).toEqual({ '--font-family': '"Cantarell"', '--font-size': '12pt' });
        applyFontProperties(element, fontProperties(null, null));
        expect(element.style.properties).toEqual({});
    });
});
