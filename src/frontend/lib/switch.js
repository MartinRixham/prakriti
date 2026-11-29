import { Binding } from './datum/Datum.js';
import { loadTemplate } from './files.js';
import { setLabel } from './widget.js';

// GtkSwitch.
//
//   new Switch(label, onToggled, active)
//
// `label` is its accessible name, as a switch shows no text of its own.
export class Switch {

    active;

    sensitive = true;

    #label;

    #onToggled;

    constructor(label = '', onToggled = () => { }, active = false) {
        this.active = active;
        this.#label = label;
        this.#onToggled = onToggled;
    }

    async onBind(element) {
        element.innerHTML = await loadTemplate("lib/html/switch.html");
    }

    setActive(active) {
        if (this.active !== !!active) {
            this.active = !!active;
            this.#onToggled(this.active);
        }
    }

    activate() {
        if (this.sensitive) {
            this.setActive(!this.active);
        }
    }

    control = new Binding({
        init(element) { setLabel(element, this.#label); },
        update(element) {
            element.classList.toggle('checked', this.active);
            element.setAttribute('aria-checked', String(this.active));
            element.disabled = !this.sensitive;
        },
        click() { this.activate(); },
    });
}
