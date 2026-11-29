import { Binding } from './datum/Datum.js';
import { loadTemplate } from './files.js';
import { clamp, setLabel } from './widget.js';

export class Scale {

    value;

    sensitive = true;

    #min;

    #max;

    #step;

    #label;

    #onChanged;

    constructor(min = 0, max = 100, step = 1, onChanged = () => { }, value = min, label = '') {
        this.#min = min;
        this.#max = max;
        this.#step = step;
        this.#label = label;
        this.#onChanged = onChanged;
        this.value = clamp(value, min, max);
    }

    async onBind(element) {
        element.innerHTML = await loadTemplate("lib/html/scale.html");
    }

    setValue(value) {
        value = clamp(Number(value), this.#min, this.#max);

        if (!Number.isNaN(value) && this.value !== value) {
            this.value = value;
            this.#onChanged(value);
        }
    }

    fraction() {
        const range = this.#max - this.#min;
        return range ? (this.value - this.#min) / range : 0;
    }

    slider = new Binding({
        init(element) {
            element.min = String(this.#min);
            element.max = String(this.#max);
            element.step = String(this.#step);
            setLabel(element, this.#label);
        },
        update(element) {
            element.value = String(this.value);
            element.style.setProperty('--fraction', String(this.fraction()));
            element.disabled = !this.sensitive;
        },
        events: {
            input(event, element) { this.setValue(element.value); },
        },
    });
}
