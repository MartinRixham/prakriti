// The glow at the edge of what is scrolled past its end, as GtkScrolledWindow
// has. WebKit only stops there. The distances, the spring and the look (in
// style.css) are those of GTK and libadwaita.

// How far past its end anything can go, in pixels.
const MAX_DISTANCE = 100;

// GTK's spring is critically damped, with a friction of 20.
const DAMPING = 10;

// The page is not told when fingers leave the touchpad, nor of any scrolling
// that goes on after they do. So they have left if there is no wheel event for
// this long, and scroll events this close together are all one movement. In
// milliseconds.
const PAUSE = 100;

// The most a glow moves on between one frame and the next, in seconds. Frames can
// be held up for longer than a glow lasts, and it would be over before it showed.
const LONGEST_STEP = 0.05;

// What is left of a glow when it is taken away, in pixels.
const LEAST = 0.5;

const AXES = {
    x: {
        delta: 'deltaX', position: 'scrollLeft', size: 'scrollWidth', shown: 'clientWidth',
        overflow: 'overflowX', chaining: 'overscrollBehaviorX', start: 'left', end: 'right',
    },
    y: {
        delta: 'deltaY', position: 'scrollTop', size: 'scrollHeight', shown: 'clientHeight',
        overflow: 'overflowY', chaining: 'overscrollBehaviorY', start: 'top', end: 'bottom',
    },
};

const clamp = (value, least, most) => Math.min(Math.max(value, least), most);

// How far something is past its end: below 0 if that is its top or left.
export class Spring {

    distance = 0;

    velocity = 0;

    // Moves it by hand, no further back than to where it is at rest.
    pull(delta) {
        const moved = this.distance + delta;
        const back = this.distance * moved < 0;
        this.distance = back ? 0 : clamp(moved, -MAX_DISTANCE, MAX_DISTANCE);
        this.velocity = 0;
    }

    // Lets it move on its own for this many seconds.
    advance(seconds) {
        const { distance, velocity } = this;
        const drift = velocity + DAMPING * distance;
        const decay = Math.exp(-DAMPING * seconds);
        this.distance = clamp((distance + drift * seconds) * decay, -MAX_DISTANCE, MAX_DISTANCE);
        this.velocity = (velocity - DAMPING * drift * seconds) * decay;
    }

    // Whether it is as good as back, and not on its way out.
    get atRest() {
        const { distance, velocity } = this;
        return Math.abs(distance) < LEAST && (velocity === 0 || distance * velocity < 0);
    }
}

// Where an element can scroll to along an axis, or null if it cannot.
function rangeOf(element, axis, style) {
    const length = element[axis.size] - element[axis.shown];

    if (length < 1 || !['auto', 'scroll'].includes(style[axis.overflow])) {
        return null;
    }

    return axis === AXES.x && style.direction === 'rtl' ? [-length, 0] : [0, length];
}

// How far past its range `position` is.
function excess(position, [least, most]) {
    return position - clamp(position, least, most);
}

// What a scroll over `target` takes past its end, and by how much; null if
// something there has yet to reach its end.
export function findOvershoot(target, axis, delta) {
    let found = null;

    for (let element = target; element; element = element.parentElement) {
        const style = getComputedStyle(element);
        const range = rangeOf(element, axis, style);

        if (!range) continue;

        const position = element[axis.position];

        if (!found) {
            found = {
                scroller: element,
                distance: style[axis.chaining] === 'none' ? 0 : excess(position + delta, range),
            };
        }
        // Positions are fractions, but sizes are rounded.
        else if (!excess(position + Math.sign(delta), range)) {
            return null;
        }

        // It keeps what it does not scroll by from what it is in.
        if (style[axis.chaining] !== 'auto') break;
    }

    return found;
}

// The glow along one axis, of one element at a time.
class Glow {

    #axis;

    #spring = new Spring();

    #scroller = null;

    #element = null;

    // When it was last pulled, and last drawn.
    #pulled = -Infinity;

    #drawn = 0;

    constructor(axis) {
        this.#axis = axis;
    }

    pull(scroller, delta) {
        this.#show(scroller);
        this.#pulled = performance.now();
        this.#spring.pull(delta);
    }

    // Takes back what it can of a glow already there.
    relax(delta) {
        if (this.#scroller && this.#spring.distance * delta < 0) {
            this.#spring.pull(delta);
        }
    }

    // Carries on past the end at this many pixels a second.
    throw(scroller, velocity) {
        this.#show(scroller);

        if (this.#spring.distance === 0) {
            this.#pulled = -Infinity;
            this.#spring.velocity = velocity;
        }
    }

