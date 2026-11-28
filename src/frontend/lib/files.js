export function loadIcon(name) {
    return app.api.call('icon', name);
}

export function loadTemplate(file) {
    return fetch(file)
        .then((response) => response.text())
        .catch(() => '');
}

export function localise(string) {
    return app.strings ? app.strings.get(string) : string;
}

export function localiseGtk(string) {
    return app.strings ? app.strings.gtk(string) : string;
}
