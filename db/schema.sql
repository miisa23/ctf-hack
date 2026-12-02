    DROP TABLE IF EXISTS event_registrations, team_requests,
    team_members, teams, events, user_skills, skills, users CASCADE;

    --CREATING TABLES
    CREATE TABLE IF NOT EXISTS users(
        id SERIAL PRIMARY KEY,
        username VARCHAR(30) UNIQUE NOT NULL,
        email VARCHAR(150) UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role VARCHAR(20) NOT NULL DEFAULT 'player'
            CHECK (role IN ('player', 'organizer', 'admin')),
        country CHAR(2),
        bio TEXT,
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
        approved_by INT REFERENCES users(id) ON DELETE SET NULL,
        approval_status VARCHAR(10) NOT NULL DEFAULT 'pending'
            CHECK(approval_status IN ('pending', 'approved', 'rejected')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT  chk_event_dates CHECK (ends_at > starts_at)
    );

    CREATE TABLE IF NOT EXISTS teams(
        id SERIAL PRIMARY KEY,
        team_name VARCHAR(50) NOT NULL UNIQUE,
        captain_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS team_members(
        team_id INT REFERENCES teams(id) ON DELETE CASCADE,
        user_id INT REFERENCES users(id) ON DELETE CASCADE,
        joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY(team_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS team_requests(
        request_id SERIAL PRIMARY KEY,
        sender_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        receiver_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        team_id INT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
        req_status VARCHAR(30) NOT NULL DEFAULT 'pending'
            CHECK(req_status IN ('pending', 'accepted', 'rejected')),
        message TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        responded_at TIMESTAMPTZ,
        CONSTRAINT chk_no_self_invite CHECK (sender_id <> receiver_id)
    );

    CREATE UNIQUE INDEX uq_team_requests_pending
        ON team_requests (team_id, receiver_id) WHERE req_status = 'pending';


    CREATE TABLE IF NOT EXISTS event_registrations(
        reg_id SERIAL PRIMARY KEY,
        event_id INT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
        team_id INT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
        registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (event_id, team_id)
    );

    --COUNT OF EVENTS
    SELECT t.team_name, COUNT(*) AS events_played
    FROM teams t
    JOIN event_registrations er ON er.team_id = t.id
    GROUP BY t.id, t.team_name
    ORDER BY events_played DESC;


    -- INSERTING SKILLS
    INSERT INTO skills(skill_name) VALUES
        ('web'), ('crypto'), ('pwn'), ('reverse'), ('forensics'),
        ('osint'), ('misc'), ('stego'), ('mobile'), ('network'),
        ('hardware'), ('cloud'), ('blockchain'), ('ics'), ('programming')
    ON CONFLICT DO NOTHING;


    --INSERTING USERS
    -- all test users have the password: password123 (bcrypt hash, cost 10)
    INSERT INTO users(username, email, password_hash, role, country, bio) VALUES
        ('admin1', 'admin1@ctfhack.test', '$2b$10$ZlFzl79luoGOTJm59ivW7uSMNKhV8yxQ7qkxNYfnrGpmqarux4hTm', 'admin', 'UZ', 'Platform administrator'),
        ('organizer_cau', 'organizer_cau@ctfhack.test', '$2b$10$ZlFzl79luoGOTJm59ivW7uSMNKhV8yxQ7qkxNYfnrGpmqarux4hTm', 'organizer', 'UZ', 'Organizer of CAU Cybersecurity Club events'),
        ('organizer_tuit', 'organizer_tuit@ctfhack.test', '$2b$10$ZlFzl79luoGOTJm59ivW7uSMNKhV8yxQ7qkxNYfnrGpmqarux4hTm', 'organizer', 'UZ', 'Organizers TUIT club events'),
        ('alex', 'alex@ctfhack.test', '$2b$10$ZlFzl79luoGOTJm59ivW7uSMNKhV8yxQ7qkxNYfnrGpmqarux4hTm', 'player', 'US', 'Pwn and Reverse engineering'),
        ('alexa', 'alexa@ctfhack.test', '$2b$10$ZlFzl79luoGOTJm59ivW7uSMNKhV8yxQ7qkxNYfnrGpmqarux4hTm', 'player', 'DE', 'Web exploitation, learning crypto'),
        ('alexander', 'alexander@ctfhack.test', '$2b$10$ZlFzl79luoGOTJm59ivW7uSMNKhV8yxQ7qkxNYfnrGpmqarux4hTm', 'player', 'KZ', 'Forensics and network analysis'),
        ('alice', 'alice@ctfhack.test', '$2b$10$ZlFzl79luoGOTJm59ivW7uSMNKhV8yxQ7qkxNYfnrGpmqarux4hTm', 'player', 'UZ', 'Binary exploitation specialist'),
        ('alina', 'alina@ctfhack.test', '$2b$10$ZlFzl79luoGOTJm59ivW7uSMNKhV8yxQ7qkxNYfnrGpmqarux4hTm', 'player', 'UZ', 'OSINT and stego puzzles'),
        ('amir', 'amir@ctfhack.test', '$2b$10$ZlFzl79luoGOTJm59ivW7uSMNKhV8yxQ7qkxNYfnrGpmqarux4hTm', 'player', 'TJ', 'Crypto and math'),
        ('amira', 'amira@ctfhack.test', '$2b$10$ZlFzl79luoGOTJm59ivW7uSMNKhV8yxQ7qkxNYfnrGpmqarux4hTm', 'player', 'TR', 'Mobile security and reversing'),
        ('aziz', 'aziz@ctfhack.test', '$2b$10$ZlFzl79luoGOTJm59ivW7uSMNKhV8yxQ7qkxNYfnrGpmqarux4hTm', 'player', 'UZ', 'Network and cloud'),
        ('azizbek', 'azizbek@ctfhack.test', '$2b$10$ZlFzl79luoGOTJm59ivW7uSMNKhV8yxQ7qkxNYfnrGpmqarux4hTm', 'player', 'UZ', 'beginner, interested in web'),
        ('b0bur', 'bobur@ctfhack.test', '$2b$10$ZlFzl79luoGOTJm59ivW7uSMNKhV8yxQ7qkxNYfnrGpmqarux4hTm', 'player', 'UZ', 'pwn nad hardware hacking'),
        ('pwn_enjoyer', 'farangiz@ctfhack.test', '$2b$10$ZlFzl79luoGOTJm59ivW7uSMNKhV8yxQ7qkxNYfnrGpmqarux4hTm', 'player', 'KG', 'crypto and blockchain'),
        ('d34r', 'dilshod@ctfhack.test', '$2b$10$ZlFzl79luoGOTJm59ivW7uSMNKhV8yxQ7qkxNYfnrGpmqarux4hTm', 'player', 'KG', 'scripting and programming challenges'),
        ('3ldor', 'eldor@ctfhack.test', '$2b$10$ZlFzl79luoGOTJm59ivW7uSMNKhV8yxQ7qkxNYfnrGpmqarux4hTm', 'player', 'KZ', 'forensics and OSINT'),
        ('f4r1d', 'farid@ctfhack.test', '$2b$10$ZlFzl79luoGOTJm59ivW7uSMNKhV8yxQ7qkxNYfnrGpmqarux4hTm', 'player', 'UZ', 'reverse engineering'),
        ('farruh', 'farruh@ctfhack.test', '$2b$10$ZlFzl79luoGOTJm59ivW7uSMNKhV8yxQ7qkxNYfnrGpmqarux4hTm', 'player', 'KZ', 'web and cloud'),
        ('gulnora', 'gulnora@ctfhack.test', '$2b$10$ZlFzl79luoGOTJm59ivW7uSMNKhV8yxQ7qkxNYfnrGpmqarux4hTm', 'player', 'UZ', 'stego, misc, osint'),
        ('jasur', 'jasur@ctfhack.test', '$2b$10$ZlFzl79luoGOTJm59ivW7uSMNKhV8yxQ7qkxNYfnrGpmqarux4hTm', 'player', 'UZ', 'Industrial control systems and hardware'),
        ('kamola', 'kamola@ctfhack.test', '$2b$10$ZlFzl79luoGOTJm59ivW7uSMNKhV8yxQ7qkxNYfnrGpmqarux4hTm', 'player', 'TJ', 'crypto and programming'),
        ('laylo', 'laylo@ctfhack.test', '$2b$10$ZlFzl79luoGOTJm59ivW7uSMNKhV8yxQ7qkxNYfnrGpmqarux4hTm', 'player', 'TJ', 'web, mobile');


    --INSERTING USER SKILLS
    INSERT INTO user_skills(user_id, skill_id, skill_level) VALUES
        (1, 1, 'advanced'),
        (1, 7, 'advanced'),
        (4, 3, 'advanced'),
        (4, 4, 'advanced'),
        (4, 15, 'intermediate'),
        (5, 1, 'intermediate'),
        (5, 2, 'beginner'),
        (6, 5, 'advanced'),
        (6, 10, 'intermediate'),
        (7, 3, 'advanced'),
        (7, 4, 'intermediate'),
        (7, 11, 'beginner'),
        (8, 6, 'advanced'),
        (8, 8, 'intermediate'),
        (8, 7, 'intermediate'),
        (9, 2, 'advanced'),
        (9, 15, 'advanced'),
        (10, 4, 'intermediate'),
        (10, 9, 'intermediate'),
        (10, 1, 'beginner'),
        (11, 10, 'advanced'),
        (11, 12, 'intermediate'),
        (11, 5, 'beginner'),
        (12, 1, 'beginner'),
        (12, 6, 'beginner'),
        (13, 3, 'intermediate'),
        (13, 11, 'advanced'),
        (13, 14, 'beginner'),
        (14, 2, 'intermediate'),
        (14, 13, 'advanced'),
        (14, 1, 'beginner'),
        (15, 15, 'advanced'),
        (15, 7, 'intermediate'),
        (16, 6, 'intermediate'),
        (16, 5, 'intermediate'),
        (16, 8, 'beginner'),
        (17, 4, 'advanced'),
        (17, 3, 'intermediate'),
        (17, 2, 'intermediate'),
        (18, 1, 'advanced'),
        (18, 12, 'intermediate'),
        (19, 8, 'advanced'),
        (19, 7, 'advanced'),
        (19, 6, 'intermediate'),
        (20, 14, 'advanced'),
        (20, 11, 'intermediate'),
        (20, 10, 'beginner'),
        (21, 2, 'advanced'),
        (21, 15, 'intermediate'),
        (21, 13, 'beginner'),
        (22, 1, 'intermediate'),
        (22, 9, 'advanced');


    --INSERTING EVENTS
    INSERT INTO events(title, host_name, format, e_description, official_url, starts_at, ends_at, organizer_id, approved_by, approval_status, created_at) VALUES
        ('Fall CTF 2026', 'Jordan Uni', 'jeopardy', 'Beginner friendly Jeopardy CTF', 'https://example.com/fall-ctf-2026', '2026-11-20 10:00:00+05', '2026-11-21 10:00:00+05', 2, 1, 'approved', '2026-10-06 10:00:00+05'),
        ('Web Hack Night', 'TUIT Cybersecurity Club', 'attack-defense', 'Web exploitation challenges', 'https://example.com/web-hack-night', '2027-04-02 18:00:00+05', '2027-04-02 23:00:00+05', 3, 1, 'approved', '2027-02-16 18:00:00+05'),
        ('BushBash CTF', 'CSSA', 'mixed', 'Mixed CTF with variety of challenges', 'https://example.com/bushbash-ctf', '2027-04-09 18:00:00+05', '2027-04-10 18:00:00+05', 3, 1, 'approved', '2027-02-23 18:00:00+05'),
        ('Tashkent Cyber Cup', 'CAU Cybersecurity Club', 'jeopardy', 'city-wide university CTF', 'https://example.com/tashkent-cyber-cup', '2026-03-14 10:00:00+05', '2026-03-15 10:00:00+05', 2, 1, 'approved', '2026-01-28 10:00:00+05'),
        ('Silk Road CTF', 'Silk Road Security Alliance', 'mixed', 'Regional CTF with Central Asian teams', 'https://silk-road-ctf', '2026-05-09 12:00:00+05', '2026-05-10 12:00:00+05', 2, 1, 'approved', '2026-03-25 12:00:00+05'),
        ('Samarkand Hack Day', 'Samarkand Tech Hub', 'jeopardy', 'One-day beginner event', 'https://samarkand-hack-day', '2026-06-20 10:00:00+05', '2026-06-20 20:00:00+05', 3, 1, 'approved', '2026-05-06 10:00:00+05'),
        ('CAU Freshman CTF', 'CAU Cybersecurity Club', 'jeopardy', 'Welcome CTF for first-year students', 'htpps://cau-freshman-ctf', '2026-09-26 10:00:00+05', '2026-09-27 10:00:00+05', 2, 1, 'approved', '2026-08-12 10:00:00+05'),
        ('Crypto Cup', 'Cipher Society', 'jeopardy', 'Cryptography-focused competition','https://crypto-cup', '2026-10-17 14:00:00+05', '2026-10-18 14:00:00+05', 3, 1, 'approved', '2026-09-02 14:00:00+05'),
        ('Winter Break CTF', 'CAU Cybersecurity Club', 'mixed', 'Holiday Break CTF', 'https://winter-break-ctf', '2026-12-26 10:00:00+05', '2026-12-28 10:00:00+05', 2, 1, 'approved', '2026-11-11 10:00:00+05'),
        ('Forensics Friday', 'TUIT Cybersecurity Club', 'jeopardy', 'Disk, memory and network forensics', 'https://forensics-friday', '2027-01-15 16:00:00+05', '2027-01-15 22:00:00+05', 3, 1, 'approved', '2026-12-01 16:00:00+05'),
        ('OSINT Sprint', 'Open Source Intel Club', 'jeopardy', 'Geolocation and people-search challenges', 'https://osint-sprint', '2027-02-06 10:00:00+05', '2027-02-07 10:00:00+05', 2, 1, 'approved', '2026-12-23 10:00:00+05'),
        ('PWN Fest', 'Binary Guild', 'attack-defense', 'Attack-defense with exploitation focus', 'https://pwn-test', '2027-03-12 10:00:00+05', '2027-03-14 10:00:00+05', 3, 1, 'approved', '2027-01-26 10:00:00+05'),
        ('Reverse Engineering Rumble', 'Reverse Lab', 'jeopardy', 'Reversing and malware analysis', 'https://re-rumble', '2027-05-22 10:00:00+05', '2027-05-23 10:00:00+05', 2, 1, 'approved', '2027-04-07 10:00:00+05'),
        ('Steg Night', 'CAU Cybersecurity Club', 'jeopardy', 'Steganography night', 'https://steg-nights', '2027-06-05 18:00:00+05', '2027-06-05 23:00:00+05', 2, NULL, 'pending', '2026-11-24 15:30:00+05'),
        ('Shadow League CTF', 'Unknown Organizer', 'mixed', 'Rejected: No official organizer provided', 'https://shadow-league', '2027-06-19 10:00:00+05', '2027-06-20 10:00:00+05', 3, NULL, 'rejected', '2027-05-05 10:00:00+05');


    -- INSERTING TEAMS
    INSERT INTO teams(team_name, captain_id, created_at) VALUES
        ('null pointers', 7, '2026-01-05 10:00:00+05'),
        ('segfault squad', 4, '2026-01-14 10:00:00+05'),
        ('byte bandits', 9, '2026-01-23 10:00:00+05'),
        ('crypto kittens', 14, '2026-02-01 10:00:00+05'),
        ('root rangers', 17, '2026-02-10 10:00:00+05'),
        ('packet pirates', 11, '2026-02-19 10:00:00+05'),
        ('stack smashers', 13, '2026-02-28 10:00:00+05'),
        ('flag hunters', 19, '2026-03-09 10:00:00+05'),
        ('zero day zebras', 20, '2026-03-18 10:00:00+05'),
        ('hash singers', 21, '2026-03-27 10:00:00+05'),
        ('binary birds', 8, '2026-04-05 10:00:00+05'),
        ('cipher syndicate', 22, '2026-04-14 10:00:00+05');

    -- INSERTING TEAM MEBERS
    INSERT INTO team_members(team_id, user_id, joined_at) VALUES
        (1, 7, '2026-01-05 10:00:00+05'),
        (1, 6, '2026-01-08 10:00:00+05'),
        (1, 13, '2026-01-11 10:00:00+05'),
        (1, 20, '2026-01-14 10:00:00+05'),
        (2, 4, '2026-01-14 10:00:00+05'),
        (2, 22, '2026-01-17 10:00:00+05'),
        (2, 19, '2026-01-20 10:00:00+05'),
        (3, 9, '2026-01-23 10:00:00+05'),
        (3, 12, '2026-01-26 10:00:00+05'),
        (3, 21, '2026-01-29 10:00:00+05'),
        (4, 14, '2026-02-01 10:00:00+05'),
        (4, 10, '2026-02-04 10:00:00+05'),
        (4, 8, '2026-02-07 10:00:00+05'),
        (5, 17, '2026-02-10 10:00:00+05'),
        (5, 16, '2026-02-13 10:00:00+05'),
        (6, 11, '2026-02-19 10:00:00+05'),
        (6, 5, '2026-02-22 10:00:00+05'),
        (7, 13, '2026-02-28 10:00:00+05'),
        (7, 17, '2026-03-03 10:00:00+05'),
        (7, 15, '2026-03-06 10:00:00+05'),
        (8, 19, '2026-03-09 10:00:00+05'),
        (8, 7, '2026-03-12 10:00:00+05'),
        (8, 4, '2026-03-15 10:00:00+05'),
        (9, 20, '2026-03-18 10:00:00+05'),
        (9, 9, '2026-03-21 10:00:00+05'),
        (9, 18, '2026-03-24 10:00:00+05'),
        (10, 21, '2026-03-27 10:00:00+05'),
        (10, 11, '2026-03-30 10:00:00+05'),
        (11, 8, '2026-04-05 10:00:00+05'),
        (11, 6, '2026-04-08 10:00:00+05'),
        (12, 22, '2026-04-14 10:00:00+05'),
        (12, 14, '2026-04-17 10:00:00+05'),
        (12, 5, '2026-04-20 10:00:00+05'),
        (12, 16, '2026-04-23 10:00:00+05');


    -- INSERTING EVENT REGISTRATIONS
    INSERT INTO event_registrations(event_id, team_id, registered_at) VALUES
        (1, 1, '2026-11-16 10:00:00+05'),
        (2, 1, '2027-03-28 18:00:00+05'),
        (4, 1, '2026-03-07 10:00:00+05'),
        (5, 1, '2026-05-01 12:00:00+05'),
        (9, 1, '2026-12-23 10:00:00+05'),
        (1, 2, '2026-11-15 10:00:00+05'),
        (2, 2, '2027-03-27 18:00:00+05'),
        (4, 2, '2026-03-06 10:00:00+05'),
        (10, 2, '2027-01-10 16:00:00+05'),
        (1, 3, '2026-11-14 10:00:00+05'),
        (5, 3, '2026-04-29 12:00:00+05'),
        (9, 3, '2026-12-21 10:00:00+05'),
        (10, 3, '2027-01-09 16:00:00+05'),
        (2, 4, '2027-03-25 18:00:00+05'),
        (4, 4, '2026-03-04 10:00:00+05'),
        (5, 4, '2026-05-07 12:00:00+05'),
        (10, 4, '2027-01-08 16:00:00+05'),
        (1, 5, '2026-11-12 10:00:00+05'),
        (4, 5, '2026-03-12 10:00:00+05'),
        (5, 5, '2026-05-06 12:00:00+05'),
        (9, 5, '2026-12-19 10:00:00+05'),
        (1, 6, '2026-11-11 10:00:00+05'),
        (2, 6, '2027-03-23 18:00:00+05'),
        (5, 6, '2026-05-05 12:00:00+05'),
        (9, 6, '2026-12-18 10:00:00+05'),
        (10, 6, '2027-01-06 16:00:00+05'),
        (3, 7, '2027-04-06 18:00:00+05'),
        (6, 7, '2026-06-14 10:00:00+05'),
        (7, 7, '2026-09-19 10:00:00+05'),
        (11, 7, '2027-02-04 10:00:00+05'),
        (6, 8, '2026-06-13 10:00:00+05'),
        (8, 8, '2026-10-08 14:00:00+05'),
        (11, 8, '2027-02-03 10:00:00+05'),
        (12, 8, '2027-03-08 10:00:00+05'),
        (3, 9, '2027-04-04 18:00:00+05'),
        (6, 9, '2026-06-12 10:00:00+05'),
        (7, 9, '2026-09-17 10:00:00+05'),
        (8, 9, '2026-10-07 14:00:00+05'),
        (12, 9, '2027-03-07 10:00:00+05'),
        (3, 10, '2027-04-03 18:00:00+05'),
        (7, 10, '2026-09-16 10:00:00+05'),
        (8, 10, '2026-10-15 14:00:00+05'),
        (11, 10, '2027-02-01 10:00:00+05'),
        (6, 11, '2026-06-10 10:00:00+05'),
        (7, 11, '2026-09-24 10:00:00+05'),
        (11, 11, '2027-01-31 10:00:00+05'),
        (12, 11, '2027-03-05 10:00:00+05'),
        (3, 12, '2027-04-01 18:00:00+05'),
        (6, 12, '2026-06-18 10:00:00+05'),
        (8, 12, '2026-10-13 14:00:00+05'),
        (12, 12, '2027-03-04 10:00:00+05');


    -- INSERTING TEAM REQUESTS
    INSERT INTO team_requests(sender_id, receiver_id, team_id, req_status, message, created_at, responded_at) VALUES
        (7, 20, 1, 'accepted', 'Join us, we need your skills!', '2026-11-10 09:00:00+05', '2026-11-10 15:00:00+05'),
        (4, 19, 2, 'accepted', 'We would love to have you on the team.', '2026-11-11 11:00:00+05', '2026-11-11 18:00:00+05'),
        (9, 21, 3, 'accepted', 'Team up for the next CTF?', '2026-11-12 13:00:00+05', '2026-11-12 21:00:00+05'),
        (14, 8, 4, 'accepted', 'Join us, we need your skills!', '2026-11-11 12:00:00+05', '2026-11-11 21:00:00+05'),
        (13, 15, 7, 'accepted', 'We would love to have you on the team.', '2026-11-12 14:00:00+05', '2026-11-13 00:00:00+05'),
        (19, 4, 8, 'accepted', 'Team up for the next CTF?', '2026-11-13 16:00:00+05', '2026-11-14 03:00:00+05'),
        (7, 15, 1, 'rejected', 'Interested in joining us?', '2026-11-12 15:00:00+05', '2026-11-12 20:00:00+05'),
        (4, 5, 2, 'rejected', 'Interested in joining us?', '2026-11-13 17:00:00+05', '2026-11-13 23:00:00+05'),
        (9, 4, 3, 'rejected', 'Interested in joining us?', '2026-11-14 19:00:00+05', '2026-11-15 02:00:00+05'),
        (14, 20, 4, 'rejected', 'Interested in joining us?', '2026-11-13 18:00:00+05', '2026-11-14 02:00:00+05'),
        (13, 12, 7, 'pending', 'Looking for a teammate for the upcoming CTFs.', '2026-11-14 20:00:00+05', NULL),
        (20, 10, 9, 'pending', 'Looking for a teammate for the upcoming CTFs.', '2026-11-15 22:00:00+05', NULL),
        (14, 15, 4, 'pending', 'Looking for a teammate for the upcoming CTFs.', '2026-11-14 21:00:00+05', NULL),
        (17, 18, 5, 'pending', 'Looking for a teammate for the upcoming CTFs.', '2026-11-15 23:00:00+05', NULL),
        (19, 12, 8, 'pending', 'Looking for a teammate for the upcoming CTFs.', '2026-11-17 01:00:00+05', NULL),
        (8, 10, 11, 'pending', 'Looking for a teammate for the upcoming CTFs.', '2026-11-16 00:00:00+05', NULL),
        (11, 18, 6, 'pending', 'Looking for a teammate for the upcoming CTFs.', '2026-11-17 02:00:00+05', NULL),
        (21, 12, 10, 'pending', 'Looking for a teammate for the upcoming CTFs.', '2026-11-18 04:00:00+05', NULL),
        (4, 15, 2, 'pending', 'Looking for a teammate for the upcoming CTFs.', '2026-11-17 03:00:00+05', NULL);