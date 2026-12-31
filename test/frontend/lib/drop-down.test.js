import { DropDown } from '../../../src/frontend/lib/drop-down.js';
import { FakeElement } from './fake-element.js';

describe('frontend/lib/drop-down', () => {
    it('Choosing an item selects it and calls onSelected', async () => {
        const chosen = [];
        const dropDown = new DropDown(['Small', 'Medium', 'Large'],
            (index, item) => chosen.push([index, item]));
        const element = new FakeElement();

        element.value = '2';
        dropDown.select().events.change({}, element);

        expect(dropDown.selected).toBe(2);
        expect(dropDown.selectedItem()).toBe('Large');
        expect(chosen).toEqual([[2, 'Large']]);
    });

    it('Lists its items as options, and shows the one selected', async () => {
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

        expect(options.map((o) => [o.tag, o.value, o.textContent])).toEqual([['option', '0', 'A'], ['option', '1', 'B']]);
        expect(element.value).toBe('1');
    });

    it('An index out of range is ignored', async () => {
        const chosen = [];
        const dropDown = new DropDown(['A', 'B'], (i) => chosen.push(i));

        dropDown.setSelected(5);
        dropDown.setSelected(-1);
        dropDown.setSelected(0);

        expect(dropDown.selected).toBe(0);
        expect(chosen).toEqual([]);
    });

    it('An empty drop down selects nothing', async () => {
        const dropDown = new DropDown();

        expect(dropDown.selected).toBe(-1);
        expect(dropDown.selectedItem()).toBeNull();
    });
});
