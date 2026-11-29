import { assert, suite, test } from '../harness.js';
import { Gallery } from '../../src/frontend/gallery.js';
import { FakeElement } from './lib/fake-element.js';

suite('frontend/gallery');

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
