document.addEventListener('DOMContentLoaded', () => {
    const friendName = decodeToken(window.location.search.slice(1));
    const friendNameText = document.getElementById('friendName');

    if (friendName === null) {
        document.querySelector('#friendContainer .eyebrow').textContent = 'Link inválido.';
        friendNameText.textContent = 'Peça um novo link a quem organizou o sorteio.';
        friendNameText.style.fontSize = 'var(--text-lg)';
        document.getElementById('friendHint').hidden = true;
        return;
    }
    friendNameText.textContent = friendName;
});