    #show(scroller) {
        if (this.#scroller === scroller) return;

        const drawing = !!this.#scroller;
        this.#scroller = scroller;
        this.#spring = new Spring();

        if (!drawing) {
            this.#element = document.createElement('div');
            document.body.append(this.#element);
            this.#drawn = performance.now();
            requestAnimationFrame(() => this.#draw());
        }
    }

    #hide() {
        this.#element.remove();
        this.#element = null;
        this.#scroller = null;
    }

    #draw() {
        const now = performance.now();

        if (now - this.#pulled > PAUSE) {
            this.#spring.advance(Math.min((now - this.#drawn) / 1000, LONGEST_STEP));
        }

        this.#drawn = now;

        if (!this.#scroller.isConnected || this.#spring.atRest) {
            this.#hide();
            return;
        }

        this.#place();
        requestAnimationFrame(() => this.#draw());
    }

    // Over the scroller's edge, and not in it: a textarea has no children, and
    // it would scroll with those of anything else.
    #place() {
        const { distance } = this.#spring;
        const { start, end } = this.#axis;
        const style = getComputedStyle(this.#scroller);
        const bounds = this.#scroller.getBoundingClientRect();
        const edges = {
            left: bounds.left + parseFloat(style.borderLeftWidth),
            top: bounds.top + parseFloat(style.borderTopWidth),
            right: bounds.right - parseFloat(style.borderRightWidth),
            bottom: bounds.bottom - parseFloat(style.borderBottomWidth),
        };

        if (distance < 0) {
            edges[end] = Math.min(edges[end], edges[start] - distance);
        }
        else {
            edges[start] = Math.max(edges[start], edges[end] - distance);
        }

        this.#element.className = `overshoot ${distance < 0 ? start : end}`;
        Object.assign(this.#element.style, {
            left: `${edges.left}px`,
            top: `${edges.top}px`,
            width: `${edges.right - edges.left}px`,
            height: `${edges.bottom - edges.top}px`,
            color: style.color,
        });
    }
}

// Follows the scrolling along one axis, and glows at its ends.
class Tracker {

    #axis;

    #glow;

    // What is scrolling, if it was the wheel or touchpad that set it off.
    #scroller = null;

    #position = 0;

    #velocity = 0;

    // When it was last seen to move, and last heard of, by either event.
    #moved = 0;

    #time = -Infinity;

    constructor(axis) {
        this.#axis = axis;
        this.#glow = new Glow(axis);
    }

    wheel(event) {
        const delta = event[this.#axis.delta];

        if (!delta) return;

        const found = findOvershoot(event.target, this.#axis, delta);
        this.#glow.relax(delta);

        if (found?.distance) {
            this.#glow.pull(found.scroller, found.distance);
        }

        if (performance.now() - this.#time > PAUSE) {
            this.#scroller = null;
        }

        this.#time = performance.now();
    }

    // Scrolling goes on after the last wheel event, and may reach the end then.
    scroll(scroller) {
        const now = performance.now();

        // The page's own doing, or a key's or the scroll bar's.
        if (now - this.#time > PAUSE) return;

        const position = scroller[this.#axis.position];

        if (this.#scroller !== scroller) {
            this.#scroller = scroller;
            this.#position = position;
            this.#velocity = 0;
            this.#moved = now;
            this.#time = now;
            return;
        }

        const moved = position - this.#position;
        const elapsed = now - this.#moved;

        if (!moved || !elapsed) return;

        // The last step is cut short by the end, so the one before may be truer.
        const velocity = moved / elapsed * 1000;
        const before = this.#velocity * moved > 0 ? this.#velocity : 0;
        this.#position = position;
        this.#velocity = velocity;
        this.#moved = now;
        this.#time = now;

        const range = rangeOf(scroller, this.#axis, getComputedStyle(scroller));

        if (range && excess(position + Math.sign(moved), range)) {
            this.#glow.throw(scroller, Math.abs(before) > Math.abs(velocity) ? before : velocity);
        }
    }
}

// Has everything on the page that scrolls glow when it is scrolled past its end
// with a wheel or touchpad, but for what has `overscroll-behavior: none`.
export function watchOvershoot() {
    const trackers = [new Tracker(AXES.x), new Tracker(AXES.y)];

    window.addEventListener('wheel', (event) => {
        // With Ctrl it is to zoom.
        if (event.defaultPrevented || event.ctrlKey) return;

        trackers.forEach((tracker) => tracker.wheel(event));
    }, { passive: true });

    // These do not bubble.
    window.addEventListener('scroll', ({ target }) => {
        if (target instanceof Element) {
            trackers.forEach((tracker) => tracker.scroll(target));
        }
    }, { capture: true, passive: true });
}
