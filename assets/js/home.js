// Estado em memória: a lista de nomes e, depois do sorteio, o link de cada um.
let names = [];
let links = new Map(); // nome -> link do amigo sorteado; vazio enquanto a lista mudou

let newNameTxtInp;
let namesContainer;
let messageEl;
let emptyStateEl;
let countEl;
let sortBtn;
let copiedTimer;

function generateLink(name) {
    // Relativo à página atual: funciona em qualquer caminho, porta ou domínio.
    const url = new URL('verify/', window.location.href);
    url.search = encodeToken(name);
    return url.href;
}

function invalidateLinks() {
    links = new Map();
}

// Aviso na tela (substitui o alert): kind = 'error' | 'success' | ''.
function showMessage(text, kind = '') {
    messageEl.textContent = text;
    messageEl.className = kind ? `message is-${kind}` : 'message';
}

function copyLink(name, link, button) {
    navigator.clipboard.writeText(link).then(() => {
        clearTimeout(copiedTimer);
        document.querySelectorAll('.copySecretBtn.is-copied').forEach((b) => b.classList.remove('is-copied'));
        button.classList.add('is-copied');
        showMessage(`Link de ${name} copiado. Envie só para ${name}.`, 'success');
        copiedTimer = setTimeout(() => button.classList.remove('is-copied'), 1800);
    }).catch(() => {
        showMessage('Não foi possível copiar. Use um endereço https e permita o acesso à área de transferência.', 'error');
    });
}

function render() {
    namesContainer.replaceChildren();

    names.forEach((name) => {
        const row = document.createElement('li');
        row.className = 'singleNameContainer';

        const nameTxt = document.createElement('span');
        nameTxt.className = 'name';
        nameTxt.textContent = name;

        const link = links.get(name);
        const copySecretBtn = document.createElement('button');
        copySecretBtn.type = 'button';
        copySecretBtn.className = 'icon-btn copySecretBtn';
        copySecretBtn.setAttribute('aria-label', `Copiar link de ${name}`);
        copySecretBtn.title = link ? 'Copiar link' : 'Sorteie para liberar o link';
        if (link) {
            copySecretBtn.addEventListener('click', () => copyLink(name, link, copySecretBtn));
        } else {
            copySecretBtn.disabled = true;
        }

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'icon-btn removeBtn';
        removeBtn.setAttribute('aria-label', `Remover ${name}`);
        removeBtn.title = 'Remover';
        removeBtn.addEventListener('click', () => {
            names = names.filter((n) => n !== name);
            invalidateLinks();
            showMessage(`${name} removido. Sorteie de novo para gerar os links.`);
            render();
            newNameTxtInp.focus();
        });

        row.append(nameTxt, copySecretBtn, removeBtn);
        namesContainer.appendChild(row);
    });

    emptyStateEl.hidden = names.length > 0;
    countEl.textContent = names.length ? `${names.length} ${names.length === 1 ? 'pessoa' : 'pessoas'}` : '';
    sortBtn.disabled = names.length < 2;
}

function addNewName() {
    const newName = newNameTxtInp.value.trim().replace(/\s+/g, ' ');
    if (newName === '') {
        showMessage('Digite um nome para adicionar.', 'error');
        newNameTxtInp.focus();
        return;
    }
    if (names.some((n) => nameKey(n) === nameKey(newName))) {
        showMessage(`"${newName}" já está na lista. Use um nome diferente (ex.: com sobrenome).`, 'error');
        newNameTxtInp.focus();
        return;
    }

    names.push(newName);
    newNameTxtInp.value = '';
    newNameTxtInp.focus();
    invalidateLinks();
    showMessage('');
    render();
}

function sortSecretFriends() {
    let pairs;
    try {
        pairs = drawSecretFriends(names);
    } catch (error) {
        showMessage(error.message, 'error');
        return;
    }

    links = new Map();
    pairs.forEach((receiver, giver) => {
        links.set(giver, generateLink(receiver));
    });
    showMessage('Sorteio feito! Copie o link de cada pessoa e envie só para ela.', 'success');
    render();
}

document.addEventListener('DOMContentLoaded', () => {
    newNameTxtInp = document.getElementById('newNameTxtInp');
    namesContainer = document.getElementById('namesContainer');
    messageEl = document.getElementById('message');
    emptyStateEl = document.getElementById('emptyState');
    countEl = document.getElementById('namesCount');
    sortBtn = document.getElementById('sortSecretFriendsBtn');

    // O <form> cuida do Enter e do clique em "Adicionar".
    document.getElementById('addForm').addEventListener('submit', (event) => {
        event.preventDefault();
        addNewName();
    });
    sortBtn.addEventListener('click', sortSecretFriends);
    render();
});
