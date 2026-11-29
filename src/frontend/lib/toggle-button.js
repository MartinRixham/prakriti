import { Binding } from './datum/Datum.js';
import { loadIcon, loadTemplate } from './files.js';
import { addClasses, setLabel } from './widget.js';

export class ToggleButton {

    label;

    active;

    sensitive = true;

    #icon;

    #tooltip;

    #classes;

    #onToggled;

    constructor(title = '', icon = '', onToggled = () => { }, active = false, classes = []) {
        this.label = icon ? '' : title;
        this.active = active;
        this.#icon = icon;
        this.#tooltip = icon ? title : '';
        this.#classes = classes;
        this.#onToggled = onToggled;
    }

    async onBind(element) {
        element.innerHTML = await loadTemplate("lib/html/button.html");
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

    button = new Binding({
        async init(element) {
            element.classList.add('toggle');
            addClasses(element, this.#classes);
            element.classList.add(this.#icon && !this.label ? 'image-button' : 'text-button');
            setLabel(element, this.#tooltip);

            if (this.#icon) {
                const icon = element.querySelector('.icon');
                icon.innerHTML = await loadIcon(this.#icon);
            }
        },
        update(element) {
            element.querySelector('.label').textContent = this.label;
            element.classList.toggle('checked', this.active);
            element.setAttribute('aria-pressed', String(this.active));
            element.disabled = !this.sensitive;
        },
        click() { this.activate(); },
    });
}
