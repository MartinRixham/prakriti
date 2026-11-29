import { Menu } from './lib/menu.js';
import { localise as _ } from './lib/files.js';

export function MainMenu() {

    return new Menu([
        [
            { label: _("Preferences") },
            { label: _("Keyboard Shortcuts") },
            { label: _("Help"), action: () => app.actions.activate('app.help') },
            { label: _("About App"), action: () => app.actions.activate('app.about') },
        ],
        [
            { label: _("Quit"), action: () => app.actions.activate('app.quit') },
        ],
    ]);
}
