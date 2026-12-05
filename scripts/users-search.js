//show player cards on users.html
//on page load show all users by default, first 50 in alphabetical order
//while typing in the search box: only plaeyers wose username starts
// with the typed text (server asnwers using Trie)


const input = document.getElementById('user-search');
const box = document.getElementById('user-cards');
const count = document.getElementById('user-count');
let timer;


//helper function: create an element, give it a class and some text.
// textContent (not innerhtml) so a strage username cant inject html
function el(tag, className, text){
    const e = document.createElement(tag);
    if(className) e.className = className;
    if(text !== undefined) e.textContent = text;
    return e;
}

//Build one player card
function renderCard(user){
    const card = el('div', 'card');
    const info = el('div');
    info.append(el('h3', null, user.username));
    if(user.country) info.append(el('span', 'mono', user.country));

    const who = el('div', 'who');
    who.append(el('div', 'av', user.username.slice(0,2).toUpperCase()), info);

    const meta = el('div', 'meta');
    meta.append(who);
    if(user.level) meta.append(el('span', `pill ${user.level}`, user.level));
    card.append(meta);

    if(user.skills && user.skills.length > 0){
        const chips = el('div', 'chips');
        for(const skill of user.skills) chips.append(el('span', 'chip on', skill));
        card.append(chips);
    }

    if(user.bio) card.append(el('p', null, user.bio));

    const btn = el('a', 'btn sm', 'Send request');
    btn.href = '#';
    card.append(btn);

    return card;
}


async function runSearch(){
    const prefix = input.value.trim(); // empty box = show everyone

    try{
        const res = await fetch('/api/search/users?prefix=' + encodeURIComponent(prefix));
        if(!res.ok) throw new Error(`HTTP ${res.status}`);
        const users = await res.json();

        //if the user
        if(input.value.trim() !== prefix) return;

        box.replaceChildren();
        count.textContent = `${users.length} players`;


        if(users.length === 0){
            box.append(el('p', null, 'No players found.'));
            return;
        }

        for(const user of users) box.append(renderCard(user));
    } catch(err){
        console.error('Search failed:', err);
        box.replaceChildren(el('p', null, 'Could not load players. Try again later.'));
    }
}

input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(runSearch, 200);
});

runSearch();