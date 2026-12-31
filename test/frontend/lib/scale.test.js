import { Scale } from '../../../src/frontend/lib/scale.js';
import { FakeElement } from './fake-element.js';

describe('frontend/lib/scale', () => {
    it('Dragging the slider sets the value and calls onChanged', async () => {
        const changes = [];
        const scale = new Scale(0, 10, 1, (v) => changes.push(v));
        const element = new FakeElement();

        element.value = '4';
        scale.slider().events.input({}, element);

        expect(scale.value).toBe(4);
        expect(changes).toEqual([4]);
    });

    it('The slider has its range, and fills the trough up to the value', async () => {
        const scale = new Scale(0, 50, 5, () => { }, 25);
        const element = new FakeElement();

        scale.slider().init(element);
        scale.slider().update(element);

        expect(element.min).toBe('0');
        expect(element.max).toBe('50');
        expect(element.step).toBe('5');
        expect(element.value).toBe('25');
        expect(element.style.properties['--fraction']).toBe('0.5');
    });

    it('The value stays in the range', async () => {
        const scale = new Scale(0, 100, 1, () => { }, 200);

        expect(scale.value).toBe(100);
        scale.setValue(-1);
        expect(scale.value).toBe(0);
    });
});
