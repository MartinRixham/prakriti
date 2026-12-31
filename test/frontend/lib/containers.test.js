// Label, Spinner, ListBox, ActionRow and the Window's content.

import { Label } from '../../../src/frontend/lib/label.js';
import { Spinner } from '../../../src/frontend/lib/spinner.js';
import { ListBox } from '../../../src/frontend/lib/list-box.js';
import { ActionRow } from '../../../src/frontend/lib/action-row.js';
import { Switch } from '../../../src/frontend/lib/switch.js';
import { Window } from '../../../src/frontend/lib/window.js';
import { FakeElement } from './fake-element.js';

describe('frontend/lib/containers', () => {
    it('A Label shows its text, with its style classes', async () => {
        const label = new Label('Hello', ['title-1'], true);
        const element = new FakeElement();

        label.label().init(element);

        expect(label.label().text()).toBe('Hello');
        expect(element.classes()).toEqual(['title-1', 'wrap']);

        label.text = 'Bye';
        expect(label.label().text()).toBe('Bye');
    });

    it('A Spinner shows only while spinning', async () => {
        const spinner = new Spinner();

        expect(spinner.spinner().visible()).toBeTruthy();
        spinner.spinning = false;
        expect(spinner.spinner().visible()).toBeFalsy();
    });

    it('A ListBox holds its rows', async () => {
        const row = new ActionRow('Row');

        expect(new ListBox([row]).rows).toEqual([row]);
    });

    it('An ActionRow shows its title, and its subtitle only when it has one', async () => {
        const row = new ActionRow('Wi-Fi');

        expect(row.titleText().text()).toBe('Wi-Fi');
        expect(row.subtitleText().visible()).toBeFalsy();

        row.subtitle = 'Connected';
        expect(row.subtitleText().visible()).toBeTruthy();
        expect(row.subtitleText().text()).toBe('Connected');
    });

    // A click event on `target` inside the row's element.
    function clickOn(target) {
        return { target: { closest: () => target } };
    }

    it('A click on an activatable row calls onActivated', async () => {
        let activated = 0;
        const row = new ActionRow('Open', '', [], () => activated++);
        const element = new FakeElement();

        row.row().init(element);
        row.row().click(clickOn(), element);

        expect(activated).toBe(1);
        expect(element.classList.contains('activatable')).toBeTruthy();
    });

    it('A click on a row toggles its activatable widget, but not on the widget itself', async () => {
        const toggle = new Switch();
        const row = new ActionRow('Wi-Fi', '', [toggle], toggle);
        const element = Object.assign(new FakeElement(), { contains: () => true });

        row.row().click(clickOn(), element);
        expect(toggle.active).toBeTruthy();

        // The switch's own click toggles it; the row leaves it be.
        row.row().click(clickOn({ tagName: 'BUTTON' }), element);
        expect(toggle.active).toBeTruthy();
    });

    it('A row with nothing to activate ignores clicks', async () => {
        const row = new ActionRow('Plain');
        const element = new FakeElement();

        row.row().init(element);
        row.row().click(clickOn(), element);

        expect(row.activatable()).toBeFalsy();
        expect(element.classList.contains('activatable')).toBeFalsy();
    });

    it('A Window has the content it is given, and none without', async () => {
        const content = new Label('Content');

        expect(new Window({}, content).content).toBe(content);
        expect(new Window({}).content).toBeNull();
    });
});
