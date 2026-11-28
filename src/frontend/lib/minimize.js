import { Click } from './datum/Datum.js';
import { localiseGtk } from './files.js';

export class Minimize {

    #window;

    #loadIcon;

    constructor(window, loadIcon) {
        this.#window = window;
        this.#loadIcon = loadIcon;
    }

    async onBind(element) {
        element.innerHTML = await this.#loadIcon("ui/window-minimize-symbolic.svg");

        const label = localiseGtk("Minimize");
        element.title = label;
        element.setAttribute("aria-label", label);
    }

    control = new Click(() => this.#window.minimize())
}
