import { assert, suite, test } from '../harness.js';
import { Page } from '../page.js';
import { FOCUS_LOSS_GRACE_MILLISECONDS, WIN_ID, WINDOW_BACKGROUND, WindowController } from '../../src/launcher/window-controller.js';

suite('launcher/window-controller');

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

test('api.call calls the app\'s api with the args', async () => {
    let seen;
    const { controller } = setup(undefined, undefined, { icon: (...args) => { seen = args; return '<svg/>'; } });
    const result = await controller.call('api.call', { name: 'icon', args: ['a.svg', 16] });
    assert.deepEqual(seen, ['a.svg', 16]);
    assert.equal(result, '<svg/>');
});

test('api.call passes nothing when the page gives no args', () => {
    let seen;
    const { controller } = setup(undefined, undefined, { f: (...args) => { seen = args; } });
    controller.call('api.call', { name: 'f' });
    assert.deepEqual(seen, []);
    controller.call('api.call', { name: 'f', args: null });
    assert.deepEqual(seen, []);
    controller.call('api.call', { name: 'f', args: { file: 'a.svg' } });
    assert.deepEqual(seen, []);
});

test('api.call hands back a promise as it is', async () => {
    const { controller } = setup(undefined, undefined, { slow: async () => 'done' });
    const result = controller.call('api.call', { name: 'slow' });
    assert.ok(result instanceof Promise);
    assert.equal(await result, 'done');
});

test('api.call keeps the api as `this`', () => {
    const api = { prefix: 'x-', name(v) { return this.prefix + v; } };
    const { controller } = setup(undefined, undefined, api);
    assert.equal(controller.call('api.call', { name: 'name', args: [1] }), 'x-1');
});

test('api.call refuses names the api does not have', () => {
    const { controller } = setup(undefined, undefined, { icon() {} });
    assert.throws(() => controller.call('api.call', { name: 'nope' }), /No such api: nope/);
});

test('api.call refuses what the api only inherits', () => {
    const { controller } = setup(undefined, undefined, { icon() {} });
    for (const name of ['toString', 'constructor', 'hasOwnProperty', '__proto__', 'valueOf']) {
        assert.throws(() => controller.call('api.call', { name }), /No such api/, name);
    }
});

test('api.call refuses api entries that are not functions', () => {
    const { controller } = setup(undefined, undefined, { version: '1.0' });
    assert.throws(() => controller.call('api.call', { name: 'version' }), /No such api/);
});

test('api.call refuses a missing or odd name', () => {
    const { controller } = setup(undefined, undefined, { icon() {} });
    assert.throws(() => controller.call('api.call'), /No such api/);
    assert.throws(() => controller.call('api.call', {}), /No such api/);
    assert.throws(() => controller.call('api.call', { name: ['icon'] }), /No such api/);
});

test('api.call works with no api at all', () => {
    const { controller } = setup();
    assert.throws(() => controller.call('api.call', { name: 'icon' }), /No such api/);
});

test('api.call lets the api\'s own errors through', () => {
    const { controller } = setup(undefined, undefined, { bad() { throw new Error('nope'); } });
    assert.throws(() => controller.call('api.call', { name: 'bad' }), /nope/);
});

// ---- app.win --------------------------------------------------------------

test('win.close closes the popups first, then the window', () => {
    const { controller, host } = setup();
    assert.equal(controller.call('win.close'), null);
    assert.deepEqual(host.calls, ['closePopups', 'close']);
});

test('win.minimize minimizes', () => {
    const { controller, host } = setup();
    assert.equal(controller.call('win.minimize'), null);
    assert.deepEqual(host.calls, ['minimize']);
});

test('win.zoom maximizes a window that is not maximized', () => {
    const { controller, host } = setup();
    assert.equal(controller.call('win.zoom'), null);
    assert.deepEqual(host.calls, ['maximize']);
});

