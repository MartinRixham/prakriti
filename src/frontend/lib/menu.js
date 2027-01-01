import { FONT_PROPERTIES } from './fonts.js';

export class Menu {

    // Whether its popover points at what opened it, as GtkPopover's has-arrow.
    arrow;

    #sections;

    constructor(sections = [], arrow = true) {
        this.#sections = sections;
        this.arrow = arrow;
    }

    page() {
        return "lib/html/menu-popup.html";
    }

    data() {
        const root = document.documentElement;
        const dark = root.dataset.theme === 'dark';
        const accent = root.style.getPropertyValue('--accent-bg').trim();
        const highContrast = root.classList.contains('high-contrast');
        const fonts = Object.fromEntries(FONT_PROPERTIES.map((name) => [name, root.style.getPropertyValue(name).trim()]));

        return {
            sections: this.#sections.map((section) =>
                section.map((item) => item.label)),
            dark,
            accent,
            highContrast,
            fonts,
        };
    }

    activate(value) {
        const [s, i] = value;
        this.#sections[s]?.[i]?.action?.();
    }
}
