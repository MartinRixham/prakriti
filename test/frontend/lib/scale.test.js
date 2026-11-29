import { assert, suite, test } from '../../harness.js';
import { Scale } from '../../../src/frontend/lib/scale.js';
import { ProgressBar } from '../../../src/frontend/lib/progress-bar.js';
import { FakeElement } from './fake-element.js';

suite('frontend/scale');

test('Dragging the slider sets the value and calls onChanged', async () => {
    const changes = [];
    const scale = new Scale(0, 10, 1, (v) => changes.push(v));
    const element = new FakeElement();

    element.value = '4';
    scale.slider().events.input({}, element);

    assert.equal(scale.value, 4);
    assert.deepEqual(changes, [4]);
});

test('The slider has its range, and fills the trough up to the value', async () => {
    const scale = new Scale(0, 50, 5, () => { }, 25);
    const element = new FakeElement();

    scale.slider().init(element);
    scale.slider().update(element);

    assert.equal(element.min, '0');
    assert.equal(element.max, '50');
    assert.equal(element.step, '5');
    assert.equal(element.value, '25');
    assert.equal(element.style.properties['--fraction'], '0.5');
});

test('The value stays in the range', async () => {
    const scale = new Scale(0, 100, 1, () => { }, 200);

    assert.equal(scale.value, 100);
    scale.setValue(-1);
    assert.equal(scale.value, 0);
});

suite('frontend/progress-bar');

test('The bar shows the fraction', async () => {
    const bar = new ProgressBar(0.25);
    const element = new FakeElement();

    bar.bar().update(element);
    assert.equal(element.style.properties['--fraction'], '25%');
    assert.equal(element.attributes['aria-valuenow'], '25');

    bar.fraction = 1;
    bar.bar().update(element);
    assert.equal(element.style.properties['--fraction'], '100%');
});

test('A fraction outside 0 to 1 fills the bar no more than full or empty', async () => {
    const bar = new ProgressBar(3);
    const element = new FakeElement();

    bar.bar().update(element);
    assert.equal(element.style.properties['--fraction'], '100%');

    bar.fraction = -1;
    bar.bar().update(element);
    assert.equal(element.style.properties['--fraction'], '0%');
});
