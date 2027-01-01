import Gio from 'gi://Gio';
import Adw from 'gi://Adw?version=1';

Gio._promisify(Adw.AlertDialog.prototype, 'choose');

const APPEARANCES = {
    default: Adw.ResponseAppearance.DEFAULT,
    suggested: Adw.ResponseAppearance.SUGGESTED,
    destructive: Adw.ResponseAppearance.DESTRUCTIVE,
};

const isString = (value) => typeof value === 'string';

function responseSpec(response) {
    const { id, label, appearance = 'default' } = response ?? {};

    if (!isString(id) || !id) throw new Error('A response needs an id');
    if (!isString(label) || !label) throw new Error('A response needs a label');
    if (!Object.hasOwn(APPEARANCES, appearance)) throw new Error(`Bad response appearance: ${appearance}`);

    return { id, label, appearance };
}

// What the page asks to show, checked: { heading, body, responses,
// defaultResponse, closeResponse }, where the last two are responses' ids, and
// `defaultResponse` can be null.
export function alertSpec(args) {
    const { heading, body = '', responses, defaultResponse = null } = args ?? {};

    if (!isString(heading) || !heading) throw new Error('An alert needs a heading');
    if (!isString(body)) throw new Error('Bad alert body');
    if (!Array.isArray(responses) || !responses.length) throw new Error('An alert needs responses');

    const checked = responses.map(responseSpec);
    const ids = new Set(checked.map(({ id }) => id));
    const { closeResponse = checked[0].id } = args;

    if (ids.size < checked.length) throw new Error('Two responses have the same id');
    if (defaultResponse !== null && !ids.has(defaultResponse)) throw new Error(`No such response: ${defaultResponse}`);
    if (!ids.has(closeResponse)) throw new Error(`No such response: ${closeResponse}`);

    return { heading, body, responses: checked, defaultResponse, closeResponse };
}

export function buildAlert({ heading, body, responses, defaultResponse, closeResponse }) {
    const dialog = new Adw.AlertDialog({ heading, body });

    for (const { id, label, appearance } of responses) {
        dialog.add_response(id, label);
        dialog.set_response_appearance(id, APPEARANCES[appearance]);
    }

    dialog.default_response = defaultResponse;
    dialog.close_response = closeResponse;

    return dialog;
}

// Shows an alert over the window, and gives the id of the response chosen.
export function showAlert(win, spec) {
    return buildAlert(spec).choose(win, null);
}
