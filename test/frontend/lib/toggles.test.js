// ToggleButton, CheckButton and Switch: the widgets with an `active` state.

import { assert, suite, test } from '../../harness.js';
import { ToggleButton } from '../../../src/frontend/lib/toggle-button.js';
import { CheckButton } from '../../../src/frontend/lib/check-button.js';
import { Switch } from '../../../src/frontend/lib/switch.js';
import { FakeElement } from './fake-element.js';

suite('frontend/toggles');

test('A click toggles a ToggleButton and calls onToggled', async () => {
    const toggled = [];
    const button = new ToggleButton('Bold', '', (active) => toggled.push(active));

    button.button().click();
    button.button().click();

    assert.deepEqual(toggled, [true, false]);
    assert.equal(button.active, false);
});

test('A ToggleButton shows as pressed while active', async () => {
    const button = new ToggleButton('Bold', '', () => { }, true);
    const element = new FakeElement({ '.label': new FakeElement() });

    button.button().update(element);
    assert.ok(element.classList.contains('checked'));
    assert.equal(element.attributes['aria-pressed'], 'true');

    button.setActive(false);
    button.button().update(element);
    assert.ok(!element.classList.contains('checked'));
    assert.equal(element.attributes['aria-pressed'], 'false');
});

test('setActive with the state it has calls nothing', async () => {
    const toggled = [];
    const widgets = [
        new ToggleButton('', '', (a) => toggled.push(a), true),
        new CheckButton('', (a) => toggled.push(a), true),
        new Switch('', (a) => toggled.push(a), true),
    ];

    for (const widget of widgets) widget.setActive(true);

    assert.deepEqual(toggled, []);
});

test('A CheckButton follows its check box', async () => {
    const toggled = [];
    const check = new CheckButton('Remember me', (a) => toggled.push(a));
    const element = new FakeElement();

    element.checked = true;
    check.check().events.change({}, element);

    assert.ok(check.active);
    assert.deepEqual(toggled, [true]);
    assert.equal(check.text().text(), 'Remember me');
});

test('A CheckButton ticks its check box when set active', async () => {
    const check = new CheckButton();
    const element = new FakeElement();

    check.setActive(true);
    check.check().update(element);

    assert.ok(element.checked);
});

test('A click toggles a Switch, which says so to assistive technology', async () => {
    const toggled = [];
    const toggle = new Switch('Wi-Fi', (a) => toggled.push(a));
    const element = new FakeElement();

    toggle.control().init(element);
    toggle.control().click();
    toggle.control().update(element);

    assert.deepEqual(toggled, [true]);
    assert.ok(element.classList.contains('checked'));
    assert.equal(element.attributes['aria-checked'], 'true');
    assert.equal(element.attributes['aria-label'], 'Wi-Fi');
});

test('An insensitive Switch does not toggle', async () => {
    const toggle = new Switch();
    const element = new FakeElement();

    toggle.sensitive = false;
    toggle.activate();
    toggle.control().update(element);

    assert.equal(toggle.active, false);
    assert.ok(element.disabled);
});
