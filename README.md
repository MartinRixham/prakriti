# Prakriti

A WebKit container for GNOME style apps.

## Widgets

`src/frontend/lib` has GTK 4 and libadwaita widgets drawn in HTML, each a
class that Datum binds to its template in `lib/html`. Their state is public
fields; setting one (`toggle.active = true`, `label.text = 'Hi'`) updates the
page, and the `onX` callbacks hear of changes the user makes.

| Widget | GTK / libadwaita |
| --- | --- |
| `Label(text, classes, wrap, selectable)` | GtkLabel |
| `Button(title, icon, onClicked, classes)` | GtkButton |
| `ToggleButton(title, icon, onToggled, active, classes)` | GtkToggleButton |
| `CheckButton(label, onToggled, active)` | GtkCheckButton |
| `Switch(label, onToggled, active)` | GtkSwitch |
| `Entry(placeholder, onChanged, onActivate, text, password, label)` | GtkEntry |
| `SpinButton(min, max, step, onChanged, value, digits, label)` | GtkSpinButton |
| `Scale(min, max, step, onChanged, value, label)` | GtkScale |
| `ProgressBar(fraction, label)` | GtkProgressBar |
| `Spinner(spinning, size)` | AdwSpinner |
| `DropDown(items, onSelected, selected, label)` | GtkDropDown |
| `ListBox(rows, classes)`, `ActionRow(title, subtitle, suffixes, activatable, prefixes)` | GtkListBox (boxed list), AdwActionRow |
| `ToastOverlay()`, `toasts.addToast(title, buttonLabel, onButtonClicked, timeout, priority, onDismissed)` | AdwToastOverlay, AdwToast |

Every parameter has a default, so trailing ones can be left out. A
button's `title` is its label, or its tooltip when it has an icon. A
`label` on a widget that shows no text of its own (a switch, an entry) is
its accessible name. An ActionRow's `activatable` is a function to call
when the row is clicked, or a widget to activate, such as its switch.

`Window(headerBar, content)` shows `content` below the header bar. There
is no layout widget: lay a page out in HTML and CSS instead, with a class
whose fields are its widgets, each bound to an element of its template by
name:

```js
class Settings {

    heading = new Label(_('Settings'), ['title-2']);

    dark = new Switch(_('Dark mode'));

    list = new ListBox([new ActionRow(_('Dark mode'), '', [this.dark], this.dark)]);

    async onBind(element) {
        element.innerHTML = await loadTemplate('html/settings.html');
    }
}

new Window(new AppHeader(), new Settings());
```

```html
<div class="settings">
  <div data-bind="heading"></div>
  <div data-bind="list"></div>
</div>
```

Name each field apart from the bindings in its widget's own template (a
ListBox's `rows`, a Label's `label`, a Button's `button`, a Spinner's
`spinner`, ...): Datum applies those to the element the widget is bound to
as well.

The demo's page, `src/frontend/gallery.js`, does this for every widget,
laid out by `html/gallery.html` and styled by `app.css`.

`classes` takes libadwaita's style classes (`suggested-action`, `flat`,
`pill`, `title-1`, `dim-label`, ...). Icons are paths in the Adwaita
symbolic theme, such as `actions/list-add-symbolic.svg`. A ListBox's `rows`
are an array bound to the page: `push`, `splice` and the rest add and remove
rows.

### Navigation

The window stays on the app's page: a link, a file dropped on it or a new
`location` does not open in its place, as it would in a browser. Nor does a
page in an `<iframe>` load. Reloading and links within the page still work.

### Menus

A `Menu` takes its sections, each an array of `{ label, action }`, and a
`MenuButton` opens it in a GTK popover. The popover has an arrow pointing at
the button, as GtkMenuButton's has; `new Menu(sections, false)` leaves it
off, as GtkPopover's `has-arrow` does.

`openContextMenu(menu, x, y)`, in `lib/context-menu.js`, opens a `Menu` at a
point on the page instead, without an arrow:

```js
contextmenu(event) {
    event.preventDefault();
    openContextMenu(menu, event.clientX, event.clientY);
}
```

### Toasts

A `ToastOverlay` shows toasts at the bottom of the window, one at a time,
wherever the page binds it. `addToast()` makes a toast and shows it, or
queues it behind the one on show, and returns it:

```js
toasts = new ToastOverlay();

deleted() {
    this.toasts.addToast(_('Item deleted'), _('Undo'), () => this.restore());
}
```

As in libadwaita, a toast goes after `timeout` seconds (5 by default; 0
keeps it until it is dismissed), or when its close button, its own button
or `toast.dismiss()` takes it away; `toast.restart()` starts its time
over. Its time stands still while the pointer is over it or the focus is
in it. A `'high'` `priority` shows it at once, ahead of the toast on
show, which waits to come back. `onDismissed` runs however the toast goes.
The overlay is a live region, so screen readers read each toast out. The
demo's Destructive and Send buttons show toasts.

