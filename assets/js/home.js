// Estado em memória: a lista de nomes e, depois do sorteio, o link de cada um.
let names = [];
let links = new Map(); // nome -> link do amigo sorteado; vazio enquanto a lista mudou

let newNameTxtInp;
let namesContainer;

function generateLink(name) {
    // Relativo à página atual: funciona em qualquer caminho, porta ou domínio.
    const url = new URL('verify/', window.location.href);
    url.search = encodeToken(name);
    return url.href;
}

function invalidateLinks() {
    links = new Map();
}

function render() {
    namesContainer.replaceChildren();

    names.forEach((name) => {
        const row = document.createElement('div');
        row.className = 'singleNameContainer';

        const nameTxt = document.createElement('p');
        nameTxt.textContent = name;

        const link = links.get(name);
        const copySecretBtn = document.createElement('img');
        copySecretBtn.className = 'copySecretBtn';
        copySecretBtn.alt = 'Copiar link';
        copySecretBtn.title = link ? 'Copiar link' : 'Sorteie para liberar o link';
        copySecretBtn.src = link ? 'assets/icons/copy.svg' : 'assets/icons/copy_disabled.svg';
        if (link) {
            copySecretBtn.addEventListener('click', () => {
                navigator.clipboard.writeText(link);
            });
        } else {
            copySecretBtn.setAttribute('aria-disabled', 'true');
            copySecretBtn.style.cursor = 'not-allowed';
        }

        const removeBtn = document.createElement('img');
        removeBtn.src = 'assets/icons/circular_x.svg';
        removeBtn.alt = 'Remover';
        removeBtn.addEventListener('click', () => {
            names = names.filter((n) => n !== name);
            invalidateLinks();
            render();
        });

        row.append(nameTxt, copySecretBtn, removeBtn);
        namesContainer.appendChild(row);
    });
}

function addNewName() {
    const newName = newNameTxtInp.value.trim().replace(/\s+/g, ' ');
    if (newName === '') {
        alert('Digite um nome para adicionar');
        return;
    }
    if (names.some((n) => nameKey(n) === nameKey(newName))) {
        alert(`"${newName}" já está na lista. Use um nome diferente (ex.: com sobrenome).`);
        return;
    }

    names.push(newName);
    newNameTxtInp.value = '';
    invalidateLinks();
    render();
}

function sortSecretFriends() {
    let pairs;
    try {
        pairs = drawSecretFriends(names);
    } catch (error) {
        alert(error.message);
        return;
    }

    links = new Map();
    pairs.forEach((receiver, giver) => {
        links.set(giver, generateLink(receiver));
    });
    render();
}

document.addEventListener('DOMContentLoaded', () => {
    newNameTxtInp = document.getElementById('newNameTxtInp');
    namesContainer = document.getElementById('namesContainer');
    const addNewNameBtn = document.getElementById('addNewNameBtn');
    const sortSecretFriendsBtn = document.getElementById('sortSecretFriendsBtn');

    sortSecretFriendsBtn.addEventListener('click', sortSecretFriends);
    addNewNameBtn.addEventListener('click', addNewName);
    newNameTxtInp.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            addNewName();
        }
    });
});
