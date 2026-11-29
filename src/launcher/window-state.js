import GLib from 'gi://GLib';

const GROUP = 'window';

// GTK's limit on a surface's size.
const MAX_SIZE = 32767;

const isSize = (value) => Number.isInteger(value) && value > 0 && value <= MAX_SIZE;

// The window's size and whether it is maximized, kept in a key file between
// runs, as GNOME apps keep them. The size is the window's unmaximized one.
export class WindowState {

    #path;

    constructor(path) {
        this.#path = path;
    }

    get path() {
        return this.#path;
    }

    // <state dir>/<id>/window-state.ini: ~/.local/state, or in a Flatpak the
    // app's own ~/.var/app/<id>/.local/state.
    static forApp(id) {
        return new WindowState(GLib.build_filenamev([GLib.get_user_state_dir(), id, 'window-state.ini']));
    }

    // { width, height, maximized }, each absent if not saved or not sensible.
    load() {
        const file = new GLib.KeyFile();
        try {
            file.load_from_file(this.#path, GLib.KeyFileFlags.NONE);
        }
        catch (e) {
            if (!e.matches(GLib.FileError, GLib.FileError.NOENT)) logError(e, `Reading ${this.#path}`);
            return {};
        }

        const state = {};
        const read = (key, get, check) => {
            try {
                const value = get.call(file, GROUP, key);
                if (check(value)) state[key] = value;
            }
            catch {
                // Missing or not of its type: left out.
            }
        };

        read('width', file.get_integer, isSize);
        read('height', file.get_integer, isSize);
        read('maximized', file.get_boolean, () => true);
        return state;
    }

    save({ width, height, maximized }) {
        const file = new GLib.KeyFile();
        if (isSize(width) && isSize(height)) {
            file.set_integer(GROUP, 'width', width);
            file.set_integer(GROUP, 'height', height);
        }
        file.set_boolean(GROUP, 'maximized', !!maximized);

        try {
            GLib.mkdir_with_parents(GLib.path_get_dirname(this.#path), 0o700);
            file.save_to_file(this.#path);
        }
        catch (e) {
            logError(e, `Saving ${this.#path}`);
        }
    }
}
