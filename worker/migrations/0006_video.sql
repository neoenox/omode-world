-- 0006_video.sql
-- 動画を記録できるようにする。media_type と role の CHECK を広げるためテーブルを作り直す。

PRAGMA foreign_keys = OFF;

ALTER TABLE media_assets RENAME TO media_assets_old;

CREATE TABLE media_assets (
  id               TEXT PRIMARY KEY,
  museum_id        TEXT NOT NULL REFERENCES museums(id),
  exhibit_id       TEXT REFERENCES exhibits(id),
  object_key       TEXT NOT NULL UNIQUE,
  thumb_object_key TEXT,
  media_type       TEXT NOT NULL CHECK (media_type IN ('image', 'audio', 'video')),
  role             TEXT NOT NULL DEFAULT 'gallery'
                   CHECK (role IN ('hero', 'gallery', 'audio_comment', 'video')),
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
  deleted_at       TEXT,
  source_object_key TEXT,
  source_mime       TEXT,
  source_size       INTEGER
);

INSERT INTO media_assets (
  id, museum_id, exhibit_id, object_key, thumb_object_key, media_type, role, mime_type,
  file_size, width, height, duration_ms, sha256, sort_order, status, purge_after,
  created_at, updated_at, deleted_at, source_object_key, source_mime, source_size
)
SELECT
  id, museum_id, exhibit_id, object_key, thumb_object_key, media_type, role, mime_type,
  file_size, width, height, duration_ms, sha256, sort_order, status, purge_after,
  created_at, updated_at, deleted_at, source_object_key, source_mime, source_size
FROM media_assets_old;

DROP TABLE media_assets_old;

CREATE INDEX ix_media_exhibit ON media_assets(exhibit_id, deleted_at, sort_order);
CREATE INDEX ix_media_museum  ON media_assets(museum_id, deleted_at);

PRAGMA foreign_keys = ON;

-- 動画カテゴリ
INSERT INTO categories (id, category_key, name, group_key, display_order, is_active)
VALUES ('cat_video', 'video', '動画', 'video', 6, 1);

-- 記録ごとの動画の保存モード（cloud: R2 / local: 端末のみ / none: 動画なし）
ALTER TABLE exhibits ADD COLUMN video_mode TEXT NOT NULL DEFAULT 'none'
  CHECK (video_mode IN ('none', 'cloud', 'local'));