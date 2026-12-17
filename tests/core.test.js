// Rodar: node --test tests/core.test.js
const test = require('node:test');
const assert = require('node:assert');
const { drawSecretFriends, encodeToken, decodeToken, nameKey } = require('../assets/js/core.js');

test('sorteio é um ciclo único e válido para n = 2 a 12', () => {
    for (let n = 2; n <= 12; n++) {
        const names = Array.from({ length: n }, (_, i) => `P${i}`);
        for (let k = 0; k < 2000; k++) {
            const pairs = drawSecretFriends(names);
            assert.strictEqual(pairs.size, n);
            assert.strictEqual(new Set(pairs.values()).size, n, 'receptor repetido');
            let cur = names[0];
            let steps = 0;
            do { cur = pairs.get(cur); steps++; } while (cur !== names[0] && steps <= n);
            assert.strictEqual(steps, n, 'não é ciclo único');
            for (const [giver, receiver] of pairs) {
                assert.notStrictEqual(giver, receiver);
                if (n >= 3) assert.notStrictEqual(pairs.get(receiver), giver, 'troca A<->B');
            }
        }
    }
});

test('recusa menos de 2 nomes e nomes repetidos', () => {
    assert.throws(() => drawSecretFriends([]));
    assert.throws(() => drawSecretFriends(['A']));
    assert.throws(() => drawSecretFriends(['A', 'A']));
});

test('token faz ida e volta com UTF-8 e lê links antigos', () => {
    for (const name of ['João', 'Zoë', '😀 Ana', '日本', 'a/b+c?=&']) {
        const token = encodeToken(name);
        assert.match(token, /^[A-Za-z0-9_-]+$/);
        assert.strictEqual(decodeToken(token), name);
    }
    assert.strictEqual(decodeToken(Buffer.from('João', 'latin1').toString('base64')), 'João');
    assert.strictEqual(decodeToken(''), null);
    assert.strictEqual(decodeToken('!!!'), null);
});

test('nameKey ignora caixa e espaços', () => {
    assert.strictEqual(nameKey(' ANA  '), nameKey('ana'));
});
