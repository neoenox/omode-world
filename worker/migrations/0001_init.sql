-- 0001_init.sql
-- 仕様: docs/spec-v1.1.md §8
-- 日時はすべて UTC ISO8601 ミリ秒。event_date / birth_date は日付文字列のみ。

CREATE TABLE users (
  id                 TEXT PRIMARY KEY,
  auth_provider      TEXT NOT NULL CHECK (auth_provider IN ('google', 'dev')),
  provider_user_id   TEXT NOT NULL,
  email              TEXT NOT NULL,
  email_normalized   TEXT NOT NULL,
  display_name       TEXT,
  locale             TEXT NOT NULL DEFAULT 'ja-JP',
  created_at         TEXT NOT NULL,
  updated_at         TEXT NOT NULL,
  deleted_at         TEXT
);
CREATE UNIQUE INDEX ux_users_provider ON users(auth_provider, provider_user_id);
CREATE UNIQUE INDEX ux_users_email    ON users(email_normalized);

CREATE TABLE sessions (
  id                  TEXT PRIMARY KEY,
  user_id             TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash          TEXT NOT NULL UNIQUE,
  created_at          TEXT NOT NULL,
  last_seen_at        TEXT NOT NULL,
  idle_expires_at     TEXT NOT NULL,
  absolute_expires_at TEXT NOT NULL,
  revoked_at          TEXT,
  ip_hash             TEXT,
  ua_hash             TEXT
);
CREATE INDEX ix_sessions_user ON sessions(user_id, revoked_at);

CREATE TABLE museums (
  id                TEXT PRIMARY KEY,
  owner_user_id     TEXT NOT NULL REFERENCES users(id),
  name              TEXT NOT NULL,
  theme_id          TEXT NOT NULL DEFAULT 'default',
  visibility        TEXT NOT NULL DEFAULT 'family' CHECK (visibility IN ('private', 'family')),
  timezone          TEXT NOT NULL DEFAULT 'Asia/Tokyo',
  schema_version    INTEGER NOT NULL DEFAULT 1,
  default_view_mode TEXT NOT NULL DEFAULT 'auto' CHECK (default_view_mode IN ('auto', 'fps', 'gallery')),
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  deleted_at        TEXT
);
CREATE UNIQUE INDEX ux_museums_owner ON museums(owner_user_id) WHERE deleted_at IS NULL;

CREATE TABLE children (
  id           TEXT PRIMARY KEY,
  museum_id    TEXT NOT NULL REFERENCES museums(id),
  display_name TEXT NOT NULL CHECK (length(display_name) BETWEEN 1 AND 40),
  birth_date   TEXT NOT NULL
               CHECK (birth_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  sort_order   INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL,
  deleted_at   TEXT
);
CREATE INDEX ix_children_museum ON children(museum_id, deleted_at, sort_order);

CREATE TABLE categories (
  id            TEXT PRIMARY KEY,
  category_key  TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  group_key     TEXT NOT NULL,
  display_order INTEGER NOT NULL,
  is_active     INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE rooms (
  id              TEXT PRIMARY KEY,
  museum_id       TEXT NOT NULL REFERENCES museums(id),
  room_type       TEXT NOT NULL,
  name            TEXT NOT NULL,
  content_pack_id TEXT,
  is_premium      INTEGER NOT NULL DEFAULT 0,
  floor_id        TEXT NOT NULL DEFAULT 'f1',
  display_order   INTEGER NOT NULL DEFAULT 0,
  created_at      TEXT NOT NULL,
  UNIQUE (museum_id, room_type)
);
CREATE INDEX ix_rooms_museum ON rooms(museum_id, display_order);

CREATE TABLE room_slots (
  id           TEXT PRIMARY KEY,
  room_id      TEXT NOT NULL REFERENCES rooms(id),
  slot_key     TEXT NOT NULL,
  pos_x        REAL NOT NULL,
  pos_y        REAL NOT NULL,
  pos_z        REAL NOT NULL,
  rot_y        REAL NOT NULL DEFAULT 0,
  display_type TEXT NOT NULL CHECK (display_type IN ('frame', 'pedestal', 'panel', 'text')),
  capacity     INTEGER NOT NULL DEFAULT 1 CHECK (capacity >= 1),
  UNIQUE (room_id, slot_key)
);

CREATE TABLE exhibits (
  id                   TEXT PRIMARY KEY,
  museum_id            TEXT NOT NULL REFERENCES museums(id),
  child_id             TEXT REFERENCES children(id),
  title                TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 100),
  category_id          TEXT NOT NULL REFERENCES categories(id),
  description          TEXT CHECK (description IS NULL OR length(description) <= 4000),
  child_comment        TEXT CHECK (child_comment IS NULL OR length(child_comment) <= 2000),
  parent_comment       TEXT CHECK (parent_comment IS NULL OR length(parent_comment) <= 4000),
  event_date           TEXT NOT NULL
                       CHECK (event_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  event_date_precision TEXT NOT NULL DEFAULT 'day' CHECK (event_date_precision IN ('day', 'month', 'year')),
  age_days             INTEGER,
  visibility           TEXT NOT NULL DEFAULT 'family' CHECK (visibility IN ('private', 'family')),
  version              INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at           TEXT NOT NULL,
  updated_at           TEXT NOT NULL,
  deleted_at           TEXT
);
CREATE INDEX ix_exhibits_museum_event ON exhibits(museum_id, deleted_at, event_date DESC, id DESC);
CREATE INDEX ix_exhibits_museum_cat   ON exhibits(museum_id, category_id, deleted_at);

CREATE TABLE media_assets (
  id               TEXT PRIMARY KEY,
  museum_id        TEXT NOT NULL REFERENCES museums(id),
  exhibit_id       TEXT REFERENCES exhibits(id),
  object_key       TEXT NOT NULL UNIQUE,
  thumb_object_key TEXT,
  media_type       TEXT NOT NULL CHECK (media_type IN ('image', 'audio')),
  role             TEXT NOT NULL DEFAULT 'gallery' CHECK (role IN ('hero', 'gallery', 'audio_comment')),
  mime_type        TEXT NOT NULL,
  file_size        INTEGER NOT NULL CHECK (file_size > 0),
  width            INTEGER,
  height           INTEGER,
  duration_ms      INTEGER,
  sha256           TEXT,
  sort_order       INTEGER NOT NULL DEFAULT 0,
  status           TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'ready', 'failed')),
  purge_after      TEXT,
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL,
  deleted_at       TEXT
);
CREATE INDEX ix_media_exhibit ON media_assets(exhibit_id, deleted_at, sort_order);
CREATE INDEX ix_media_museum  ON media_assets(museum_id, deleted_at);

