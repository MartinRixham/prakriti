import { alertSpec } from '../../src/launcher/dialogs.js';

describe('launcher/dialogs', () => {
    const CANCEL = { id: 'cancel', label: '_Cancel' };
    const SAVE = { id: 'save', label: '_Save', appearance: 'suggested' };

    const alert = (args) => () => alertSpec({ heading: 'Save?', responses: [CANCEL, SAVE], ...args });

    it('a spec takes the defaults for what the page leaves out', () => {
        expect(alert()()).toEqual({
            heading: 'Save?', body: '', responses: [{ ...CANCEL, appearance: 'default' }, SAVE],
            defaultResponse: null, closeResponse: 'cancel',
        });
    });

    it('a spec keeps what the page gives', () => {
        const spec = alert({ body: 'Or not', defaultResponse: 'save', closeResponse: 'save' })();
        expect([spec.body, spec.defaultResponse, spec.closeResponse]).toEqual(['Or not', 'save', 'save']);
    });

    it('a spec needs a heading and responses', () => {
        expect(() => alertSpec(null)).toThrowError(/heading/);
        expect(alert({ heading: '' })).toThrowError(/heading/);
        expect(alert({ responses: undefined })).toThrowError(/responses/);
        expect(alert({ responses: [] })).toThrowError(/responses/);
    });

    it('a spec refuses a bad body or response', () => {
        expect(alert({ body: 1 })).toThrowError(/body/);
        expect(alert({ responses: [null] })).toThrowError(/id/);
        expect(alert({ responses: [{ id: 'save' }] })).toThrowError(/label/);
        expect(alert({ responses: [{ ...SAVE, appearance: 'loud' }] })).toThrowError(/appearance/);
        expect(alert({ responses: [SAVE, SAVE] })).toThrowError(/same id/);
    });

    it('a spec refuses to choose a response there is none of', () => {
        expect(alert({ defaultResponse: 'discard' })).toThrowError(/No such response: discard/);
        expect(alert({ closeResponse: 'close' })).toThrowError(/No such response: close/);
    });
});
