import GLib from 'gi://GLib';

import { afterAll, assert, suite, test } from '../harness.js';
import { GTK_STRINGS, gtkStrings, parseMo, readCatalogue, stringApi } from '../../src/launcher/strings.js';

suite('launcher/strings');

function fakeGettext() {
    const calls = [];
    return {
        calls,
        dgettext(domain, msgid) {
            calls.push(['dgettext', domain, msgid]);
            return `${domain}:${msgid}`;
        },
        dpgettext(domain, context, msgid) {
            calls.push(['dpgettext', domain, context, msgid]);
            return `${domain}:${context}:${msgid}`;
        },
    };
}

test('string looks the message up in the GTK catalogue by default', () => {
    const gettext = fakeGettext();
    assert.equal(stringApi(gettext)('Close'), 'gtk40:Close');
    assert.deepEqual(gettext.calls, [['dgettext', 'gtk40', 'Close']]);
});

test('string takes a null domain as the GTK catalogue', () => {
    const gettext = fakeGettext();
    assert.equal(stringApi(gettext)('Close', null, 'window'), 'gtk40:window:Close');
});

test('string takes another domain', () => {
    const gettext = fakeGettext();
    assert.equal(stringApi(gettext)('Close', 'libadwaita'), 'libadwaita:Close');
});

test('string takes a context', () => {
    const gettext = fakeGettext();
    assert.equal(stringApi(gettext)('Close', 'gtk40', 'window'), 'gtk40:window:Close');
    assert.deepEqual(gettext.calls, [['dpgettext', 'gtk40', 'window', 'Close']]);
});

test('string refuses a message that is not a non-empty string', () => {
    const string = stringApi(fakeGettext());
    assert.throws(() => string(undefined), /Bad string/);
    assert.throws(() => string(''), /Bad string/);
    assert.throws(() => string(3), /Bad string/);
});

test('string refuses a domain that could leave the locale directory', () => {
    const string = stringApi(fakeGettext());
    assert.throws(() => string('Close', '../../tmp/x'), /Bad domain/);
    assert.throws(() => string('Close', '..'), /Bad domain/);
    assert.throws(() => string('Close', ''), /Bad domain/);
    assert.throws(() => string('Close', 7), /Bad domain/);
});

test('string refuses a context that is not a string', () => {
    const string = stringApi(fakeGettext());
    assert.throws(() => string('Close', 'gtk40', 7), /Bad context/);
});

test('string gives a message back untranslated from the real gettext', () => {
    assert.equal(stringApi()('prakriti: no such message', 'prakriti-no-such-domain'),
        'prakriti: no such message');
});

// A compiled catalogue holding `messages` ({msgid: msgstr}), as msgfmt
// writes one: a header, then the msgids sorted, then their tables.
function makeMo(messages, littleEndian = true) {
    const encoder = new TextEncoder();
    const entries = [['', 'Content-Type: text/plain; charset=UTF-8\n'], ...Object.entries(messages)]
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([id, str]) => [encoder.encode(id), encoder.encode(str)]);

    const originals = 28;
    const translations = originals + entries.length * 8;
    let offset = translations + entries.length * 8;
    const layout = [];
    for (const which of [0, 1]) {
        for (const entry of entries) {
            layout.push({ bytes: entry[which], offset });
            offset += entry[which].length + 1;
        }
    }

    const bytes = new Uint8Array(offset);
    const view = new DataView(bytes.buffer);
    view.setUint32(0, 0x950412de, littleEndian);
    view.setUint32(8, entries.length, littleEndian);
    view.setUint32(12, originals, littleEndian);
    view.setUint32(16, translations, littleEndian);
    layout.forEach(({ bytes: string, offset: at }, i) => {
        view.setUint32(originals + i * 8, string.length, littleEndian);
        view.setUint32(originals + i * 8 + 4, at, littleEndian);
        bytes.set(string, at);
    });
    return bytes;
}

test('parseMo reads the translations, without the header', () => {
    assert.deepEqual(parseMo(makeMo({ New: 'Neu', Quit: 'Beenden' })), { New: 'Neu', Quit: 'Beenden' });
});

test('parseMo reads a big-endian catalogue', () => {
    assert.deepEqual(parseMo(makeMo({ New: 'Neu' }, false)), { New: 'Neu' });
});

test('parseMo reads UTF-8', () => {
    assert.deepEqual(parseMo(makeMo({ 'Main Menu': 'Hauptmenü' })), { 'Main Menu': 'Hauptmenü' });
});

test('parseMo keys a message with a context as gettext does', () => {
    assert.deepEqual(parseMo(makeMo({ 'menu\u0004Open': 'Öffnen' })), { 'menu\u0004Open': 'Öffnen' });
});

test('parseMo gives a plural message its singular and first form', () => {
    assert.deepEqual(parseMo(makeMo({ 'File\0Files': 'Datei\0Dateien' })), { File: 'Datei' });
});

test('parseMo refuses what is not a catalogue', () => {
    assert.throws(() => parseMo(new TextEncoder().encode('not a catalogue at all')), /Not a \.mo file/);
    assert.throws(() => parseMo(new Uint8Array(0)), /Not a \.mo file/);
});

const localeDir = GLib.dir_make_tmp('prakriti-locale-XXXXXX');
const written = [];
function install(language, messages) {
    const dir = `${localeDir}/${language}/LC_MESSAGES`;
    GLib.mkdir_with_parents(dir, 0o755);
    GLib.file_set_contents(`${dir}/org.example.Test.mo`, makeMo(messages));
    written.push(language);
}
install('fr_FR', { New: 'Nouveau (France)' });
install('fr', { New: 'Nouveau', Quit: 'Quitter' });
install('de', { New: 'Neu', Open: 'Öffnen' });
afterAll(() => {
    for (const language of written) {
        GLib.unlink(`${localeDir}/${language}/LC_MESSAGES/org.example.Test.mo`);
        GLib.rmdir(`${localeDir}/${language}/LC_MESSAGES`);
        GLib.rmdir(`${localeDir}/${language}`);
    }
    GLib.rmdir(localeDir);
});

test('readCatalogue takes each string from the first language that has it', () => {
    assert.deepEqual(readCatalogue('org.example.Test', localeDir, ['fr_FR.UTF-8', 'fr_FR', 'fr', 'de', 'C']),
        { New: 'Nouveau (France)', Quit: 'Quitter', Open: 'Öffnen' });
});

test('readCatalogue gives nothing for C, or a language with no catalogue', () => {
    assert.deepEqual(readCatalogue('org.example.Test', localeDir, ['es', 'C']), {});
    assert.deepEqual(readCatalogue('org.example.None', localeDir, ['fr']), {});
});

test('gtkStrings gives GTK\'s translations of the lib\'s strings, those it has', () => {
    const gettext = { dgettext: (domain, msgid) => (domain === 'gtk40' && msgid === 'Close' ? 'Fermer' : msgid) };
    assert.deepEqual(gtkStrings(GTK_STRINGS, gettext), { Close: 'Fermer' });
});
