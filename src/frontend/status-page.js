import { Binding, Text } from './lib/datum/Datum.js';
import { loadIcon, loadTemplate } from './lib/files.js';

// AdwStatusPage: a large icon, a title and a description, centred, with an
// optional widget below them (often a pill button).
//
//   new StatusPage(title, description, icon, child, loadIcon)
export class StatusPage {

    title;

    description;

    child;

    #icon;

    constructor(title = '', description = '', icon = '', child = null, loadIcon) {
        this.title = title;
        this.description = description;
        this.child = child;
        this.#icon = icon;
    }

    async onBind(element) {
        element.innerHTML = await loadTemplate("html/status-page.html");
    }

    iconImage = new Binding({
        async init(element) {
            if (this.#icon) {
                element.innerHTML = await loadIcon(this.#icon);
            }
        },
        visible() { return !!this.#icon; },
    });

    titleText = new Text(function() { return this.title; });

    descriptionText = new Binding({
        text() { return this.description; },
        visible() { return !!this.description; },
    });
}
