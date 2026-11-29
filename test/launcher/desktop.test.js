import { assert, suite, test } from '../harness.js';
import { Desktop, cssFont } from '../../src/launcher/desktop.js';
import { fakeGObject } from './fakes.js';

suite('launcher/desktop');

function fakeStyle(dark = false, accents = true, highContrast = false, monospace = 'Source Code Pro 10') {
    return fakeGObject({
        dark,
        monospace_font_name: monospace,
        high_contrast: highContrast,
        system_supports_accent_colors: accents,
        get_accent_color_rgba: () => ({ red: 0x35 / 255, green: 0x84 / 255, blue: 0xe4 / 255, alpha: 1 })
    });
}

const fakeSettings = (layout = 'appmenu:close', font = 'Adwaita Sans 11', dpi = 96 * 1024) =>
    fakeGObject({ gtk_decoration_layout: layout, gtk_font_name: font, gtk_xft_dpi: dpi });

test('dark follows the style manager', () => {
    const style = fakeStyle(true);
    const desktop = new Desktop(style, fakeSettings());
    assert.equal(desktop.dark(), true);
    style.dark = false;
    assert.equal(desktop.dark(), false);
});

test('dark is a boolean', () => {
    assert.equal(new Desktop(fakeStyle(undefined), fakeSettings()).dark(), false);
    assert.equal(new Desktop(fakeStyle(1), fakeSettings()).dark(), true);
});

test('accent is the system accent as hex', () => {
    assert.equal(new Desktop(fakeStyle(), fakeSettings()).accent(), '#3584e4');
});

test('accent is empty where the system has no accent colours', () => {
    const desktop = new Desktop(fakeStyle(undefined, false), fakeSettings());
    assert.equal(desktop.accent(), '');
});

test('highContrast follows the style manager, as a boolean', () => {
    const style = fakeStyle(false, true, true);
    const desktop = new Desktop(style, fakeSettings());
    assert.equal(desktop.highContrast(), true);
    style.high_contrast = undefined;
    assert.equal(desktop.highContrast(), false);
});

test('buttonLayout follows GTK\'s decoration layout', () => {
    const settings = fakeSettings('close,minimize:');
    const desktop = new Desktop(fakeStyle(), settings);
    assert.equal(desktop.buttonLayout(), 'close,minimize:');
    settings.gtk_decoration_layout = ':close';
    assert.equal(desktop.buttonLayout(), ':close');
});

test('buttonLayout is empty when GTK has none', () => {
    assert.equal(new Desktop(fakeStyle(), fakeSettings(null)).buttonLayout(), '');
});

test('onChange watches everything the style is made of', () => {
    const style = fakeStyle();
    const settings = fakeSettings();
    new Desktop(style, settings).onChange(() => { });
    assert.deepEqual(style.connected().sort(),
        ['notify::accent-color', 'notify::dark', 'notify::high-contrast', 'notify::monospace-font-name', 'notify::system-supports-accent-colors']);
    assert.deepEqual(settings.connected(), ['notify::gtk-decoration-layout', 'notify::gtk-font-name', 'notify::gtk-xft-dpi']);
});

test('onChange calls back with the desktop on each change', () => {
    const style = fakeStyle();
    const settings = fakeSettings();
    const desktop = new Desktop(style, settings);
    const seen = [];
    desktop.onChange((d) => seen.push(d));

    style.emit('notify::dark');
    style.emit('notify::accent-color');
    style.emit('notify::system-supports-accent-colors');
    settings.emit('notify::gtk-decoration-layout');

    assert.equal(seen.length, 4);
    assert.ok(seen.every((d) => d === desktop));
});

test('onChange sees the new values', () => {
    const style = fakeStyle();
    const desktop = new Desktop(style, fakeSettings());
    let dark;
    desktop.onChange((d) => { dark = d.dark(); });
    style.dark = true;
    style.emit('notify::dark');
    assert.equal(dark, true);
});

test('font is GTK\'s interface font', () => {
    assert.deepEqual(new Desktop(fakeStyle(), fakeSettings()).font(),
        { families: ['Adwaita Sans'], size: '11pt', weight: 400, style: 'normal' });
});

test('font follows GTK\'s font as it changes', () => {
    const settings = fakeSettings();
    const desktop = new Desktop(fakeStyle(), settings);
    settings.gtk_font_name = 'Cantarell Bold Italic 12';
    assert.deepEqual(desktop.font(), { families: ['Cantarell'], size: '12pt', weight: 700, style: 'italic' });
});

test('textScale is Large Text\'s scale, from GTK\'s DPI', () => {
    assert.equal(new Desktop(fakeStyle(), fakeSettings()).textScale(), 1);
    assert.equal(new Desktop(fakeStyle(), fakeSettings(undefined, undefined, 120 * 1024)).textScale(), 1.25);
    assert.equal(new Desktop(fakeStyle(), fakeSettings(undefined, undefined, -1)).textScale(), 1);
});

test('the fonts are scaled as text is', () => {
    const desktop = new Desktop(fakeStyle(), fakeSettings(undefined, undefined, 120 * 1024));
    assert.equal(desktop.font().size, '13.75pt');
    assert.equal(desktop.monospaceFont().size, '12.5pt');
});

test('monospaceFont is libadwaita\'s monospace font', () => {
    assert.deepEqual(new Desktop(fakeStyle(), fakeSettings()).monospaceFont(),
        { families: ['Source Code Pro'], size: '10pt', weight: 400, style: 'normal' });
});

test('there is no monospace font before libadwaita 1.7, nor a watch on it', () => {
    const style = fakeStyle();
    delete style.monospace_font_name;
    const desktop = new Desktop(style, fakeSettings());
    desktop.onChange(() => { });
    assert.equal(desktop.monospaceFont(), null);
    assert.ok(!style.connected().includes('notify::monospace-font-name'));
});

test('cssFont reads a list of families, and a size in pixels', () => {
    assert.deepEqual(cssFont('Cantarell,Noto Sans 20px'),
        { families: ['Cantarell', 'Noto Sans'], size: '20px', weight: 400, style: 'normal' });
});

test('cssFont gives no size for a font without one, and null for none', () => {
    assert.equal(cssFont('Cantarell').size, undefined);
    assert.equal(cssFont(''), null);
    assert.equal(cssFont(null), null);
});