CREATE TABLE exhibit_placements (
  id          TEXT PRIMARY KEY,
  exhibit_id  TEXT NOT NULL REFERENCES exhibits(id),
  room_id     TEXT NOT NULL REFERENCES rooms(id),
  slot_id     TEXT REFERENCES room_slots(id),
  sort_order  INTEGER NOT NULL DEFAULT 0,
  is_manual   INTEGER NOT NULL DEFAULT 0,
  version     INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  deleted_at  TEXT
);
CREATE UNIQUE INDEX ux_placement_slot ON exhibit_placements(slot_id)
  WHERE deleted_at IS NULL AND slot_id IS NOT NULL;
CREATE INDEX ix_placements_room ON exhibit_placements(room_id, deleted_at, sort_order);

CREATE TABLE unlock_progress (
  museum_id         TEXT NOT NULL REFERENCES museums(id),
  unlock_id         TEXT NOT NULL,
  max_value         INTEGER NOT NULL DEFAULT 0,
  last_evaluated_at TEXT NOT NULL,
  PRIMARY KEY (museum_id, unlock_id)
);

CREATE TABLE unlock_states (
  museum_id    TEXT NOT NULL REFERENCES museums(id),
  unlock_id    TEXT NOT NULL,
  rule_version INTEGER NOT NULL,
  unlocked_at  TEXT NOT NULL,
  PRIMARY KEY (museum_id, unlock_id)
);

CREATE TABLE purchases (
  id                      TEXT PRIMARY KEY,
  user_id                 TEXT NOT NULL REFERENCES users(id),
  museum_id               TEXT NOT NULL REFERENCES museums(id),
  product_key             TEXT NOT NULL,
  provider                TEXT NOT NULL CHECK (provider IN ('web', 'google_play', 'grant')),
  provider_transaction_id TEXT,
  amount_jpy              INTEGER,
  currency                TEXT NOT NULL DEFAULT 'JPY',
  status                  TEXT NOT NULL CHECK (status IN ('pending', 'paid', 'refunded', 'failed')),
  purchased_at            TEXT,
  created_at              TEXT NOT NULL
);
CREATE UNIQUE INDEX ux_purchases_txn ON purchases(provider, provider_transaction_id)
  WHERE provider_transaction_id IS NOT NULL;

CREATE TABLE entitlements (
  id              TEXT PRIMARY KEY,
  museum_id       TEXT NOT NULL REFERENCES museums(id),
  content_pack_id TEXT NOT NULL,
  source          TEXT NOT NULL CHECK (source IN ('purchase', 'grant', 'migration')),
  purchase_id     TEXT REFERENCES purchases(id),
  granted_at      TEXT NOT NULL,
  revoked_at      TEXT
);
CREATE UNIQUE INDEX ux_entitlement ON entitlements(museum_id, content_pack_id)
  WHERE revoked_at IS NULL;

CREATE TABLE user_consents (
  id        TEXT PRIMARY KEY,
  user_id   TEXT NOT NULL REFERENCES users(id),
  doc_type  TEXT NOT NULL CHECK (doc_type IN ('terms', 'privacy')),
  version   TEXT NOT NULL,
  agreed_at TEXT NOT NULL
);
CREATE UNIQUE INDEX ux_consent ON user_consents(user_id, doc_type, version);

CREATE TABLE security_events (
  id          TEXT PRIMARY KEY,
  user_id     TEXT,
  museum_id   TEXT,
  event_type  TEXT NOT NULL,
  target_type TEXT,
  target_id   TEXT,
  ip_hash     TEXT,
  ua_hash     TEXT,
  created_at  TEXT NOT NULL
);
CREATE INDEX ix_security_events_created ON security_events(created_at);
CREATE INDEX ix_security_events_user    ON security_events(user_id, created_at);

CREATE TABLE idempotency_keys (
  key           TEXT PRIMARY KEY,
  museum_id     TEXT NOT NULL,
  method        TEXT NOT NULL,
  path          TEXT NOT NULL,
  request_hash  TEXT NOT NULL,
  status_code   INTEGER,
  response_body TEXT,
  created_at    TEXT NOT NULL
);