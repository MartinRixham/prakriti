// The integration tests, for gjs under a display: test/integration/run.sh
// runs them in a headless mutter.
// Each suite must also be listed in meson.build.
//
// Without a filter, each suite runs in a gjs process of its own, as meson
// runs them: on a bus without xdg-desktop-portal, as run.sh's is, only the
// first web view in a process is given a viewport. Later ones lay out at
// 0×0, which fails any test that measures the page.

import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk?version=4.0';
import System from 'system';

const SUITES = ['popup', 'window', 'widgets'];

const filter = ARGV[0];

if (filter === undefined) {
    Gio._promisify(Gio.Subprocess.prototype, 'wait_async');
    const self = Gio.File.new_for_uri(import.meta.url).get_path();
    let failed = false;
    for (const suite of SUITES) {
        const child = Gio.Subprocess.new(['gjs', '-m', self, `integration/${suite}: `], Gio.SubprocessFlags.NONE);
        await child.wait_async(null);
        if (!child.get_successful()) failed = true;
    }
    System.exit(failed ? 1 : 0);
}

for (const suite of SUITES) await import(`./${suite}.test.js`);

const { run } = await import('../harness.js');

Gtk.init();

await run(filter);
