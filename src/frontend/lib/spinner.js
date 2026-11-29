import { Binding } from './datum/Datum.js';
import { loadTemplate, localise as _ } from './files.js';

export class Spinner {

    spinning;

    #size;

    constructor(spinning = true, size = 16) {
        this.spinning = spinning;
        this.#size = size;
    }

    async onBind(element) {
        element.innerHTML = await loadTemplate("lib/html/spinner.html");
    }

    spinner = new Binding({
        init(element) {
            element.style.setProperty('--size', `${this.#size}px`);
            element.setAttribute('aria-label', _('Loading'));
        },
        visible() { return this.spinning; },
    });
}
