// Where the app's help is, as Yelp opens it. Installed, it is
// <prefix>/share/help/<lang>/<id>, which Yelp finds by the app's id in the
// desktop's language. Run from the source tree, it is help/C beside src/,
// which Yelp opens by its path, untranslated.
export function helpUri(id, programDir) {
    const source = programDir.resolve_relative_path('../help/C');
    if (source.get_child('index.page').query_exists(null)) {
        return `ghelp:${source.get_path()}`;
    }

    return `help:${id}`;
}
