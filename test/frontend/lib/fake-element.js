// Just enough of a DOM element for the widgets' bindings: attributes,
// classes, style properties, and child elements found by selector.

export class FakeElement {

    textContent = '';

    innerHTML = '';

    value = '';

    checked = false;

    disabled = false;

    attributes = {};

    style = {
        properties: {},
        setProperty(name, value) { this.properties[name] = value; },
    };

    #classes = new Set();

    #children;

    constructor(children = {}) {
        this.#children = children;
    }

    classList = {
        add: (...names) => names.forEach((name) => this.#classes.add(name)),
        remove: (...names) => names.forEach((name) => this.#classes.delete(name)),
        contains: (name) => this.#classes.has(name),
        toggle: (name, force = !this.#classes.has(name)) => {
            if (force) this.#classes.add(name);
            else this.#classes.delete(name);
            return force;
        },
    };

    classes() {
        return [...this.#classes];
    }

    setAttribute(name, value) {
        this.attributes[name] = String(value);
    }

    getAttribute(name) {
        return this.attributes[name] ?? null;
    }

    removeAttribute(name) {
        delete this.attributes[name];
    }

    querySelector(selector) {
        return this.#children[selector] ?? null;
    }
}
