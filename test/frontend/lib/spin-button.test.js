import { assert, suite, test } from '../../harness.js';
import { SpinButton } from '../../../src/frontend/lib/spin-button.js';
import { FakeElement } from './fake-element.js';

suite('frontend/spin-button');

test('The buttons step the value up and down', async () => {
    const changes = [];
    const spin = new SpinButton(0, 100, 2, (v) => changes.push(v), 5);

    spin.increment().click();
    spin.increment().click();
    spin.decrement().click();

    assert.equal(spin.value, 7);
    assert.deepEqual(changes, [7, 9, 7]);
});

test('The value stays between min and max', async () => {
    const spin = new SpinButton(0, 10, 1, () => { }, 50);

    assert.equal(spin.value, 10);
    spin.spin(3);
    assert.equal(spin.value, 10);
    spin.spin(-10);
    assert.equal(spin.value, 0);
});

test('A button is insensitive at its end of the range', async () => {
    const spin = new SpinButton(0, 1);
    const down = new FakeElement(), up = new FakeElement();

    spin.decrement().update(down);
    spin.increment().update(up);
    assert.ok(down.disabled);
    assert.ok(!up.disabled);

    spin.spin(1);
    spin.decrement().update(down);
    spin.increment().update(up);
    assert.ok(!down.disabled);
    assert.ok(up.disabled);
});

test('A typed number is taken; anything else puts back the value', async () => {
    const spin = new SpinButton(0, 10, 1, () => { }, 1, 1);
    const element = new FakeElement();

    element.value = ' 2,5 ';
    spin.entry().events.change({}, element);
    assert.equal(spin.value, 2.5);
    assert.equal(element.value, '2.5');

    element.value = 'lots';
    spin.entry().events.change({}, element);
    assert.equal(spin.value, 2.5);
    assert.equal(element.value, '2.5');
});

test('Shows the value with its digits and says it to assistive technology', async () => {
    const spin = new SpinButton(1, 9, 1, () => { }, 3, 2);
    const element = new FakeElement();

    spin.entry().init(element);
    spin.entry().update(element);

    assert.equal(element.value, '3.00');
    assert.equal(element.attributes.role, 'spinbutton');
    assert.equal(element.attributes['aria-valuenow'], '3');
    assert.equal(element.attributes['aria-valuemin'], '1');
    assert.equal(element.attributes['aria-valuemax'], '9');
});

test('The arrow keys step, and Page Up and Down step by ten', async () => {
    const spin = new SpinButton(0, 100, 1, () => { }, 50);
    let prevented = 0;
    const key = (key) => ({ key, preventDefault: () => prevented++ });

    spin.entry().events.keydown(key('ArrowUp'));
    spin.entry().events.keydown(key('PageDown'));
    spin.entry().events.keydown(key('x'));

    assert.equal(spin.value, 41);
    assert.equal(prevented, 2);
});

test('Rounds to its digits, so steps of 0.1 add up', async () => {
    const spin = new SpinButton(0, 100, 0.1, () => { }, 0, 1);

    spin.spin(1);
    spin.spin(1);
    spin.spin(1);

    assert.equal(spin.value, 0.3);
});
