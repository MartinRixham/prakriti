import Gettext from 'gettext';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

const DOMAIN = 'gtk40';

const MO_MAGIC = 0x950412de;

// GTK's strings that the frontend lib uses, for the window controls. The page
// gets their translations up front, with the app's own strings.
export const GTK_STRINGS = ['Close', 'Minimize', 'Maximize', 'Restore'];

// Looks a string up in an installed gettext catalogue, GTK's own by
// default, so the page can use the desktop's translations of "Close" etc.
// A string the catalogue does not have comes back as it was given.
export function stringApi(gettext = Gettext) {
    return (msgid, domain = null, context = null) => {
        domain ??= DOMAIN;

        if (typeof msgid !== 'string' || msgid === '') {
            throw new Error(`Bad string: ${msgid}`);
        }

        // The domain names a file under the locale directory: keep it there.
        if (typeof domain !== 'string' || !/^[\w.+-]+$/.test(domain) || /^\.+$/.test(domain)) {
            throw new Error(`Bad domain: ${domain}`);
        }

        if (context === null) {
            return gettext.dgettext(domain, msgid);
        }

        if (typeof context !== 'string') {
            throw new Error(`Bad context: ${context}`);
        }

        return gettext.dpgettext(domain, context, msgid);
    };
}

// The translations in a compiled (.mo) catalogue, keyed as gettext keys
// them: by msgid, or by "context\u0004msgid". A plural message gives only
// its singular and first form. The catalogue is taken to be UTF-8.
export function parseMo(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

    let littleEndian;
    if (bytes.byteLength >= 20 && view.getUint32(0, true) === MO_MAGIC) littleEndian = true;
    else if (bytes.byteLength >= 20 && view.getUint32(0, false) === MO_MAGIC) littleEndian = false;
    else throw new Error('Not a .mo file');

    const count = view.getUint32(8, littleEndian);
    const originals = view.getUint32(12, littleEndian);
    const translations = view.getUint32(16, littleEndian);
    const decoder = new TextDecoder();

    const string = (table, i) => {
        const length = view.getUint32(table + i * 8, littleEndian);
        const offset = view.getUint32(table + i * 8 + 4, littleEndian);
        return decoder.decode(bytes.subarray(offset, offset + length)).split('\0')[0];
    };

    const strings = {};
    for (let i = 0; i < count; i++) {
        const msgid = string(originals, i);
        const msgstr = string(translations, i);

        // The empty msgid is the catalogue's header.
        if (msgid !== '' && msgstr !== '') strings[msgid] = msgstr;
    }

    return strings;
}

// The domain's translations in the first of the languages that has each,
// as gettext would find them in <localeDir>/<language>/LC_MESSAGES.
export function readCatalogue(domain, localeDir, languages = GLib.get_language_names()) {
    const strings = {};

    for (const language of [...languages].reverse()) {
        if (language === 'C' || language === 'POSIX') continue;

        const file = Gio.File.new_for_path(`${localeDir}/${language}/LC_MESSAGES/${domain}.mo`);
        try {
            Object.assign(strings, parseMo(file.load_contents(null)[1]));
        }
        catch (e) {
            if (!e.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.NOT_FOUND)) {
                logError(e, `Reading ${file.get_path()}`);
            }
        }
    }

    return strings;
}

// GTK's translations of the given strings, those it has.
export function gtkStrings(msgids = GTK_STRINGS, gettext = Gettext) {
    const strings = {};

    for (const msgid of msgids) {
        const msgstr = gettext.dgettext(DOMAIN, msgid);
        if (msgstr !== msgid) strings[msgid] = msgstr;
    }

    return strings;
}

// The script that hands the page its strings, ahead of the bridge.
export function stringsScript(app, gtk) {
    return `window.__appStrings=${JSON.stringify({ app, gtk })};`;
}
