// Label, Spinner, Box, ListBox, ActionRow and the Window's content.

import { assert, suite, test } from '../../harness.js';
import { Label } from '../../../src/frontend/lib/label.js';
import { Spinner } from '../../../src/frontend/lib/spinner.js';
import { Box } from '../../../src/frontend/lib/box.js';
import { ListBox } from '../../../src/frontend/lib/list-box.js';
import { ActionRow } from '../../../src/frontend/lib/action-row.js';
import { Switch } from '../../../src/frontend/lib/switch.js';
import { Window } from '../../../src/frontend/lib/window.js';
import { FakeElement } from './fake-element.js';

suite('frontend/containers');

test('A Label shows its text, with its style classes', async () => {
    const label = new Label('Hello', ['title-1'], true);
    const element = new FakeElement();

    label.label().init(element);

    assert.equal(label.label().text(), 'Hello');
    assert.deepEqual(element.classes(), ['title-1', 'wrap']);

    label.text = 'Bye';
    assert.equal(label.label().text(), 'Bye');
});

test('A Spinner shows only while spinning', async () => {
    const spinner = new Spinner();

    assert.ok(spinner.spinner().visible());
    spinner.spinning = false;
    assert.ok(!spinner.spinner().visible());
});

test('A Box holds its children, horizontal unless told otherwise', async () => {
    const a = new Label('a'), b = new Label('b');

    assert.deepEqual(new Box('horizontal', 0, [a, b]).children, [a, b]);
    assert.equal(new Box().orientation(), 'horizontal');
    assert.equal(new Box('vertical').orientation(), 'vertical');
    assert.equal(new Box('sideways').orientation(), 'horizontal');
});

test('A ListBox holds its rows', async () => {
    const row = new ActionRow('Row');

    assert.deepEqual(new ListBox([row]).rows, [row]);
});

test('An ActionRow shows its title, and its subtitle only when it has one', async () => {
    const row = new ActionRow('Wi-Fi');

    assert.equal(row.titleText().text(), 'Wi-Fi');
    assert.ok(!row.subtitleText().visible());

    row.subtitle = 'Connected';
    assert.ok(row.subtitleText().visible());
    assert.equal(row.subtitleText().text(), 'Connected');
});

// A click event on `target` inside the row's element.
function clickOn(target) {
    return { target: { closest: () => target } };
}

test('A click on an activatable row calls onActivated', async () => {
    let activated = 0;
    const row = new ActionRow('Open', '', [], () => activated++);
    const element = new FakeElement();

    row.row().init(element);
    row.row().click(clickOn(), element);

    assert.equal(activated, 1);
    assert.ok(element.classList.contains('activatable'));
});

test('A click on a row toggles its activatable widget, but not on the widget itself', async () => {
    const toggle = new Switch();
    const row = new ActionRow('Wi-Fi', '', [toggle], toggle);
    const element = Object.assign(new FakeElement(), { contains: () => true });

    row.row().click(clickOn(), element);
    assert.ok(toggle.active);

    // The switch's own click toggles it; the row leaves it be.
    row.row().click(clickOn({ tagName: 'BUTTON' }), element);
    assert.ok(toggle.active);
});

test('A row with nothing to activate ignores clicks', async () => {
    const row = new ActionRow('Plain');
    const element = new FakeElement();

    row.row().init(element);
    row.row().click(clickOn(), element);

    assert.ok(!row.activatable());
    assert.ok(!element.classList.contains('activatable'));
});

test('A Window has the content it is given, and none without', async () => {
    const content = new Box();

    assert.equal(new Window({}, content).content, content);
    assert.equal(new Window({}).content, null);
});
