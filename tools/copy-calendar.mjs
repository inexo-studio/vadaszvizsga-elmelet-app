import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = new URL('../node_modules/flatpickr/', import.meta.url);
const assets = process.argv[2]
    ? pathToFileURL(resolve(process.argv[2]) + sep)
    : new URL('../public/assets/', import.meta.url);
const target = new URL('calendar/', assets);
const files = {
    'dist/flatpickr.min.js': 'flatpickr.min.js',
    'dist/l10n/hu.js': 'hu.js',
    'dist/themes/dark.css': 'dark.css',
    'LICENSE.md': 'LICENSE.md',
};

mkdirSync(target, { recursive: true });
for (const [from, to] of Object.entries(files)) {
    copyFileSync(new URL(from, source), new URL(to, target));
}

const fonts = new URL('fonts/', assets);
const fontVersions = new Map();
mkdirSync(fonts, { recursive: true });
for (const family of ['source-sans-3', 'source-serif-4']) {
    const packageRoot = new URL(`../node_modules/@fontsource-variable/${family}/`, import.meta.url);
    for (const subset of ['latin', 'latin-ext']) {
        const filename = `${family}-${subset}-wght-normal.woff2`;
        const contents = readFileSync(new URL(`files/${filename}`, packageRoot));
        writeFileSync(new URL(filename, fonts), contents);
        const version = createHash('sha256').update(contents).digest('hex').slice(0, 16);
        fontVersions.set(`fonts/${filename}`, version);
    }
    copyFileSync(new URL('LICENSE', packageRoot), new URL(`${family}-LICENSE.txt`, fonts));
}

const styleSource = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
const stylesheet = styleSource.replace(/url\("(fonts\/[^"?]+\.woff2)"\)/g, (_, path) => {
    const version = fontVersions.get(path);
    if (!version) throw new Error(`Ismeretlen betűfájl a stíluslapban: ${path}`);
    return `url("${path}?v=${version}")`;
});
writeFileSync(new URL('style.css', assets), `/* Generated from src/style.css. */\n${stylesheet}`);
