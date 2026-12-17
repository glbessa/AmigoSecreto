#!/usr/bin/env node
// Acrescenta ?v=<hash do conteúdo> aos <script src> e <link href> locais (.js/.css)
// de todos os HTML de uma pasta. Uso: node scripts/version-assets.js dist
// Idempotente: roda duas vezes e o resultado é o mesmo (troca um ?v= existente).
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

function listHtml(dir) {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) return listHtml(full);
        return entry.name.endsWith('.html') ? [full] : [];
    });
}

function hashFile(file) {
    return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 8);
}

// Retorna o HTML com as referências versionadas e a lista do que foi trocado.
function versionHtml(html, htmlFile, root) {
    const changed = [];
    const out = html.replace(
        /(\b(?:src|href)=)(["'])([^"'?#]+\.(?:js|css))(?:\?[^"'#]*)?\2/g,
        (match, attr, quote, ref) => {
            if (/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(ref)) return match; // http:, https:, data:, //cdn
            const file = ref.startsWith('/')
                ? path.join(root, ref)
                : path.resolve(path.dirname(htmlFile), ref);
            if (!fs.existsSync(file)) {
                throw new Error(`${path.relative(root, htmlFile)} referencia ${ref}, que não existe`);
            }
            const next = `${ref}?v=${hashFile(file)}`;
            changed.push(next);
            return `${attr}${quote}${next}${quote}`;
        }
    );
    return { html: out, changed };
}

function versionDir(root) {
    const results = [];
    for (const htmlFile of listHtml(root)) {
        const source = fs.readFileSync(htmlFile, 'utf8');
        const { html, changed } = versionHtml(source, htmlFile, root);
        if (html !== source) fs.writeFileSync(htmlFile, html);
        results.push({ file: path.relative(root, htmlFile), changed });
    }
    return results;
}

if (require.main === module) {
    const dir = process.argv[2];
    if (!dir || !fs.existsSync(dir)) {
        console.error('Uso: node scripts/version-assets.js <pasta>');
        process.exit(1);
    }
    const root = path.resolve(dir);
    for (const { file, changed } of versionDir(root)) {
        console.log(`${file}: ${changed.length} arquivo(s)`);
        changed.forEach((c) => console.log(`  ${c}`));
    }
}

module.exports = { versionHtml, versionDir };
