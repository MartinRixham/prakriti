import { alertSpec } from './dialogs.js';
import { notificationSpec } from './notifications.js';

export const WIN_ID = 'main';

// --window-bg in lib/style.css.
export const WINDOW_BACKGROUND = { light: '#fafafb', dark: '#222226' };

export const FOCUS_LOSS_GRACE_MILLISECONDS = 100;

function emitScript(name, detail) {
    return `window.__appEmit?.(${JSON.stringify(name)},${JSON.stringify(detail ?? null)})`;
}

function desktopStyleScript(desktop) {
    const style = {
        buttonLayout: desktop.buttonLayout() || null,
        accent: desktop.accent() || null,
        highContrast: !!desktop.highContrast(),
        font: desktop.font() ?? null,
        monospaceFont: desktop.monospaceFont() ?? null,
    };
    return `window.__appDesktopStyle=${JSON.stringify(style)};window.dispatchEvent(new Event('appdesktopstyle'))`;
}

export class WindowController {

    #host;

    #api;

    #desktop;

    #lastPress = null;

    #lastState = '';

    #wantsDesktopStyle = false;

    // Whether the page is to be asked before the window closes.
    #confirmsClose = false;

    #wantsFiles = false;

    // Those to open once the page asks for them, as it may still be loading.
    #files = [];

    constructor(host, desktop, api = {}) {
        this.#host = host;
        this.#api = api;
        this.#desktop = desktop;
        desktop.onChange(() => this.desktopChanged());
        this.#zoomOutTextScale();
        this.#matchBackground();
    }

    call(method, args) {
        const host = this.#host;

        switch (method) {
            case 'api.call': {
                const name = args?.name;
                const fn = typeof name === 'string' && Object.hasOwn(this.#api, name) ? this.#api[name] : null;
                if (typeof fn !== 'function') throw new Error(`No such api: ${name}`);
                return fn.apply(this.#api, Array.isArray(args.args) ? args.args : []);
            }
            case 'win.close':
                // An open popup would keep the window's close from going through.
                host.closePopups();
                if (args?.confirmed) this.#confirmsClose = false;
                host.close();
                return null;
            case 'win.confirmClose':
                this.#confirmsClose = !!args?.confirm;
                return null;
            case 'win.minimize':
                host.minimize();
                return null;
            case 'win.zoom':
                if (host.maximized()) host.unmaximize();
                else host.maximize();
                return null;
            case 'win.getState':
                return this.state();
            case 'win.startDrag':
                this.startDrag();
                return null;
            case 'actions.add': {
                const name = args?.name;
                const accels = args?.accels ?? [];
                if (typeof name !== 'string' || !Array.isArray(accels) ||
                    !accels.every((accel) => typeof accel === 'string')) {
                    throw new Error('Bad action');
                }
                host.addAction(name, accels, () => host.runScript(emitScript('action', { name })));
                return null;
            }
            case 'actions.activate': {
                const name = args?.name;
                if (typeof name !== 'string' || !host.activateAction(name)) {
                    throw new Error(`No such action: ${name}`);
                }
                return null;
            }
            case 'notifications.send':
                host.sendNotification(notificationSpec(args));
                return null;
            case 'notifications.withdraw': {
                const id = args?.id;
                if (typeof id !== 'string' || !id) throw new Error('A notification needs an id');
                host.withdrawNotification(id);
                return null;
            }
            case 'dialogs.alert':
                return host.showAlert(alertSpec(args));
            case 'files.listen':
                this.#listenForFiles();
                return null;
            case 'theme.get':
                return { dark: this.#desktop.dark() };
            default:
                throw new Error(`Unknown call: ${method}`);
        }
    }

    // The window is about to close. Whether it may: if not, the page is asked,
    // and closes it itself if it agrees.
    closeRequested() {
        if (!this.#confirmsClose) return true;

        this.#host.runScript(emitScript('confirm-close'));
        return false;
    }

    // The page is being loaded again, or its process has ended. There is none
    // to ask until it says so again, and the window could never close.
    pageGone() {
        this.#confirmsClose = false;
    }

    // The notification `id`, or its button `button` (-1 for neither), was
    // clicked.
    notificationActivated(id, button) {
        this.#host.runScript(emitScript('notification', { id, button }));
    }

    // Has the page open files, each { uri, path, name }.
    openFiles(files) {
        this.#files.push(...files);
        if (this.#wantsFiles) this.#sendFiles();
    }

    // A page asks again when it is reloaded.
    #listenForFiles() {
        if (!this.#wantsFiles) {
            this.#wantsFiles = true;
            this.#host.acceptDrops((files) => this.openFiles(files));
        }
        this.#sendFiles();
    }

    #sendFiles() {
        const files = this.#files.splice(0);
        if (files.length) this.#host.runScript(emitScript('open-files', files));
    }

    recordPress(device, x, y, time) {
        this.#lastPress = { device, x, y, time };
    }

    startDrag() {
        const press = this.#lastPress;
        if (press) this.#host.beginMove(press.device, press.x, press.y, press.time);
    }

    state() {
        const { fullscreen, maximized, minimized } = this.#host.toplevelState();
        return {
            win: WIN_ID,
            fullscreen: !!fullscreen,
            maximized: !fullscreen && !!maximized,
            minimized: !!minimized,
            focused: !!this.#host.active(),
        };
    }

    // The window's state may have changed; tell the page if it has.
    stateChanged() {
        const state = this.state();
        const key = JSON.stringify(state);
        if (key !== this.#lastState) {
            this.#lastState = key;
            this.#host.runScript(emitScript('window-state', state));
        }
    }

    // Gaining the focus is reported at once, losing it only if it lasts.
    activeChanged() {
        if (this.#host.active()) this.stateChanged();
        else this.#host.later(FOCUS_LOSS_GRACE_MILLISECONDS, () => this.stateChanged());
    }

    // The page asked for the desktop style: send it now and on every change.
    desktopStyleRequested() {
        this.#wantsDesktopStyle = true;
        this.#sendDesktopStyle();
    }

    desktopChanged() {
        this.#zoomOutTextScale();
        this.#matchBackground();
        this.#host.runScript(emitScript('theme', { dark: this.#desktop.dark() }));
        this.#sendDesktopStyle();
    }

    // WebKit zooms the whole page by Large Text's scale. GTK enlarges only
    // text, so the view zooms back out, and the page's font sizes, which come
    // scaled, enlarge its text alone.
    #zoomOutTextScale() {
        this.#host.setZoom(1 / this.#desktop.textScale());
    }

    // The view's own background, behind the page's. It is opaque from the
    // start: drawing without a GPU, WebKit loses what it has painted of a
    // view that began transparent, and shows only what it paints next.
    #matchBackground() {
        this.#host.setBackground(WINDOW_BACKGROUND[this.#desktop.dark() ? 'dark' : 'light']);
    }

    #sendDesktopStyle() {
        if (this.#wantsDesktopStyle) {
            this.#host.runScript(desktopStyleScript(this.#desktop));
        }
    }
}
