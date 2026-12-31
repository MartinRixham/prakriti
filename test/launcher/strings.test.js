import GLib from 'gi://GLib';

import { GTK_STRINGS, gtkStrings, parseMo, readCatalogue, stringApi } from '../../src/launcher/strings.js';

describe('launcher/strings', () => {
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

    it('string looks the message up in the GTK catalogue by default', () => {
        const gettext = fakeGettext();
        expect(stringApi(gettext)('Close')).toBe('gtk40:Close');
        expect(gettext.calls).toEqual([['dgettext', 'gtk40', 'Close']]);
    });

    it('string takes a null domain as the GTK catalogue', () => {
        const gettext = fakeGettext();
        expect(stringApi(gettext)('Close', null, 'window')).toBe('gtk40:window:Close');
    });

    it('string takes another domain', () => {
        const gettext = fakeGettext();
        expect(stringApi(gettext)('Close', 'libadwaita')).toBe('libadwaita:Close');
    });

    it('string takes a context', () => {
        const gettext = fakeGettext();
        expect(stringApi(gettext)('Close', 'gtk40', 'window')).toBe('gtk40:window:Close');
        expect(gettext.calls).toEqual([['dpgettext', 'gtk40', 'window', 'Close']]);
    });

    it('string refuses a message that is not a non-empty string', () => {
        const string = stringApi(fakeGettext());
        expect(() => string(undefined)).toThrowError(/Bad string/);
        expect(() => string('')).toThrowError(/Bad string/);
        expect(() => string(3)).toThrowError(/Bad string/);
    });

    it('string refuses a domain that could leave the locale directory', () => {
        const string = stringApi(fakeGettext());
        expect(() => string('Close', '../../tmp/x')).toThrowError(/Bad domain/);
        expect(() => string('Close', '..')).toThrowError(/Bad domain/);
        expect(() => string('Close', '')).toThrowError(/Bad domain/);
        expect(() => string('Close', 7)).toThrowError(/Bad domain/);
    });

    it('string refuses a context that is not a string', () => {
        const string = stringApi(fakeGettext());
        expect(() => string('Close', 'gtk40', 7)).toThrowError(/Bad context/);
    });

    it('string gives a message back untranslated from the real gettext', () => {
        expect(stringApi()('prakriti: no such message', 'prakriti-no-such-domain')).toBe('prakriti: no such message');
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

    it('parseMo reads the translations, without the header', () => {
        expect(parseMo(makeMo({ New: 'Neu', Quit: 'Beenden' }))).toEqual({ New: 'Neu', Quit: 'Beenden' });
    });

    it('parseMo reads a big-endian catalogue', () => {
        expect(parseMo(makeMo({ New: 'Neu' }, false))).toEqual({ New: 'Neu' });
    });

    it('parseMo reads UTF-8', () => {
        expect(parseMo(makeMo({ 'Main Menu': 'Hauptmenü' }))).toEqual({ 'Main Menu': 'Hauptmenü' });
    });

    it('parseMo keys a message with a context as gettext does', () => {
        expect(parseMo(makeMo({ 'menu\u0004Open': 'Öffnen' }))).toEqual({ 'menu\u0004Open': 'Öffnen' });
    });

    it('parseMo gives a plural message its singular and first form', () => {
        expect(parseMo(makeMo({ 'File\0Files': 'Datei\0Dateien' }))).toEqual({ File: 'Datei' });
    });

    it('parseMo refuses what is not a catalogue', () => {
        expect(() => parseMo(new TextEncoder().encode('not a catalogue at all'))).toThrowError(/Not a \.mo file/);
        expect(() => parseMo(new Uint8Array(0))).toThrowError(/Not a \.mo file/);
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

    it('readCatalogue takes each string from the first language that has it', () => {
        expect(readCatalogue('org.example.Test', localeDir, ['fr_FR.UTF-8', 'fr_FR', 'fr', 'de', 'C'])).toEqual({ New: 'Nouveau (France)', Quit: 'Quitter', Open: 'Öffnen' });
    });

    it('readCatalogue gives nothing for C, or a language with no catalogue', () => {
        expect(readCatalogue('org.example.Test', localeDir, ['es', 'C'])).toEqual({});
        expect(readCatalogue('org.example.None', localeDir, ['fr'])).toEqual({});
    });

    it('gtkStrings gives GTK\'s translations of the lib\'s strings, those it has', () => {
        const gettext = { dgettext: (domain, msgid) => (domain === 'gtk40' && msgid === 'Close' ? 'Fermer' : msgid) };
        expect(gtkStrings(GTK_STRINGS, gettext)).toEqual({ Close: 'Fermer' });
    });
});
