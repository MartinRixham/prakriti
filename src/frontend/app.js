import { BindingRoot } from './lib/datum/Datum.js';
import { Application } from './lib/application.js';
import { Window } from './lib/window.js';
import { Button } from './lib/button.js';
import { StatusPage } from './status-page.js';
import { localise as _ } from './lib/files.js';

import { AppHeader } from './app-header.js'

document.title = _("App");

new BindingRoot(
    new Application(
        new Window(
            new AppHeader(),
            new StatusPage(
                _("App"),
                _("Nothing here yet. Edit src/frontend/index.html to build your interface."),
                "mimetypes/text-x-generic-symbolic.svg",
                new Button(_("Get Started"), "", () => { }, ["pill", "suggested-action"])))));
