import Gettext from 'gettext';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk?version=4.0';
import Adw from 'gi://Adw?version=1';

// The shortcuts every GNOME app has. window.close is GtkWindow's own action.
export const APP_ACCELS = {
    'app.quit': ['<Control>q'],
    'app.help': ['F1'],
    'window.close': ['<Control>w'],
};

// The about dialog shows `metainfo`, as parseMetainfo() reads it, and then
// `about`, the dialog's own properties (version, website, license_type,
// developers, ...). Help opens `help`, by default help:<id>.
export function installAppActions(app, about = {}, metainfo = null, help = null) {
    const quit = new Gio.SimpleAction({ name: 'quit' });
    // Closing each window, rather than app.quit(), lets them save their
    // state; the app ends with the last.
    quit.connect('activate', () => {
        for (const win of app.get_windows()) win.close();
    });
    app.add_action(quit);

    const showAbout = new Gio.SimpleAction({ name: 'about' });
    showAbout.connect('activate', () => aboutDialog(app, about, metainfo).present(app.get_active_window()));
    app.add_action(showAbout);

    const showHelp = new Gio.SimpleAction({ name: 'help' });
    showHelp.connect('activate', () => {
        const uri = help ?? `help:${app.application_id}`;
        new Gtk.UriLauncher({ uri }).launch(app.get_active_window(), null, (launcher, result) => {
            try {
                launcher.launch_finish(result);
            }
            catch (e) {
                logError(e, `Opening ${uri}`);
            }
        });
    });
    app.add_action(showHelp);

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

// SPDX's names for the licenses GTK knows.
const LICENSES = {
    'GPL-2.0-or-later': Gtk.License.GPL_2_0,
    'GPL-2.0-only': Gtk.License.GPL_2_0_ONLY,
    'GPL-3.0-or-later': Gtk.License.GPL_3_0,
    'GPL-3.0-only': Gtk.License.GPL_3_0_ONLY,
    'LGPL-2.1-or-later': Gtk.License.LGPL_2_1,
    'LGPL-2.1-only': Gtk.License.LGPL_2_1_ONLY,
    'LGPL-3.0-or-later': Gtk.License.LGPL_3_0,
    'LGPL-3.0-only': Gtk.License.LGPL_3_0_ONLY,
    'AGPL-3.0-or-later': Gtk.License.AGPL_3_0,
    'AGPL-3.0-only': Gtk.License.AGPL_3_0_ONLY,
    'MIT': Gtk.License.MIT_X11,
    'BSD-2-Clause': Gtk.License.BSD,
    'BSD-3-Clause': Gtk.License.BSD_3,
    'Apache-2.0': Gtk.License.APACHE_2_0,
    'MPL-2.0': Gtk.License.MPL_2_0,
    '0BSD': Gtk.License.ZERO_BSD,
    'Artistic-2.0': Gtk.License.ARTISTIC,
};

// The about dialog's properties for what the metainfo says.
export function aboutFromMetainfo(info) {
    const about = {};
    if (!info) return about;

    if (info.name) about.application_name = info.name;
    if (info.summary) about.comments = info.summary;
    if (info.developer) about.developer_name = info.developer;
    if (info.version) about.version = info.version;
    if (info.releaseNotes) {
        about.release_notes = info.releaseNotes;
        about.release_notes_version = info.version;
    }
    if (info.urls.homepage) about.website = info.urls.homepage;
    if (info.urls.bugtracker) about.issue_url = info.urls.bugtracker;
    if (info.urls.help) about.support_url = info.urls.help;
    if (info.license) {
        if (Object.hasOwn(LICENSES, info.license)) about.license_type = LICENSES[info.license];
        else about.license = info.license;
    }

    return about;
}

// The app's about dialog: its icon and name, the translators the app's
// catalogue credits under the msgid 'translator-credits', as GNOME apps
// do, what its metainfo says, and then whatever `about` gives.
export function aboutDialog(app, about = {}, metainfo = null) {
    const credits = Gettext.dgettext(app.application_id, 'translator-credits');

    return new Adw.AboutDialog({
        application_icon: app.application_id,
        application_name: GLib.get_application_name() ?? '',
        ...(credits === 'translator-credits' ? {} : { translator_credits: credits }),
        ...aboutFromMetainfo(metainfo),
        ...about,
    });
}
