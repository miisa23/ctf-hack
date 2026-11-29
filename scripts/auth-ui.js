async function setupNav(){
    const authBox = document.getElementById('nav-auth');
    const dashLink = document.getElementById('nav-dashboard');

    try{
        const res = await fetch('/api/auth/me');
        if(!res.ok) return;

        const user = await res.json();

        dashLink.style.display = '';

        const name = document.createElement('span');
        name.classNmae = 'mono';
        name.textContent = user.username;

        const logout = document.createElement('a');
        logout.className = 'btn ghost sm';
        logout.href = '#';
        logout.textContent = 'Log out';
        logout.addEventListener('click', async(e) => {
            e.preventDefault();
            await fetch('/api/auth/logout', {method: 'POST'});
            window.location.href = '/pages/index.html';
        });

        authBox.textContent = '';
        authBox.append(name, logout);
    } catch(err){
        console.error('Could not check login status', err);
    }
}

setupNav();