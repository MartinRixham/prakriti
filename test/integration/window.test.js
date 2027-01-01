// AppWindow (src/launcher/window.js) with a real Adw.Application, window and
// web view, the real injected bridge, and a fake desktop. The pages are in
// fixtures/.

import Adw from 'gi://Adw?version=1';
import Gdk from 'gi://Gdk?version=4.0';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk?version=4.0';
import WebKit from 'gi://WebKit?version=6.0';

import { installAppActions } from '../../src/launcher/actions.js';
import { stringsScript } from '../../src/launcher/strings.js';
import { AppWindow } from '../../src/launcher/window.js';
import { evaluate, fixture, loaded, popoversOf, settle, waitFor } from './helpers.js';

describe('integration/window', () => {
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

    it('the page calls the app\'s api through the bridge', async () => {
        const { view } = await openWindow(undefined, { add: (a, b) => a + b, later: async () => 'done' });
        expect(await settle(view, 'app.api.call("add", 2, 3)')).toBe(5);
        expect(await settle(view, 'app.api.call("later")')).toBe('done');
    });

    it('an api call that fails rejects in the page with its message', async () => {
        const { view } = await openWindow(undefined, { broken: () => { throw new Error('no good'); } });
        expect(await settle(view, 'app.api.call("broken").catch((error) => error.message)')).toBe('no good');
        expect(await settle(view, 'app.api.call("missing").catch((error) => error.message)')).toBe('No such api: missing');
    });

    it('the page has its strings as soon as it runs', async () => {
        const { view } = await openWindow(undefined, {},
            stringsScript({ New: 'Nouveau' }, { Close: 'Fermer' }) + BRIDGE);
        expect(await evaluate(view, '__stringsAtStart')).toBe('Nouveau Fermer');
    });

    it('has WebKit\'s context menu only over editable or selected text', async () => {
        const { view } = await openWindow();
        const { DOCUMENT, LINK, EDITABLE, SELECTION } = WebKit.HitTestResultContext;
        const suppressed = (context) => {
            const menu = new WebKit.ContextMenu();
            menu.append(WebKit.ContextMenuItem.new_from_stock_action(WebKit.ContextMenuAction.COPY));
            return view.emit('context-menu', menu, new WebKit.HitTestResult({ context }));
        };

        expect(suppressed(DOCUMENT)).toBe(true);
        expect(suppressed(DOCUMENT | LINK)).toBe(true);
        expect(suppressed(DOCUMENT | EDITABLE)).toBe(false);
        expect(suppressed(DOCUMENT | SELECTION)).toBe(false);
    });

    it('leaves only text actions in WebKit\'s context menu', async () => {
        const { view } = await openWindow();
        const { COPY, SELECT_ALL, INSERT_EMOJI, RELOAD, GO_BACK } = WebKit.ContextMenuAction;
        const hit = new WebKit.HitTestResult({ context: WebKit.HitTestResultContext.SELECTION });
        // The actions left of these, null being a separator; or none for no menu.
        const left = (...actions) => {
            const menu = new WebKit.ContextMenu();
            for (const action of actions) {
                menu.append(action === null
                    ? WebKit.ContextMenuItem.new_separator()
                    : WebKit.ContextMenuItem.new_from_stock_action(action));
            }
            if (view.emit('context-menu', menu, hit)) return 'no menu';
            return menu.get_items().map((item) => item.is_separator() ? null : item.get_stock_action());
        };

        expect(left(COPY, RELOAD, SELECT_ALL)).toEqual([COPY, SELECT_ALL]);
        expect(left(GO_BACK, null, COPY, null, RELOAD, null, SELECT_ALL, null, RELOAD))
            .toEqual([COPY, null, SELECT_ALL]);
        expect(left(COPY, null, INSERT_EMOJI)).toEqual([COPY]);
        expect(left(RELOAD, null, GO_BACK)).toBe('no menu');
    });

    it('stays on its page, which it can reload', async () => {
        const { view } = await openWindow();
        const uri = view.get_uri();

        for (const other of [fixture('popup.html'), 'about:blank']) {
            await evaluate(view, `void (window.__stayed = true, location.href = ${JSON.stringify(other)})`);
            // Long enough for it to have gone there.
            await new Promise((resolve) => setTimeout(resolve, 300));
            expect(view.get_uri()).toBe(uri);
            expect(await evaluate(view, 'window.__stayed')).toBe(true);
        }

        await evaluate(view, `void (location.hash = 'part')`);
        expect(await evaluate(view, 'location.hash')).toBe('#part');

        const reloaded = loaded(view);
        view.reload();
        await reloaded;
        expect(await evaluate(view, 'window.__stayed')).toBeUndefined();
    });

    it('the page opens a file dropped on the window, once it listens for them', async () => {
        const { win, view } = await openWindow();
        const target = () => {
            const controllers = win.observe_controllers();
            return Array.from({ length: controllers.get_n_items() }, (_, i) => controllers.get_item(i))
                .find((controller) => controller instanceof Gtk.DropTarget);
        };
        expect(target()).toBeUndefined();

        await evaluate(view, 'void (window.__files = [], app.files.onOpen((files) => __files.push(...files)))');
        await waitFor(target, 'the window to take drops');

        const list = Gdk.FileList.new_from_array([Gio.File.new_for_path('/tmp/a b.txt')]);
        target().emit('drop', list, 10, 10);
        expect(await waitFor(async () => (await evaluate(view, '__files')).at(0), 'the file'))
            .toEqual({ uri: 'file:///tmp/a%20b.txt', path: '/tmp/a b.txt', name: 'a b.txt' });
    });

    it('win.getState gives the window\'s state', async () => {
        const { view } = await openWindow();
        const state = await settle(view, 'app.win.getState()');
        expect({ ...state, focused: undefined }).toEqual({ win: 'main', fullscreen: false, maximized: false, minimized: false, focused: undefined });
    });

    it('win.zoom maximizes and restores the window, and the page hears of each', async () => {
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

    it('the page gets the desktop style once it asks, and again when it changes', async () => {
        const { view, desktop } = await openWindow();
        expect(await evaluate(view, 'window.__appDesktopStyle')).toBeUndefined();
        await evaluate(view, 'window.webkit.messageHandlers.appDesktopStyle.postMessage(null)');
        await waitFor(() => evaluate(view, 'window.__appDesktopStyle'), 'the desktop style');
        expect(await evaluate(view, '__appDesktopStyle')).toEqual({
            buttonLayout: 'appmenu:close', accent: '#3584e4', highContrast: false,
            font: { families: ['Adwaita Sans'], size: '11pt' }, monospaceFont: null,
        });

        desktop.change({ accent: '', buttonLayout: 'close:', highContrast: true });
        await waitFor(async () => (await evaluate(view, '__appDesktopStyle')).buttonLayout === 'close:',
            'the new desktop style');
        expect(await evaluate(view, '__appDesktopStyle')).toEqual({
            buttonLayout: 'close:', accent: null, highContrast: true,
            font: { families: ['Adwaita Sans'], size: '11pt' }, monospaceFont: null,
        });
    });

    it('the view\'s background is opaque, and the page\'s own in each theme', async () => {
        const { view, desktop } = await openWindow();
        for (const [dark, colour] of [[false, 'rgb(250,250,251)'], [true, 'rgb(34,34,38)']]) {
            desktop.change({ dark });
            expect(view.get_background_color().to_string()).toBe(colour);
        }
    });

    it('the page opens a popup on its view', async () => {
        const { view } = await openWindow();
        await evaluate(view, `window.webkit.messageHandlers.appPopup.postMessage({
            type: 'open', id: 'menu', page: 'popup.html', anchor: { x: 1, y: 2, width: 3, height: 4 }, data: null,
        })`);
        const popover = await waitFor(() => popoversOf(view).find((p) => p.get_mapped()), 'the popup to show');
        popover.popdown();
        await waitFor(async () => (await evaluate(view, '__popupEvents')).length === 1, 'the page to hear it closed');
        expect(await evaluate(view, '__popupEvents')).toEqual([{ id: 'menu', type: 'closed' }]);
    });

    // Closed: hidden and let go of by the application. (GTK emits destroy only on
    // dispose, which the test's own references put off.)
    const closed = (win) => !win.get_visible() && !app.get_windows().includes(win);

    it('win.close closes the window', async () => {
        const { win, view } = await openWindow();
        await settle(view, 'app.win.close()');
        await waitFor(() => closed(win), 'the window to close');
    });

    it('a window the page is to confirm the close of closes only once it agrees', async () => {
        const state = fakeState();
        const { win, view } = await openWindow(undefined, {}, BRIDGE, state);
        await evaluate(view, 'void (window.__asked = 0, window.__answer = false)');
        await settle(view, 'app.win.confirmClose(async () => { __asked++; return __answer; })');

        win.close();
        await waitFor(() => evaluate(view, '__asked === 1'), 'the page to be asked');
        await settle(view, 'app.win.close()');
        await waitFor(() => evaluate(view, '__asked === 2'), 'the page to be asked again');
        expect(closed(win)).toBe(false);
        expect(state.saved).toEqual([]);

        await evaluate(view, 'void (window.__answer = true)');
        win.close();
        await waitFor(() => closed(win), 'the window to close');
        expect(state.saved.length).toBe(1);
    });

    it('a window whose page was reloaded closes unasked', async () => {
        const { win, view } = await openWindow();
        await settle(view, 'app.win.confirmClose(() => false)');
        const done = loaded(view);
        view.reload();
        await done;
        win.close();
        await waitFor(() => closed(win), 'the window to close');
    });

    it('ctrl+w closes the window', async () => {
        installed();
        const { win, view } = await openWindow();
        expect(app.get_accels_for_action('window.close')).toEqual(['<Control>w']);
        view.activate_action('window.close', null);
        await waitFor(() => closed(win), 'the window to close');
    });

    it('the app has a quit action on ctrl+q', () => {
        installed();
        expect(app.get_accels_for_action('app.quit')).toEqual(['<Control>q']);
        expect(app.lookup_action('quit')).toBeTruthy();
    });

    it('the app has a help action on F1', () => {
        installed();
        expect(app.get_accels_for_action('app.help')).toEqual(['F1']);
        expect(app.lookup_action('help')).toBeTruthy();
    });

    it('app.dialogs.alert shows an alert over the window, and gives the response chosen', async () => {
        const { win, view } = await openWindow();
        const ask = async () => {
            await evaluate(view, `void (window.__answer = null, app.dialogs.alert({
                heading: 'Save Changes?', body: 'a <b>.txt', defaultResponse: 'save',
                responses: [
                    { id: 'cancel', label: '_Cancel' },
                    { id: 'discard', label: '_Discard', appearance: 'destructive' },
                    { id: 'save', label: '_Save', appearance: 'suggested' },
                ],
            }).then((answer) => { __answer = answer; }))`);
            return waitFor(() => win.get_visible_dialog(), 'the alert');
        };
        const answer = () => waitFor(() => evaluate(view, '__answer'), 'the answer');

        const dialog = await ask();
        expect(dialog).toBeInstanceOf(Adw.AlertDialog);
        expect([dialog.heading, dialog.body]).toEqual(['Save Changes?', 'a <b>.txt']);
        expect([dialog.default_response, dialog.close_response]).toEqual(['save', 'cancel']);
        expect(dialog.get_response_label('discard')).toBe('_Discard');
        expect(dialog.get_response_appearance('discard')).toBe(Adw.ResponseAppearance.DESTRUCTIVE);
        expect(dialog.get_response_appearance('save')).toBe(Adw.ResponseAppearance.SUGGESTED);

        // As its button would.
        dialog.emit('response::discard', 'discard');
        expect(await answer()).toBe('discard');
        dialog.force_close();
        await waitFor(() => win.get_visible_dialog() !== dialog, 'the alert to go');

        (await ask()).close();
        expect(await answer()).toBe('cancel');
    });

    it('app.about shows the about dialog over the window, from the metainfo and about', async () => {
        installed();
        const { win, view } = await openWindow();
        await settle(view, 'app.actions.activate("app.about")');
        const dialog = await waitFor(() => win.get_visible_dialog(), 'the about dialog');
        expect(dialog).toBeInstanceOf(Adw.AboutDialog);
        expect(dialog.application_icon).toBe('org.example.PrakritiTest');
        expect(dialog.application_name).toBe('Test');
        expect(dialog.comments).toBe('For testing');
        expect(dialog.website).toBe('https://example.org');
        expect(dialog.version).toBe('1.2.3');
        dialog.close();
    });

    it('the page adds an action that its shortcut runs', async () => {
        const { view } = await openWindow();
        await settle(view, "app.actions.add('find', ['<Control>f'], () => window.__found = (window.__found ?? 0) + 1)");
        expect(app.get_accels_for_action('win.find')).toEqual(['<Control>f']);
        view.activate_action('win.find', null);
        await waitFor(() => evaluate(view, 'window.__found'), 'the page to hear the action');

        // Again, as a reloaded page would: one action still, run once.
        await settle(view, "app.actions.add('find', ['<Control>g'], () => window.__found += 10)");
        expect(app.get_accels_for_action('win.find')).toEqual(['<Control>g']);
        view.activate_action('win.find', null);
        await waitFor(async () => await evaluate(view, 'window.__found') === 11, 'the replaced action');
    });

    it('the page activates an action by its full name', async () => {
        const { win, view } = await openWindow();
        await settle(view, 'app.actions.activate("window.close")');
        await waitFor(() => closed(win), 'the window to close');
    });

    it('the page cannot add a bad action or shortcut, nor run one there is none of', async () => {
        const { view } = await openWindow();
        const failure = (expression) => settle(view, `${expression}.then(() => 'ok', (error) => error.message)`);
        expect(await failure("app.actions.add('a.b', [], () => {})")).toBe('Bad action name: a.b');
        expect(await failure("app.actions.add('find', ['<Nonsense>f'], () => {})")).toBe('Bad accelerator: <Nonsense>f');
        expect(await failure("app.actions.activate('win.missing')")).toBe('No such action: win.missing');
    });

    // A state that records what is saved, having loaded `saved`.
    function fakeState(saved = {}) {
        return { saved: [], load: () => saved, save(state) { this.saved.push(state); } };
    }

    it('a window opens at its saved size', async () => {
        const { win } = await openWindow(undefined, {}, BRIDGE, fakeState({ width: 500, height: 350 }));
        expect(win.get_default_size()).toEqual([500, 350]);
        await waitFor(() => win.get_width() === 500 && win.get_height() === 350, 'the saved size');
    });

    it('a window saved maximized opens maximized', async () => {
        const { win } = await openWindow(undefined, {}, BRIDGE, fakeState({ maximized: true }));
        await waitFor(() => win.maximized, 'the window to maximize');
    });

    it('a window with no saved state opens at the size it is given', async () => {
        const { win } = await openWindow(undefined, {}, BRIDGE, fakeState());
        expect(win.get_default_size()).toEqual([400, 300]);
        expect(win.maximized).toBeFalsy();
    });

    it('closing a window saves its size', async () => {
        const state = fakeState();
        const { win } = await openWindow(undefined, {}, BRIDGE, state);
        win.close();
        await waitFor(() => closed(win), 'the window to close');
        expect(state.saved).toEqual([{ width: 400, height: 300, maximized: false }]);
    });

    it('closing a maximized window saves its unmaximized size', async () => {
        const state = fakeState({ width: 450, height: 320 });
        const { win } = await openWindow(undefined, {}, BRIDGE, state);
        win.maximize();
        await waitFor(() => win.maximized && win.get_width() > 450, 'the window to maximize');
        win.close();
        await waitFor(() => closed(win), 'the window to close');
        expect(state.saved).toEqual([{ width: 450, height: 320, maximized: true }]);
    });

    it('app.quit closes the windows, so they save their state', async () => {
        installed();
        const state = fakeState();
        const { win } = await openWindow(undefined, {}, BRIDGE, state);
        app.activate_action('quit', null);
        await waitFor(() => closed(win), 'the window to close');
        expect(state.saved.length).toBe(1);
    });

    it('a window with a title keeps it', async () => {
        const { win } = await openWindow('Given');
        expect(win.title).toBe('Given');
    });

    it('a window without a title takes the page\'s', async () => {
        const { win, view } = await openWindow(undefined);
        await waitFor(() => win.title === 'Window page', 'the page\'s title');
        await evaluate(view, 'document.title = "Changed"');
        await waitFor(() => win.title === 'Changed', 'the changed title');
    });
});
