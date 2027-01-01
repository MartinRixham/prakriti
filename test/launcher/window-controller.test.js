import { Page } from '../page.js';
import { FOCUS_LOSS_GRACE_MILLISECONDS, WIN_ID, WINDOW_BACKGROUND, WindowController } from '../../src/launcher/window-controller.js';

describe('launcher/window-controller', () => {
    // A window: records what was asked of it, runs scripts in a page whose
    // bridge records what it is told, and holds back `later` until flush().
    function fakeHost(initial = {}) {
        const page = new Page('globalThis.__emitted = []; window.__appEmit = (name, detail) => __emitted.push({ name, detail });');

        const host = {
            calls: [],
            timers: [],
            isMaximized: false,
            isActive: true,
            toplevel: { fullscreen: false, maximized: false, minimized: false },
            page,
            emitted() { return page.get('__emitted'); },
            maximized() { return host.isMaximized; },
            active() { return host.isActive; },
            close() { host.calls.push('close'); },
            minimize() { host.calls.push('minimize'); },
            maximize() { host.calls.push('maximize'); },
            unmaximize() { host.calls.push('unmaximize'); },
            closePopups() { host.calls.push('closePopups'); },
            zooms: [],
            setZoom(zoom) { host.zooms.push(zoom); },
            backgrounds: [],
            setBackground(colour) { host.backgrounds.push(colour); },
            actions: new Map(),
            addAction(name, accels, activated) {
                host.calls.push(['addAction', name, accels]);
                host.actions.set(`win.${name}`, activated);
            },
            activateAction(name) {
                host.calls.push(['activateAction', name]);
                const activated = host.actions.get(name);
                activated?.();
                return !!activated || name === 'app.quit';
            },
            acceptDrops(dropped) { host.calls.push('acceptDrops'); host.drop = dropped; },
            alerts: [],
            async showAlert(spec) {
                host.alerts.push(spec);
                return 'ok';
            },
            notifications: [],
            sendNotification(spec) { host.notifications.push(['send', spec]); },
            withdrawNotification(id) { host.notifications.push(['withdraw', id]); },
            toplevelState() { return host.toplevel; },
            beginMove(device, x, y, time) { host.calls.push(['beginMove', device, x, y, time]); },
            runScript(script) { page.run(script); },
            later(milliseconds, fn) { host.timers.push({ milliseconds, fn }); },
            flush() {
                const due = host.timers.splice(0);
                for (const t of due) t.fn();
            },
        };
        return Object.assign(host, initial);
    }

    function fakeDesktop(dark = false, accent = '#3584e4', buttonLayout = 'appmenu:close', highContrast = false,
        font = { families: ['Adwaita Sans'], size: '11pt', weight: 400, style: 'normal' }, monospaceFont = null, textScale = 1) {
        const desktop = {
            values: { dark, accent, buttonLayout, highContrast, font, monospaceFont, textScale },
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

    function setup(host = fakeHost(), desktop = fakeDesktop(), api) {
        const controller = new WindowController(host, desktop, api);
        return { controller, host, desktop };
    }

    // ---- app.api.call ---------------------------------------------------------

    it('api.call calls the app\'s api with the args', async () => {
        let seen;
        const { controller } = setup(undefined, undefined, { icon: (...args) => { seen = args; return '<svg/>'; } });
        const result = await controller.call('api.call', { name: 'icon', args: ['a.svg', 16] });
        expect(seen).toEqual(['a.svg', 16]);
        expect(result).toBe('<svg/>');
    });

    it('api.call passes nothing when the page gives no args', () => {
        let seen;
        const { controller } = setup(undefined, undefined, { f: (...args) => { seen = args; } });
        controller.call('api.call', { name: 'f' });
        expect(seen).toEqual([]);
        controller.call('api.call', { name: 'f', args: null });
        expect(seen).toEqual([]);
        controller.call('api.call', { name: 'f', args: { file: 'a.svg' } });
        expect(seen).toEqual([]);
    });

    it('api.call hands back a promise as it is', async () => {
        const { controller } = setup(undefined, undefined, { slow: async () => 'done' });
        const result = controller.call('api.call', { name: 'slow' });
        expect(result).toBeInstanceOf(Promise);
        expect(await result).toBe('done');
    });

    it('api.call keeps the api as `this`', () => {
        const api = { prefix: 'x-', name(v) { return this.prefix + v; } };
        const { controller } = setup(undefined, undefined, api);
        expect(controller.call('api.call', { name: 'name', args: [1] })).toBe('x-1');
    });

    it('api.call refuses names the api does not have', () => {
        const { controller } = setup(undefined, undefined, { icon() {} });
        expect(() => controller.call('api.call', { name: 'nope' })).toThrowError(/No such api: nope/);
    });

    it('api.call refuses what the api only inherits', () => {
        const { controller } = setup(undefined, undefined, { icon() {} });
        for (const name of ['toString', 'constructor', 'hasOwnProperty', '__proto__', 'valueOf']) {
            expect(() => controller.call('api.call', { name })).withContext(name).toThrowError(/No such api/);
        }
    });

    it('api.call refuses api entries that are not functions', () => {
        const { controller } = setup(undefined, undefined, { version: '1.0' });
        expect(() => controller.call('api.call', { name: 'version' })).toThrowError(/No such api/);
    });

    it('api.call refuses a missing or odd name', () => {
        const { controller } = setup(undefined, undefined, { icon() {} });
        expect(() => controller.call('api.call')).toThrowError(/No such api/);
        expect(() => controller.call('api.call', {})).toThrowError(/No such api/);
        expect(() => controller.call('api.call', { name: ['icon'] })).toThrowError(/No such api/);
    });

    it('api.call works with no api at all', () => {
        const { controller } = setup();
        expect(() => controller.call('api.call', { name: 'icon' })).toThrowError(/No such api/);
    });

    it('api.call lets the api\'s own errors through', () => {
        const { controller } = setup(undefined, undefined, { bad() { throw new Error('nope'); } });
        expect(() => controller.call('api.call', { name: 'bad' })).toThrowError(/nope/);
    });

    // ---- app.win --------------------------------------------------------------

    it('win.close closes the popups first, then the window', () => {
        const { controller, host } = setup();
        expect(controller.call('win.close')).toBeNull();
        expect(host.calls).toEqual(['closePopups', 'close']);
    });

    it('the window may close unasked until the page is to confirm it', () => {
        const { controller, host } = setup();
        expect(controller.closeRequested()).toBe(true);

        controller.call('win.confirmClose', { confirm: true });
        expect(controller.closeRequested()).toBe(false);
        expect(host.emitted()).toEqual([{ name: 'confirm-close', detail: null }]);

        controller.call('win.confirmClose', { confirm: false });
        expect(controller.closeRequested()).toBe(true);
        expect(host.emitted().length).toBe(1);
    });

    it('win.close asks the page too, unless it has confirmed it', () => {
        const allowed = [];
        const host = fakeHost();
        const { controller } = setup(host);
        host.close = () => allowed.push(controller.closeRequested());
        controller.call('win.confirmClose', { confirm: true });
        controller.call('win.close');
        controller.call('win.close', { confirmed: true });
        expect(allowed).toEqual([false, true]);
    });

    it('a page that has gone is not asked', () => {
        const { controller, host } = setup();
        controller.call('win.confirmClose', { confirm: true });
        controller.pageGone();
        expect(controller.closeRequested()).toBe(true);
        expect(host.emitted()).toEqual([]);
    });

    it('win.minimize minimizes', () => {
        const { controller, host } = setup();
        expect(controller.call('win.minimize')).toBeNull();
        expect(host.calls).toEqual(['minimize']);
    });

    it('win.zoom maximizes a window that is not maximized', () => {
        const { controller, host } = setup();
        expect(controller.call('win.zoom')).toBeNull();
        expect(host.calls).toEqual(['maximize']);
    });

    it('win.zoom restores a maximized window', () => {
        const { controller, host } = setup(fakeHost({ isMaximized: true }));
        controller.call('win.zoom');
        expect(host.calls).toEqual(['unmaximize']);
    });

    it('win.getState describes the window', () => {
        const { controller, host } = setup();
        expect(controller.call('win.getState')).toEqual({ win: WIN_ID, fullscreen: false, maximized: false, minimized: false, focused: true });

        host.toplevel = { fullscreen: false, maximized: true, minimized: true };
        host.isActive = false;
        expect(controller.call('win.getState')).toEqual({ win: 'main', fullscreen: false, maximized: true, minimized: true, focused: false });
    });

    it('win.getState: fullscreen is not maximized', () => {
        const { controller, host } = setup();
        host.toplevel = { fullscreen: true, maximized: true, minimized: false };
        const state = controller.call('win.getState');
        expect(state.fullscreen).toBeTrue();
        expect(state.maximized).toBeFalse();
    });

    it('win.getState gives booleans whatever the host gives', () => {
        const { controller, host } = setup();
        host.toplevel = {};
        host.isActive = undefined;
        expect(controller.state()).toEqual({ win: 'main', fullscreen: false, maximized: false, minimized: false, focused: false });
    });

    it('win.startDrag does nothing before any press', () => {
        const { controller, host } = setup();
        expect(controller.call('win.startDrag')).toBeNull();
        expect(host.calls).toEqual([]);
    });

    it('win.startDrag moves with the last press', () => {
        const { controller, host } = setup();
        controller.recordPress('d1', 10, 20, 1);
        controller.recordPress('d2', 30, 40, 2);
        controller.call('win.startDrag');
        expect(host.calls).toEqual([['beginMove', 'd2', 30, 40, 2]]);
    });

    it('theme.get gives the desktop\'s dark setting', () => {
        const desktop = fakeDesktop(true);
        const { controller } = setup(undefined, desktop);
        expect(controller.call('theme.get')).toEqual({ dark: true });
        desktop.values.dark = false;
        expect(controller.call('theme.get')).toEqual({ dark: false });
    });

    it('unknown methods are refused', () => {
        const { controller, host } = setup();
        expect(() => controller.call('win.explode')).toThrowError(/Unknown call: win.explode/);
        expect(() => controller.call()).toThrowError(/Unknown call: undefined/);
        expect(host.calls).toEqual([]);
    });

    // ---- actions ---------------------------------------------------------------

    it('actions.add adds the action with its shortcuts', () => {
        const { controller, host } = setup();
        expect(controller.call('actions.add', { name: 'find', accels: ['<Control>f'] })).toBeNull();
        expect(host.calls).toEqual([['addAction', 'find', ['<Control>f']]]);
    });

    it('actions.add takes no shortcuts as none', () => {
        const { controller, host } = setup();
        controller.call('actions.add', { name: 'find' });
        expect(host.calls).toEqual([['addAction', 'find', []]]);
    });

    it('actions.add refuses a name or shortcuts that are not strings', () => {
        const { controller, host } = setup();
        expect(() => controller.call('actions.add', { name: 1 })).toThrowError(/Bad action/);
        expect(() => controller.call('actions.add', { name: 'a', accels: '<Control>a' })).toThrowError(/Bad action/);
        expect(() => controller.call('actions.add', { name: 'a', accels: [1] })).toThrowError(/Bad action/);
        expect(() => controller.call('actions.add', null)).toThrowError(/Bad action/);
        expect(host.calls).toEqual([]);
    });

    it('an added action tells the page when it runs', () => {
        const { controller, host } = setup();
        controller.call('actions.add', { name: 'find', accels: ['<Control>f'] });
        controller.call('actions.activate', { name: 'win.find' });
        expect(host.emitted()).toEqual([{ name: 'action', detail: { name: 'find' } }]);
    });

    it('actions.activate runs any action by its full name', () => {
        const { controller, host } = setup();
        expect(controller.call('actions.activate', { name: 'app.quit' })).toBeNull();
        expect(host.calls).toEqual([['activateAction', 'app.quit']]);
    });

    it('actions.activate refuses an action there is none of', () => {
        const { controller } = setup();
        expect(() => controller.call('actions.activate', { name: 'win.missing' })).toThrowError(/No such action: win.missing/);
        expect(() => controller.call('actions.activate', {})).toThrowError(/No such action/);
    });

    // ---- window-state events ---------------------------------------------------

    it('stateChanged tells the page the state', () => {
        const { controller, host } = setup();
        controller.stateChanged();
        expect(host.emitted()).toEqual([{ name: 'window-state', detail: controller.state() }]);
    });

    it('stateChanged only tells the page about changes', () => {
        const { controller, host } = setup();
        controller.stateChanged();
        controller.stateChanged();
        host.toplevel = { maximized: true };
        controller.stateChanged();
        controller.stateChanged();
        expect(host.emitted().map((e) => e.detail.maximized)).toEqual([false, true]);
    });

    it('activeChanged reports gaining the focus at once', () => {
        const { controller, host } = setup();
        host.isActive = false;
        controller.stateChanged();
        host.isActive = true;
        controller.activeChanged();
        expect(host.emitted().map((e) => e.detail.focused)).toEqual([false, true]);
        expect(host.timers.length).toBe(0);
    });

    it('activeChanged reports losing the focus once it has lasted', () => {
        const { controller, host } = setup();
        controller.stateChanged();
        host.isActive = false;
        controller.activeChanged();
        expect(host.emitted().map((e) => e.detail.focused)).toEqual([true]);
        expect(host.timers.map((t) => t.milliseconds)).toEqual([FOCUS_LOSS_GRACE_MILLISECONDS]);

        host.flush();
        expect(host.emitted().map((e) => e.detail.focused)).toEqual([true, false]);
    });

    it('activeChanged ignores a focus blip, as when a popover opens', () => {
        const { controller, host } = setup();
        controller.stateChanged();

        host.isActive = false;
        controller.activeChanged();
        host.isActive = true;
        controller.activeChanged();
        host.flush();

        expect(host.emitted().map((e) => e.detail.focused)).toEqual([true]);
    });

    // ---- desktop style ---------------------------------------------------------

    it('desktopStyleRequested sends the style to the page', () => {
        const { controller, host } = setup();
        controller.desktopStyleRequested();
        expect(host.page.get('__appDesktopStyle')).toEqual({
            buttonLayout: 'appmenu:close', accent: '#3584e4', highContrast: false,
            font: { families: ['Adwaita Sans'], size: '11pt', weight: 400, style: 'normal' }, monospaceFont: null,
        });
        expect(host.page.events().map((e) => e.type)).toEqual(['appdesktopstyle']);
    });

    it('a desktop change tells the page the theme', () => {
        const { host, desktop } = setup();
        desktop.change({ dark: true });
        expect(host.emitted()).toEqual([{ name: 'theme', detail: { dark: true } }]);
    });

    it('a desktop change sends no style until the page has asked', () => {
        const { host, desktop } = setup();
        desktop.change({ accent: '#ff0000' });
        expect(host.page.get('window.__appDesktopStyle')).toBeUndefined();
        expect(host.page.events()).toEqual([]);
    });

    it('a desktop change resends the style once the page has asked', () => {
        const { controller, host, desktop } = setup();
        controller.desktopStyleRequested();
        desktop.change({ accent: '', buttonLayout: 'close:' });
        expect(host.page.get('__appDesktopStyle')).toEqual({
            buttonLayout: 'close:', accent: null, highContrast: false,
            font: { families: ['Adwaita Sans'], size: '11pt', weight: 400, style: 'normal' }, monospaceFont: null,
        });
        expect(host.page.events().map((e) => e.type)).toEqual(['appdesktopstyle', 'appdesktopstyle']);
        expect(host.emitted()).toEqual([{ name: 'theme', detail: { dark: false } }]);
    });

    it('turning high contrast on or off resends the style', () => {
        const { controller, host, desktop } = setup();
        controller.desktopStyleRequested();
        desktop.change({ highContrast: true });
        expect(host.page.get('__appDesktopStyle').highContrast).toBeTrue();
        desktop.change({ highContrast: false });
        expect(host.page.get('__appDesktopStyle').highContrast).toBeFalse();
    });

    it('the style carries the fonts, and a font change resends it', () => {
        const { controller, host, desktop } = setup();
        controller.desktopStyleRequested();
        desktop.change({ font: { families: ['Cantarell'], size: '13.75pt' }, monospaceFont: { families: ['Source Code Pro'], size: '13.75pt' } });
        const style = host.page.get('__appDesktopStyle');
        expect(style.font).toEqual({ families: ['Cantarell'], size: '13.75pt' });
        expect(style.monospaceFont).toEqual({ families: ['Source Code Pro'], size: '13.75pt' });
    });

    it('the view zooms out by the text scale at once, and again when it changes', () => {
        const { host, desktop } = setup(undefined, fakeDesktop(false, '#3584e4', '', false, null, null, 1.25));
        expect(host.zooms).toEqual([0.8]);
        desktop.change({ textScale: 1 });
        expect(host.zooms).toEqual([0.8, 1]);
    });

    it('the view has the theme\'s background at once, and again when it changes', () => {
        const { host, desktop } = setup();
        expect(host.backgrounds).toEqual([WINDOW_BACKGROUND.light]);
        desktop.change({ dark: true });
        expect(host.backgrounds).toEqual([WINDOW_BACKGROUND.light, WINDOW_BACKGROUND.dark]);
    });

    it('the desktop style comes as a plain Event', () => {
        const { controller, host } = setup();
        host.page.run('addEventListener("appdesktopstyle", (e) => { globalThis.__kind = [e instanceof Event, e instanceof CustomEvent]; });');
        controller.desktopStyleRequested();
        expect(host.page.get('__kind')).toEqual([true, false]);
    });

    it('the desktop style gives null for what is unknown', () => {
        const { controller, host } = setup(undefined, fakeDesktop(false, '', '', false, null));
        controller.desktopStyleRequested();
        expect(host.page.get('__appDesktopStyle')).toEqual({ buttonLayout: null, accent: null, highContrast: false, font: null, monospaceFont: null });
    });

    it('the page hears nothing, and nothing breaks, before it has the bridge', () => {
        const page = new Page();
        const { controller, desktop } = setup(fakeHost({ runScript: (script) => page.run(script) }));
        expect(() => {
            controller.stateChanged();
            desktop.change({ dark: true });
        }).not.toThrow();
        expect(page.events()).toEqual([]);
    });

    // ---- dialogs --------------------------------------------------------------

    it('dialogs.alert shows the alert, and gives the response', async () => {
        const { controller, host } = setup();
        const answer = await controller.call('dialogs.alert', { heading: 'Done', responses: [{ id: 'ok', label: '_OK' }] });
        expect(answer).toBe('ok');
        expect(host.alerts.map(({ heading, closeResponse }) => [heading, closeResponse])).toEqual([['Done', 'ok']]);
    });

    it('dialogs.alert refuses an alert with no heading', () => {
        const { controller, host } = setup();
        expect(() => controller.call('dialogs.alert', {})).toThrowError(/heading/);
        expect(host.alerts).toEqual([]);
    });

    // ---- notifications --------------------------------------------------------

    it('notifications.send shows the notification the page asked for', () => {
        const { controller, host } = setup();
        controller.call('notifications.send', { id: 'done', title: 'Done', buttons: ['Again'] });
        expect(host.notifications).toEqual([['send',
            { id: 'done', title: 'Done', body: '', icon: '', priority: 'normal', buttons: ['Again'] }]]);
    });

    it('notifications.send refuses a notification with no title', () => {
        const { controller, host } = setup();
        expect(() => controller.call('notifications.send', { id: 'done' })).toThrowError(/title/);
        expect(host.notifications).toEqual([]);
    });

    it('notifications.withdraw withdraws the notification by its id', () => {
        const { controller, host } = setup();
        controller.call('notifications.withdraw', { id: 'done' });
        expect(() => controller.call('notifications.withdraw', {})).toThrowError(/id/);
        expect(host.notifications).toEqual([['withdraw', 'done']]);
    });

    it('notificationActivated tells the page which notification and button', () => {
        const { controller, host } = setup();
        controller.notificationActivated('done', 0);
        expect(host.emitted()).toEqual([{ name: 'notification', detail: { id: 'done', button: 0 } }]);
    });

    // ---- files ----------------------------------------------------------------

    const FILE = { uri: 'file:///a.txt', path: '/a.txt', name: 'a.txt' };
    const OTHER = { uri: 'file:///b.txt', path: '/b.txt', name: 'b.txt' };

    it('openFiles keeps the files until the page asks for them', () => {
        const { controller, host } = setup();
        controller.openFiles([FILE]);
        controller.openFiles([OTHER]);
        expect(host.emitted()).toEqual([]);

        controller.call('files.listen');
        expect(host.emitted()).toEqual([{ name: 'open-files', detail: [FILE, OTHER] }]);

        controller.openFiles([FILE]);
        expect(host.emitted().slice(1)).toEqual([{ name: 'open-files', detail: [FILE] }]);
    });

    it('files can be dropped once the page asks for them, however often it does', () => {
        const { controller, host } = setup();
        expect(host.calls).toEqual([]);
        controller.call('files.listen');
        controller.call('files.listen');
        expect(host.calls).toEqual(['acceptDrops']);
        expect(host.emitted()).toEqual([]);

        host.drop([FILE]);
        expect(host.emitted()).toEqual([{ name: 'open-files', detail: [FILE] }]);
    });
});
