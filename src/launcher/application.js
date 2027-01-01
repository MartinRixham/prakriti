import Gettext from 'gettext';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk?version=4.0';
import Adw from 'gi://Adw?version=1';
import System from 'system';

import { installAppActions } from './actions.js';
import { Desktop } from './desktop.js';
import { helpUri } from './help.js';
import { iconApi } from './icons.js';
import { readMetainfo } from './metainfo.js';
import { installNotificationAction } from './notifications.js';
import { gtkStrings, readCatalogue, stringApi, stringsScript } from './strings.js';
import { AppWindow, describeFile } from './window.js';
import { WindowState } from './window-state.js';

function readText(file) {
    const [, bytes] = file.load_contents(null);
    return new TextDecoder().decode(bytes);
}

// The about dialog that app.about shows takes what it can from the app's
// AppStream metainfo (see readMetainfo). `about` sets any of its properties
// as well, such as { developers: ['Ada Lovelace'] }.
export function run(id, title, width = 1000, height = 680, frontend = 'frontend', api = {}, locale = '../locale', about = {}) {
    const programDir = Gio.File.new_for_path(System.programPath).get_parent();
    const frontendDir = programDir.resolve_relative_path(frontend);
    const localeDir = programDir.resolve_relative_path(locale).get_path();

    Gettext.bindtextdomain(id, localeDir);

    GLib.set_prgname(id);

    if (title) {
        GLib.set_application_name(title);
    }

    const bridge = stringsScript(readCatalogue(id, localeDir), gtkStrings()) +
        readText(Gio.File.new_for_uri(import.meta.url).get_parent().resolve_relative_path('inject/bridge.js'));

    const app = new Adw.Application({
        application_id: id,
        flags: Gio.ApplicationFlags.CAN_OVERRIDE_APP_ID | Gio.ApplicationFlags.HANDLES_OPEN,
    });

    let main = null;

    app.connect('startup', () => {
        Gtk.Window.set_default_icon_name(id);

        let metainfo = null;
        try {
            metainfo = readMetainfo(app.application_id, programDir);
        }
        catch (e) {
            logError(e, 'Reading the metainfo');
        }

        installAppActions(app, about, metainfo, helpUri(app.application_id, programDir));

        // Clicking a notification brings the window back, as in GTK apps;
        // its buttons leave that to the page.
        installNotificationAction(app, (id, button) => {
            if (main) {
                if (button < 0) main.win.present();
                main.controller.notificationActivated(id, button);
            }
        });
    });

    // Shows the window, making it the first time.
    function present() {
        if (main) {
            main.win.present();
            return;
        }

        main = new AppWindow(app, title, width, height,
            frontendDir.get_child('index.html').get_uri(),
            { icon: iconApi(), string: stringApi(), ...api },
            new Desktop(Adw.StyleManager.get_default(), Gtk.Settings.get_default()),
            bridge,
            WindowState.forApp(app.application_id));

        main.win.connect('destroy', () => { main = null; });

        if (!title) {
            const handler = main.view.connect('notify::title', (view) => {
                if (view.title) {
                    GLib.set_application_name(view.title);
                    view.disconnect(handler);
                }
            });
        }
    }

    app.connect('activate', present);

    // Files given on the command line, or chosen for the app in another, such
    // as with Files' Open With.
    app.connect('open', (_app, files) => {
        present();
        main.controller.openFiles(files.map(describeFile));
    });

    return app.run([id, ...ARGV]);
}
