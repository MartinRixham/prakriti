import { Desktop, cssFont } from '../../src/launcher/desktop.js';
import { fakeGObject } from './fakes.js';

describe('launcher/desktop', () => {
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

    it('dark follows the style manager', () => {
        const style = fakeStyle(true);
        const desktop = new Desktop(style, fakeSettings());
        expect(desktop.dark()).toBeTrue();
        style.dark = false;
        expect(desktop.dark()).toBeFalse();
    });

    it('dark is a boolean', () => {
        expect(new Desktop(fakeStyle(undefined), fakeSettings()).dark()).toBeFalse();
        expect(new Desktop(fakeStyle(1), fakeSettings()).dark()).toBeTrue();
    });

    it('accent is the system accent as hex', () => {
        expect(new Desktop(fakeStyle(), fakeSettings()).accent()).toBe('#3584e4');
    });

    it('accent is empty where the system has no accent colours', () => {
        const desktop = new Desktop(fakeStyle(undefined, false), fakeSettings());
        expect(desktop.accent()).toBe('');
    });

    it('highContrast follows the style manager, as a boolean', () => {
        const style = fakeStyle(false, true, true);
        const desktop = new Desktop(style, fakeSettings());
        expect(desktop.highContrast()).toBeTrue();
        style.high_contrast = undefined;
        expect(desktop.highContrast()).toBeFalse();
    });

    it('buttonLayout follows GTK\'s decoration layout', () => {
        const settings = fakeSettings('close,minimize:');
        const desktop = new Desktop(fakeStyle(), settings);
        expect(desktop.buttonLayout()).toBe('close,minimize:');
        settings.gtk_decoration_layout = ':close';
        expect(desktop.buttonLayout()).toBe(':close');
    });

    it('buttonLayout is empty when GTK has none', () => {
        expect(new Desktop(fakeStyle(), fakeSettings(null)).buttonLayout()).toBe('');
    });

    it('onChange watches everything the style is made of', () => {
        const style = fakeStyle();
        const settings = fakeSettings();
        new Desktop(style, settings).onChange(() => { });
        expect(style.connected().sort()).toEqual(['notify::accent-color', 'notify::dark', 'notify::high-contrast', 'notify::monospace-font-name', 'notify::system-supports-accent-colors']);
        expect(settings.connected()).toEqual(['notify::gtk-decoration-layout', 'notify::gtk-font-name', 'notify::gtk-xft-dpi']);
    });

    it('onChange calls back with the desktop on each change', () => {
        const style = fakeStyle();
        const settings = fakeSettings();
        const desktop = new Desktop(style, settings);
        const seen = [];
        desktop.onChange((d) => seen.push(d));

        style.emit('notify::dark');
        style.emit('notify::accent-color');
        style.emit('notify::system-supports-accent-colors');
        settings.emit('notify::gtk-decoration-layout');

        expect(seen.length).toBe(4);
        expect(seen.every((d) => d === desktop)).toBeTruthy();
    });

    it('onChange sees the new values', () => {
        const style = fakeStyle();
        const desktop = new Desktop(style, fakeSettings());
        let dark;
        desktop.onChange((d) => { dark = d.dark(); });
        style.dark = true;
        style.emit('notify::dark');
        expect(dark).toBeTrue();
    });

    it('font is GTK\'s interface font', () => {
        expect(new Desktop(fakeStyle(), fakeSettings()).font()).toEqual({ families: ['Adwaita Sans'], size: '11pt', weight: 400, style: 'normal' });
    });

    it('font follows GTK\'s font as it changes', () => {
        const settings = fakeSettings();
        const desktop = new Desktop(fakeStyle(), settings);
        settings.gtk_font_name = 'Cantarell Bold Italic 12';
        expect(desktop.font()).toEqual({ families: ['Cantarell'], size: '12pt', weight: 700, style: 'italic' });
    });

    it('textScale is Large Text\'s scale, from GTK\'s DPI', () => {
        expect(new Desktop(fakeStyle(), fakeSettings()).textScale()).toBe(1);
        expect(new Desktop(fakeStyle(), fakeSettings(undefined, undefined, 120 * 1024)).textScale()).toBe(1.25);
        expect(new Desktop(fakeStyle(), fakeSettings(undefined, undefined, -1)).textScale()).toBe(1);
    });

    it('the fonts are scaled as text is', () => {
        const desktop = new Desktop(fakeStyle(), fakeSettings(undefined, undefined, 120 * 1024));
        expect(desktop.font().size).toBe('13.75pt');
        expect(desktop.monospaceFont().size).toBe('12.5pt');
    });

    it('monospaceFont is libadwaita\'s monospace font', () => {
        expect(new Desktop(fakeStyle(), fakeSettings()).monospaceFont()).toEqual({ families: ['Source Code Pro'], size: '10pt', weight: 400, style: 'normal' });
    });

    it('there is no monospace font before libadwaita 1.7, nor a watch on it', () => {
        const style = fakeStyle();
        delete style.monospace_font_name;
        const desktop = new Desktop(style, fakeSettings());
        desktop.onChange(() => { });
        expect(desktop.monospaceFont()).toBeNull();
        expect(style.connected().includes('notify::monospace-font-name')).toBeFalsy();
    });

    it('cssFont reads a list of families, and a size in pixels', () => {
        expect(cssFont('Cantarell,Noto Sans 20px')).toEqual({ families: ['Cantarell', 'Noto Sans'], size: '20px', weight: 400, style: 'normal' });
    });

    it('cssFont gives no size for a font without one, and null for none', () => {
        expect(cssFont('Cantarell').size).toBeUndefined();
        expect(cssFont('')).toBeNull();
        expect(cssFont(null)).toBeNull();
    });
});