test('win.zoom restores a maximized window', () => {
    const { controller, host } = setup(fakeHost({ isMaximized: true }));
    controller.call('win.zoom');
    assert.deepEqual(host.calls, ['unmaximize']);
});

test('win.getState describes the window', () => {
    const { controller, host } = setup();
    assert.deepEqual(controller.call('win.getState'),
        { win: WIN_ID, fullscreen: false, maximized: false, minimized: false, focused: true });

    host.toplevel = { fullscreen: false, maximized: true, minimized: true };
    host.isActive = false;
    assert.deepEqual(controller.call('win.getState'),
        { win: 'main', fullscreen: false, maximized: true, minimized: true, focused: false });
});

test('win.getState: fullscreen is not maximized', () => {
    const { controller, host } = setup();
    host.toplevel = { fullscreen: true, maximized: true, minimized: false };
    const state = controller.call('win.getState');
    assert.equal(state.fullscreen, true);
    assert.equal(state.maximized, false);
});

test('win.getState gives booleans whatever the host gives', () => {
    const { controller, host } = setup();
    host.toplevel = {};
    host.isActive = undefined;
    assert.deepEqual(controller.state(),
        { win: 'main', fullscreen: false, maximized: false, minimized: false, focused: false });
});

test('win.startDrag does nothing before any press', () => {
    const { controller, host } = setup();
    assert.equal(controller.call('win.startDrag'), null);
    assert.deepEqual(host.calls, []);
});

test('win.startDrag moves with the last press', () => {
    const { controller, host } = setup();
    controller.recordPress('d1', 10, 20, 1);
    controller.recordPress('d2', 30, 40, 2);
    controller.call('win.startDrag');
    assert.deepEqual(host.calls, [['beginMove', 'd2', 30, 40, 2]]);
});

test('theme.get gives the desktop\'s dark setting', () => {
    const desktop = fakeDesktop(true);
    const { controller } = setup(undefined, desktop);
    assert.deepEqual(controller.call('theme.get'), { dark: true });
    desktop.values.dark = false;
    assert.deepEqual(controller.call('theme.get'), { dark: false });
});

test('unknown methods are refused', () => {
    const { controller, host } = setup();
    assert.throws(() => controller.call('win.explode'), /Unknown call: win.explode/);
    assert.throws(() => controller.call(), /Unknown call: undefined/);
    assert.deepEqual(host.calls, []);
});

// ---- actions ---------------------------------------------------------------

test('actions.add adds the action with its shortcuts', () => {
    const { controller, host } = setup();
    assert.equal(controller.call('actions.add', { name: 'find', accels: ['<Control>f'] }), null);
    assert.deepEqual(host.calls, [['addAction', 'find', ['<Control>f']]]);
});

test('actions.add takes no shortcuts as none', () => {
    const { controller, host } = setup();
    controller.call('actions.add', { name: 'find' });
    assert.deepEqual(host.calls, [['addAction', 'find', []]]);
});

test('actions.add refuses a name or shortcuts that are not strings', () => {
    const { controller, host } = setup();
    assert.throws(() => controller.call('actions.add', { name: 1 }), /Bad action/);
    assert.throws(() => controller.call('actions.add', { name: 'a', accels: '<Control>a' }), /Bad action/);
    assert.throws(() => controller.call('actions.add', { name: 'a', accels: [1] }), /Bad action/);
    assert.throws(() => controller.call('actions.add', null), /Bad action/);
    assert.deepEqual(host.calls, []);
});

test('an added action tells the page when it runs', () => {
    const { controller, host } = setup();
    controller.call('actions.add', { name: 'find', accels: ['<Control>f'] });
    controller.call('actions.activate', { name: 'win.find' });
    assert.deepEqual(host.emitted(), [{ name: 'action', detail: { name: 'find' } }]);
});

test('actions.activate runs any action by its full name', () => {
    const { controller, host } = setup();
    assert.equal(controller.call('actions.activate', { name: 'app.quit' }), null);
    assert.deepEqual(host.calls, [['activateAction', 'app.quit']]);
});

