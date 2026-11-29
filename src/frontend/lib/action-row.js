import { Binding, Text } from './datum/Datum.js';
import { loadTemplate } from './files.js';
import { onControl } from './widget.js';

export class ActionRow {

    title;

    subtitle;

    prefixes;

    suffixes;

    #activatableWidget = null;

    #onActivated = null;

    constructor(
        title = '',
        subtitle = '',
        suffixes = [],
        activatable = null,
        prefixes = []) {
        this.title = title;
        this.subtitle = subtitle;
        this.prefixes = prefixes;
        this.suffixes = suffixes;

        if (typeof activatable === 'function') {
            this.#onActivated = activatable;
        }
        else {
            this.#activatableWidget = activatable;
        }
    }

    async onBind(element) {
        element.innerHTML = await loadTemplate("lib/html/action-row.html");
    }

    activatable() {
        return !!(this.#onActivated || this.#activatableWidget);
    }

    activate() {
        this.#activatableWidget?.activate();
        this.#onActivated?.();
    }

    row = new Binding({
        init(element) {
            element.classList.toggle('activatable', this.activatable());
        },
        click(event, element) {
            if (this.activatable() && !onControl(event.target, element)) {
                this.activate();
            }
        },
    });

    titleText = new Text(function() { return this.title; });

    subtitleText = new Binding({
        text() { return this.subtitle; },
        visible() { return !!this.subtitle; },
    });
}
