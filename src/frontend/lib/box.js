import { loadTemplate } from './files.js';
import { addClasses } from './widget.js';

export class Box {

    children;

    #orientation;

    #spacing;

    #homogeneous;

    #halign;

    #valign;

    #classes;

    constructor(
        orientation = 'horizontal',
        spacing = 0,
        children = [],
        classes = [],
        homogeneous = false,
        halign = 'fill',
        valign = 'fill') {
        this.#orientation = orientation === 'vertical' ? 'vertical' : 'horizontal';
        this.#spacing = spacing;
        this.#homogeneous = homogeneous;
        this.#halign = halign;
        this.#valign = valign;
        this.#classes = classes;
        this.children = children;
    }

    orientation() {
        return this.#orientation;
    }

    async onBind(element) {
        element.innerHTML = await loadTemplate("lib/html/box.html");

        const box = element.querySelector('.box');
        box.classList.add(this.#orientation);
        box.classList.toggle('homogeneous', this.#homogeneous);
        box.dataset.halign = this.#halign;
        box.dataset.valign = this.#valign;
        box.style.setProperty('--spacing', `${this.#spacing}px`);
        addClasses(box, this.#classes);
    }
}
