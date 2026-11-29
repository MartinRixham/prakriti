import { loadTemplate } from './files.js';
import { addClasses } from './widget.js';

// GtkListBox with the boxed-list style: a card of rows, such as ActionRows.
// `rows` is an array; push, splice and so on add and remove them on the page.
//
//   new ListBox(rows, classes)
export class ListBox {

    rows;

    #classes;

    constructor(rows = [], classes = []) {
        this.rows = rows;
        this.#classes = classes;
    }

    async onBind(element) {
        element.innerHTML = await loadTemplate("lib/html/list-box.html");
        addClasses(element.querySelector('.boxed-list'), this.#classes);
    }
}
