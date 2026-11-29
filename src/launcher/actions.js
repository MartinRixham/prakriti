import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk?version=4.0';

// The shortcuts every GNOME app has. window.close is GtkWindow's own action.
export const APP_ACCELS = {
    'app.quit': ['<Control>q'],
    'window.close': ['<Control>w'],
};

export function installAppActions(app) {
    const quit = new Gio.SimpleAction({ name: 'quit' });
    quit.connect('activate', () => app.quit());
    app.add_action(quit);

    for (const [action, accels] of Object.entries(APP_ACCELS)) {
        app.set_accels_for_action(action, accels);
    }
}

// Adds win.<name> to the window, run by any of `accels` (in GTK's form,
// such as '<Control>f' or 'F10'). Adding it again replaces it, as a
// reloaded page does.
export function addWindowAction(app, win, name, accels, activated) {
    if (!Gio.action_name_is_valid(name) || name.includes('.')) {
        throw new Error(`Bad action name: ${name}`);
    }

    for (const accel of accels) {
        const [ok] = Gtk.accelerator_parse(accel);
        if (!ok) throw new Error(`Bad accelerator: ${accel}`);
    }

    win.remove_action(name);
    const action = new Gio.SimpleAction({ name });
    action.connect('activate', () => activated());
    win.add_action(action);
    app.set_accels_for_action(`win.${name}`, accels);
}
