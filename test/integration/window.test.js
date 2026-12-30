// AppWindow (src/launcher/window.js) with a real Adw.Application, window and
// web view, the real injected bridge, and a fake desktop. The pages are in
// fixtures/.

import Adw from 'gi://Adw?version=1';
import Gio from 'gi://Gio';

import { installAppActions } from '../../src/launcher/actions.js';
import { stringsScript } from '../../src/launcher/strings.js';
import { AppWindow } from '../../src/launcher/window.js';
import { afterAll, assert, suite, test } from '../harness.js';
import { evaluate, fixture, loaded, popoversOf, settle, waitFor } from './helpers.js';

suite('integration/window');

const BRIDGE = (() => {
    const file = Gio.File.new_for_uri(import.meta.url).get_parent()
        .resolve_relative_path('../../src/launcher/inject/bridge.js');
    const [, bytes] = file.load_contents(null);
    return new TextDecoder().decode(bytes);
})();

const app = new Adw.Application({
    application_id: 'org.example.PrakritiTest',
    flags: Gio.ApplicationFlags.NON_UNIQUE,
});

let registered = false;

function fakeDesktop() {
    const desktop = {
        values: { dark: false, accent: '#3584e4', buttonLayout: 'appmenu:close', highContrast: false,
            font: { families: ['Adwaita Sans'], size: '11pt' }, monospaceFont: null, textScale: 1 },
        listeners: [],
        dark() { return desktop.values.dark; },
        accent() { return desktop.values.accent; },
        buttonLayout() { return desktop.values.buttonLayout; },
        highContrast() { return desktop.values.highContrast; },
        font() { return desktop.values.font; },
        monospaceFont() { return desktop.values.monospaceFont; },
        textScale() { return desktop.values.textScale; },
        onChange(fn) { desktop.listeners.push(fn); },
        change(values) {
            Object.assign(desktop.values, values);
            for (const fn of desktop.listeners) fn(desktop);
        },
    };
    return desktop;
}

let last = null;

// The app's own actions, as the launcher installs them at startup.
let actionsInstalled = false;

function installed() {
    if (!actionsInstalled) {
        installAppActions(app, { version: '1.2.3' },
            { name: 'Test', summary: 'For testing', version: '1.0', urls: { homepage: 'https://example.org' } });
        actionsInstalled = true;
    }
}

// Destroys the last test's window, and ends its web process: left to the
// garbage collector, each would hold on to its memory until the end.
function closeLast() {
    if (!last) return;
    last.view.terminate_web_process();
    last.win.destroy();
    last = null;
}

// A window on fixtures/window.html, its page loaded. `bridge` is what the
// launcher injects.
async function openWindow(title, api = {}, bridge = BRIDGE, state = null) {
    if (!registered) {
        app.register(null);
        registered = true;
    }
    closeLast();
    const desktop = fakeDesktop();
    const appWindow = new AppWindow(app, title, 400, 300, fixture('window.html'), api, desktop, bridge, state);
    last = appWindow;
    await loaded(appWindow.view);
    await waitFor(() => appWindow.win.get_mapped(), 'the window to map');
    return { win: appWindow.win, view: appWindow.view, desktop };
}

afterAll(closeLast);

test('the page calls the app\'s api through the bridge', async () => {
    const { view } = await openWindow(undefined, { add: (a, b) => a + b, later: async () => 'done' });
    assert.equal(await settle(view, 'app.api.call("add", 2, 3)'), 5);
    assert.equal(await settle(view, 'app.api.call("later")'), 'done');
});

test('an api call that fails rejects in the page with its message', async () => {
    const { view } = await openWindow(undefined, { broken: () => { throw new Error('no good'); } });
    assert.equal(await settle(view, 'app.api.call("broken").catch((error) => error.message)'), 'no good');
    assert.equal(await settle(view, 'app.api.call("missing").catch((error) => error.message)'),
        'No such api: missing');
});

test('the page has its strings as soon as it runs', async () => {
    const { view } = await openWindow(undefined, {},
        stringsScript({ New: 'Nouveau' }, { Close: 'Fermer' }) + BRIDGE);
    assert.equal(await evaluate(view, '__stringsAtStart'), 'Nouveau Fermer');
});

