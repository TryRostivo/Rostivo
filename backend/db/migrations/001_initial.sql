CREATE TABLE IF NOT EXISTS seasons (
  id BIGSERIAL PRIMARY KEY,
  season_key TEXT NOT NULL UNIQUE,
  opens_at TIMESTAMPTZ NOT NULL,
  locks_at TIMESTAMPTZ NOT NULL,
  scores_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'open', 'locked', 'scoring', 'challenged', 'final', 'void')),
  score_root TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (locks_at > opens_at)
);

CREATE TABLE IF NOT EXISTS traders (
  id BIGSERIAL PRIMARY KEY,
  venue_account TEXT NOT NULL UNIQUE,
  display_codename TEXT NOT NULL,
  pro_name TEXT,
  opted_out_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS seasons_status_locks_at_idx ON seasons (status, locks_at);
