import GLib from 'gi://GLib';
import Gio from 'gi://Gio';

import { assert, suite, test } from '../harness.js';
import {
    NOTIFICATION_ACTION, buildNotification, installNotificationAction, notificationSpec,
} from '../../src/launcher/notifications.js';

suite('launcher/notifications');

test('a spec takes the defaults for what the page leaves out', () => {
    assert.deepEqual(notificationSpec({ id: 'done', title: 'Done' }),
        { id: 'done', title: 'Done', body: '', icon: '', priority: 'normal', buttons: [] });
});

test('a spec keeps what the page gives', () => {
    const args = { id: 'done', title: 'Done', body: 'All of it', icon: 'printer-symbolic', priority: 'high', buttons: ['Again'] };
    assert.deepEqual(notificationSpec(args), args);
});

test('a spec needs an id and a title', () => {
    assert.throws(() => notificationSpec(null), /id/);
    assert.throws(() => notificationSpec({ id: '', title: 'Done' }), /id/);
    assert.throws(() => notificationSpec({ id: 'done' }), /title/);
    assert.throws(() => notificationSpec({ id: 'done', title: 7 }), /title/);
});

test('a spec refuses a bad body, icon, priority or buttons', () => {
    assert.throws(() => notificationSpec({ id: 'a', title: 'A', body: 1 }), /body/);
    assert.throws(() => notificationSpec({ id: 'a', title: 'A', icon: {} }), /icon/);
    assert.throws(() => notificationSpec({ id: 'a', title: 'A', priority: 'loud' }), /priority/);
    assert.throws(() => notificationSpec({ id: 'a', title: 'A', buttons: 'Again' }), /buttons/);
    assert.throws(() => notificationSpec({ id: 'a', title: 'A', buttons: [''] }), /buttons/);
    assert.throws(() => notificationSpec({ id: 'a', title: 'A', buttons: [null] }), /buttons/);
});

test('a spec builds a Gio.Notification', () => {
    const notification = buildNotification(notificationSpec({
        id: 'done', title: 'Done', body: 'All of it', icon: 'printer-symbolic', priority: 'urgent', buttons: ['Again', 'Undo'],
    }));
    assert.ok(notification instanceof Gio.Notification);
});

test('app.notification calls back with the id and button', () => {
    const app = new Gio.SimpleActionGroup();
    const activated = [];
    installNotificationAction(app, (id, button) => activated.push([id, button]));

    app.activate_action(NOTIFICATION_ACTION, new GLib.Variant('(si)', ['done', -1]));
    app.activate_action(NOTIFICATION_ACTION, new GLib.Variant('(si)', ['done', 1]));

    assert.deepEqual(activated, [['done', -1], ['done', 1]]);
});
