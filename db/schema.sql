--CREATING TABLES
CREATE TABLE IF NOT EXISTS users(
    id SERIAL PRIMARY KEY,
    username VARCHAR(30) UNIQUE NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'player'
         CHECK (role IN ('player', 'organizer', 'admin')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS skills(
    id SERIAL PRIMARY KEY,
    skill_name VARCHAR(40) UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS user_skills(
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    skill_id INT REFERENCES skills(id) ON DELETE CASCADE,
    skill_level VARCHAR(30) NOT NULL CHECK (skill_level IN ('beginner', 'intermediate', 'advanced')),
    PRIMARY KEY (user_id, skill_id)
);

CREATE TABLE IF NOT EXISTS events(
    id SERIAL PRIMARY KEY,
    title VARCHAR(150) NOT NULL,
    host_name VARCHAR(150),
    format VARCHAR(50) NOT NULL DEFAULT 'jeopardy'
           CHECK (format IN ('jeopardy', 'attack-defense', 'mixed')),
    e_description TEXT,
    official_url TEXT,
    organizer_id INT REFERENCES users(id) ON DELETE SET NULL,
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    e_status VARCHAR(30) NOT NULL DEFAULT 'upcoming'
           CHECK(e_status IN('upcoming', 'active', 'finished')),
    is_approved BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS teams(
    id SERIAL PRIMARY KEY,
    event_id INT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    team_name VARCHAR(50) NOT NULL,
    score INT NOT NULL DEFAULT 0,
    created_by INT REFERENCES users(id) ON DELETE SET NULL,
    UNIQUE (event_id, team_name)
);

CREATE TABLE IF NOT EXISTS team_members(
    team_id INT REFERENCES teams(id) ON DELETE CASCADE,
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY(team_id, user_id)
);

CREATE TABLE IF NOT EXISTS join_requests(
    team_id INT REFERENCES teams(id) ON DELETE CASCADE,
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    req_status VARCHAR(30) NOT NULL DEFAULT 'pending'
           CHECK(req_status IN ('pending', 'accepted', 'rejected')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (team_id, user_id)
);

--INSERTING sample data
INSERT INTO events(title, host_name, format, e_description, official_url, starts_at, ends_at, e_status, is_approved) VALUES
    ('Fall CTF 2026', 'Jordan Uni', 'jeopardy', 'Beginner friendly Jeopardy CTF', 'https://example.com/spring-ctf', '2026-11-20 10:00+05', '2026-11-21 10:00+05', 'finished', TRUE),
    ('Web Hack Night', 'TUIT Cybersecurity Club', 'attack-defense', 'Web exploitation challenges', 'https://example.com/spring-ctf', '2027-04-02 18:00+05', '2027-04-02 23:00+05', 'upcoming', TRUE),
    ('BushBash CTF', 'CSSA', 'mixed', 'Mixed CTF with variety of challenges', 'https://example.com/spring-ctf', '2027-04-02 18:00+05', '2027-04-02 23:00+05', 'upcoming', TRUE);


INSERT INTO skills(skill_name) VALUES
    ('web'), ('crypto'), ('pwn'), ('reverse'), ('forensics'), ('osint'), ('misc'), ('stego')
ON CONFLICT DO NOTHING;
