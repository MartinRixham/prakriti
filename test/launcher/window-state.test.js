import GLib from 'gi://GLib';

import { assert, suite, test } from '../harness.js';
import { WindowState } from '../../src/launcher/window-state.js';

suite('launcher/window-state');

// A state file in a directory of its own, not yet made.
function stateFile() {
    const dir = GLib.dir_make_tmp('prakriti-XXXXXX');
    return GLib.build_filenamev([dir, 'org.example.App', 'window-state.ini']);
}

const write = (path, text) => {
    GLib.mkdir_with_parents(GLib.path_get_dirname(path), 0o700);
    GLib.file_set_contents(path, text);
};

test('a saved state loads again, the directory made for it', () => {
    const path = stateFile();
    new WindowState(path).save({ width: 800, height: 600, maximized: true });
    assert.deepEqual(new WindowState(path).load(), { width: 800, height: 600, maximized: true });
});

test('there is no state before one is saved', () => {
    assert.deepEqual(new WindowState(stateFile()).load(), {});
});

test('a size that makes no sense is not saved, but maximized is', () => {
    const path = stateFile();
    new WindowState(path).save({ width: 0, height: 600, maximized: false });
    assert.deepEqual(new WindowState(path).load(), { maximized: false });
});

test('what is missing, the wrong type or out of range is left out when loaded', () => {
    const path = stateFile();
    write(path, '[window]\nwidth=wide\nheight=40000\nmaximized=perhaps\n');
    assert.deepEqual(new WindowState(path).load(), {});
    write(path, '[window]\nheight=500\n');
    assert.deepEqual(new WindowState(path).load(), { height: 500 });
});

test('a file that is not a key file loads as no state', () => {
    const path = stateFile();
    write(path, 'not [a key file');
    assert.deepEqual(new WindowState(path).load(), {});
});

test('an app\'s state is in the user\'s state directory', () => {
    assert.equal(WindowState.forApp('org.example.App').path,
        `${GLib.get_user_state_dir()}/org.example.App/window-state.ini`);
});
