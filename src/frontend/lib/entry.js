import { Binding } from './datum/Datum.js';
import { loadTemplate } from './files.js';
import { setLabel } from './widget.js';

export class Entry {

    text;

    placeholder;

    sensitive = true;

    #label;

    #password;

    #onChanged;

    #onActivate;

    constructor(placeholder = '', onChanged = () => { }, onActivate = () => { },
        text = '', password = false, label = '') {
        this.text = text;
        this.placeholder = placeholder;
        this.#label = label;
        this.#password = password;
        this.#onChanged = onChanged;
        this.#onActivate = onActivate;
    }

    async onBind(element) {
        element.innerHTML = await loadTemplate("lib/html/entry.html");
    }

    setText(text) {
        text = String(text);

        if (this.text !== text) {
            this.text = text;
            this.#onChanged(text);
        }
    }

    activate() {
        this.#onActivate(this.text);
    }

    entry = new Binding({
        init(element) {
            element.type = this.#password ? 'password' : 'text';
            setLabel(element, this.#label);
        },
        update(element) {
            // Only when it differs, so as not to move the caret while typing.
            if (element.value !== this.text) {
                element.value = this.text;
            }

            element.placeholder = this.placeholder;
            element.disabled = !this.sensitive;
        },
        events: {
            input(event, element) { this.setText(element.value); },
            keydown(event) {
                if (event.key === 'Enter') {
                    event.preventDefault?.();
                    this.activate();
                }
            },
        },
    });
}
