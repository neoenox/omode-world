-- 0004_world.sql
-- 「親子で育てる仮想世界」への移行。既存テーブルは変更せず、世界のデータを追加する。

CREATE TABLE worlds (
  id         TEXT PRIMARY KEY,
  museum_id  TEXT NOT NULL UNIQUE REFERENCES museums(id),
  name       TEXT NOT NULL,
  theme      TEXT NOT NULL DEFAULT 'default',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE world_areas (
  id          TEXT PRIMARY KEY,
  world_id    TEXT NOT NULL REFERENCES worlds(id),
  area_key    TEXT NOT NULL,
  name        TEXT NOT NULL,
  unlocked_at TEXT,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  UNIQUE (world_id, area_key)
);
CREATE INDEX ix_world_areas_world ON world_areas(world_id, sort_order);

CREATE TABLE world_objects (
  id          TEXT PRIMARY KEY,
  world_id    TEXT NOT NULL REFERENCES worlds(id),
  area_id     TEXT NOT NULL REFERENCES world_areas(id),
  object_type TEXT NOT NULL,
  anchor_key  TEXT,
  pos_x       REAL NOT NULL,
  pos_y       REAL NOT NULL,
  pos_z       REAL NOT NULL,
  rot_y       REAL NOT NULL DEFAULT 0,
  scale       REAL NOT NULL DEFAULT 1,
  state_json  TEXT,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  deleted_at  TEXT
);
CREATE INDEX ix_world_objects_world ON world_objects(world_id, deleted_at);
CREATE INDEX ix_world_objects_area  ON world_objects(area_id, deleted_at);

CREATE TABLE memory_object_links (
  memory_id  TEXT NOT NULL REFERENCES exhibits(id),
  object_id  TEXT NOT NULL REFERENCES world_objects(id),
  role       TEXT NOT NULL DEFAULT 'primary',
  created_at TEXT NOT NULL,
  PRIMARY KEY (memory_id, object_id)
);

CREATE TABLE world_progress (
  world_id   TEXT NOT NULL REFERENCES worlds(id),
  metric     TEXT NOT NULL,
  value      INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (world_id, metric)
);

CREATE TABLE unlock_conditions (
  id         TEXT PRIMARY KEY,
  area_key   TEXT NOT NULL,
  rule_json  TEXT NOT NULL,
  is_active  INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE INDEX ix_unlock_conditions_area ON unlock_conditions(area_key, is_active);

INSERT INTO unlock_conditions (id, area_key, rule_json, is_active, created_at) VALUES
  ('uc_home',            'home',            '{"type":"initial"}',                              1, strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('uc_garden',          'garden',          '{"type":"initial"}',                              1, strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('uc_art_town',        'art_town',        '{"type":"metric","metric":"art_count","gte":3}',  1, strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('uc_memory_forest',   'memory_forest',   '{"type":"metric","metric":"total","gte":5}',      1, strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('uc_discovery_isle',  'discovery_isle',  '{"type":"metric","metric":"nature_count","gte":3}', 1, strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('uc_theater',         'theater',         '{"type":"metric","metric":"video_count","gte":1}', 1, strftime('%Y-%m-%dT%H:%M:%fZ','now'));