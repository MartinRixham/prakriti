import { Binding } from './datum/Datum.js';
import { loadTemplate } from './files.js';
import { addClasses } from './widget.js';

export class Label {

    text;

    #classes;

    #wrap;

    #selectable;

    constructor(text = '', classes = [], wrap = false, selectable = false) {
        this.text = text;
        this.#classes = classes;
        this.#wrap = wrap;
        this.#selectable = selectable;
    }

    async onBind(element) {
        element.innerHTML = await loadTemplate("lib/html/label.html");
    }

    label = new Binding({
        init(element) {
            addClasses(element, this.#classes);
            element.classList.toggle('wrap', this.#wrap);
            element.classList.toggle('selectable', this.#selectable);
        },
        text() { return this.text; },
    });
}
