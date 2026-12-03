-- 0002_seed_categories.sql
-- カテゴリはマスタ。表示名を変えてもアンロック条件（group_key）は変わらない。

INSERT INTO categories (id, category_key, name, group_key, display_order, is_active) VALUES
  ('cat_drawing', 'drawing', 'お絵かき',         'art',    1, 1),
  ('cat_craft',   'craft',   '工作',             'art',    2, 1),
  ('cat_nature',  'nature',  '発見・自然',       'nature', 3, 1),
  ('cat_memory',  'memory',  '思い出',           'memory', 4, 1),
  ('cat_words',   'words',   '言葉・エピソード', 'words',  5, 1);