### Scrolling

Anything on the page that scrolls glows at its edge when a wheel or touchpad
takes it past its end, as a GtkScrolledWindow does. `Application` sees to it, so
there is nothing to add. `overscroll-behavior: none` leaves an element without it.

## Desktop style

The page follows the desktop's style as libadwaita apps do: light or dark,
the accent colour, the window buttons' layout, High Contrast (in Settings,
Accessibility), and the interface and monospace fonts. `Application` marks
the page's root for it: `data-theme="dark"`, `--accent-bg`, the
`high-contrast` class, and the fonts as `--font-family`, `--font-size`,
`--font-weight`, `--font-style`, `--monospace-font-family` and
`--monospace-font-size`, which `lib/style.css` uses for the page's text and
`.monospace`.

Large Text, too, enlarges the page's text alone, as it does in GTK apps.
(WebKit would zoom the whole page instead, so the launcher zooms the view
back out and sends the font sizes enlarged.) Size text in `%` or `em`, as
libadwaita's `.title-1` (181%) and `.caption` (82%) are, so that it follows
the desktop's size; size the rest in `px`.

With High Contrast, `lib/style.css` makes borders, dimmed text and focus
rings stronger and outlines entries, cards, troughs and the header bar, as
libadwaita does. An app's own CSS can do the same with `:root.high-contrast`
rules, and should use `var(--border)`, `var(--dim-opacity)` and
`var(--focus-ring)`, which follow it.

## Keyboard shortcuts

The launcher gives every app GNOME's own: Ctrl+Q runs `app.quit` and
Ctrl+W GtkWindow's `window.close`. A `MenuButton(menu, true)` is the
primary menu, which F10 opens and closes.

A page adds shortcuts of its own as GTK actions, `win.<name>`, run by any of
the accelerators given in GTK's form. They are GTK's, so they work wherever
the focus is in the window, an entry included:

```js
app.actions.add('find', ['<Control>f'], () => search.open());
app.actions.activate('app.quit');     // any action, by its full name
```

Both return a promise that rejects for a bad name or accelerator, or an
action there is none of. Adding an action again replaces it.

## Opening files

`app.files.onOpen(callback)` gives the page the files and folders that the app
is to open, as an array of `{ uri, path, name }`:

```js
app.files.onOpen((files) => files.forEach(({ path }) => open(path)));
```

They are those dropped on the window, given on the command line, or chosen for
the app elsewhere, as with Open With in Files. Any given before the page calls
it, as when they start the app, come as soon as it does. `path` is null for a
file that has none, such as one on a server that is not mounted. A page that never
calls it takes no drops.

For Files to offer the app, its `.desktop` file needs `%F` in its `Exec`, and a
`MimeType` with the types it opens (`inode/directory` for folders). That makes it a
candidate to be the default for them too, if the user has chosen none.

## Help

`app.help`, on F1, opens the app's help in Yelp, as the demo's Help item
does with `app.actions.activate('app.help')`. Write it as Mallard pages in
`help/C`, starting with `index.page`, and install them with Meson's
`gnome.yelp()` to `<prefix>/share/help/<lang>/<id>`, where Yelp finds
`help:<id>` in the desktop's language. Run from the source tree, the
launcher opens `help/C` beside `src/` by its path instead, untranslated.

The demo's help is in `help/C`. `meson test` checks it with `yelp-check`
(validate, links and orphans) when that is installed. A Flatpak app's
help is inside its sandbox, where the desktop's Yelp cannot read it.

## Notifications

`app.notifications.send(id, notification)` shows a desktop notification
through GApplication's `GNotification`, so it goes to GNOME Shell, or to the
notification portal in a Flatpak. Sending one again with the same `id`
replaces it, and `app.notifications.withdraw(id)` takes it away:

```js
app.notifications.send('printed', {
    title: _('Document Printed'),               // required
    body: _('Your document has finished printing'),
    icon: 'printer-symbolic',                   // a themed icon's name
    priority: 'normal',                         // 'low', 'normal', 'high' or 'urgent'
    buttons: [{ label: _('Print Again'), onClicked: () => print() }],
    onClicked: () => showDocument(),
});
```

Clicking the notification brings the window back, as in GTK apps, and then
runs `onClicked`; a button runs its own `onClicked` and leaves the window
as it is. Both reach the page through the app action `app.notification`,
while the app is running. Both send and withdraw return a promise that
rejects for a notification with no `id` or `title`, or a bad field.

GNOME Shell shows an app's notifications only when its `.desktop` file,
named after the app's id, is installed; mark that file with
`X-GNOME-UsesNotifications=true` to list the app in Settings, under
Notifications, as the demo's is. The demo's Print button, in its
Printing group, sends one when Notify When Done is on.

## Window state

