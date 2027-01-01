import { Binding } from './datum/Datum.js';
import { loadTemplate } from './files.js';
import { applyFontProperties, fontProperties } from './fonts.js';
import { watchOvershoot } from './overshoot.js';

export class Application {

    #defaultControlConfig = ":close"

    window;

    constructor(window) {
        this.window = window;
    }

    rootState = new Binding({
        update() {
            const root = document.documentElement;

            if (this.window.theme.length) {
                root.style.colorScheme = this.window.theme;
                root.dataset.theme = this.window.theme;
            }
            else {
                this.window.setTheme(matchMedia('(prefers-color-scheme: dark)').matches);
            }

            if (this.window.accent) {
                root.style.setProperty('--accent-bg', this.window.accent);
            }
            else {
                root.style.removeProperty('--accent-bg');
            }

            applyFontProperties(root, fontProperties(this.window.font, this.window.monospaceFont));
            root.classList.toggle('high-contrast', this.window.highContrast);
            root.classList.toggle('backdrop', !this.window.focused);
            root.classList.toggle('maximized', this.window.maximized);
            root.classList.toggle('fullscreen', this.window.fullscreen);
        },
    });

    async onBind(element) {
        element.innerHTML = await loadTemplate("lib/html/application.html")

        const theme = await app.theme.get();

        this.window.setTheme(theme.dark);
        app.theme.on((dark) => this.window.setTheme(dark));

        this.#watchDesktopStyle();
        watchOvershoot();

        app.win.onState((state) => {

            if (state.win !== app.win.id) {
                return;
            }

            this.window.setWindowState(state);
        });


        const state = await app.win.getState();

        if (state) {
            this.window.setWindowState(state);
        }
    }

    #watchDesktopStyle() {
        window.addEventListener('appdesktopstyle', () => {
            const { buttonLayout, accent, highContrast, font, monospaceFont } = window.__appDesktopStyle ?? {};
            this.window.accent = accent ?? '';
            this.window.highContrast = !!highContrast;
            this.window.font = font ?? null;
            this.window.monospaceFont = monospaceFont ?? null;
            this.window.setButtonLayout(buttonLayout ?? this.#defaultControlConfig);
        });

        this.window.setButtonLayout(this.#defaultControlConfig);
        window.webkit?.messageHandlers?.appDesktopStyle?.postMessage(null);
    }
}
