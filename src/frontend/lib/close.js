import { Click } from './datum/Datum.js';
import { localiseGtk } from './files.js';

export class Close {

    #window;

    #loadIcon;

    constructor(window, loadIcon) {
        this.#window = window;
        this.#loadIcon = loadIcon;
    }

    async onBind(element) {
        element.innerHTML = await this.#loadIcon("ui/window-close-symbolic.svg");

        const label = localiseGtk("Close");
        element.title = label;
        element.setAttribute("aria-label", label);
    }

    control = new Click(() => this.#window.close())
}
