const input = document.getElementById('user-search');
const categorySelect = document.getElementById('category');
const levelSelect = document.getElementById('level');
const countrySelect = document.getElementById('country');
const box = document.getElementById('user-cards');
const count = document.getElementById('user-count');
const prevBtn = document.getElementById('prev');
const nextBtn = document.getElementById('next');
const pageInfo = document.getElementById('page-info');
let timer;
let page = 0;
let lastRequest = 0; // ignore answers that arrive after a newer request

function el(tag, className, text){
    const e = document.createElement(tag);
    if(className) e.className = className;
    if(text !== undefined) e.textContent = text;
    return e;
}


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


// Same flow as loadEvents() in events.html:
// the server builds a doubly linked list of the matching players and sends back one page
async function loadPlayers(){
    const requestId = ++lastRequest;
    box.replaceChildren(el('p', null, 'Loading players…'));

    const params = new URLSearchParams({
        prefix: input.value.trim(), // resolved with the Trie on the server
        category: categorySelect.value,
        level: levelSelect.value,
        country: countrySelect.value,
        page: String(page),
    });

    try{
        const res = await fetch(`/api/users?${params}`);
        if(!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();

        if(requestId !== lastRequest) return;

        page = data.page;
        box.replaceChildren();
        count.textContent = `${data.total} players`;
        prevBtn.disabled = !data.hasPrev;
        nextBtn.disabled = !data.hasNext;
        pageInfo.textContent = data.totalPages
            ? `Page ${data.page + 1} / ${data.totalPages}`
            : '';

        if(data.users.length === 0){
            box.append(el('p', null, 'No players match your filters.'));
            return;
        }

        for(const user of data.users) box.append(renderCard(user));
    } catch(err){
        if(requestId !== lastRequest) return;
        console.error('Loading players failed:', err);
        box.replaceChildren(el('p', null, 'Could not load players. Try again later.'));
        count.textContent = '';
        prevBtn.disabled = true;
        nextBtn.disabled = true;
        pageInfo.textContent = '';
    }
}

prevBtn.addEventListener('click', () => {
    page -= 1;
    loadPlayers();
});
nextBtn.addEventListener('click', () => {
    page += 1;
    loadPlayers();
});

input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
        page = 0;
        loadPlayers();
    }, 200);
});

for(const select of [categorySelect, levelSelect, countrySelect]){
    select.addEventListener('change', () => {
        page = 0;
        loadPlayers();
    });
}

loadPlayers();