test('actions.activate refuses an action there is none of', () => {
    const { controller } = setup();
    assert.throws(() => controller.call('actions.activate', { name: 'win.missing' }), /No such action: win.missing/);
    assert.throws(() => controller.call('actions.activate', {}), /No such action/);
});

// ---- window-state events ---------------------------------------------------

test('stateChanged tells the page the state', () => {
    const { controller, host } = setup();
    controller.stateChanged();
    assert.deepEqual(host.emitted(), [{ name: 'window-state', detail: controller.state() }]);
});

test('stateChanged only tells the page about changes', () => {
    const { controller, host } = setup();
    controller.stateChanged();
    controller.stateChanged();
    host.toplevel = { maximized: true };
    controller.stateChanged();
    controller.stateChanged();
    assert.deepEqual(host.emitted().map((e) => e.detail.maximized), [false, true]);
});

test('activeChanged reports gaining the focus at once', () => {
    const { controller, host } = setup();
    host.isActive = false;
    controller.stateChanged();
    host.isActive = true;
    controller.activeChanged();
    assert.deepEqual(host.emitted().map((e) => e.detail.focused), [false, true]);
    assert.equal(host.timers.length, 0);
});

test('activeChanged reports losing the focus once it has lasted', () => {
    const { controller, host } = setup();
    controller.stateChanged();
    host.isActive = false;
    controller.activeChanged();
    assert.deepEqual(host.emitted().map((e) => e.detail.focused), [true]);
    assert.deepEqual(host.timers.map((t) => t.milliseconds), [FOCUS_LOSS_GRACE_MILLISECONDS]);

    host.flush();
    assert.deepEqual(host.emitted().map((e) => e.detail.focused), [true, false]);
});

test('activeChanged ignores a focus blip, as when a popover opens', () => {
    const { controller, host } = setup();
    controller.stateChanged();

    host.isActive = false;
    controller.activeChanged();
    host.isActive = true;
    controller.activeChanged();
    host.flush();

    assert.deepEqual(host.emitted().map((e) => e.detail.focused), [true]);
});

// ---- desktop style ---------------------------------------------------------

test('desktopStyleRequested sends the style to the page', () => {
    const { controller, host } = setup();
    controller.desktopStyleRequested();
    assert.deepEqual(host.page.get('__appDesktopStyle'), {
        buttonLayout: 'appmenu:close', accent: '#3584e4', highContrast: false,
        font: { families: ['Adwaita Sans'], size: '11pt', weight: 400, style: 'normal' }, monospaceFont: null,
    });
    assert.deepEqual(host.page.events().map((e) => e.type), ['appdesktopstyle']);
});

test('a desktop change tells the page the theme', () => {
    const { host, desktop } = setup();
    desktop.change({ dark: true });
    assert.deepEqual(host.emitted(), [{ name: 'theme', detail: { dark: true } }]);
});

test('a desktop change sends no style until the page has asked', () => {
    const { host, desktop } = setup();
    desktop.change({ accent: '#ff0000' });
    assert.equal(host.page.get('window.__appDesktopStyle'), undefined);
    assert.deepEqual(host.page.events(), []);
});

test('a desktop change resends the style once the page has asked', () => {
    const { controller, host, desktop } = setup();
    controller.desktopStyleRequested();
    desktop.change({ accent: '', buttonLayout: 'close:' });
    assert.deepEqual(host.page.get('__appDesktopStyle'), {
        buttonLayout: 'close:', accent: null, highContrast: false,
        font: { families: ['Adwaita Sans'], size: '11pt', weight: 400, style: 'normal' }, monospaceFont: null,
    });
    assert.deepEqual(host.page.events().map((e) => e.type), ['appdesktopstyle', 'appdesktopstyle']);
    assert.deepEqual(host.emitted(), [{ name: 'theme', detail: { dark: false } }]);
});

