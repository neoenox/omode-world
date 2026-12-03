-- 0005_originals.sql
-- 元の写真をクラウドに残すかどうかをユーザーが選べるようにする。

ALTER TABLE museums ADD COLUMN store_originals INTEGER NOT NULL DEFAULT 0;
ALTER TABLE media_assets ADD COLUMN source_object_key TEXT;
ALTER TABLE media_assets ADD COLUMN source_mime TEXT;
ALTER TABLE media_assets ADD COLUMN source_size INTEGER;