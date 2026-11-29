// The integration tests, for gjs under a display: test/integration/run.sh
// runs them in a headless mutter.
// Each file's suite must also be listed in meson.build.

import Gtk from 'gi://Gtk?version=4.0';

import './popup.test.js';
import './window.test.js';

import { run } from '../harness.js';

Gtk.init();

await run(ARGV[0] ?? '');
