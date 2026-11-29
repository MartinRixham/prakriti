import GLib from 'gi://GLib';
import Gio from 'gi://Gio';

// app.notification, which every notification's clicks run, with the
// notification's id and the button clicked, or -1 for the notification
// itself.
export const NOTIFICATION_ACTION = 'notification';

const PRIORITIES = {
    low: Gio.NotificationPriority.LOW,
    normal: Gio.NotificationPriority.NORMAL,
    high: Gio.NotificationPriority.HIGH,
    urgent: Gio.NotificationPriority.URGENT,
};

const isString = (value) => typeof value === 'string';

// What the page asks to show, checked: { id, title, body, icon, priority,
// buttons }, where `buttons` are the buttons' labels.
export function notificationSpec(args) {
    const { id, title, body = '', icon = '', priority = 'normal', buttons = [] } = args ?? {};

    if (!isString(id) || !id) throw new Error('A notification needs an id');
    if (!isString(title) || !title) throw new Error('A notification needs a title');
    if (!isString(body)) throw new Error('Bad notification body');
    if (!isString(icon)) throw new Error('Bad notification icon');
    if (!Object.hasOwn(PRIORITIES, priority)) throw new Error(`Bad notification priority: ${priority}`);
    if (!Array.isArray(buttons) || !buttons.every((label) => isString(label) && label)) {
        throw new Error('Bad notification buttons');
    }

    return { id, title, body, icon, priority, buttons: [...buttons] };
}

function target(id, button) {
    return new GLib.Variant('(si)', [id, button]);
}

// The Gio.Notification for a spec: clicking it, or one of its buttons,
// runs app.notification.
export function buildNotification(spec) {
    const notification = Gio.Notification.new(spec.title);

    if (spec.body) notification.set_body(spec.body);
    if (spec.icon) notification.set_icon(Gio.ThemedIcon.new(spec.icon));
    notification.set_priority(PRIORITIES[spec.priority]);
    notification.set_default_action_and_target(`app.${NOTIFICATION_ACTION}`, target(spec.id, -1));

    spec.buttons.forEach((label, index) => {
        notification.add_button_with_target(label, `app.${NOTIFICATION_ACTION}`, target(spec.id, index));
    });

    return notification;
}

// Adds app.notification, which calls activated(id, button) with the
// notification's id and the index of the button clicked, or -1.
export function installNotificationAction(app, activated) {
    const action = new Gio.SimpleAction({ name: NOTIFICATION_ACTION, parameter_type: new GLib.VariantType('(si)') });
    action.connect('activate', (_action, parameter) => {
        const [id, button] = parameter.deepUnpack();
        activated(id, button);
    });
    app.add_action(action);
}
