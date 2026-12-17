document.addEventListener('DOMContentLoaded', () => {
    const friendName = decodeToken(window.location.search.slice(1));
    const friendNameText = document.getElementById('friendName');
    const revealBtn = document.getElementById('revealBtn');
    const hint = document.getElementById('friendHint');

    if (friendName === null) {
        document.querySelector('#friendContainer .eyebrow').textContent = 'Link inválido.';
        friendNameText.classList.remove('is-masked');
        friendNameText.textContent = 'Peça um novo link a quem organizou o sorteio.';
        friendNameText.style.fontSize = 'var(--text-lg)';
        revealBtn.hidden = true;
        hint.hidden = true;
        return;
    }

    // O nome só entra no DOM depois do toque em "Revelar".
    function setRevealed(revealed) {
        friendNameText.classList.toggle('is-masked', !revealed);
        if (revealed) {
            friendNameText.textContent = friendName;
        } else {
            const mask = document.createElement('span');
            mask.setAttribute('aria-hidden', 'true');
            mask.textContent = '••••••';
            friendNameText.replaceChildren(mask);
        }
        revealBtn.textContent = revealed ? 'Esconder' : 'Revelar';
        revealBtn.dataset.revealed = String(revealed);
        hint.textContent = revealed
            ? 'Guarde segredo: não mostre esta tela para ninguém.'
            : 'Toque em Revelar quando ninguém estiver olhando.';
    }

    revealBtn.addEventListener('click', () => {
        setRevealed(revealBtn.dataset.revealed !== 'true');
    });

    // Trocou de aba ou bloqueou a tela: volta a esconder.
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) setRevealed(false);
    });
    window.addEventListener('pagehide', () => setRevealed(false));
});
