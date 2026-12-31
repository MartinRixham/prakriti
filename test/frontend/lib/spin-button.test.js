import { SpinButton } from '../../../src/frontend/lib/spin-button.js';
import { FakeElement } from './fake-element.js';

describe('frontend/lib/spin-button', () => {
    it('The buttons step the value up and down', async () => {
        const changes = [];
        const spin = new SpinButton(0, 100, 2, (v) => changes.push(v), 5);

        spin.increment().click();
        spin.increment().click();
        spin.decrement().click();

        expect(spin.value).toBe(7);
        expect(changes).toEqual([7, 9, 7]);
    });

    it('The value stays between min and max', async () => {
        const spin = new SpinButton(0, 10, 1, () => { }, 50);

        expect(spin.value).toBe(10);
        spin.spin(3);
        expect(spin.value).toBe(10);
        spin.spin(-10);
        expect(spin.value).toBe(0);
    });

    it('A button is insensitive at its end of the range', async () => {
        const spin = new SpinButton(0, 1);
        const down = new FakeElement(), up = new FakeElement();

        spin.decrement().update(down);
        spin.increment().update(up);
        expect(down.disabled).toBeTruthy();
        expect(up.disabled).toBeFalsy();

        spin.spin(1);
        spin.decrement().update(down);
        spin.increment().update(up);
        expect(down.disabled).toBeFalsy();
        expect(up.disabled).toBeTruthy();
    });

    it('A typed number is taken; anything else puts back the value', async () => {
        const spin = new SpinButton(0, 10, 1, () => { }, 1, 1);
        const element = new FakeElement();

        element.value = ' 2,5 ';
        spin.entry().events.change({}, element);
        expect(spin.value).toBe(2.5);
        expect(element.value).toBe('2.5');

        element.value = 'lots';
        spin.entry().events.change({}, element);
        expect(spin.value).toBe(2.5);
        expect(element.value).toBe('2.5');
    });

    it('Shows the value with its digits and says it to assistive technology', async () => {
        const spin = new SpinButton(1, 9, 1, () => { }, 3, 2);
        const element = new FakeElement();

        spin.entry().init(element);
        spin.entry().update(element);

        expect(element.value).toBe('3.00');
        expect(element.attributes.role).toBe('spinbutton');
        expect(element.attributes['aria-valuenow']).toBe('3');
        expect(element.attributes['aria-valuemin']).toBe('1');
        expect(element.attributes['aria-valuemax']).toBe('9');
    });

    it('The arrow keys step, and Page Up and Down step by ten', async () => {
        const spin = new SpinButton(0, 100, 1, () => { }, 50);
        let prevented = 0;
        const key = (key) => ({ key, preventDefault: () => prevented++ });

        spin.entry().events.keydown(key('ArrowUp'));
        spin.entry().events.keydown(key('PageDown'));
        spin.entry().events.keydown(key('x'));

        expect(spin.value).toBe(41);
        expect(prevented).toBe(2);
    });

    it('Rounds to its digits, so steps of 0.1 add up', async () => {
        const spin = new SpinButton(0, 100, 0.1, () => { }, 0, 1);

        spin.spin(1);
        spin.spin(1);
        spin.spin(1);

        expect(spin.value).toBe(0.3);
    });
});
