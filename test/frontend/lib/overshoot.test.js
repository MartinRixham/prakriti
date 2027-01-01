import { findOvershoot, Spring } from '../../../src/frontend/lib/overshoot.js';

describe('frontend/lib/overshoot', () => {
    describe('Spring', () => {
        it('goes no further than 100 pixels either way', () => {
            const spring = new Spring();
            spring.pull(250);
            expect(spring.distance).toBe(100);

            const other = new Spring();
            other.pull(-250);
            expect(other.distance).toBe(-100);
        });

        it('stops where it is at rest when pulled back', () => {
            const spring = new Spring();
            spring.pull(30);
            spring.pull(-50);
            expect(spring.distance).toBe(0);
            expect(spring.atRest).toBe(true);
        });

        it('comes back by itself, without going past', () => {
            const spring = new Spring();
            spring.pull(-80);
            let last = spring.distance;

            for (let i = 0; i < 60; i++) {
                spring.advance(1 / 60);
                expect(spring.distance >= last && spring.distance <= 0).toBe(true);
                last = spring.distance;
            }

            expect(spring.atRest).toBe(true);
        });

        it('goes out and comes back when thrown', () => {
            const spring = new Spring();
            spring.velocity = 1000;
            expect(spring.atRest).toBe(false);

            spring.advance(0.1);
            expect(spring.distance).toBeCloseTo(100 / Math.E, 3);
            expect(spring.atRest).toBe(false);

            spring.advance(1);
            expect(spring.atRest).toBe(true);
        });
    });

    describe('findOvershoot', () => {
        const Y = {
            position: 'scrollTop', size: 'scrollHeight', shown: 'clientHeight',
            overflow: 'overflowY', chaining: 'overscrollBehaviorY',
        };

        // An element with 100 pixels to scroll.
        const scroller = (scrollTop, parentElement = null, style = {}) => ({
            scrollTop, scrollHeight: 300, clientHeight: 200, parentElement,
            style: { overflowY: 'auto', overscrollBehaviorY: 'auto', ...style },
        });

        beforeAll(() => {
            globalThis.getComputedStyle = ({ style }) => style;
        });

        afterAll(() => {
            delete globalThis.getComputedStyle;
        });

        it('has what a scroll has left over at either end', () => {
            expect(findOvershoot(scroller(90), Y, 25).distance).toBe(15);
            expect(findOvershoot(scroller(10), Y, -25).distance).toBe(-15);
            expect(findOvershoot(scroller(50), Y, 25).distance).toBe(0);
        });

        it('finds what scrolls around the target', () => {
            const outer = scroller(100);
            const target = scroller(0, outer, { overflowY: 'visible' });
            expect(findOvershoot(target, Y, 10).scroller).toBe(outer);
        });

        it('finds nothing if all of it shows', () => {
            expect(findOvershoot({ ...scroller(0), scrollHeight: 200 }, Y, 10)).toBe(null);
        });

        it('finds nothing while something around it can still scroll', () => {
            expect(findOvershoot(scroller(100, scroller(50)), Y, 10)).toBe(null);

            const inner = scroller(100, scroller(100));
            expect(findOvershoot(inner, Y, 10).scroller).toBe(inner);
        });

        it('heeds overscroll-behavior', () => {
            const contained = scroller(100, scroller(50), { overscrollBehaviorY: 'contain' });
            expect(findOvershoot(contained, Y, 10).distance).toBe(10);

            const none = scroller(100, null, { overscrollBehaviorY: 'none' });
            expect(findOvershoot(none, Y, 10).distance).toBe(0);
        });
    });
});
