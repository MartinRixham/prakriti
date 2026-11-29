import { assert, suite, test } from '../../harness.js';
import { DropDown } from '../../../src/frontend/lib/drop-down.js';
import { FakeElement } from './fake-element.js';

suite('frontend/drop-down');

test('Choosing an item selects it and calls onSelected', async () => {
    const chosen = [];
    const dropDown = new DropDown(['Small', 'Medium', 'Large'],
        (index, item) => chosen.push([index, item]));
    const element = new FakeElement();

    element.value = '2';
    dropDown.select().events.change({}, element);

    assert.equal(dropDown.selected, 2);
    assert.equal(dropDown.selectedItem(), 'Large');
    assert.deepEqual(chosen, [[2, 'Large']]);
});

test('Lists its items as options, and shows the one selected', async () => {
    globalThis.document = {
        createElement: (tag) => Object.assign(new FakeElement(), { tag }),
    };
    const options = [];
    const element = Object.assign(new FakeElement(), { append: (option) => options.push(option) });
    const dropDown = new DropDown(['A', 'B'], () => { }, 1);

    try {
        dropDown.select().init(element);
        dropDown.select().update(element);
    }
    finally {
        delete globalThis.document;
    }

    assert.deepEqual(options.map((o) => [o.tag, o.value, o.textContent]), [['option', '0', 'A'], ['option', '1', 'B']]);
    assert.equal(element.value, '1');
});

test('An index out of range is ignored', async () => {
    const chosen = [];
    const dropDown = new DropDown(['A', 'B'], (i) => chosen.push(i));

    dropDown.setSelected(5);
    dropDown.setSelected(-1);
    dropDown.setSelected(0);

    assert.equal(dropDown.selected, 0);
    assert.deepEqual(chosen, []);
});

test('An empty drop down selects nothing', async () => {
    const dropDown = new DropDown();

    assert.equal(dropDown.selected, -1);
    assert.equal(dropDown.selectedItem(), null);
});
