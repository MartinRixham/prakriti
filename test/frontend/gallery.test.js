import Gio from 'gi://Gio';

import { assert, suite, test } from '../harness.js';
import { Gallery } from '../../src/frontend/gallery.js';
import { FakeElement } from './lib/fake-element.js';

suite('frontend/gallery');

const TEMPLATE = new TextDecoder().decode(
    Gio.File.new_for_uri(import.meta.url).get_parent().resolve_relative_path('../../src/frontend/html/gallery.html')
        .load_contents(null)[1]);

test('Each element in the template is bound to one of the gallery\'s widgets', async () => {
    const gallery = new Gallery();

    for (const [, name] of TEMPLATE.matchAll(/data-bind="([^"]+)"/g))
        assert.ok(gallery[name] !== undefined, `the gallery has no field "${name}"`);
});

test('The gallery has a heading for each of its groups', async () => {
    const gallery = new Gallery();

    assert.deepEqual(
        [gallery.buttonsHeading, gallery.printingHeading, gallery.accountHeading, gallery.progressHeading]
            .map((heading) => heading.text),
        ['Buttons', 'Printing', 'Account', 'Progress']);
    assert.equal(gallery.printing.rows.length, 4);
});

test('Dragging the slider fills the progress bar and shows the percentage', async () => {
    const gallery = new Gallery();
    const element = new FakeElement();

    element.value = '75';
    gallery.scale.slider().events.input({}, element);

    assert.equal(gallery.progress.fraction, 0.75);
    assert.equal(gallery.percent.text, '75%');
});

test('Signing in needs a name', async () => {
    const gallery = new Gallery();
    const element = new FakeElement();

    assert.ok(!gallery.signIn.sensitive);

    element.value = 'Ada';
    gallery.name.entry().events.input({}, element);
    assert.ok(gallery.signIn.sensitive);

    element.value = '  ';
    gallery.name.entry().events.input({}, element);
    assert.ok(!gallery.signIn.sensitive);
});

test('Signing in shows the spinner until it is done', async () => {
    const gallery = new Gallery();
    const element = new FakeElement();

    element.value = 'Ada';
    gallery.name.entry().events.input({}, element);

    assert.ok(!gallery.busy.spinning);
    gallery.signIn.activate();
    assert.ok(gallery.busy.spinning);
});
