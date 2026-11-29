# Prakriti

A WebKit container for GNOME style apps.

## Running the tests

The unit tests are plain GJS, with no dependencies beyond `gjs` itself.
Run them straight from the source tree:

```sh
gjs -m test/run.js
```

Pass a filter to run only the tests whose `suite: name` contains it:

```sh
gjs -m test/run.js launcher/popups
```

Or run them through Meson, which runs them from a copy in the build
directory (as GNOME Builder does inside the Flatpak runtime):

```sh
meson setup build
meson test -C build
```

The output is TAP; `meson test -C build -v` shows it.

Meson runs each suite as a test of its own, so `meson test` and Builder
list them separately. A new test file must be imported in `test/run.js`
(or `test/integration/run.js`) and its suite added to the list in
`meson.build`.

### Integration tests

`test/integration` tests the launcher's window and popups with a real
`Adw.Application`, GTK widgets, WebKit views and the injected bridge.
They need a display, so `test/integration/run.sh` runs them in a headless
mutter with a session bus of its own:

```sh
sh test/integration/run.sh gjs -m test/integration/run.js
```

As with the unit tests, a filter can follow `run.js`. `meson test` runs them
as the `integration` suite when `mutter` and `dbus-run-session` are
installed, and skips them otherwise. Leave them out with
`meson test -C build --no-suite integration`, or run only them with
`--suite integration`.

## Running the demo app

`src/main.js` is a small demo app built on the launcher, serving the page in
`src/frontend`. It needs GJS with GTK 4, libadwaita and WebKitGTK 6.0. Run
it from the source tree:

```sh
gjs -m src/main.js
```

Or install it with Meson (the `demo` option, on by default, installs the
demo alongside the library) and run the installed `app` command:

```sh
meson setup build --prefix="$HOME/.local"
meson install -C build
app
```

Configure with `-Ddemo=false` to install only the library.

## Using it in a Flatpak app

Add it to your manifest as a module before your app
(the release notes carry the exact `url` and `sha256`):

```json
{
  "name": "prakriti",
  "buildsystem": "meson",
  "config-opts": ["-Ddemo=false"],
  "sources": [
    {
      "type": "archive",
      "url": "https://github.com/OWNER/prakriti/releases/download/vX.Y.Z/prakriti-X.Y.Z.tar.xz",
      "sha256": "..."
    }
  ]
}
```

That installs:

- the launcher at `/app/share/prakriti/launcher`, which `main.js`
  can import as `file:///app/share/prakriti/launcher/application.js`;
- the frontend lib at `/app/share/prakriti/frontend/lib`. The page is served
  from your frontend directory only, so install a `lib` symlink there
  pointing at it (or copy it in).

## Localised strings

An app's strings are the gettext domain named after its id. `run()` looks for
its catalogues in `../locale` from the program (so `<prefix>/share/locale`
for one installed in `<prefix>/share/<name>`); pass `locale` to look
elsewhere. At startup the launcher reads the catalogues for the desktop's
languages and hands the page the translations before any of its scripts run,
so looking one up is synchronous. A string with no translation comes back as
given:

```js
app.strings.get('Quit');              // "Beenden", from the app's catalogue
app.strings.get('Open', 'menu');      // with a msgctxt
app.strings.gtk('Close');             // "Schließen", GTK's, for the window controls
```

In `lib/files.js`, `localise(msgid, context)` wraps `app.strings.get` (the demo
imports it as `_`, which xgettext extracts), and `localiseGtk` wraps
`app.strings.gtk`. Only the GTK strings the lib uses are handed over; for any
other string from an installed catalogue, ask the launcher:

```js
await app.api.call('string', 'Cancel');                      // GTK's, by default
await app.api.call('string', 'Close', 'libadwaita');         // another domain
await app.api.call('string', 'Close', 'gtk40', 'context');   // with a msgctxt
```

The demo's catalogues are in `po/`. Run from the source tree, it has none, and
is in English apart from GTK's strings; install it to see them
(`LANGUAGE=fr app`). To add a language, list it in `po/LINGUAS` and add its
`.po`; after changing strings, regenerate the template and update the
catalogues:

```sh
meson compile -C build org.example.App-pot org.example.App-update-po
```
