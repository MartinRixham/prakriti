// onMessage and onCall (src/launcher/messaging.js) with real JavaScriptCore
// values, and a fake user content manager and reply.

import JavaScriptCore from 'gi://JavaScriptCore?version=6.0';

import { onCall, onMessage } from '../../src/launcher/messaging.js';

describe('launcher/messaging', () => {
    const context = new JavaScriptCore.Context();

    // What a page's postMessage(...) hands the launcher.
    const javaScriptValue = (source) => context.evaluate(`(${source})`, -1);

    function fakeContentManager() {
        const contentManager = {
            handlers: {},
            registered: [],
            connect(signal, fn) { contentManager.handlers[signal] = fn; },
            register_script_message_handler: (name, world) => contentManager.registered.push(['plain', name, world]),
            register_script_message_handler_with_reply: (name, world) =>
                contentManager.registered.push(['reply', name, world]),
            post(name, source) {
                return contentManager.handlers[`script-message-received::${name}`](contentManager, javaScriptValue(source));
            },
            // Settles with how the call was answered.
            call(name, source) {
                return new Promise((resolve) => {
                    const reply = {
                        return_value: (value) => resolve(value.is_string() ? { value: JSON.parse(value.to_string()) } : { error: 'Not a string' }),
                        return_error_message: (message) => resolve({ error: message }),
                    };
                    const handler = contentManager.handlers[`script-message-with-reply-received::${name}`];
                    contentManager.returned = handler(contentManager, javaScriptValue(source), reply);
                });
            },
        };
        return contentManager;
    }

    // ---- onMessage -------------------------------------------------------------

    it('onMessage registers the handler in the page\'s own world', () => {
        const contentManager = fakeContentManager();
        onMessage(contentManager, 'appPopup', () => {});
        expect(contentManager.registered).toEqual([['plain', 'appPopup', null]]);
        expect(Object.keys(contentManager.handlers)).toEqual(['script-message-received::appPopup']);
    });

    it('onMessage hands on the message as plain JSON', () => {
        const contentManager = fakeContentManager();
        const seen = [];
        onMessage(contentManager, 'm', (msg) => seen.push(msg));
        contentManager.post('m', '{type: "open", anchor: {x: 1.5}, list: [1, "two", null], yes: true}');
        expect(seen).toEqual([{ type: 'open', anchor: { x: 1.5 }, list: [1, 'two', null], yes: true }]);
    });

    it('onMessage hands on undefined and null', () => {
        const contentManager = fakeContentManager();
        const seen = [];
        onMessage(contentManager, 'm', (msg) => seen.push(msg));
        contentManager.post('m', 'undefined');
        contentManager.post('m', 'null');
        expect(seen.length).toBe(2);
        expect(seen[0]).toBeUndefined();
        expect(seen[1]).toBeNull();
    });

    it('onMessage keeps a failing handler from reaching WebKit', () => {
        const contentManager = fakeContentManager();
        onMessage(contentManager, 'm', () => { throw new Error('expected in this test'); });
        contentManager.post('m', '{}');
    });

    // ---- onCall ----------------------------------------------------------------

    it('onCall registers a handler with a reply', () => {
        const contentManager = fakeContentManager();
        onCall(contentManager, 'app', () => {});
        expect(contentManager.registered).toEqual([['reply', 'app', null]]);
        expect(Object.keys(contentManager.handlers)).toEqual(['script-message-with-reply-received::app']);
    });

    it('onCall answers with the result', async () => {
        const contentManager = fakeContentManager();
        let seen;
        onCall(contentManager, 'app', (msg) => { seen = msg; return { win: 'main', maximized: false }; });
        const answer = await contentManager.call('app', '{method: "win.getState", args: null}');
        expect(seen).toEqual({ method: 'win.getState', args: null });
        expect(answer).toEqual({ value: { win: 'main', maximized: false } });
    });

    it('onCall tells WebKit it will reply', async () => {
        const contentManager = fakeContentManager();
        onCall(contentManager, 'app', () => 1);
        await contentManager.call('app', '{}');
        expect(contentManager.returned).toBeTrue();
    });

    it('onCall answers with what a promise resolves to', async () => {
        const contentManager = fakeContentManager();
        onCall(contentManager, 'app', () => new Promise((resolve) => setTimeout(() => resolve('<svg/>'), 10)));
        expect(await contentManager.call('app', '{}')).toEqual({ value: '<svg/>' });
    });

    it('onCall answers null for nothing', async () => {
        const contentManager = fakeContentManager();
        onCall(contentManager, 'app', () => undefined);
        expect(await contentManager.call('app', '{}')).toEqual({ value: null });
        onCall(contentManager, 'app', () => null);
        expect(await contentManager.call('app', '{}')).toEqual({ value: null });
    });

    it('onCall answers null for what JSON cannot hold', async () => {
        const contentManager = fakeContentManager();
        onCall(contentManager, 'app', () => () => {});
        expect(await contentManager.call('app', '{}')).toEqual({ value: null });
    });

    it('onCall answers strings with awkward characters intact', async () => {
        const text = 'quote " backslash \\ newline \n unicode é  ';
        const contentManager = fakeContentManager();
        onCall(contentManager, 'app', () => text);
        expect(await contentManager.call('app', '{}')).toEqual({ value: text });
    });

    it('onCall answers an error with its message', async () => {
        const contentManager = fakeContentManager();
        onCall(contentManager, 'app', () => { throw new Error('No such api: x'); });
        expect(await contentManager.call('app', '{}')).toEqual({ error: 'No such api: x' });
    });

    it('onCall answers a rejection with its message', async () => {
        const contentManager = fakeContentManager();
        onCall(contentManager, 'app', () => Promise.reject(new Error('Bad icon path')));
        expect(await contentManager.call('app', '{}')).toEqual({ error: 'Bad icon path' });
    });

    it('onCall answers each call on its own', async () => {
        const contentManager = fakeContentManager();
        onCall(contentManager, 'app', (msg) => new Promise((resolve) => setTimeout(() => resolve(msg.n * 10), 30 - msg.n * 10)));
        const answers = await Promise.all([1, 2].map((n) => contentManager.call('app', `{n: ${n}}`)));
        expect(answers).toEqual([{ value: 10 }, { value: 20 }]);
    });

    it('onCall hands on undefined', async () => {
        const contentManager = fakeContentManager();
        const seen = [];
        onCall(contentManager, 'app', (msg) => { seen.push(msg); });
        await contentManager.call('app', 'undefined');
        expect(seen.length).toBe(1);
        expect(seen[0]).toBeUndefined();
    });

    it('onCall keeps falsy results', async () => {
        const contentManager = fakeContentManager();
        for (const result of [0, false, '']) {
            onCall(contentManager, 'app', () => result);
            expect(await contentManager.call('app', '{}')).toEqual({ value: result });
        }
    });

    it('onCall answers a thrown non-error as a string', async () => {
        const contentManager = fakeContentManager();
        onCall(contentManager, 'app', () => { throw 'plain'; });
        expect(await contentManager.call('app', '{}')).toEqual({ error: 'plain' });
        onCall(contentManager, 'app', () => Promise.reject(42));
        expect(await contentManager.call('app', '{}')).toEqual({ error: '42' });
    });

    it('onCall answers an error for a result JSON refuses', async () => {
        const contentManager = fakeContentManager();
        onCall(contentManager, 'app', () => 1n);
        const { error } = await contentManager.call('app', '{}');
        expect(error).toMatch(/BigInt/);
    });

    // A value whose JSON does not parse, which no real JavaScriptCore value gives.
    const badValue = { to_json: () => '{nope', get_context: () => context };

    it('onCall answers a message that is not JSON with an error, without calling', () => {
        const contentManager = fakeContentManager();
        let called = false;
        onCall(contentManager, 'app', () => { called = true; });
        let answer;
        const reply = { return_error_message: (message) => { answer = message; } };
        const returned = contentManager.handlers['script-message-with-reply-received::app'](contentManager, badValue, reply);
        expect(returned).toBeTrue();
        expect(answer).toMatch(/^Bad message: /);
        expect(called).toBeFalse();
    });

    it('onMessage drops a message that is not JSON', () => {
        const contentManager = fakeContentManager();
        let called = false;
        onMessage(contentManager, 'm', () => { called = true; });
        contentManager.handlers['script-message-received::m'](contentManager, badValue);
        expect(called).toBeFalse();
    });
});
