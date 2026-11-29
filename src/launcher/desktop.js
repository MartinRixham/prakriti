import Pango from 'gi://Pango';

import { rgbaToHex } from "./colour.js";

// The DPI GTK's fonts are at without Large Text, in its 1024ths.
const BASE_DPI = 96 * 1024;

const STYLES = { [Pango.Style.NORMAL]: 'normal', [Pango.Style.OBLIQUE]: 'oblique', [Pango.Style.ITALIC]: 'italic' };

// A Pango font description, such as "Adwaita Sans Bold 11", as CSS can use
// it: { families, size, weight, style }, its size multiplied by `scale`.
// Null for none.
export function cssFont(name, scale = 1) {
    if (!name) return null;

    const description = Pango.FontDescription.from_string(name);
    const set = description.get_set_fields();
    const font = {};

    const family = set & Pango.FontMask.FAMILY ? description.get_family() : null;
    const families = family?.split(',').map((f) => f.trim()).filter(Boolean) ?? [];
    if (families.length) font.families = families;

    if (set & Pango.FontMask.SIZE && description.get_size() > 0) {
        const size = Math.round(description.get_size() / Pango.SCALE * scale * 100) / 100;
        font.size = `${size}${description.get_size_is_absolute() ? 'px' : 'pt'}`;
    }

    if (set & Pango.FontMask.WEIGHT) font.weight = description.get_weight();
    if (set & Pango.FontMask.STYLE) font.style = STYLES[description.get_style()] ?? 'normal';

    return font;
}

export class Desktop {

    #style;

    #settings;

    constructor(styleManager, gtkSettings) {
        this.#style = styleManager;
        this.#settings = gtkSettings;
    }

    dark() {
        return !!this.#style.dark;
    }

    accent() {
        return this.#style.system_supports_accent_colors ? rgbaToHex(this.#style.get_accent_color_rgba()) : '';
    }

    highContrast() {
        return !!this.#style.high_contrast;
    }

    // How much larger than usual text is, as Large Text sets it.
    textScale() {
        const dpi = this.#settings.gtk_xft_dpi;
        return dpi > 0 ? dpi / BASE_DPI : 1;
    }

    // The interface font, scaled as text is.
    font() {
        return cssFont(this.#settings.gtk_font_name, this.textScale());
    }

    // The monospace font, from libadwaita 1.7 on.
    monospaceFont() {
        return cssFont(this.#style.monospace_font_name, this.textScale());
    }

    buttonLayout() {
        return this.#settings.gtk_decoration_layout ?? '';
    }

    onChange(callback) {
        const changed = () => callback(this);
        this.#style.connect('notify::dark', changed);
        this.#style.connect('notify::high-contrast', changed);
        this.#style.connect('notify::accent-color', changed);
        this.#style.connect('notify::system-supports-accent-colors', changed);
        this.#settings.connect('notify::gtk-decoration-layout', changed);
        this.#settings.connect('notify::gtk-font-name', changed);
        this.#settings.connect('notify::gtk-xft-dpi', changed);
        if ('monospace_font_name' in this.#style) {
            this.#style.connect('notify::monospace-font-name', changed);
        }
    }
}