test('win.getState gives the window\'s state', async () => {
    const { view } = await openWindow();
    const state = await settle(view, 'app.win.getState()');
    assert.deepEqual({ ...state, focused: undefined },
        { win: 'main', fullscreen: false, maximized: false, minimized: false, focused: undefined });
});

test('win.zoom maximizes and restores the window, and the page hears of each', async () => {
    const { win, view } = await openWindow();
    await settle(view, 'app.win.zoom()');
    await waitFor(() => win.maximized, 'the window to maximize');
    await waitFor(async () => (await evaluate(view, '__states')).some((state) => state.maximized),
        'the page to hear it is maximized');

    await settle(view, 'app.win.zoom()');
    await waitFor(() => !win.maximized, 'the window to restore');
    await waitFor(async () => !(await evaluate(view, '__states')).at(-1).maximized,
        'the page to hear it is restored');
});

test('the page gets the desktop style once it asks, and again when it changes', async () => {
    const { view, desktop } = await openWindow();
    assert.equal(await evaluate(view, 'window.__appDesktopStyle'), undefined);
    await evaluate(view, 'window.webkit.messageHandlers.appDesktopStyle.postMessage(null)');
    await waitFor(() => evaluate(view, 'window.__appDesktopStyle'), 'the desktop style');
    assert.deepEqual(await evaluate(view, '__appDesktopStyle'), {
        buttonLayout: 'appmenu:close', accent: '#3584e4', highContrast: false,
        font: { families: ['Adwaita Sans'], size: '11pt' }, monospaceFont: null,
    });

    desktop.change({ accent: '', buttonLayout: 'close:', highContrast: true });
    await waitFor(async () => (await evaluate(view, '__appDesktopStyle')).buttonLayout === 'close:',
        'the new desktop style');
    assert.deepEqual(await evaluate(view, '__appDesktopStyle'), {
        buttonLayout: 'close:', accent: null, highContrast: true,
        font: { families: ['Adwaita Sans'], size: '11pt' }, monospaceFont: null,
    });
});

test('the view\'s background is opaque, and the page\'s own in each theme', async () => {
    const { view, desktop } = await openWindow();
    for (const [dark, colour] of [[false, 'rgb(250,250,251)'], [true, 'rgb(34,34,38)']]) {
        desktop.change({ dark });
        assert.equal(view.get_background_color().to_string(), colour);
    }
});

test('the page opens a popup on its view', async () => {
    const { view } = await openWindow();
    await evaluate(view, `window.webkit.messageHandlers.appPopup.postMessage({
        type: 'open', id: 'menu', page: 'popup.html', anchor: { x: 1, y: 2, width: 3, height: 4 }, data: null,
    })`);
    const popover = await waitFor(() => popoversOf(view).find((p) => p.get_mapped()), 'the popup to show');
    popover.popdown();
    await waitFor(async () => (await evaluate(view, '__popupEvents')).length === 1, 'the page to hear it closed');
    assert.deepEqual(await evaluate(view, '__popupEvents'), [{ id: 'menu', type: 'closed' }]);
});

// Closed: hidden and let go of by the application. (GTK emits destroy only on
// dispose, which the test's own references put off.)
const closed = (win) => !win.get_visible() && !app.get_windows().includes(win);

test('win.close closes the window', async () => {
    const { win, view } = await openWindow();
    await settle(view, 'app.win.close()');
    await waitFor(() => closed(win), 'the window to close');
});

test('ctrl+w closes the window', async () => {
    installed();
    const { win, view } = await openWindow();
    assert.deepEqual(app.get_accels_for_action('window.close'), ['<Control>w']);
    view.activate_action('window.close', null);
    await waitFor(() => closed(win), 'the window to close');
});

test('the app has a quit action on ctrl+q', () => {
    installed();
    assert.deepEqual(app.get_accels_for_action('app.quit'), ['<Control>q']);
    assert.ok(app.lookup_action('quit'));
});

test('the app has a help action on F1', () => {
    installed();
    assert.deepEqual(app.get_accels_for_action('app.help'), ['F1']);
    assert.ok(app.lookup_action('help'));
});

test('app.about shows the about dialog over the window, from the metainfo and about', async () => {
    installed();
    const { win, view } = await openWindow();
    await settle(view, 'app.actions.activate("app.about")');
    const dialog = await waitFor(() => win.get_visible_dialog(), 'the about dialog');
    assert.ok(dialog instanceof Adw.AboutDialog);
    assert.equal(dialog.application_icon, 'org.example.PrakritiTest');
    assert.equal(dialog.application_name, 'Test');
    assert.equal(dialog.comments, 'For testing');
    assert.equal(dialog.website, 'https://example.org');
    assert.equal(dialog.version, '1.2.3');
    dialog.close();
});

