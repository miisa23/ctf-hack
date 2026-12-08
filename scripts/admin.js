// call api and kick non-admins to the login page
async function api(url, options = {}){
    const res = await fetch(url, {
        headers: {'Content-Type': 'application/json'},
        ...options,
    });
    if(res.status === 401 || res.status === 403){
        location.href = '/pages/login.html';
        throw new Error('not admin');
    }
    const data = await res.json();
    if(!res.ok) throw new Error(data.error || 'Request failed');
    return data;
}

// build elements with  textContent
// usernames are typed by users so innerHTML could run their code (XSS)
function el(tag, text='', className=''){
    const node = document.createElement(tag);
    node.textContent = text;
    if(className) node.className = className;
    return node;
}

const day = (d) => new Date(d).toLocaleDateString('en-GB', {day: 'numeric', month: 'short'});

async function loadSummary(){
    const s = await api('/api/admin/summary');
    document.getElementById('t-users').textContent = s.users;
    document.getElementById('t-approved').textContent = s.approved;
    document.getElementById('t-pending').textContent = s.pending;
    document.getElementById('t-skills').textContent = s.skills;
    document.getElementById('side-pending').textContent = s.pending;
}

async function loadPending(){
    const events = await api('/api/admin/pending-events');
    const body = document.getElementById('pending-body');
    body.replaceChildren();
    for (const e of events){
        const tr = document.createElement('tr');
        tr.append(
            el('td', e.title),
            el('td', e.organizer),
            el('td', e.format),
            el('td', `${day(e.starts_at)} – ${day(e.ends_at)}`)
        );
        const status = el('td');
        status.append(el('span', 'pending', 'pill pending'));
        const actions = el('td', '', 'act');
        for (const [label, decision, cls] of [['Approve', 'approve', 'fill'], ['Reject', 'reject', 'red']]){
            const btn = el('button', label, `btn ${cls} sm`);
            btn.onclick = async () => {
                try {
                    await api(`/api/admin/events/${e.id}/${decision}`, {method: 'POST'});
                    refresh();
                } catch (err) { alert(err.message); }
            };
            actions.append(btn);
        }
        tr.append(status, actions);
        body.append(tr);
    }
}

async function loadSkills(){
    const skills = await api('/api/admin/skills');
    const box = document.getElementById('skill-chips');
    box.replaceChildren();
    for (const s of skills){
        const chip = el('span', s.name + ' ', 'chip on');
        const x = el('button', '×', 'chip-x');
        x.title = 'Delete category';
        x.onclick = async () => {
            if (!confirm(`Delete category "${s.name}"?`)) return;
            try { await api(`/api/admin/skills/${s.id}`, {method: 'DELETE'}); refresh(); }
            catch (err) { alert(err.message); }
        };
        chip.append(x);
        box.append(chip);
    }
}

async function loadUsers(q=''){
    const users = await api('/api/admin/users?q=' + encodeURIComponent(q));
    const list = document.getElementById('user-list');
    list.replaceChildren();
    for(const u of users){
        const item = el('div', '', 'item');
        const info = el('span', u.username);
        info.append(document.createElement('br'), el('span', `${u.country || '?'} * ${u.role}`, 'mono'));
        const actions = el('span', '', 'act');
        if(u.role !== 'admin'){
            const mk = el('button', 'Make admin', 'btn red sm');
            mk.onclick = async () => {await api(`/api/admin/users/${u.id}/make-admin`, {method: 'POST'}); refresh(); };
            actions.append(mk);
        }
        const del = el('button', 'Delete', 'btn red sm');
        del.onclick = async () => {
            if(!confirm(`Delete ${u.username}?`)) return;
            try {await api(`/api/admin/users/${u.id}`, {method: 'DELETE'}); refresh(); }
            catch(err) {alert(err.message); }
        };
        actions.append(del);
        item.append(info, actions);
        list.append(item);
    }
}

document.getElementById('add-skill').onclick = async() =>{
    const input = document.getElementById('new-skill');
    try{
        await api('/api/admin/skills', {method: 'POST', body: JSON.stringify({name: input.value}) });
        input.value = '';
        refresh();
    } catch(err) {alert(err.message);}
};

document.getElementById('search').oninput = (e) => loadUsers(e.target.value);

function refresh(){
    loadSummary(); loadPending(); loadSkills(); loadUsers();
}

refresh();