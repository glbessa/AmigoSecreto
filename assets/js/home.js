// ---------- Estado em memória ----------
let names = [];                 // participantes da lista que está na tela
let pairs = new Map();          // giver -> receiver; vazio enquanto não sorteado (ou a lista mudou)
let currentId = null;           // id do sorteio salvo que está aberto (null = ainda não salvo)
let currentName = '';
let baseline = '';              // retrato do que está salvo/aberto, para saber se há alterações

let store;                      // sorteios salvos (storage.js)
let el = {};                    // elementos da página
let copiedTimer;
let replaceKey = null;          // nome que o próximo "Salvar" vai substituir (segundo toque)

function snapshot() {
    return JSON.stringify([names, [...pairs]]);
}

function isDirty() {
    return snapshot() !== baseline;
}

function markClean() {
    baseline = snapshot();
}

function generateLink(name) {
    // Relativo à página atual: funciona em qualquer caminho, porta ou domínio.
    const url = new URL('verify/', window.location.href);
    url.search = encodeToken(name);
    return url.href;
}

// Aviso na tela (substitui o alert): kind = 'error' | 'success' | ''.
function setNotice(target, text, kind = '') {
    target.textContent = text;
    target.className = kind ? `message is-${kind}` : 'message';
}

// Avisos da lista de participantes (topo) e da seção de sorteios salvos (perto de onde se toca).
function showMessage(text, kind = '') {
    setNotice(el.message, text, kind);
}

function showSavedMessage(text, kind = '') {
    setNotice(el.savedMessage, text, kind);
}

// Botão que pede um segundo toque para ações que perdem algo (refazer, descartar, excluir).
// shouldConfirm() é avaliado no clique; sem necessidade, a ação roda direto.
function guardedClick(button, { shouldConfirm, confirmLabel, hint, action, notice = showMessage }) {
    const idleLabel = button.textContent;
    const noticeTarget = () => (notice === showSavedMessage ? el.savedMessage : el.message);
    let timer;
    const disarm = () => {
        clearTimeout(timer);
        button.dataset.armed = 'false';
        button.classList.remove('is-armed');
        button.textContent = idleLabel;
        if (hint && noticeTarget().textContent === hint) notice(''); // não deixa o aviso velho na tela
    };
    button.dataset.armed = 'false';
    button.addEventListener('click', () => {
        if (button.dataset.armed === 'true' || !shouldConfirm()) {
            disarm();
            action();
            return;
        }
        button.dataset.armed = 'true';
        button.classList.add('is-armed');
        button.textContent = confirmLabel;
        if (hint) notice(hint);
        timer = setTimeout(disarm, 5000);
    });
    button.addEventListener('blur', disarm);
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

// ---------- Tela: participantes ----------
function renderNames() {
    el.names.replaceChildren();

    names.forEach((name) => {
        const row = document.createElement('li');
        row.className = 'singleNameContainer';

        const nameTxt = document.createElement('span');
        nameTxt.className = 'name';
        nameTxt.textContent = name;

        const receiver = pairs.get(name);
        const link = receiver === undefined ? null : generateLink(receiver);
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
            const hadDraw = pairs.size > 0;
            names = names.filter((n) => n !== name);
            pairs = new Map();
            showMessage(hadDraw
                ? `${name} removido. O sorteio foi desfeito: sorteie de novo para gerar os links.`
                : `${name} removido.`);
            render();
            el.nameInput.focus();
        });

        row.append(nameTxt, copySecretBtn, removeBtn);
        el.names.appendChild(row);
    });

    el.emptyState.hidden = names.length > 0;
    el.count.textContent = names.length ? `${names.length} ${names.length === 1 ? 'pessoa' : 'pessoas'}` : '';
    el.sortBtn.disabled = names.length < 2;
}

function renderCurrentInfo() {
    let text = '';
    if (currentId) {
        text = `Sorteio salvo: ${currentName}${isDirty() ? ' · alterações não salvas' : ''}`;
    } else if (names.length) {
        text = 'Sorteio ainda não salvo.';
    }
    el.currentInfo.textContent = text;
    el.currentInfo.hidden = text === '';
    el.newDrawBtn.hidden = names.length === 0 && !currentId;
}

