// Garante que o preview (WhatsApp etc.) tem as tags e que as imagens existem no tamanho certo.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const SITE = 'https://amigosecreto.glbessa.dev';

function metas(file) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    const map = {};
    for (const m of html.matchAll(/<meta\s+(?:property|name)="([^"]+)"\s+content="([^"]*)"/g)) map[m[1]] = m[2];
    return map;
}

function pngSize(file) {
    const buf = fs.readFileSync(file);
    assert.strictEqual(buf.subarray(1, 4).toString(), 'PNG', `${file} não é PNG`);
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), bytes: buf.length };
}

for (const [page, image] of [['index.html', 'og-home.png'], ['verify/index.html', 'og-verify.png']]) {
    test(`${page}: tags Open Graph completas e imagem ${image} 1200x630 leve`, () => {
        const m = metas(page);
        for (const key of ['og:type', 'og:site_name', 'og:locale', 'og:title', 'og:description', 'og:image',
            'og:image:width', 'og:image:height', 'og:image:alt', 'twitter:card', 'description']) {
            assert.ok(m[key], `${page} sem ${key}`);
        }
        assert.strictEqual(m['og:image'], `${SITE}/assets/${image}`);
        assert.strictEqual(m['twitter:image'], m['og:image']);
        assert.strictEqual(m['og:locale'], 'pt_BR');
        const size = pngSize(path.join(root, 'assets', image));
        assert.strictEqual(size.width, Number(m['og:image:width']));
        assert.strictEqual(size.height, Number(m['og:image:height']));
        assert.ok(size.bytes < 300 * 1024, `${image} tem ${size.bytes} bytes (limite do WhatsApp ~300 KB)`);
    });
}

test('o preview do verify não revela nada do sorteio', () => {
    const m = metas('verify/index.html');
    const preview = Object.entries(m).filter(([k]) => /^(og:|twitter:|description$)/.test(k));
    const text = preview.map(([, v]) => v).join(' ');
    assert.ok(!m['og:url'], 'og:url fixa quebraria o link com ?token');
    assert.ok(!/token|\?|=/.test(text.replace(/https:\/\/[^\s]+/g, '')), 'texto do preview não pode ter token');
});
