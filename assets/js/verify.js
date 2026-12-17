document.addEventListener('DOMContentLoaded', () => {
    const friendName = decodeToken(window.location.search.slice(1));
    const friendNameText = document.getElementById('friendName');

    if (friendName === null) {
        document.querySelector('#friendContainer p').textContent = 'Link inválido.';
        friendNameText.textContent = 'Peça um novo link a quem organizou o sorteio.';
        return;
    }
    friendNameText.textContent = friendName;
});
