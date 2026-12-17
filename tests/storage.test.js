// Rodar: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const { createStore, StoreError, STORAGE_KEY, MAX_DRAWS } = require('../assets/js/storage.js');

function fakeStorage(initial = {}) {
    const data = { ...initial };
    return {
        data,
        getItem: (k) => (k in data ? data[k] : null),
        setItem: (k, v) => { data[k] = String(v); },
    };
}

function clock(start = 1000) {
    let t = start;
    return () => ++t;
}

const trio = ['Ana', 'Bia', 'Caio'];
const pairs = [['Ana', 'Bia'], ['Bia', 'Caio'], ['Caio', 'Ana']];

test('salva, lista e recupera um sorteio com pares', () => {
    const store = createStore(fakeStorage(), clock());
    const { draw, status } = store.save({ name: 'Churrasco', names: trio, pairs });
    assert.strictEqual(status, 'created');
    assert.deepStrictEqual(store.get(draw.id).pairs, pairs);
    assert.deepStrictEqual(store.list().map((d) => d.name), ['Churrasco']);
});

test('guarda vários sorteios e lista o mais recente primeiro', () => {
    const store = createStore(fakeStorage(), clock());
    store.save({ name: 'Primeiro', names: trio });
    store.save({ name: 'Segundo', names: trio });
    store.save({ name: 'Terceiro', names: trio });
    assert.deepStrictEqual(store.list().map((d) => d.name), ['Terceiro', 'Segundo', 'Primeiro']);
});

test('atualizar por id mantém id e criação e permite renomear', () => {
    const store = createStore(fakeStorage(), clock());
    const { draw } = store.save({ name: 'Natal', names: trio });
    const { draw: again, status } = store.save({ id: draw.id, name: 'Natal 2026', names: [...trio, 'Duda'], pairs: null });
    assert.strictEqual(status, 'updated');
    assert.strictEqual(again.id, draw.id);
    assert.strictEqual(again.createdAt, draw.createdAt);
    assert.ok(again.updatedAt > draw.updatedAt);
    assert.strictEqual(store.list().length, 1);
    assert.deepStrictEqual(store.get(draw.id).names, [...trio, 'Duda']);
});

test('nome repetido (sem diferenciar caixa e espaços) dá NAME_EXISTS; replace substitui', () => {
    const store = createStore(fakeStorage(), clock());
    const { draw } = store.save({ name: 'Natal', names: trio, pairs });
    assert.throws(() => store.save({ name: '  natal ', names: ['X', 'Y'] }), (e) => e instanceof StoreError && e.code === 'NAME_EXISTS' && e.existingId === draw.id);
    const { draw: replaced, status } = store.save({ name: 'natal', names: ['X', 'Y'] }, { replace: true });
    assert.strictEqual(status, 'updated');
    assert.strictEqual(replaced.id, draw.id);
    assert.deepStrictEqual(store.get(draw.id).names, ['X', 'Y']);
    assert.strictEqual(store.get(draw.id).pairs, null);
    assert.strictEqual(store.list().length, 1);
});

test('"salvar como" um nome existente deixa o sorteio original intacto', () => {
    const store = createStore(fakeStorage(), clock());
    const a = store.save({ name: 'A', names: trio }).draw;
    store.save({ name: 'B', names: ['X', 'Y'] });
    store.save({ id: a.id, name: 'B', names: trio }, { replace: true });
    const byName = Object.fromEntries(store.list().map((d) => [d.name, d.names.length]));
    assert.deepStrictEqual(byName, { A: 3, B: 3 });
});

test('valida nome e participantes', () => {
    const store = createStore(fakeStorage(), clock());
    assert.throws(() => store.save({ name: '   ', names: trio }), { code: 'EMPTY_NAME' });
    assert.throws(() => store.save({ name: 'x'.repeat(61), names: trio }), { code: 'NAME_TOO_LONG' });
    assert.throws(() => store.save({ name: 'Vazio', names: [] }), { code: 'NO_NAMES' });
});

test('respeita o limite de sorteios, mas ainda deixa atualizar os existentes', () => {
    const store = createStore(fakeStorage(), clock());
    for (let i = 0; i < MAX_DRAWS; i++) store.save({ name: `Sorteio ${i}`, names: trio });
    assert.throws(() => store.save({ name: 'Um a mais', names: trio }), { code: 'LIMIT' });
    assert.doesNotThrow(() => store.save({ name: 'Sorteio 0', names: trio }, { replace: true }));
    assert.strictEqual(store.list().length, MAX_DRAWS);
});

