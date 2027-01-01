import GLib from 'gi://GLib';
import Gdk from 'gi://Gdk?version=4.0';
import Gtk from 'gi://Gtk?version=4.0';
import Adw from 'gi://Adw?version=1';
import WebKit from 'gi://WebKit?version=6.0';

import { addWindowAction } from './actions.js';
import { showAlert } from './dialogs.js';
import { WindowController } from './window-controller.js';
import { onCall, onMessage } from './messaging.js';
import { buildNotification } from './notifications.js';
import { createPopups } from './popup.js';
import { limitContextMenu, limitNavigation, makeContentManager, makeSettings, runScript, setBackground } from './webview.js';

// What the page is told of a Gio.File. Its `path` is null if it has none, as on
// a server that is not mounted.
export function describeFile(file) {
    return { uri: file.get_uri(), path: file.get_path(), name: file.get_basename() };
}

export class AppWindow {

    win;

    view;

    controller;

    // `state` keeps the window's size and maximized state between runs (see
    // WindowState); without it the window opens at width × height.
    constructor(app, title, width, height, uri, api, desktop, bridge, state = null) {
        const saved = state?.load() ?? {};

        const contentManager = makeContentManager(bridge);
        const view = new WebKit.WebView({ user_content_manager: contentManager, settings: makeSettings() });
        this.view = view;
        limitContextMenu(view);
        limitNavigation(view, uri);

        const win = new Adw.ApplicationWindow({
            application: app,
            title: title ?? '',
            default_width: saved.width ?? width,
            default_height: saved.height ?? height,
            maximized: !!saved.maximized,
            content: view,
        });
        this.win = win;

        const popups = createPopups(view);

        const controller = new WindowController(
            {
                close: () => win.close(),
                minimize: () => win.minimize(),
                maximize: () => win.maximize(),
                unmaximize: () => win.unmaximize(),
                maximized: () => win.maximized,
                active: () => win.is_active,
                toplevelState() {
                    const st = win.get_surface()?.get_state() ?? 0;
                    return {
                        fullscreen: (st & Gdk.ToplevelState.FULLSCREEN) !== 0,
                        maximized: (st & Gdk.ToplevelState.MAXIMIZED) !== 0,
                        minimized: (st & Gdk.ToplevelState.MINIMIZED) !== 0,
                    };
                },
                beginMove(device, x, y, time) {
                    win.get_surface()?.begin_move(device, Gdk.BUTTON_PRIMARY, x, y, time);
                    // The compositor now owns the press, so the view never
                    // sees its release. Left alone, WebKit's click gesture
                    // would take the next press as part of this one, and a
                    // double click straight after a drag would go unseen.
                    const controllers = view.observe_controllers();
                    for (let i = 0; i < controllers.get_n_items(); i++) {
                        controllers.get_item(i).reset();
                    }
                },
                addAction: (name, accels, activated) => addWindowAction(app, win, name, accels, activated),
                // From the view, as Gtk.Widget's: the window's own
                // activate_action is Gio.ActionGroup's, which takes names
                // without their prefix and says nothing of what it did.
                activateAction: (name) => view.activate_action(name, null),
                sendNotification: (spec) => app.send_notification(spec.id, buildNotification(spec)),
                withdrawNotification: (id) => app.withdraw_notification(id),
                showAlert: (spec) => showAlert(win, spec),
                runScript: (script) => runScript(view, script),
                setZoom: (zoom) => { view.zoom_level = zoom; },
                setBackground: (colour) => setBackground(view, colour),
                // Takes files dropped anywhere on the window, before WebKit
                // can: it would give the page only their names.
                acceptDrops(dropped) {
                    const target = Gtk.DropTarget.new(Gdk.FileList.$gtype, Gdk.DragAction.COPY);
                    target.propagation_phase = Gtk.PropagationPhase.CAPTURE;
                    target.connect('drop', (_target, list) => {
                        dropped(list.get_files().map(describeFile));
                        win.present();
                        return true;
                    });
                    win.add_controller(target);
                },
                closePopups: () => popups.closeAll(),
                later(milliseconds, fn) {
                    GLib.timeout_add(GLib.PRIORITY_DEFAULT, milliseconds, () => {
                        fn();
                        return GLib.SOURCE_REMOVE;
                    });
                },
            },
            desktop,
            api,
        );
        this.controller = controller;

        onCall(contentManager, 'app', (msg) => controller.call(msg?.method, msg?.args));
        onMessage(contentManager, 'appDesktopStyle', () => controller.desktopStyleRequested());
        onMessage(contentManager, 'appPopup', (msg) => popups.handle(msg));

        view.connect('load-changed', (_view, event) => {
            if (event === WebKit.LoadEvent.STARTED) controller.pageGone();
        });
        view.connect('web-process-terminated', () => controller.pageGone());

        // Primary presses, seen before WebKit and left to it.
        const presses = new Gtk.EventControllerLegacy({ propagation_phase: Gtk.PropagationPhase.CAPTURE });
        presses.connect('event', (_c, event) => {
            if (event.get_event_type() === Gdk.EventType.BUTTON_PRESS &&
                event.get_button() === Gdk.BUTTON_PRIMARY) {
                const [, x, y] = event.get_position();
                controller.recordPress(event.get_device(), x, y, event.get_time());
            }
            return Gdk.EVENT_PROPAGATE;
        });
        view.add_controller(presses);

        win.connect('realize', () => {
            win.get_surface().connect('notify::state', () => controller.stateChanged());
        });
        win.connect('notify::is-active', () => controller.activeChanged());
        win.connect('close-request', () => {
            popups.closeAll();
            if (!controller.closeRequested()) return true;

            // GTK keeps the unmaximized size as the default size.
            const [savedWidth, savedHeight] = win.get_default_size();
            state?.save({ width: savedWidth, height: savedHeight, maximized: win.maximized });
            return false;
        });

        // Without a title of its own the window takes the page's <title>,
        // and follows it when the page changes document.title.
        if (title === undefined) {
            view.connect('notify::title', () => {
                if (view.title) win.title = view.title;
            });
        }

        view.load_uri(uri);
        win.present();
    }
}
