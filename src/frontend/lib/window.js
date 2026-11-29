import { loadTemplate } from './files.js';

export class Window {

    theme = "";

    accent = "";

    highContrast = false;

    // The desktop's fonts, as the launcher sends them; null for the
    // stylesheet's own.
    font = null;

    monospaceFont = null;

    focused = true;

    maximized = false;

    fullscreen = false;

    headerBar;

    content;

    // `content` is the widget below the header bar; setting it swaps what
    // the window shows.
    constructor(headerBar, content = null) {
        this.headerBar = headerBar;
        this.content = content;
    }

    async onBind(element) {
        element.innerHTML = await loadTemplate("lib/html/window.html");
    }

    setTheme(dark) {
        this.theme = dark ? "dark" : "light";
    }

    setWindowState(state) {
        this.focused = !!state.focused;
        this.fullscreen = !!state.fullscreen;

        if ('maximized' in state) {
            this.maximized = !!state.maximized;
        }
    }

    setButtonLayout(layout) {
        this.headerBar.setButtonLayout(layout);
    }
}
