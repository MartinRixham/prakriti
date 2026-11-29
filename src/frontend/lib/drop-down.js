import { Binding, Init } from './datum/Datum.js';
import { loadIcon, loadTemplate } from './files.js';
import { setLabel } from './widget.js';

export class DropDown {

    selected;

    sensitive = true;

    #items;

    #label;

    #onSelected;

    constructor(items = [], onSelected = () => { }, selected = 0, label = '') {
        this.#items = [...items];
        this.#label = label;
        this.#onSelected = onSelected;
        this.selected = items.length ? Math.min(Math.max(selected, 0), items.length - 1) : -1;
    }

    async onBind(element) {
        element.innerHTML = await loadTemplate("lib/html/drop-down.html");
    }

    items() {
        return [...this.#items];
    }

    selectedItem() {
        return this.#items[this.selected] ?? null;
    }

    setSelected(index) {
        index = Number(index);

        if (Number.isInteger(index) && index >= 0 && index < this.#items.length && index !== this.selected) {
            this.selected = index;
            this.#onSelected(index, this.#items[index]);
        }
    }

    select = new Binding({
        init(element) {
            setLabel(element, this.#label);

            for (const [index, item] of this.#items.entries()) {
                const option = document.createElement('option');
                option.value = String(index);
                option.textContent = item;
                element.append(option);
            }
        },
        update(element) {
            element.value = String(this.selected);
            element.disabled = !this.sensitive;
        },
        events: {
            change(_, element) { this.setSelected(element.value); },
        },
    });

    arrow = new Init(async (element) => {
        element.innerHTML = await loadIcon('ui/pan-down-symbolic.svg');
    });
}
