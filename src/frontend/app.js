import { BindingRoot } from './lib/datum/Datum.js';
import { Application } from './lib/application.js';
import { Window } from './lib/window.js';
import { localise as _ } from './lib/files.js';

import { AppHeader } from './app-header.js'
import { Gallery } from './gallery.js';

document.title = _("App");

new BindingRoot(
    new Application(
        new Window(
            new AppHeader(),
            new Gallery())));
