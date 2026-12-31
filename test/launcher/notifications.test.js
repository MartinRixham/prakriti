import GLib from 'gi://GLib';
import Gio from 'gi://Gio';

import {
    NOTIFICATION_ACTION, buildNotification, installNotificationAction, notificationSpec,
} from '../../src/launcher/notifications.js';

describe('launcher/notifications', () => {
    it('a spec takes the defaults for what the page leaves out', () => {
        expect(notificationSpec({ id: 'done', title: 'Done' })).toEqual({ id: 'done', title: 'Done', body: '', icon: '', priority: 'normal', buttons: [] });
    });

    it('a spec keeps what the page gives', () => {
        const args = { id: 'done', title: 'Done', body: 'All of it', icon: 'printer-symbolic', priority: 'high', buttons: ['Again'] };
        expect(notificationSpec(args)).toEqual(args);
    });

    it('a spec needs an id and a title', () => {
        expect(() => notificationSpec(null)).toThrowError(/id/);
        expect(() => notificationSpec({ id: '', title: 'Done' })).toThrowError(/id/);
        expect(() => notificationSpec({ id: 'done' })).toThrowError(/title/);
        expect(() => notificationSpec({ id: 'done', title: 7 })).toThrowError(/title/);
    });

    it('a spec refuses a bad body, icon, priority or buttons', () => {
        expect(() => notificationSpec({ id: 'a', title: 'A', body: 1 })).toThrowError(/body/);
        expect(() => notificationSpec({ id: 'a', title: 'A', icon: {} })).toThrowError(/icon/);
        expect(() => notificationSpec({ id: 'a', title: 'A', priority: 'loud' })).toThrowError(/priority/);
        expect(() => notificationSpec({ id: 'a', title: 'A', buttons: 'Again' })).toThrowError(/buttons/);
        expect(() => notificationSpec({ id: 'a', title: 'A', buttons: [''] })).toThrowError(/buttons/);
        expect(() => notificationSpec({ id: 'a', title: 'A', buttons: [null] })).toThrowError(/buttons/);
    });

    it('a spec builds a Gio.Notification', () => {
        const notification = buildNotification(notificationSpec({
            id: 'done', title: 'Done', body: 'All of it', icon: 'printer-symbolic', priority: 'urgent', buttons: ['Again', 'Undo'],
        }));
        expect(notification).toBeInstanceOf(Gio.Notification);
    });

    it('app.notification calls back with the id and button', () => {
        const app = new Gio.SimpleActionGroup();
        const activated = [];
        installNotificationAction(app, (id, button) => activated.push([id, button]));

        app.activate_action(NOTIFICATION_ACTION, new GLib.Variant('(si)', ['done', -1]));
        app.activate_action(NOTIFICATION_ACTION, new GLib.Variant('(si)', ['done', 1]));

        expect(activated).toEqual([['done', -1], ['done', 1]]);
    });
});
