import { Binding } from './datum/Datum.js';
import { localiseGtk } from './files.js';

export class Maximize {

    #window;

    #loadIcon;

    #isMaximized;

    constructor(window, loadIcon, isMaximized) {
        this.#window = window;
        this.#loadIcon = loadIcon
        this.#isMaximized = isMaximized;
    }

    control = new Binding({
        async update(element) {
            if (this.#isMaximized()) {
                element.innerHTML = await this.#loadIcon("ui/window-restore-symbolic.svg");
                const label = localiseGtk("Restore");
                element.title = label;
                element.setAttribute("aria-label", label);
            }
            else {
                element.innerHTML = await this.#loadIcon("ui/window-maximize-symbolic.svg");
                const label = localiseGtk("Maximize");
                element.title = label;
                element.setAttribute("aria-label", label);
            }
        },
        click() { this.#window.zoom(); }
    })
}
