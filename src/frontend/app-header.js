import { HeaderBar } from './lib/header-bar.js';
import { MenuButton } from './lib/menu-button.js';
import { Button } from './lib/button.js';
import { localise as _ } from './lib/files.js';

import { MainMenu } from './main-menu.js';

export function AppHeader() {

    return new HeaderBar(
        _("App"),
        [new Button(_("New"), "actions/list-add-symbolic.svg", () => { })],
        [new MenuButton(new MainMenu(), true)]
    );
}
