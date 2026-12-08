-- Store the request direction explicitly instead of guessing it from the captain.
--   invite : a team captain asks a player to join      (sender = captain, receiver = player)
--   join   : a player asks to join a team              (sender = player,  receiver = captain at that time)
-- Safe to run more than once.
ALTER TABLE team_requests
    ADD COLUMN IF NOT EXISTS req_type VARCHAR(10);

-- Old rows: a request sent TO the captain was a join request, everything else an invitation.
UPDATE team_requests r
   SET req_type = CASE WHEN r.receiver_id = t.captain_id THEN 'join' ELSE 'invite' END
  FROM teams t
 WHERE t.id = r.team_id AND r.req_type IS NULL;

ALTER TABLE team_requests ALTER COLUMN req_type SET NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_req_type') THEN
        ALTER TABLE team_requests
            ADD CONSTRAINT chk_req_type CHECK (req_type IN ('invite', 'join'));
    END IF;
END $$;
