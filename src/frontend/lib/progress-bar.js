import { Binding } from './datum/Datum.js';
import { loadTemplate } from './files.js';
import { clamp, setLabel } from './widget.js';

export class ProgressBar {

    fraction;

    #label;

    constructor(fraction = 0, label = '') {
        this.fraction = fraction;
        this.#label = label;
    }

    async onBind(element) {
        element.innerHTML = await loadTemplate("lib/html/progress-bar.html");
    }

    bar = new Binding({
        init(element) {
            element.setAttribute('aria-valuemin', '0');
            element.setAttribute('aria-valuemax', '100');
            setLabel(element, this.#label);
        },
        update(element) {
            const percent = Math.round(clamp(Number(this.fraction) || 0, 0, 1) * 1000) / 10;
            element.setAttribute('aria-valuenow', String(percent));
            element.style.setProperty('--fraction', `${percent}%`);
        },
    });
}