function renderSaveForm() {
    const available = store.available;
    el.saveBtn.disabled = !available || names.length === 0;
    el.drawNameInput.disabled = !available;
    if (!available) {
        el.saveHint.textContent = 'Este navegador bloqueou o armazenamento (modo privado?). Não dá para salvar sorteios aqui.';
    } else if (currentId) {
        el.saveHint.textContent = 'Mantenha o nome para atualizar este sorteio, ou digite outro para salvar uma cópia. Fica salvo só neste navegador.';
    } else {
        el.saveHint.textContent = 'Fica salvo só neste navegador, para você abrir depois sem sortear de novo.';
    }
}

// ---------- Tela: sorteios salvos ----------
function formatDate(timestamp) {
    return new Date(timestamp).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function renderSaved() {
    const draws = store.list();
    el.savedList.replaceChildren();

    draws.forEach((draw) => {
        const row = document.createElement('li');
        row.className = 'singleNameContainer saved-item';
        if (draw.id === currentId) row.classList.add('is-current');

        const info = document.createElement('div');
        info.className = 'saved-info';
        const nameEl = document.createElement('div');
        nameEl.className = 'saved-name';
        nameEl.textContent = draw.name;
        const meta = document.createElement('div');
        meta.className = 'saved-meta';
        const people = `${draw.names.length} ${draw.names.length === 1 ? 'pessoa' : 'pessoas'}`;
        meta.textContent = [people, draw.pairs ? 'sorteado' : 'não sorteado', formatDate(draw.updatedAt),
            draw.id === currentId ? 'aberto' : ''].filter(Boolean).join(' · ');
        info.append(nameEl, meta);

        const actions = document.createElement('div');
        actions.className = 'saved-actions';

        const openBtn = document.createElement('button');
        openBtn.type = 'button';
        openBtn.className = 'row-btn';
        openBtn.textContent = 'Abrir';
        openBtn.setAttribute('aria-label', `Abrir ${draw.name}`);
        guardedClick(openBtn, {
            shouldConfirm: () => names.length > 0 && isDirty(),
            confirmLabel: 'Descartar e abrir',
            hint: 'Há alterações não salvas na lista atual. Toque de novo para descartar e abrir.',
            action: () => openDraw(draw.id),
            notice: showSavedMessage,
        });

        const deleteBtn = document.createElement('button');
        deleteBtn.type = 'button';
        deleteBtn.className = 'row-btn';
        deleteBtn.textContent = 'Excluir';
        deleteBtn.setAttribute('aria-label', `Excluir ${draw.name}`);
        guardedClick(deleteBtn, {
            shouldConfirm: () => true,
            confirmLabel: 'Confirmar exclusão',
            hint: `Excluir "${draw.name}"? Toque de novo para confirmar.`,
            action: () => deleteDraw(draw.id, draw.name),
            notice: showSavedMessage,
        });

        actions.append(openBtn, deleteBtn);
        row.append(info, actions);
        el.savedList.appendChild(row);
    });

    el.savedEmpty.hidden = draws.length > 0;
    el.savedCount.textContent = draws.length ? `${draws.length}` : '';
}

function render() {
    renderNames();
    renderCurrentInfo();
    renderSaveForm();
    renderSaved();
}

// ---------- Ações ----------
function resetReplace() {
    replaceKey = null;
    el.saveBtn.textContent = 'Salvar';
}

function addNewName() {
    const newName = el.nameInput.value.trim().replace(/\s+/g, ' ');
    if (newName === '') {
        showMessage('Digite um nome para adicionar.', 'error');
        el.nameInput.focus();
        return;
    }
    if (names.some((n) => nameKey(n) === nameKey(newName))) {
        showMessage(`"${newName}" já está na lista. Use um nome diferente (ex.: com sobrenome).`, 'error');
        el.nameInput.focus();
        return;
    }

    const hadDraw = pairs.size > 0;
    names.push(newName);
    pairs = new Map();
    el.nameInput.value = '';
    el.nameInput.focus();
    showMessage(hadDraw ? 'Nome adicionado. O sorteio foi desfeito: sorteie de novo para gerar os links.' : '');
    render();
}

function sortSecretFriends() {
    let result;
    try {
        result = drawSecretFriends(names);
    } catch (error) {
        showMessage(error.message, 'error');
        return;
    }

    pairs = result;
    showMessage('Sorteio feito! Copie o link de cada pessoa e envie só para ela.', 'success');
    render();
}

function saveCurrent() {
    const value = el.drawNameInput.value;
    const replace = replaceKey !== null && replaceKey === nameKey(value);
    try {
        // Mesmo nome do sorteio aberto = atualiza; nome diferente = salva uma cópia (o original fica).
        const sameAsOpen = currentId !== null && nameKey(value) === nameKey(currentName);
        const { draw, status } = store.save(
            { id: sameAsOpen ? currentId : null, name: value, names, pairs: pairs.size ? [...pairs] : null },
            { replace }
        );
        currentId = draw.id;
        currentName = draw.name;
        markClean();
        resetReplace();
        el.drawNameInput.value = draw.name;
        showSavedMessage(status === 'created' ? `Sorteio "${draw.name}" salvo.` : `Sorteio "${draw.name}" atualizado.`, 'success');
        render();
    } catch (error) {
        if (error.code === 'NAME_EXISTS') {
            replaceKey = nameKey(value);
            el.saveBtn.textContent = 'Substituir';
            showSavedMessage(`${error.message} Toque em "Substituir" para trocar o conteúdo dele, ou escolha outro nome.`, 'error');
        } else {
            showSavedMessage(error.message, 'error');
        }
        el.drawNameInput.focus();
    }
}

function openDraw(id) {
    const draw = store.get(id);
    if (!draw) {
        showSavedMessage('Esse sorteio não existe mais.', 'error');
        renderSaved();
        return;
    }
    names = [...draw.names];
    pairs = new Map(draw.pairs || []);
    currentId = draw.id;
    currentName = draw.name;
    markClean();
    resetReplace();
    el.drawNameInput.value = draw.name;
    showSavedMessage(draw.pairs
        ? `Sorteio "${draw.name}" aberto. Os links são os mesmos de antes.`
        : `Sorteio "${draw.name}" aberto. Ainda não foi sorteado.`, 'success');
    render();
}

function deleteDraw(id, name) {
    try {
        store.remove(id);
    } catch (error) {
        showSavedMessage(error.message, 'error');
        return;
    }
    if (id === currentId) {
        // A lista na tela continua, mas deixou de estar salva.
        currentId = null;
        currentName = '';
        baseline = '';
    }
    showSavedMessage(`Sorteio "${name}" excluído.`, 'success');
    render();
}

function newDraw() {
    names = [];
    pairs = new Map();
    currentId = null;
    currentName = '';
    markClean();
    resetReplace();
    el.drawNameInput.value = '';
    showSavedMessage('Novo sorteio. Adicione os nomes.');
    render();
    el.nameInput.focus();
}

document.addEventListener('DOMContentLoaded', () => {
    el = {
        nameInput: document.getElementById('newNameTxtInp'),
        names: document.getElementById('namesContainer'),
        message: document.getElementById('message'),
        savedMessage: document.getElementById('savedMessage'),
        emptyState: document.getElementById('emptyState'),
        count: document.getElementById('namesCount'),
        sortBtn: document.getElementById('sortSecretFriendsBtn'),
        currentInfo: document.getElementById('currentDrawInfo'),
        newDrawBtn: document.getElementById('newDrawBtn'),
        drawNameInput: document.getElementById('drawNameInp'),
        saveBtn: document.getElementById('saveDrawBtn'),
        saveHint: document.getElementById('saveHint'),
        savedList: document.getElementById('savedList'),
        savedEmpty: document.getElementById('savedEmpty'),
        savedCount: document.getElementById('savedCount'),
    };
    store = createStore(browserStorage());
    markClean();

    // O <form> cuida do Enter e do clique em "Adicionar" / "Salvar".
    document.getElementById('addForm').addEventListener('submit', (event) => {
        event.preventDefault();
        addNewName();
    });
    document.getElementById('saveForm').addEventListener('submit', (event) => {
        event.preventDefault();
        saveCurrent();
    });
    el.drawNameInput.addEventListener('input', () => {
        if (replaceKey !== null && replaceKey !== nameKey(el.drawNameInput.value)) resetReplace();
    });

    guardedClick(el.sortBtn, {
        shouldConfirm: () => pairs.size > 0,
        confirmLabel: 'Refazer sorteio?',
        hint: 'Sortear de novo troca o resultado: os links que você já enviou deixam de valer. Toque de novo para confirmar.',
        action: sortSecretFriends,
    });
    guardedClick(el.newDrawBtn, {
        shouldConfirm: () => names.length > 0 && isDirty(),
        confirmLabel: 'Descartar e começar',
        hint: 'Há alterações não salvas. Toque de novo para descartar e começar um sorteio novo.',
        action: newDraw,
        notice: showSavedMessage,
    });

    // Outra aba salvou ou excluiu sorteios: atualiza a lista.
    window.addEventListener('storage', (event) => {
        if (event.key === null || event.key === STORAGE_KEY) renderSaved();
    });

    render();
});
