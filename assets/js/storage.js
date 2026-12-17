// Persistência dos sorteios salvos (localStorage), sem DOM: recebe o "storage" por
// parâmetro, então roda em Node nos testes com um storage falso.
//
// Formato em localStorage['amigosecreto:v1']:
//   { "version": 1, "draws": [ { id, name, createdAt, updatedAt, names: [..], pairs: [[giver, receiver], ..] | null } ] }
// `pairs` é null enquanto o sorteio ainda não foi feito. Tudo fica só neste navegador.

const storageCore = (typeof module !== 'undefined' && module.exports) ? require('./core.js') : { nameKey };

const STORAGE_KEY = 'amigosecreto:v1';
const MAX_DRAWS = 50;
const MAX_DRAW_NAME = 60;
const MAX_PERSON_NAME = 60;

class StoreError extends Error {
    constructor(code, message, extra = {}) {
        super(message);
        this.code = code;
        Object.assign(this, extra);
    }
}

const clean = (value) => String(value).trim().replace(/\s+/g, ' ');

// Aceita só dado bem-formado; o que estiver estragado é descartado sem derrubar o resto.
function sanitizeDraw(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (typeof raw.id !== 'string' || raw.id === '') return null;
    const name = typeof raw.name === 'string' ? clean(raw.name) : '';
    if (name === '' || name.length > MAX_DRAW_NAME) return null;
    if (!Array.isArray(raw.names)) return null;

    const seen = new Set();
    const names = [];
    for (const item of raw.names) {
        if (typeof item !== 'string') continue;
        const person = clean(item);
        const key = storageCore.nameKey(person);
        if (person === '' || person.length > MAX_PERSON_NAME || seen.has(key)) continue;
        seen.add(key);
        names.push(person);
    }

    return {
        id: raw.id,
        name,
        createdAt: Number.isFinite(raw.createdAt) ? raw.createdAt : 0,
        updatedAt: Number.isFinite(raw.updatedAt) ? raw.updatedAt : 0,
        names,
        pairs: sanitizePairs(raw.pairs, names),
    };
}

// Os pares só valem se forem uma troca completa entre exatamente os participantes:
// cada um dá uma vez, recebe uma vez e ninguém tira a si mesmo.
function sanitizePairs(rawPairs, names) {
    if (!Array.isArray(rawPairs) || names.length < 2 || rawPairs.length !== names.length) return null;
    const people = new Set(names);
    const givers = new Set();
    const receivers = new Set();
    const pairs = [];
    for (const pair of rawPairs) {
        if (!Array.isArray(pair) || pair.length !== 2) return null;
        const [giver, receiver] = pair;
        if (!people.has(giver) || !people.has(receiver) || giver === receiver) return null;
        if (givers.has(giver) || receivers.has(receiver)) return null;
        givers.add(giver);
        receivers.add(receiver);
        pairs.push([giver, receiver]);
    }
    return pairs;
}

function newId() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    return `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

// `storage` é um objeto com getItem/setItem (window.localStorage ou um falso); null = indisponível.
function createStore(storage, now = () => Date.now()) {
    let corruptRaw = null; // conteúdo ilegível visto na última leitura (vira backup antes de sobrescrever)

    function readAll() {
        corruptRaw = null;
        if (!storage) return [];
        let raw;
        try {
            raw = storage.getItem(STORAGE_KEY);
        } catch (error) {
            return [];
        }
        if (!raw) return [];
        try {
            const data = JSON.parse(raw);
            if (!data || !Array.isArray(data.draws)) return [];
            return data.draws.map(sanitizeDraw).filter(Boolean);
        } catch (error) {
            corruptRaw = raw;
            return [];
        }
    }

    function writeAll(draws) {
        if (!storage) throw new StoreError('UNAVAILABLE', 'Armazenamento indisponível neste navegador.');
        try {
            // Não joga fora um JSON estragado sem antes guardar uma cópia para recuperação manual.
            if (corruptRaw !== null) {
                storage.setItem(`${STORAGE_KEY}:corrupt`, corruptRaw);
                corruptRaw = null;
            }
            storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, draws }));
        } catch (error) {
            throw new StoreError('WRITE_FAILED', 'Não foi possível gravar (armazenamento cheio ou bloqueado).');
        }
    }

    function list() {
        return readAll().sort((a, b) => b.updatedAt - a.updatedAt);
    }

    function get(id) {
        return readAll().find((draw) => draw.id === id) || null;
    }

    function findByName(name) {
        const key = storageCore.nameKey(name);
        return readAll().find((draw) => storageCore.nameKey(draw.name) === key) || null;
    }

    // input: { id?, name, names, pairs? }. Se `id` existe, atualiza esse sorteio (e permite renomear).
    // Se o nome já é de OUTRO sorteio, lança NAME_EXISTS, a menos que `replace` seja true.
    function save(input, { replace = false } = {}) {
        const name = clean(input.name || '');
        if (name === '') throw new StoreError('EMPTY_NAME', 'Dê um nome ao sorteio.');
        if (name.length > MAX_DRAW_NAME) throw new StoreError('NAME_TOO_LONG', `O nome do sorteio pode ter até ${MAX_DRAW_NAME} caracteres.`);

        const names = (input.names || []).map(clean).filter(Boolean);
        if (names.length === 0) throw new StoreError('NO_NAMES', 'Adicione pelo menos um nome antes de salvar.');

        const draws = readAll();
        const key = storageCore.nameKey(name);
        const sameName = draws.find((draw) => storageCore.nameKey(draw.name) === key);
        const byId = input.id ? draws.find((draw) => draw.id === input.id) : null;

        // Conflito: o nome já pertence a um sorteio diferente do que está sendo salvo.
        if (sameName && (!byId || sameName.id !== byId.id) && !replace) {
            throw new StoreError('NAME_EXISTS', `Já existe um sorteio chamado "${sameName.name}".`, { existingId: sameName.id });
        }

        const target = byId && !(sameName && sameName.id !== byId.id) ? byId : (sameName || null);
        const record = sanitizeDraw({
            id: target ? target.id : newId(),
            name,
            createdAt: target ? target.createdAt : now(),
            updatedAt: now(),
            names,
            pairs: input.pairs || null,
        });
        if (!record) throw new StoreError('INVALID', 'Dados do sorteio inválidos.');

        const rest = draws.filter((draw) => draw.id !== record.id && !(replace && sameName && draw.id === sameName.id));
        if (!target && draws.length >= MAX_DRAWS) {
            throw new StoreError('LIMIT', `Limite de ${MAX_DRAWS} sorteios salvos. Exclua algum para salvar outro.`);
        }
        writeAll([...rest, record]);
        return { draw: record, status: target ? 'updated' : 'created' };
    }

    function remove(id) {
        const draws = readAll();
        const rest = draws.filter((draw) => draw.id !== id);
        if (rest.length === draws.length) return false;
        writeAll(rest);
        return true;
    }

    return { list, get, findByName, save, remove, available: Boolean(storage) };
}

// No navegador: devolve window.localStorage se der para gravar (modo privado/bloqueio retornam null).
function browserStorage() {
    try {
        const probe = '__amigosecreto_probe__';
        window.localStorage.setItem(probe, '1');
        window.localStorage.removeItem(probe);
        return window.localStorage;
    } catch (error) {
        return null;
    }
}

if (typeof module !== 'undefined') {
    module.exports = { createStore, StoreError, STORAGE_KEY, MAX_DRAWS, MAX_DRAW_NAME, sanitizeDraw, sanitizePairs };
}
