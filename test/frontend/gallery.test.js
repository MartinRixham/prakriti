import Gio from 'gi://Gio';

import './fake-app.js';
import { Gallery } from '../../src/frontend/gallery.js';
import { FakeElement } from './lib/fake-element.js';

describe('frontend/gallery', () => {
    const TEMPLATE = new TextDecoder().decode(
        Gio.File.new_for_uri(import.meta.url).get_parent().resolve_relative_path('../../src/frontend/html/gallery.html')
            .load_contents(null)[1]);

    it('Each element in the template is bound to one of the gallery\'s widgets', async () => {
        const gallery = new Gallery();

        for (const [, name] of TEMPLATE.matchAll(/data-bind="([^"]+)"/g))
            expect(gallery[name] !== undefined).withContext(`the gallery has no field "${name}"`).toBeTruthy();
    });

    it('The gallery has a heading for each of its groups', async () => {
        const gallery = new Gallery();

        expect([gallery.buttonsHeading, gallery.printingHeading, gallery.accountHeading, gallery.progressHeading]
            .map((heading) => heading.text)).toEqual(['Buttons', 'Printing', 'Account', 'Progress']);
        expect(gallery.printing.rows.length).toBe(4);
    });

    it('Dragging the slider fills the progress bar and shows the percentage', async () => {
        const gallery = new Gallery();
        const element = new FakeElement();

        element.value = '75';
        gallery.scale.slider().events.input({}, element);

        expect(gallery.progress.fraction).toBe(0.75);
        expect(gallery.percent.text).toBe('75%');
    });

    it('Signing in needs a name', async () => {
        const gallery = new Gallery();
        const element = new FakeElement();

        expect(gallery.signIn.sensitive).toBeFalsy();

        element.value = 'Ada';
        gallery.name.entry().events.input({}, element);
        expect(gallery.signIn.sensitive).toBeTruthy();

        element.value = '  ';
        gallery.name.entry().events.input({}, element);
        expect(gallery.signIn.sensitive).toBeFalsy();
    });

    it('Signing in shows the spinner until it is done', async () => {
        const gallery = new Gallery();
        const element = new FakeElement();

        element.value = 'Ada';
        gallery.name.entry().events.input({}, element);

        expect(gallery.busy.spinning).toBeFalsy();
        gallery.signIn.activate();
        expect(gallery.busy.spinning).toBeTruthy();
    });

    it('Printing, with Notify When Done on, ends in a notification', async () => {
        const gallery = new Gallery();
        app.notifications.sent = [];

        gallery.startPrinting();
        expect(gallery.print.sensitive).toBeFalsy();
        expect(gallery.printBusy.spinning).toBeTruthy();

        gallery.donePrinting();
        expect(gallery.print.sensitive).toBeTruthy();
        expect(gallery.printBusy.spinning).toBeFalsy();
        expect(gallery.printStatus.text).toBe('Printed');

        const [[id, notification]] = app.notifications.sent;
        expect(id).toBe('printed');
        expect(notification.title).toBe('Document Printed');

        notification.buttons[0].onClicked();
        expect(gallery.printBusy.spinning).withContext('Print Again prints again').toBeTruthy();
    });

    it('Printing with Notify When Done off sends no notification', async () => {
        const gallery = new Gallery();
        app.notifications.sent = [];

        gallery.notify.active = false;
        gallery.donePrinting();

        expect(app.notifications.sent).toEqual([]);
    });

    it('Send shows a toast that the message has gone', async () => {
        const gallery = new Gallery();

        gallery.send.activate();

        expect(gallery.toasts.shown.map((toast) => toast.title)).toEqual(['Message sent']);
        gallery.toasts.dismissAll();
    });

    it('Deleting shows a toast whose Undo restores the item', async () => {
        const gallery = new Gallery();

        gallery.destructive.activate();
        const [deleted] = gallery.toasts.shown;
        expect(deleted.title).toBe('Item deleted');
        expect(deleted.buttonLabel).toBe('Undo');

        deleted.activate();
        expect(gallery.toasts.shown.map((toast) => toast.title)).toEqual(['Item restored']);
        gallery.toasts.dismissAll();
    });
});
