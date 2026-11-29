import { Binding } from './datum/Datum.js';
import { loadIcon, loadTemplate, localise as _ } from './files.js';
import { clamp, setLabel } from './widget.js';

export class SpinButton {

    value;

    sensitive = true;

    #min;

    #max;

    #step;

    #digits;

    #label;

    #onChanged;

    constructor(
        min = 0,
        max = 100,
        step = 1,
        onChanged = () => { },
        value = min,
        digits = 0, label = '') {
        this.#min = min;
        this.#max = max;
        this.#step = step;
        this.#digits = digits;
        this.#label = label;
        this.#onChanged = onChanged;
        this.value = this.#round(clamp(value, min, max));
    }

    async onBind(element) {
        element.innerHTML = await loadTemplate("lib/html/spin-button.html");
    }

    #round(value) {
        return Number(value.toFixed(this.#digits));
    }

    #setValue(value) {
        value = Number(value);

        if (Number.isNaN(value)) {
            return;
        }

        value = this.#round(clamp(value, this.#min, this.#max));

        if (this.value !== value) {
            this.value = value;
            this.#onChanged(value);
        }
    }

    // As gtk_spin_button_spin(): `steps` steps up, or down for fewer than 0.
    spin(steps) {
        this.#setValue(this.value + steps * this.#step);
    }

    text() {
        return this.value.toFixed(this.#digits);
    }

    entry = new Binding({
        init(element) {
            element.setAttribute('role', 'spinbutton');
            element.setAttribute('aria-valuemin', String(this.#min));
            element.setAttribute('aria-valuemax', String(this.#max));
            setLabel(element, this.#label);
        },
        update(element) {
            element.value = this.text();
            element.setAttribute('aria-valuenow', String(this.value));
            element.disabled = !this.sensitive;
        },
        events: {
            change(_, element) {
                this.#setValue(element.value.trim().replace(',', '.'));
                element.value = this.text();
            },
            keydown(event) {
                const steps = { ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[event.key];

                if (steps) {
                    event.preventDefault?.();
                    this.spin(steps);
                }
            },
        },
    });

    decrement = new Binding({
        async init(element) {
            setLabel(element, _('Decrement'));
            element.innerHTML = await loadIcon('actions/list-remove-symbolic.svg');
        },
        update(element) {
            element.disabled = !this.sensitive || this.value <= this.#min;
        },
        click() { this.spin(-1); },
    });

    increment = new Binding({
        async init(element) {
            setLabel(element, _('Increment'));
            element.innerHTML = await loadIcon('actions/list-add-symbolic.svg');
        },
        update(element) {
            element.disabled = !this.sensitive || this.value >= this.#max;
        },
        click() { this.spin(1); },
    });
}
