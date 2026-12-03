-- 0003_remove_memory_east_slots.sql
-- 思い出の展示室の東壁を入口にするため、既存の東側スロットを削除する。
-- 新規に作成される博物館は museumSetup が東側スロットを作らない。

DELETE FROM room_slots
WHERE room_id IN (SELECT id FROM rooms WHERE room_type = 'room_memory')
  AND slot_key LIKE 'mem_e_%';