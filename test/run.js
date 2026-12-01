// Each file's suite must also be listed in unit_suites in meson.build.
import './frontend/lib/window.test.js';
import './frontend/lib/close.test.js';
import './frontend/lib/minimize.test.js';
import './frontend/lib/maximize.test.js';
import './frontend/lib/button.test.js';
import './frontend/lib/fonts.test.js';
import './frontend/lib/toggles.test.js';
import './frontend/lib/entry.test.js';
import './frontend/lib/spin-button.test.js';
import './frontend/lib/scale.test.js';
import './frontend/lib/drop-down.test.js';
import './frontend/lib/containers.test.js';
import './frontend/lib/toast.test.js';

import './frontend/app-header.test.js';
import './frontend/gallery.test.js';
import './frontend/main-menu.test.js';

import './launcher/paths.test.js';
import './launcher/colour.test.js';
import './launcher/desktop.test.js';
import './launcher/window-controller.test.js';
import './launcher/popup-session.test.js';
import './launcher/popups.test.js';
import './launcher/bridge.test.js';
import './launcher/messaging.test.js';
import './launcher/webview.test.js';
import './launcher/icons.test.js';
import './launcher/strings.test.js';
import './launcher/metainfo.test.js';
import './launcher/window-state.test.js';
import './launcher/help.test.js';
import './launcher/notifications.test.js';

import { run } from './harness.js';

globalThis.app = {
    win: {
        closed: false,
        close() { this.closed = true; },
    },
    actions: {
        activated: [],
        activate(name) { this.activated.push(name); },
    },
    notifications: {
        sent: [],
        send(id, notification) { this.sent.push([id, notification]); },
        withdraw() { },
    },
};

await run(ARGV[0] ?? '');
