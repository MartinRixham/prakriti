import GLib from 'gi://GLib';
import Gio from 'gi://Gio';

import { helpUri } from '../../src/launcher/help.js';

describe('launcher/help', () => {
    it('run from the source tree, help is the tree\'s help/C, by its path', () => {
        const src = Gio.File.new_for_uri(import.meta.url).get_parent().resolve_relative_path('../../src');
        const helpDir = src.resolve_relative_path('../help/C').get_path();
        expect(helpUri('org.example.App', src)).toBe(`ghelp:${helpDir}`);
    });

    it('installed, help is found by the app\'s id', () => {
        const programDir = Gio.File.new_for_path(GLib.dir_make_tmp('prakriti-XXXXXX')).get_child('app');
        expect(helpUri('org.example.App', programDir)).toBe('help:org.example.App');
    });
});
