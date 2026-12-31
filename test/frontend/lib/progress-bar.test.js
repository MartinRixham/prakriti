import { ProgressBar } from '../../../src/frontend/lib/progress-bar.js';
import { FakeElement } from './fake-element.js';

describe('frontend/lib/progress-bar', () => {
    it('The bar shows the fraction', async () => {
        const bar = new ProgressBar(0.25);
        const element = new FakeElement();

        bar.bar().update(element);
        expect(element.style.properties['--fraction']).toBe('25%');
        expect(element.attributes['aria-valuenow']).toBe('25');

        bar.fraction = 1;
        bar.bar().update(element);
        expect(element.style.properties['--fraction']).toBe('100%');
    });

    it('A fraction outside 0 to 1 fills the bar no more than full or empty', async () => {
        const bar = new ProgressBar(3);
        const element = new FakeElement();

        bar.bar().update(element);
        expect(element.style.properties['--fraction']).toBe('100%');

        bar.fraction = -1;
        bar.bar().update(element);
        expect(element.style.properties['--fraction']).toBe('0%');
    });
});