test('exclui e informa se não existia', () => {
    const store = createStore(fakeStorage(), clock());
    const { draw } = store.save({ name: 'Tmp', names: trio });
    assert.strictEqual(store.remove(draw.id), true);
    assert.strictEqual(store.remove(draw.id), false);
    assert.deepStrictEqual(store.list(), []);
});

test('sobrevive a "recarregar": outro store sobre o mesmo storage vê os dados', () => {
    const storage = fakeStorage();
    createStore(storage, clock()).save({ name: 'Persistido', names: trio, pairs });
    assert.deepStrictEqual(createStore(storage).list()[0].pairs, pairs);
});

test('JSON corrompido ou formato errado vira lista vazia, sem lançar', () => {
    for (const raw of ['{nao e json', 'null', '[]', '{"draws":"x"}', '']) {
        const store = createStore(fakeStorage({ [STORAGE_KEY]: raw }));
        assert.deepStrictEqual(store.list(), [], `raw=${raw}`);
    }
});

test('JSON ilegível: guarda uma cópia em :corrupt antes de sobrescrever e salva normalmente', () => {
    const storage = fakeStorage({ [STORAGE_KEY]: '{meio quebrado' });
    const store = createStore(storage, clock());
    assert.deepStrictEqual(store.list(), []);
    store.save({ name: 'Novo', names: trio });
    assert.strictEqual(storage.data[`${STORAGE_KEY}:corrupt`], '{meio quebrado');
    assert.deepStrictEqual(createStore(storage).list().map((d) => d.name), ['Novo']);
});

test('JSON válido nunca gera cópia :corrupt', () => {
    const storage = fakeStorage();
    const store = createStore(storage, clock());
    store.save({ name: 'A', names: trio });
    store.save({ name: 'B', names: trio });
    assert.ok(!(`${STORAGE_KEY}:corrupt` in storage.data));
});

test('descarta só o registro estragado e limpa nomes; mantém os bons', () => {
    const good = { id: 'ok', name: 'Bom', createdAt: 1, updatedAt: 2, names: ['  Ana ', 'ana', 'Bia', 7, ''], pairs: null };
    const bad = [{ id: '', name: 'sem id', names: trio }, { id: 'x', name: '', names: trio }, { id: 'y', name: 'n', names: 'nao-lista' }, null, 5];
    const store = createStore(fakeStorage({ [STORAGE_KEY]: JSON.stringify({ version: 1, draws: [...bad, good] }) }));
    assert.deepStrictEqual(store.list().map((d) => d.id), ['ok']);
    assert.deepStrictEqual(store.get('ok').names, ['Ana', 'Bia']);
});

test('pares inválidos são descartados (viram "não sorteado"), os nomes ficam', () => {
    const invalid = {
        'auto-sorteio': [['Ana', 'Ana'], ['Bia', 'Caio'], ['Caio', 'Bia']],
        'receptor repetido': [['Ana', 'Bia'], ['Bia', 'Bia'], ['Caio', 'Ana']],
        'nome desconhecido': [['Ana', 'Bia'], ['Bia', 'Caio'], ['Caio', 'Zé']],
        'faltando par': [['Ana', 'Bia'], ['Bia', 'Caio']],
        'não é lista de pares': { Ana: 'Bia' },
    };
    for (const [label, bad] of Object.entries(invalid)) {
        const raw = JSON.stringify({ version: 1, draws: [{ id: 'a', name: 'N', createdAt: 1, updatedAt: 1, names: trio, pairs: bad }] });
        const draw = createStore(fakeStorage({ [STORAGE_KEY]: raw })).get('a');
        assert.strictEqual(draw.pairs, null, label);
        assert.deepStrictEqual(draw.names, trio, label);
    }
});

test('falha de escrita (quota) vira WRITE_FAILED e não corrompe o que já havia', () => {
    const storage = fakeStorage();
    const store = createStore(storage, clock());
    store.save({ name: 'Antes', names: trio });
    const before = storage.data[STORAGE_KEY];
    storage.setItem = () => { throw new Error('QuotaExceededError'); };
    assert.throws(() => store.save({ name: 'Depois', names: trio }), { code: 'WRITE_FAILED' });
    assert.strictEqual(storage.data[STORAGE_KEY], before);
});

test('sem storage (modo privado): lista vazia, available=false, salvar dá UNAVAILABLE', () => {
    const store = createStore(null);
    assert.strictEqual(store.available, false);
    assert.deepStrictEqual(store.list(), []);
    assert.throws(() => store.save({ name: 'x', names: trio }), { code: 'UNAVAILABLE' });
});

test('getItem que lança não derruba a leitura', () => {
    const store = createStore({ getItem() { throw new Error('SecurityError'); }, setItem() {} });
    assert.deepStrictEqual(store.list(), []);
});
