// Lógica pura do amigo secreto (sem DOM), compartilhada pelas páginas e testável em Node.

// Fisher-Yates: embaralha uma cópia, sem viés.
function shuffle(list, random = Math.random) {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

// Sorteia um ciclo único: embaralha e cada pessoa tira a próxima da lista circular.
// Garante: ninguém tira a si mesmo, cada um dá e recebe exatamente uma vez,
// sem loop e sem troca A<->B quando há 3 ou mais pessoas.
// Retorna um Map giver -> receiver.
function drawSecretFriends(names, random = Math.random) {
    if (names.length < 2) {
        throw new Error('Adicione pelo menos 2 nomes para sortear os amigos secretos');
    }
    if (new Set(names).size !== names.length) {
        throw new Error('Há nomes repetidos');
    }
    const order = shuffle(names, random);
    const pairs = new Map();
    for (let i = 0; i < order.length; i++) {
        pairs.set(order[i], order[(i + 1) % order.length]);
    }
    return pairs;
}

// Chave de comparação para detectar duplicata ("Ana" e " ana " são o mesmo nome).
function nameKey(name) {
    return name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR');
}

// Token do link: UTF-8 em base64 seguro para URL (sem +, / ou =).
function encodeToken(name) {
    const bytes = new TextEncoder().encode(name);
    let binary = '';
    bytes.forEach((b) => { binary += String.fromCharCode(b); });
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Aceita o formato novo e os links antigos (btoa de Latin1). Retorna null se inválido.
function decodeToken(token) {
    try {
        let b64 = decodeURIComponent(token || '').replace(/-/g, '+').replace(/_/g, '/');
        while (b64.length % 4) b64 += '=';
        const binary = atob(b64);
        const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
        let name;
        try {
            name = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        } catch (e) {
            name = binary; // link antigo em Latin1
        }
        return name === '' ? null : name;
    } catch (e) {
        return null;
    }
}

if (typeof module !== 'undefined') {
    module.exports = { shuffle, drawSecretFriends, nameKey, encodeToken, decodeToken };
}