test('turning high contrast on or off resends the style', () => {
    const { controller, host, desktop } = setup();
    controller.desktopStyleRequested();
    desktop.change({ highContrast: true });
    assert.equal(host.page.get('__appDesktopStyle').highContrast, true);
    desktop.change({ highContrast: false });
    assert.equal(host.page.get('__appDesktopStyle').highContrast, false);
});

test('the style carries the fonts, and a font change resends it', () => {
    const { controller, host, desktop } = setup();
    controller.desktopStyleRequested();
    desktop.change({ font: { families: ['Cantarell'], size: '13.75pt' }, monospaceFont: { families: ['Source Code Pro'], size: '13.75pt' } });
    const style = host.page.get('__appDesktopStyle');
    assert.deepEqual(style.font, { families: ['Cantarell'], size: '13.75pt' });
    assert.deepEqual(style.monospaceFont, { families: ['Source Code Pro'], size: '13.75pt' });
});

test('the view zooms out by the text scale at once, and again when it changes', () => {
    const { host, desktop } = setup(undefined, fakeDesktop(false, '#3584e4', '', false, null, null, 1.25));
    assert.deepEqual(host.zooms, [0.8]);
    desktop.change({ textScale: 1 });
    assert.deepEqual(host.zooms, [0.8, 1]);
});

test('the view has the theme\'s background at once, and again when it changes', () => {
    const { host, desktop } = setup();
    assert.deepEqual(host.backgrounds, [WINDOW_BACKGROUND.light]);
    desktop.change({ dark: true });
    assert.deepEqual(host.backgrounds, [WINDOW_BACKGROUND.light, WINDOW_BACKGROUND.dark]);
});

test('the desktop style comes as a plain Event', () => {
    const { controller, host } = setup();
    host.page.run('addEventListener("appdesktopstyle", (e) => { globalThis.__kind = [e instanceof Event, e instanceof CustomEvent]; });');
    controller.desktopStyleRequested();
    assert.deepEqual(host.page.get('__kind'), [true, false]);
});

test('the desktop style gives null for what is unknown', () => {
    const { controller, host } = setup(undefined, fakeDesktop(false, '', '', false, null));
    controller.desktopStyleRequested();
    assert.deepEqual(host.page.get('__appDesktopStyle'), { buttonLayout: null, accent: null, highContrast: false, font: null, monospaceFont: null });
});

test('the page hears nothing, and nothing breaks, before it has the bridge', () => {
    const page = new Page();
    const { controller, desktop } = setup(fakeHost({ runScript: (script) => page.run(script) }));
    assert.doesNotThrow(() => {
        controller.stateChanged();
        desktop.change({ dark: true });
    });
    assert.deepEqual(page.events(), []);
});

// ---- notifications --------------------------------------------------------

test('notifications.send shows the notification the page asked for', () => {
    const { controller, host } = setup();
    controller.call('notifications.send', { id: 'done', title: 'Done', buttons: ['Again'] });
    assert.deepEqual(host.notifications, [['send',
        { id: 'done', title: 'Done', body: '', icon: '', priority: 'normal', buttons: ['Again'] }]]);
});

test('notifications.send refuses a notification with no title', () => {
    const { controller, host } = setup();
    assert.throws(() => controller.call('notifications.send', { id: 'done' }), /title/);
    assert.deepEqual(host.notifications, []);
});

test('notifications.withdraw withdraws the notification by its id', () => {
    const { controller, host } = setup();
    controller.call('notifications.withdraw', { id: 'done' });
    assert.throws(() => controller.call('notifications.withdraw', {}), /id/);
    assert.deepEqual(host.notifications, [['withdraw', 'done']]);
});

test('notificationActivated tells the page which notification and button', () => {
    const { controller, host } = setup();
    controller.notificationActivated('done', 0);
    assert.deepEqual(host.emitted(), [{ name: 'notification', detail: { id: 'done', button: 0 } }]);
});
