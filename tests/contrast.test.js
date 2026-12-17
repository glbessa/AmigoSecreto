// Contraste mínimo AA (4.5:1) dos pares texto/fundo usados no CSS, lidos dos tokens :root.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const css = fs.readFileSync(path.join(__dirname, '../assets/css/style.css'), 'utf8');
const root = css.match(/:root\s*\{([\s\S]*?)\n\}/)[1];

function token(name) {
    const m = root.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
    assert.ok(m, `token --${name} não encontrado como #rrggbb`);
    return m[1];
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luminance = ([r, g, b]) => {
    const c = [r, g, b].map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
};
// Cor `over` com opacidade `alpha` sobre `base`.
const blend = (over, alpha, base) => over.map((v, i) => Math.round(v * alpha + base[i] * (1 - alpha)));

const card = rgb(token('green-700'));
const onCard = rgb(token('color-on-card'));
const ink = rgb(token('ink'));
const cream = rgb(token('cream-100'));

const pairs = {
    'texto sobre o cartão verde': [onCard, card],
    'aviso neutro (preto 20% sobre o verde)': [onCard, blend([0, 0, 0], 0.2, card)],
    'texto escuro sobre laranja': [ink, rgb(token('orange-500'))],
    'texto escuro sobre laranja (hover)': [ink, rgb(token('orange-400'))],
    'texto escuro sobre creme': [ink, cream],
    'texto escuro sobre creme (hover)': [ink, rgb(token('cream-200'))],
    'ícone verde sobre creme': [rgb(token('green-800')), cream],
    'texto de apoio sobre creme': [rgb(token('color-muted-on-row')), cream],
    'sucesso sobre creme': [rgb(token('green-900')), cream],
    'erro sobre creme': [rgb(token('danger-700')), cream],
    'botão de confirmação (branco sobre vermelho)': [rgb(token('white')), rgb(token('danger-700'))],
};

for (const [label, [fg, bg]] of Object.entries(pairs)) {
    test(`contraste AA: ${label}`, () => {
        const r = ratio(fg, bg);
        assert.ok(r >= 4.5, `${label}: ${r.toFixed(2)}:1 (mínimo 4.5:1)`);
    });
}
