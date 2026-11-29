export function loadIcon(name) {
    debugger;
    return app.api.call('icon', name);
}

const templates = new Map();

// The template's text, fetched once per page however many widgets use it.
export function loadTemplate(file) {
    if (!templates.has(file)) {
        templates.set(file, fetch(file)
            .then((response) => response.text())
            .catch(() => ''));
    }

    return templates.get(file);
}

export function localise(string) {
    return app.strings ? app.strings.get(string) : string;
}

export function localiseGtk(string) {
    return app.strings ? app.strings.gtk(string) : string;
}