The window opens at the size it had when it was last closed, maximized if
it was. The launcher keeps its unmaximized size and whether it is maximized
in `$XDG_STATE_HOME/<id>/window-state.ini` (`~/.local/state`, or in a
Flatpak the app's own `~/.var/app/<id>/.local/state`), so an app needs no
GSettings schema for it. The `width` and `height` given to `run()` are the
size of its first run. Quitting closes each window, as closing it does, so
quitting saves the state too.

## Confirming a close

`app.win.confirmClose(callback)` has the window ask the page before it closes,
whether by its close button, Ctrl+W, quitting or `app.win.close()`. It closes only
if the callback gives true, or a promise of it:

```js
app.win.confirmClose(async () => await askToSave() !== 'cancel');
app.win.confirmClose(null);           // closes unasked again
```

Set it only while there is something to lose, so that a page that has hung does not
otherwise keep its window open. It is not asked again while it has yet to answer.

## Alert dialogs

`app.dialogs.alert()` asks the user something in libadwaita's AdwAlertDialog, over
the window, and gives the `id` of the response they choose:

```js
const answer = await app.dialogs.alert({
    heading: _('Save Changes?'),                // required
    body: _('Changes that are not saved will be lost.'),
    responses: [                                // at least one
        { id: 'cancel', label: _('_Cancel') },
        { id: 'discard', label: _('_Discard'), appearance: 'destructive' },
        { id: 'save', label: _('_Save'), appearance: 'suggested' },
    ],
    defaultResponse: 'save',                    // what Enter chooses
    closeResponse: 'cancel',                    // what Escape does: the first, unless given
});
```

An underscore in a label comes before its mnemonic. The promise rejects for an
alert with no `heading` or `responses`, or a bad field.

## About dialog

`app.about` shows libadwaita's about dialog over the window. The page shows
it with `app.actions.activate('app.about')`, as the demo's About item does.

The dialog shows the app's icon, and what its AppStream metainfo says: name,
summary, developer, version and release notes from the newest `<release>`,
homepage, bug tracker and help links, and license. At startup the launcher
reads `<prefix>/share/metainfo/<id>.metainfo.xml`, beside the program in
`<prefix>/share/<name>`, in the desktop's language; run from the source
tree, it reads `data/<id>.metainfo.xml.in` instead, untranslated. The demo's
is `data/org.example.App.metainfo.xml.in`; Meson translates and installs it,
validates it with `appstreamcli` when that is installed, and refuses to
configure if it has no release for the project's version.

Translators credit themselves by translating the msgid `translator-credits`
in the app's catalogue, as in other GNOME apps. The last argument to `run()`
sets any of the dialog's properties besides, over what the metainfo says:

```js
run('org.example.App', undefined, undefined, undefined, undefined, undefined, undefined, {
    developers: ['Ada Lovelace https://example.org/ada'],
});
```

## Running the tests

The tests are written for [Jasmine](https://jasmine.github.io/), and run by
`minijasmine`, the runner GJS tests itself with. It is in Fedora's
`gjs-tests` package and in the GNOME SDK, at
`/usr/libexec/installed-tests/gjs/minijasmine`. Its Jasmine is version 3.6.

Run the tests through Meson, which runs them from a copy in the build
directory (as GNOME Builder does inside the Flatpak SDK):

```sh
meson setup build
meson test -C build
```

Each file is a test of its own, so `meson test` and Builder list them
separately, and one can be run by name:

```sh
meson test -C build launcher/popups
```

The output is TAP; `meson test -C build -v` shows it. A new test file must
be added to the list in `meson.build`. Without `minijasmine` the tests are
skipped, unless Meson is set up with `-Dintegration_tests=enabled`.

`minijasmine` also runs a file straight from the source tree. It exits with
0 even when tests fail, so look for `not ok` in its output. An empty
`GJS_DEBUG_TOPICS` keeps GJS's debug log out of it:

```sh
GJS_DEBUG_TOPICS= /usr/libexec/installed-tests/gjs/minijasmine test/launcher/popups.test.js -m
```

To run only some of a file's tests, change their `it` to `fit` for the time
being.

### Integration tests

`test/integration` tests the launcher's window and popups with a real
`Adw.Application`, GTK widgets, WebKit views and the injected bridge.
They need a display, so `test/integration/run.sh` runs them in a headless
mutter with a session bus of its own:

```sh
GJS_DEBUG_TOPICS= sh test/integration/run.sh \
    /usr/libexec/installed-tests/gjs/minijasmine test/integration/popup.test.js -m
```

`meson test` runs them as the `integration` suite when `minijasmine`,
`mutter` and `dbus-run-session` are installed, and skips them otherwise.
Leave them out with `meson test -C build --no-suite integration`, or run
only them with `--suite integration`. The `integration/widgets` test
renders the frontend lib's widgets in a real web view
(`fixtures/widgets.html`).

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
