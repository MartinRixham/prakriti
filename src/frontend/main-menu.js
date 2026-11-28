import { Menu } from './lib/menu.js';
import { localise as _ } from './lib/files.js';

export function MainMenu() {

    return new Menu([
        [
            { label: _("Preferences") },
            { label: _("Keyboard Shortcuts") },
            { label: _("About App") },
        ],
        [
            {
                label: _("Quit"), action: () => {
                    debugger;
                    app.win.close();
                }
            },
        ],
    ]);
}
