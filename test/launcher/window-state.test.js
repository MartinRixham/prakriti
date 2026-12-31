import GLib from 'gi://GLib';

import { WindowState } from '../../src/launcher/window-state.js';

describe('launcher/window-state', () => {
    // A state file in a directory of its own, not yet made.
    function stateFile() {
        const dir = GLib.dir_make_tmp('prakriti-XXXXXX');
        return GLib.build_filenamev([dir, 'org.example.App', 'window-state.ini']);
    }

    const write = (path, text) => {
        GLib.mkdir_with_parents(GLib.path_get_dirname(path), 0o700);
        GLib.file_set_contents(path, text);
    };

    it('a saved state loads again, the directory made for it', () => {
        const path = stateFile();
        new WindowState(path).save({ width: 800, height: 600, maximized: true });
        expect(new WindowState(path).load()).toEqual({ width: 800, height: 600, maximized: true });
    });

    it('there is no state before one is saved', () => {
        expect(new WindowState(stateFile()).load()).toEqual({});
    });

    it('a size that makes no sense is not saved, but maximized is', () => {
        const path = stateFile();
        new WindowState(path).save({ width: 0, height: 600, maximized: false });
        expect(new WindowState(path).load()).toEqual({ maximized: false });
    });

    it('what is missing, the wrong type or out of range is left out when loaded', () => {
        const path = stateFile();
        write(path, '[window]\nwidth=wide\nheight=40000\nmaximized=perhaps\n');
        expect(new WindowState(path).load()).toEqual({});
        write(path, '[window]\nheight=500\n');
        expect(new WindowState(path).load()).toEqual({ height: 500 });
    });

    it('a file that is not a key file loads as no state', () => {
        const path = stateFile();
        write(path, 'not [a key file');
        expect(new WindowState(path).load()).toEqual({});
    });

    it('an app\'s state is in the user\'s state directory', () => {
        expect(WindowState.forApp('org.example.App').path).toBe(`${GLib.get_user_state_dir()}/org.example.App/window-state.ini`);
    });
});