test('the page adds an action that its shortcut runs', async () => {
    const { view } = await openWindow();
    await settle(view, "app.actions.add('find', ['<Control>f'], () => window.__found = (window.__found ?? 0) + 1)");
    assert.deepEqual(app.get_accels_for_action('win.find'), ['<Control>f']);
    view.activate_action('win.find', null);
    await waitFor(() => evaluate(view, 'window.__found'), 'the page to hear the action');

    // Again, as a reloaded page would: one action still, run once.
    await settle(view, "app.actions.add('find', ['<Control>g'], () => window.__found += 10)");
    assert.deepEqual(app.get_accels_for_action('win.find'), ['<Control>g']);
    view.activate_action('win.find', null);
    await waitFor(async () => await evaluate(view, 'window.__found') === 11, 'the replaced action');
});

test('the page activates an action by its full name', async () => {
    const { win, view } = await openWindow();
    await settle(view, 'app.actions.activate("window.close")');
    await waitFor(() => closed(win), 'the window to close');
});

test('the page cannot add a bad action or shortcut, nor run one there is none of', async () => {
    const { view } = await openWindow();
    const failure = (expression) => settle(view, `${expression}.then(() => 'ok', (error) => error.message)`);
    assert.equal(await failure("app.actions.add('a.b', [], () => {})"), 'Bad action name: a.b');
    assert.equal(await failure("app.actions.add('find', ['<Nonsense>f'], () => {})"), 'Bad accelerator: <Nonsense>f');
    assert.equal(await failure("app.actions.activate('win.missing')"), 'No such action: win.missing');
});

// A state that records what is saved, having loaded `saved`.
function fakeState(saved = {}) {
    return { saved: [], load: () => saved, save(state) { this.saved.push(state); } };
}

test('a window opens at its saved size', async () => {
    const { win } = await openWindow(undefined, {}, BRIDGE, fakeState({ width: 500, height: 350 }));
    assert.deepEqual(win.get_default_size(), [500, 350]);
    await waitFor(() => win.get_width() === 500 && win.get_height() === 350, 'the saved size');
});

test('a window saved maximized opens maximized', async () => {
    const { win } = await openWindow(undefined, {}, BRIDGE, fakeState({ maximized: true }));
    await waitFor(() => win.maximized, 'the window to maximize');
});

test('a window with no saved state opens at the size it is given', async () => {
    const { win } = await openWindow(undefined, {}, BRIDGE, fakeState());
    assert.deepEqual(win.get_default_size(), [400, 300]);
    assert.ok(!win.maximized);
});

test('closing a window saves its size', async () => {
    const state = fakeState();
    const { win } = await openWindow(undefined, {}, BRIDGE, state);
    win.close();
    await waitFor(() => closed(win), 'the window to close');
    assert.deepEqual(state.saved, [{ width: 400, height: 300, maximized: false }]);
});

test('closing a maximized window saves its unmaximized size', async () => {
    const state = fakeState({ width: 450, height: 320 });
    const { win } = await openWindow(undefined, {}, BRIDGE, state);
    win.maximize();
    await waitFor(() => win.maximized && win.get_width() > 450, 'the window to maximize');
    win.close();
    await waitFor(() => closed(win), 'the window to close');
    assert.deepEqual(state.saved, [{ width: 450, height: 320, maximized: true }]);
});

test('app.quit closes the windows, so they save their state', async () => {
    installed();
    const state = fakeState();
    const { win } = await openWindow(undefined, {}, BRIDGE, state);
    app.activate_action('quit', null);
    await waitFor(() => closed(win), 'the window to close');
    assert.equal(state.saved.length, 1);
});

test('a window with a title keeps it', async () => {
    const { win } = await openWindow('Given');
    assert.equal(win.title, 'Given');
});

test('a window without a title takes the page\'s', async () => {
    const { win, view } = await openWindow(undefined);
    await waitFor(() => win.title === 'Window page', 'the page\'s title');
    await evaluate(view, 'document.title = "Changed"');
    await waitFor(() => win.title === 'Changed', 'the changed title');
});
