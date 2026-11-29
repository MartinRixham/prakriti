import GLib from 'gi://GLib';
import Gio from 'gi://Gio';

// Reads what the about dialog shows from an app's AppStream metainfo, in the
// desktop's language where the file has it. A merged file carries each
// translation as a sibling of what it translates, tagged with xml:lang.

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function decode(text) {
    return text.replace(/&(#x[0-9a-f]+|#[0-9]+|\w+);/gi, (entity, name) => {
        if (name[0] === '#') {
            const code = name[1] === 'x' || name[1] === 'X' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
            return String.fromCodePoint(code);
        }
        return ENTITIES[name] ?? entity;
    });
}

function escape(text) {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

const TOKEN = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>|<!\[CDATA\[([\s\S]*?)\]\]>|<\/([^\s>]+)\s*>|<([^\s/>]+)((?:\s+[^\s=]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;

const ATTRIBUTE = /([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

// The document's root element, as { tag, attrs, children }, where each
// child is an element or a string.
export function parseXml(xml) {
    const root = { tag: '', attrs: {}, children: [] };
    const open = [root];

    for (const [token, cdata, close, tag, attrs, selfClosing, text] of xml.matchAll(TOKEN)) {
        const parent = open.at(-1);
        if (text !== undefined) {
            parent.children.push(decode(text));
        }
        else if (cdata !== undefined) {
            parent.children.push(cdata);
        }
        else if (close !== undefined) {
            if (close !== parent.tag) throw new Error(`Bad metainfo: </${close}> closes <${parent.tag}>`);
            open.pop();
        }
        else if (tag !== undefined) {
            const element = { tag, attrs: {}, children: [] };
            for (const [, name, double, single] of attrs.matchAll(ATTRIBUTE)) {
                element.attrs[name] = decode(double ?? single);
            }
            parent.children.push(element);
            if (!selfClosing) open.push(element);
        }
        else if (!token.startsWith('<')) {
            throw new Error('Bad metainfo');
        }
    }

    if (open.length > 1) throw new Error(`Bad metainfo: <${open.at(-1).tag}> is not closed`);
    const element = root.children.find((child) => typeof child === 'object');
    if (!element) throw new Error('Bad metainfo: no root element');
    return element;
}

const elements = (element) => element.children.filter((child) => typeof child === 'object');

// The element's children in `languages`: each untranslated element, or in
// its place the translation into the first language that has one.
function localised(element, languages) {
    const groups = [];
    for (const child of elements(element)) {
        const lang = child.attrs['xml:lang'];
        if (lang === undefined || !groups.length) groups.push({ original: child, translations: new Map() });
        if (lang !== undefined) groups.at(-1).translations.set(lang, child);
    }

    return groups.map(({ original, translations }) => {
        const language = languages.find((name) => translations.has(name));
        return language ? translations.get(language) : original;
    });
}

const text = (element) => element.children
    .map((child) => typeof child === 'string' ? child : text(child)).join('').trim();

function child(element, tag, languages) {
    return localised(element, languages).find((node) => node.tag === tag);
}

// The description as the markup AppStream allows (<p>, <ul>, <ol>, <li>,
// <em>, <code>), the list items in their language too.
function markup(element, languages) {
    return localised(element, languages).map((node) => {
        const inner = node.tag === 'ul' || node.tag === 'ol'
            ? markup(node, languages)
            : node.children.map((part) => typeof part === 'string' ? escape(part) : inline(part)).join('');
        return `<${node.tag}>${inner}</${node.tag}>`;
    }).join('');
}

const inline = (node) => `<${node.tag}>${node.children
    .map((part) => typeof part === 'string' ? escape(part) : inline(part)).join('')}</${node.tag}>`;

// { name, summary, developer, version, releaseNotes, license, urls }, each
// absent when the metainfo has none.
export function parseMetainfo(xml, languages = GLib.get_language_names()) {
    const component = parseXml(xml);
    if (component.tag !== 'component') throw new Error('Bad metainfo: the root is not a component');

    const info = { urls: {} };
    const name = child(component, 'name', languages);
    const summary = child(component, 'summary', languages);
    const developer = elements(component).find((node) => node.tag === 'developer');
    const developerName = developer && child(developer, 'name', languages);
    const license = elements(component).find((node) => node.tag === 'project_license');

    if (name) info.name = text(name);
    if (summary) info.summary = text(summary);
    if (developerName) info.developer = text(developerName);
    if (license) info.license = text(license);

    for (const url of elements(component).filter((node) => node.tag === 'url')) {
        if (url.attrs.type) info.urls[url.attrs.type] = text(url);
    }

    // Releases are listed newest first.
    const releases = elements(component).find((node) => node.tag === 'releases');
    const release = releases && elements(releases).find((node) => node.tag === 'release');
    if (release?.attrs.version) {
        info.version = release.attrs.version;
        const description = elements(release).find((node) => node.tag === 'description');
        if (description) info.releaseNotes = markup(description, languages);
    }

    return info;
}

// The app's metainfo, installed in <prefix>/share/metainfo beside the
// program's <prefix>/share/<name>, or else the source tree's
// data/<id>.metainfo.xml.in, untranslated. Null when there is neither.
export function readMetainfo(id, programDir, languages) {
    const candidates = [
        programDir.resolve_relative_path(`../metainfo/${id}.metainfo.xml`),
        programDir.resolve_relative_path(`../data/${id}.metainfo.xml.in`),
    ];

    for (const file of candidates) {
        let bytes;
        try {
            [, bytes] = file.load_contents(null);
        }
        catch (e) {
            if (e.matches(Gio.IOErrorEnum, Gio.IOErrorEnum.NOT_FOUND)) continue;
            throw e;
        }
        return parseMetainfo(new TextDecoder().decode(bytes), languages);
    }

    return null;
}
