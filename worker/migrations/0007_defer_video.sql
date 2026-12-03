-- 0007_defer_video.sql
-- 動画機能をいったん取り下げる。テーブル定義（media_type='video'、video_mode）は将来用に残す。

DELETE FROM memory_object_links
WHERE object_id IN (SELECT id FROM world_objects WHERE object_type = 'video_screen');

DELETE FROM world_objects WHERE object_type = 'video_screen';

DELETE FROM unlock_states WHERE unlock_id = 'theater';
DELETE FROM unlock_conditions WHERE area_key = 'theater';
DELETE FROM world_areas WHERE area_key = 'theater';

-- 既存の動画記録は「思い出」として残す（記録そのものは削除しない）
UPDATE exhibits SET category_id = 'cat_memory' WHERE category_id = 'cat_video';

DELETE FROM categories WHERE category_key = 'video';