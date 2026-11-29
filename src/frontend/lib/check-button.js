import { Binding, Text } from './datum/Datum.js';
import { loadTemplate } from './files.js';

// GtkCheckButton: a check box with a label.
//
//   new CheckButton(label, onToggled, active)
export class CheckButton {

    label;

    active;

    sensitive = true;

    #onToggled;

    constructor(label = '', onToggled = () => { }, active = false) {
        this.label = label;
        this.active = active;
        this.#onToggled = onToggled;
    }

    async onBind(element) {
        element.innerHTML = await loadTemplate("lib/html/check-button.html");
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

    check = new Binding({
        update(element) {
            element.checked = this.active;
            element.disabled = !this.sensitive;
        },
        events: {
            change(event, element) { this.setActive(element.checked); },
        },
    });

    text = new Text(function () { return this.label; });
}
