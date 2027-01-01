import GLib from 'gi://GLib';
import Gdk from 'gi://Gdk?version=4.0';
import Gio from 'gi://Gio';
import WebKit from 'gi://WebKit?version=6.0';

export const DEBUG = !!GLib.getenv('APP_DEBUG');

function eventScript(name, detail) {
    return `window.dispatchEvent(new CustomEvent(${JSON.stringify(name)},{detail:${JSON.stringify(detail ?? null)}}))`;
}

export function makeSettings() {
    return new WebKit.Settings({
        allow_file_access_from_file_urls: true,
        enable_developer_extras: DEBUG,
        enable_write_console_messages_to_stdout: DEBUG,
        enable_webgl: true,
        javascript_can_access_clipboard: true,
    });
}

// What GTK's own text menu has but for Insert Emoji, and spelling. The rest of
// WebKit's menu is a browser's: Reload, or Copy Link with Highlight, which has
// no action to name.
const {
    CUT, COPY, PASTE, DELETE, SELECT_ALL,
    SPELLING_GUESS, NO_GUESSES_FOUND, IGNORE_SPELLING, LEARN_SPELLING,
} = WebKit.ContextMenuAction;
const TEXT_ACTIONS = new Set([
    CUT, COPY, PASTE, DELETE, SELECT_ALL,
    SPELLING_GUESS, NO_GUESSES_FOUND, IGNORE_SPELLING, LEARN_SPELLING,
]);

// Leaves only the text actions, and the separators that are between them.
function keepTextActions(menu) {
    let separator = null;
    let kept = false;
    for (const item of menu.get_items()) {
        if (item.is_separator()) {
            if (kept && !separator) separator = item;
            else menu.remove(item);
        } else if (TEXT_ACTIONS.has(item.get_stock_action())) {
            kept = true;
            separator = null;
        } else {
            menu.remove(item);
        }
    }
    if (separator) menu.remove(separator);
}

// Keeps WebKit's menu only where a GTK app has one, over editable or selected
// text, and only what belongs in it. Debugging leaves it whole everywhere, for
// Inspect Element. A page's `contextmenu` listeners still run.
export function limitContextMenu(view) {
    view.connect('context-menu', (_view, menu, hit) => {
        if (DEBUG) return false;
        if (!hit.context_is_editable() && !hit.context_is_selection()) return true;
        keepTextActions(menu);
        return menu.get_n_items() === 0;
    });
}

// Whether both are the same page, whatever part of it. GFile sees past
// differences in how they are escaped, as GLib and WebKit do it differently.
export function isSamePage(uri, other) {
    const [file, otherFile] = [uri, other].map((u) => Gio.File.new_for_uri(u.replace(/[?#].*$/s, '')));
    return file.equal(otherFile);
}

// Keeps the view on the page at `uri`, which it can still reload. WebKit would
// open a file dropped on the page, or a link, in its place, as a browser does.
export function limitNavigation(view, uri) {
    view.connect('decide-policy', (_view, decision, type) => {
        if (type === WebKit.PolicyDecisionType.RESPONSE) return false;
        if (isSamePage(decision.get_navigation_action().get_request().get_uri(), uri)) return false;
        decision.ignore();
        return true;
    });
}

export function makeTransparent(view) {
    view.set_background_color(new Gdk.RGBA({ red: 0, green: 0, blue: 0, alpha: 0 }));
}

// `colour` is opaque, as CSS writes it: '#fafafb'.
export function setBackground(view, colour) {
    const rgba = new Gdk.RGBA();
    rgba.parse(colour);
    view.set_background_color(rgba);
}

export function makeContentManager(script) {
    const contentManager = new WebKit.UserContentManager();
    contentManager.add_script(new WebKit.UserScript(script,
        WebKit.UserContentInjectedFrames.TOP_FRAME,
        WebKit.UserScriptInjectionTime.START, null, null));
    return contentManager;
}

export function runScript(view, script) {
    view.evaluate_javascript(script, -1, null, null, null, null);
}

export function fireEvent(view, name, detail) {
    runScript(view, eventScript(name, detail));
}
