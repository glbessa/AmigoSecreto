// Rodar: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { versionDir } = require('../scripts/version-assets.js');

function makeSite() {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'amigo-'));
    fs.mkdirSync(path.join(root, 'assets/css'), { recursive: true });
    fs.mkdirSync(path.join(root, 'assets/js'), { recursive: true });
    fs.mkdirSync(path.join(root, 'verify'));
    fs.writeFileSync(path.join(root, 'assets/css/style.css'), 'body{}');
    fs.writeFileSync(path.join(root, 'assets/js/core.js'), 'var a=1;');
    fs.writeFileSync(path.join(root, 'index.html'),
        '<link rel="stylesheet" href="./assets/css/style.css"><script src="./assets/js/core.js"></script>' +
        '<link rel="preload" href="./assets/fonts/x.woff2"><script src="https://cdn.example.com/lib.js"></script>');
    fs.writeFileSync(path.join(root, 'verify/index.html'),
        '<link rel="stylesheet" href="../assets/css/style.css"><script src="../assets/js/core.js"></script>');
    return root;
}

test('acrescenta ?v= com hash do conteúdo nos js/css locais', () => {
    const root = makeSite();
    versionDir(root);
    const home = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    assert.match(home, /href="\.\/assets\/css\/style\.css\?v=[0-9a-f]{8}"/);
    assert.match(home, /src="\.\/assets\/js\/core\.js\?v=[0-9a-f]{8}"/);
    const verify = fs.readFileSync(path.join(root, 'verify/index.html'), 'utf8');
    assert.match(verify, /src="\.\.\/assets\/js\/core\.js\?v=[0-9a-f]{8}"/);
});

test('mesmo arquivo tem o mesmo hash em páginas diferentes; ignora externos e fontes', () => {
    const root = makeSite();
    versionDir(root);
    const get = (f) => fs.readFileSync(path.join(root, f), 'utf8').match(/core\.js\?v=([0-9a-f]{8})/)[1];
    assert.strictEqual(get('index.html'), get('verify/index.html'));
    const home = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    assert.match(home, /href="\.\/assets\/fonts\/x\.woff2"/);
    assert.match(home, /src="https:\/\/cdn\.example\.com\/lib\.js"/);
});

test('é idempotente e o hash muda quando o arquivo muda', () => {
    const root = makeSite();
    versionDir(root);
    const first = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    versionDir(root);
    assert.strictEqual(fs.readFileSync(path.join(root, 'index.html'), 'utf8'), first);

    fs.writeFileSync(path.join(root, 'assets/js/core.js'), 'var a=2;');
    versionDir(root);
    const after = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    assert.notStrictEqual(after.match(/core\.js\?v=([0-9a-f]{8})/)[1], first.match(/core\.js\?v=([0-9a-f]{8})/)[1]);
    assert.strictEqual(after.match(/style\.css\?v=([0-9a-f]{8})/)[1], first.match(/style\.css\?v=([0-9a-f]{8})/)[1]);
});

test('falha se o HTML referencia um arquivo que não existe', () => {
    const root = makeSite();
    fs.writeFileSync(path.join(root, 'index.html'), '<script src="./assets/js/nada.js"></script>');
    assert.throws(() => versionDir(root), /não existe/);
});
