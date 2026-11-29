import { Binding } from './datum/Datum.js';
import { loadIcon, loadTemplate } from './files.js';
import { addClasses, setLabel } from './widget.js';

// GtkButton, with a label or an icon.
//
//   new Button(title, icon, onClicked, classes, loadIcon)
//
// Without an icon, `title` is the button's label; with one, it is the icon
// button's tooltip. `classes` are GTK's style classes: flat,
// suggested-action, destructive-action, pill, circular.
export class Button {

    label;

    sensitive = true;

    #icon;

    #tooltip;

    #classes;

    #onClicked;

    constructor(
        title = '',
        icon = '',
        onClicked = () => { },
        classes = []) {
        this.label = icon ? '' : title;
        this.#icon = icon;
        this.#tooltip = icon ? title : '';
        this.#classes = classes;
        this.#onClicked = onClicked;
    }

    async onBind(element) {
        element.innerHTML = await loadTemplate("lib/html/button.html");
    }

    // As gtk_widget_activate(): the same as a click.
    activate() {
        if (this.sensitive) {
            this.#onClicked();
        }
    }

    button = new Binding({
        async init(element) {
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
            element.disabled = !this.sensitive;
        },
        click() { this.activate(); },
    });
}
