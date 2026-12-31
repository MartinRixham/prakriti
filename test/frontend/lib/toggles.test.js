// ToggleButton, CheckButton and Switch: the widgets with an `active` state.

import { ToggleButton } from '../../../src/frontend/lib/toggle-button.js';
import { CheckButton } from '../../../src/frontend/lib/check-button.js';
import { Switch } from '../../../src/frontend/lib/switch.js';
import { FakeElement } from './fake-element.js';

describe('frontend/lib/toggles', () => {
    it('A click toggles a ToggleButton and calls onToggled', async () => {
        const toggled = [];
        const button = new ToggleButton('Bold', '', (active) => toggled.push(active));

        button.button().click();
        button.button().click();

        expect(toggled).toEqual([true, false]);
        expect(button.active).toBeFalse();
    });

    it('A ToggleButton shows as pressed while active', async () => {
        const button = new ToggleButton('Bold', '', () => { }, true);
        const element = new FakeElement({ '.label': new FakeElement() });

        button.button().update(element);
        expect(element.classList.contains('checked')).toBeTruthy();
        expect(element.attributes['aria-pressed']).toBe('true');

        button.setActive(false);
        button.button().update(element);
        expect(element.classList.contains('checked')).toBeFalsy();
        expect(element.attributes['aria-pressed']).toBe('false');
    });

    it('setActive with the state it has calls nothing', async () => {
        const toggled = [];
        const widgets = [
            new ToggleButton('', '', (a) => toggled.push(a), true),
            new CheckButton('', (a) => toggled.push(a), true),
            new Switch('', (a) => toggled.push(a), true),
        ];

        for (const widget of widgets) widget.setActive(true);

        expect(toggled).toEqual([]);
    });

    it('A CheckButton follows its check box', async () => {
        const toggled = [];
        const check = new CheckButton('Remember me', (a) => toggled.push(a));
        const element = new FakeElement();

        element.checked = true;
        check.check().events.change({}, element);

        expect(check.active).toBeTruthy();
        expect(toggled).toEqual([true]);
        expect(check.text().text()).toBe('Remember me');
    });

    it('A CheckButton ticks its check box when set active', async () => {
        const check = new CheckButton();
        const element = new FakeElement();

        check.setActive(true);
        check.check().update(element);

        expect(element.checked).toBeTruthy();
    });

    it('A click toggles a Switch, which says so to assistive technology', async () => {
        const toggled = [];
        const toggle = new Switch('Wi-Fi', (a) => toggled.push(a));
        const element = new FakeElement();

        toggle.control().init(element);
        toggle.control().click();
        toggle.control().update(element);

        expect(toggled).toEqual([true]);
        expect(element.classList.contains('checked')).toBeTruthy();
        expect(element.attributes['aria-checked']).toBe('true');
        expect(element.attributes['aria-label']).toBe('Wi-Fi');
    });

    it('An insensitive Switch does not toggle', async () => {
        const toggle = new Switch();
        const element = new FakeElement();

        toggle.sensitive = false;
        toggle.activate();
        toggle.control().update(element);

        expect(toggle.active).toBeFalse();
        expect(element.disabled).toBeTruthy();
    });
});
