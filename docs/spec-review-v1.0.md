# 仕様レビュー：v1.0 → v1.1 改訂提案

- 対象：`docs/spec-v1.0.md`（要件定義・基本設計書 Version 1.0）
- レビュー観点：①セキュリティ・プライバシー ②Cloudflare 上での実現性 ③データモデルとプロダクト整合
- 判定基準：「この仕様のまま Phase 1〜6 に着手して、手戻りなく §16 の受け入れ基準を満たせるか」

---

## 1. 総評

プロダクトの核は明確で、§18 の8ステップと §19 の優先順位はそのまま開発の指針として使える。特に「3D空間とデータを分離する」「アンロックはサーバー側」「課金と基本データを分離」という §17 の判断は妥当で、変える必要はない。

一方で、**基本設計書として見ると「決まっていないこと」が Phase の完了条件の中に埋まっている**。Phase 1 の完了条件は「認証できる」だが、認証方式・セッションの実体・CSRF 対策が未決定。Phase 3 の根幹である画像アップロードは §7-3 と §11 で経路が矛盾している。Phase 6 の ZIP バックアップは、Workers では生成できない規模を前提にしている。

つまり問題は「機能の抜け」ではなく、**非機能（認証・メディア・バックアップ）の設計が空欄のまま、それが完了条件になっていること**。ここを v1.1 で埋めれば、以降の実装は素直に進む。

優先度は次の3つ。この3点だけで、後戻りのコストが最も大きい。

| 順位 | 論点 | 放置した場合の手戻り |
|---|---|---|
| 1 | 認証セッションの実体と CSRF | 全 API のミドルウェアと Cookie 設計が変わる。Phase 1 が終わらない |
| 2 | メディアのアップロード／配信経路 | スキーマ・API・3D表示・EXIF除去が全部連動する。Phase 3 で作り直し |
| 3 | ZIP バックアップの生成場所 | Phase 6 で「Workers では無理」が判明し、設計からやり直し |

---

## 2. 実装を止める欠落（Blocker）

### B-1 セッションの実体が存在しない

- **現状**：§7-4 は「安全なCookieで管理」「LocalStorage に保存しない」とのみ記載。§8 にセッション用テーブルが無い。
- **なぜ詰まる**：このままでは JWT を Cookie に入れて終わりになる。ログアウトしてもトークンが失効せず、端末紛失時に無効化する手段が無い。「Cookie に置けば安全」は誤りで、失効可能性が安全性の本体。
- **v1.1**：`sessions` テーブルを追加（B-1 の SQL は §4 参照）。トークンは 32byte 乱数、DB には SHA-256 のみ保存。Cookie は `__Host-sess`（`HttpOnly; Secure; SameSite=Lax; Path=/`）。idle 7日 / absolute 30日。`POST /api/auth/logout` で `revoked_at` 更新、`POST /api/auth/sessions/revoke-all` を追加。

### B-2 OAuth の state / PKCE / CSRF 対策が無い

- **現状**：§7-4 は「Google ログイン等を第一候補」、§11 は `/api/auth/me` と `/logout` のみ。
- **なぜ詰まる**：`state` 未検証ならログイン CSRF（攻撃者のアカウントに被害者を紐付ける）が成立する。`email_verified` 未確認なら未確認メールでの乗っ取りが成立する。Cookie セッション + POST API の CSRF 対策も未規定。
- **v1.1**：`GET /api/auth/login`（`state` 32byte + PKCE S256、`__Host-oauth_state` に10分TTL）→ `GET /api/auth/callback`（state 単回照合、`iss`/`aud`/`exp`/`nonce` 検証、`email_verified === true` 必須）。変更系 API は `Origin` / `Sec-Fetch-Site` 検証 + 二重送信トークン。§8-1 に `email_normalized TEXT UNIQUE`（NULL 許容）を追加し、別プロバイダの同一メールは自動リンクしない。

### B-3 メディア経路が自己矛盾し、EXIF 除去と両立しない

- **現状**：§7-3 は「Workers 経由で R2 へアップロード」、§11 は「大容量は Workers を経由せず署名付きURLを発行する方式を検討」、§6 は「位置情報など不要なメタデータはアップロード時に除去」。
- **なぜ詰まる**：R2 へ直接 PUT させると Worker がバイト列に触れないため、GPS・撮影日時・端末情報がそのまま保存される。§6 の必須要件と §11 の方式が原理的に両立しない。音声の ID3/MP4 メタデータ除去も未記載。
- **v1.1**：どちらかに一本化する（§8 の決定 D-3）。推奨は **A案：Worker 受信 → 再エンコード**。画像 ≤20MB / 音声 ≤50MB に制限し、`@jsquash/jpeg`・`@jsquash/png` でデコード→再エンコードして WebP 保存（再エンコードでメタデータは全消失）。原本は保存しない。§7-3・§11 をこの経路に書き換える。

### B-4 サムネイルの生成手段が無い

- **現状**：§5-2 はサムネイルを R2 保存対象に、§9-5 と §13-1 は「サムネイル優先表示」を要求。しかし §8-4 にサムネイルキーの列が無く、生成場所も未定義。
- **なぜ詰まる**：Workers で画像リサイズは標準機能では不可能（メモリ 128MB・CPU 10ms〜30s）。実装者はここで必ず止まる。原寸画像を 3D の額縁に貼ると §9-5 の性能目標を割る。
- **v1.1**：**クライアント側で生成**する。`createImageBitmap` → `OffscreenCanvas`（長辺 512px）→ WebP q0.82 → 別 PUT で `m/{museum_id}/{asset_id}/thumb.webp` へ。サーバーは `head()` でサイズと Content-Type を検証するだけ。`media_assets` に `thumb_object_key` / `width` / `height` を追加。生成処理は `worker/src/services/thumbnail.ts` に隔離し、将来 Cloudflare Images へ差し替え可能にする。

### B-5 ZIP バックアップを Workers で生成する前提が成立しない

- **現状**：§5-4 は「画像・音声を含む完全バックアップ」を ZIP で要求。§11 は `POST /api/backup/export` のみで、生成場所・非同期性・進捗取得が未定義。
- **なぜ詰まる**：Workers はメモリ 128MB、リクエストボディ 100MB（Free/Pro）、CPU 10ms〜30s（有料既定）。写真3,000枚（数十GB）の ZIP を組み立てる実装は即 OOM する。同期 API にするとタイムアウトし、中途半端な状態が残る。
- **v1.1**：**ZIP 生成はブラウザ側**に移す。`GET /api/backup/manifest` が `{ schemaVersion, exportedAt, museum, exhibits[], media[{ id, fileName, size, sha256, url }] }` を返し（`url` は10分TTL）、ブラウザが `fflate` のストリーミング ZIP + `showSaveFilePicker`（非対応時 `streamSaver.js`）で1ファイルずつ書き出す。中断・再開は IndexedDB に完了 `objectKey` を保存。インポートも同様にブラウザで展開し、1ファイルずつアップロードする。§11 を `GET /api/backup/manifest` / `POST /api/backup/import/commit` に改める。

### B-6 子供の生年月日が存在しない

- **現状**：§3-2 の「年齢」は任意の手入力、§8-3 は `age_months` を保持するが、基準となる生年月日の置き場が §8 に無い。§3-4・§10-4・§14 Phase 4 は「年齢ごとの表示」を要求。
- **なぜ詰まる**：手入力の年齢は展示物ごとにブレて、年表のグルーピングが成立しない。年齢未入力の作品は年表から落ちる。兄弟が生まれると誰の年齢か区別できない。§16「年齢や日付で展示物を振り返れる」が検証不能。
- **v1.1**：`children` テーブルを追加（`display_name`, `birth_date`, `sort_order`）。`exhibits.child_id` を追加し、**年齢は保存せず算出**する。算出は `src/domain/age.ts` に集約し、`age_days` をスナップショットとして保持。§3-2 の「年齢」入力欄は廃止し「5歳11ヶ月」の読み取り専用表示にする。

### B-7 アンロック条件の定義場所が無い

- **現状**：§3-3 の条件は表（散文）にしか存在せず、§8-6 の `unlock_id` は参照先テーブルが無い。`rooms.unlocked_at` と `unlock_states.unlocked_at` が同じ事実を二重管理。
- **なぜ詰まる**：数値を変えるたびにコード修正・再デプロイが必要。どちらの `unlocked_at` が正か決まらず、片方だけ更新するバグが必ず出る。§16「カテゴリ条件で判定される」をテストで固定できない。
- **v1.1**：`unlock_definitions`（`rule_json`）を追加し、`rooms.unlocked_at` は廃止（開放状態は `unlock_states` の存在で判定）。判定は展示物 INSERT と同一の `DB.batch()` 内で行い、`RETURNING` が返した行だけを新規開放として演出に使う（二重開放・演出二重表示を構造的に防ぐ）。§8 の決定 D-8。

### B-8 公開範囲カラムが無い

- **現状**：§3-2 は「公開範囲」を必須（初期値＝家族限定）、§6-1 は「初期状態では全データを非公開」を必須要件にするが、`exhibits` に該当カラムが無く、`museums` にも無い。
- **なぜ詰まる**：§6 のプライバシー要件が DB レベルで担保されない。将来公開機能を追加する際、既存行の公開範囲が不明でマイグレーション時に全件判断不能になる。
- **v1.1**：`exhibits.visibility TEXT NOT NULL DEFAULT 'family' CHECK (visibility IN ('private','family'))`、`museums.visibility` も同様。API の Zod で `public` を明示的に 400 拒否する。§3-2 の表は「入力必須／任意／自動」の3列に改め、公開範囲は**自動**（family 固定）に移す。

---

## 3. 設計上の矛盾（v1.1 で整合を取る）

### C-1 配置情報が二重管理で、§17-1 と矛盾する

§17-1 は「展示物データに3D座標を埋め込まない」「展示室側がどう表示するか決める」とし、§3-2 も「管理データと3D配置情報は分離する」とする。しかし §8-3 の `exhibits` が `room_id` / `slot_id` / `sort_order` を持ち、§9-3 が定義するスロットの実体テーブルが §8 に存在しない。

**修正**：`exhibits` から3列を削除し、`room_slots`（位置・回転・表示形式・容量）と `exhibit_placements`（exhibit↔slot・手動/自動フラグ）を追加。`UNIQUE INDEX ... ON exhibit_placements(slot_id) WHERE deleted_at IS NULL` で1スロット1展示物を保証する。§17-1 が初めて実装可能になる。

### C-2 `unlocked_at` の二重管理

`rooms.unlocked_at` と `unlock_states.unlocked_at`。**修正**：`rooms.unlocked_at` を削除し、`unlock_states` を唯一の真実にする。有料室は `entitlements` で判定する（`rooms.is_premium` + JOIN）。

### C-3 §15 のスコープがアンロックを実演できない

§15 の必須実装は「3D展示室1室」だが、同じ §15 が「展示室アンロック」を必須にし、§16 は「条件達成時に展示室が開放される」を合格条件にしている。**展示室が1室しか無ければ開放対象が存在しない。**

**修正**：初期版を「エントランス＋小さな美術館（初期開放）＋思い出の展示室（5点で開放）」の3室に確定。§15 を「3D展示室2室（うち1室はアンロック対象）」に修正する。これで §18 の体験7が受け入れ可能になる。

### C-4 §3-2 と §10-3 の登録項目が一致しない

§3-2 は10項目（音声・公開範囲・子供/親コメント含む）、§10-3 は6項目。§10-3 は「増やしすぎない」とも書いており、§3-2 の必須指定と衝突する。

**修正**：登録画面を「1画面・必須3項目（タイトル／カテゴリ／日付）＋折りたたみ詳細」に確定。公開範囲は自動（family）、年齢は生年月日から自動算出、音声は「声を録る」ボタン1つ（任意・1件）。§3-2 の表に「入力／自動」列を追加する。

### C-5 Pages と Workers を別オリジンに置くと Cookie 認証が壊れる

`example.pages.dev`（静的）と `api.example.workers.dev`（API）に分かれると、`SameSite=Lax` の Cookie が送信されず、`__Host-` プレフィックスも別ホストに送れない。Chrome のサードパーティ Cookie 制限で `SameSite=None` も不安定。全リクエストにプリフライトが付き、CORS と `Vary: Origin` を自前で維持する必要がある。

**修正**：**Workers + Static Assets の単一オリジン**に変更する。`wrangler.jsonc` に `assets: { directory: "./dist", not_found_handling: "single-page-application", run_worker_first: ["/api/*"] }`、独自ドメインを Workers の Custom Domain に付ける。CORS ヘッダは一切出さない。Pages を残す場合も `/api/*` は Workers の Route で受けて同一オリジン化する。

### C-6 論理削除が `exhibits` にしか適用されていない

§5-3 と §13-2 は「削除は論理削除を基本」とするが、`deleted_at` を持つのは `exhibits` のみ。`media_assets` / `rooms` / `children` / `users` に無く、`DELETE /api/media/:id` は R2 を即時削除するしかない。展示物を復元しても画像が欠落する。

**修正**：全可変テーブルに `deleted_at` を追加し、R2 は「論理削除＋遅延パージ」。`media_assets.purge_after` を追加し、Cron で期限切れのみ物理削除。保持30日、復元は `POST /api/exhibits/:id/restore`。

---

## 4. データモデル v1.1 案

§8 に追加するテーブル（要点のみ）。既存テーブルは「追加カラム」で拡張する。

```sql
-- 認証（B-1）
CREATE TABLE sessions (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash    TEXT NOT NULL UNIQUE,          -- SHA-256(token)
  created_at    TEXT NOT NULL,
  last_seen_at  TEXT NOT NULL,
  idle_expires_at     TEXT NOT NULL,
  absolute_expires_at TEXT NOT NULL,
  revoked_at    TEXT,
  ip_hash       TEXT,
  ua_hash       TEXT
);
CREATE INDEX ix_sessions_user ON sessions(user_id, revoked_at);

-- 子供（B-6）
CREATE TABLE children (
  id           TEXT PRIMARY KEY,
  museum_id    TEXT NOT NULL REFERENCES museums(id),
  display_name TEXT NOT NULL,
  birth_date   TEXT NOT NULL
               CHECK (birth_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  sort_order   INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
);

-- カテゴリ（§3-2 / §3-3 のグルーピング）
CREATE TABLE categories (
  id            TEXT PRIMARY KEY,
  category_key  TEXT NOT NULL UNIQUE,   -- drawing / craft / nature / memory / words
  name          TEXT NOT NULL,
  group_key     TEXT NOT NULL,          -- art = drawing + craft
  display_order INTEGER NOT NULL,
  is_active     INTEGER NOT NULL DEFAULT 1
);

-- 配置（C-1）
CREATE TABLE room_slots (
  id           TEXT PRIMARY KEY,
  room_id      TEXT NOT NULL REFERENCES rooms(id),
  slot_key     TEXT NOT NULL,           -- wall_n_01
  pos_x REAL NOT NULL, pos_y REAL NOT NULL, pos_z REAL NOT NULL,
  rot_y        REAL NOT NULL DEFAULT 0,
  display_type TEXT NOT NULL CHECK (display_type IN ('frame','pedestal','panel','text')),
  capacity     INTEGER NOT NULL DEFAULT 1 CHECK (capacity >= 1),
  UNIQUE (room_id, slot_key)
);
CREATE TABLE exhibit_placements (
  id          TEXT PRIMARY KEY,
  exhibit_id  TEXT NOT NULL REFERENCES exhibits(id),
  room_id     TEXT NOT NULL REFERENCES rooms(id),
  slot_id     TEXT REFERENCES room_slots(id),
  sort_order  INTEGER NOT NULL DEFAULT 0,
  is_manual   INTEGER NOT NULL DEFAULT 0,
  version     INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
);
CREATE UNIQUE INDEX ux_placement_slot ON exhibit_placements(slot_id)
  WHERE deleted_at IS NULL AND slot_id IS NOT NULL;

-- アンロック（B-7）
CREATE TABLE unlock_definitions (
  id           TEXT PRIMARY KEY,               -- room_memory_total5
  room_id      TEXT NOT NULL REFERENCES rooms(id),
  rule_version INTEGER NOT NULL DEFAULT 1,
  rule_json    TEXT NOT NULL,                  -- {"all":[{"type":"count","group_key":"any","gte":5}]}
  is_active    INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE unlock_progress (                -- 到達値は単調増加。削除で戻さない
  museum_id   TEXT NOT NULL,
  unlock_id   TEXT NOT NULL,
  max_value   INTEGER NOT NULL DEFAULT 0,
  last_evaluated_at TEXT NOT NULL,
  PRIMARY KEY (museum_id, unlock_id)
);
CREATE TABLE unlock_states (
  museum_id    TEXT NOT NULL REFERENCES museums(id),
  unlock_id    TEXT NOT NULL REFERENCES unlock_definitions(id),
  rule_version INTEGER NOT NULL,
  unlocked_at  TEXT NOT NULL,
  PRIMARY KEY (museum_id, unlock_id)          -- 二重開放を構造的に防ぐ
);

-- 課金（§4-3 / §17-5）
CREATE TABLE products (
  id           TEXT PRIMARY KEY,
  product_key  TEXT NOT NULL UNIQUE,
  product_type TEXT NOT NULL CHECK (product_type IN ('room_pack','theme','decoration','bundle')),
  name         TEXT NOT NULL,
  price_jpy    INTEGER,
  is_active    INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE entitlements (
  id             TEXT PRIMARY KEY,
  user_id        TEXT NOT NULL REFERENCES users(id),
  content_pack_id TEXT NOT NULL,
  source_purchase_id TEXT REFERENCES purchases(id),
  granted_at     TEXT NOT NULL,
  revoked_at     TEXT
);
CREATE UNIQUE INDEX ux_entitlement ON entitlements(user_id, content_pack_id) WHERE revoked_at IS NULL;

-- 監査・冪等性
CREATE TABLE security_events (
  id TEXT PRIMARY KEY, user_id TEXT, museum_id TEXT,
  event_type TEXT NOT NULL, target_type TEXT, target_id TEXT,
  ip_hash TEXT, ua_hash TEXT, created_at TEXT NOT NULL
);
CREATE TABLE idempotency_keys (
  key TEXT PRIMARY KEY, museum_id TEXT NOT NULL, method TEXT NOT NULL, path TEXT NOT NULL,
  request_hash TEXT NOT NULL, status_code INTEGER, response_body TEXT, created_at TEXT NOT NULL
);
```

### 既存テーブルへの追加カラム

| テーブル | 追加 |
|---|---|
| `users` | `email_normalized TEXT UNIQUE`, `display_name`, `locale TEXT DEFAULT 'ja-JP'`, `deleted_at` |
| `museums` | `visibility`, `timezone TEXT DEFAULT 'Asia/Tokyo'`, `schema_version INTEGER`, `default_view_mode TEXT CHECK IN ('fps','gallery')` |
| `exhibits` | `child_id`, `age_days INTEGER`, `visibility`, `event_date TEXT`（`YYYY-MM-DD`）, `event_date_precision`。**`room_id` / `slot_id` / `sort_order` は削除** |
| `media_assets` | `museum_id TEXT NOT NULL`, `thumb_object_key`, `width`, `height`, `duration_ms`, `role`, `sort_order`, `status CHECK IN ('pending','ready','failed')`, `sha256`, `deleted_at`, `purge_after` |
| `rooms` | `floor_id`, `display_order`, `is_premium`。**`unlocked_at` は削除** |
| `purchases` | `museum_id`, `amount_jpy`, `currency`, `status CHECK IN ('pending','paid','refunded','failed')`、`(provider, provider_transaction_id)` に UNIQUE |

### 日付・時刻の規約（仕様に明記する）

- `*_at` はすべて UTC ISO8601 ミリ秒（`2026-12-03T04:05:06.789Z`）。`strftime('%Y-%m-%dT%H:%M:%fZ','now')` で生成。
- `event_date`（制作・発生日）は **`YYYY-MM-DD` の文字列のみ**。タイムゾーン変換禁止（`Date` に変換しない）。JST 深夜の登録が UTC 変換で前日になる事故を防ぐ。
- 表示時のタイムゾーンは `museums.timezone` を使う。

### 制約・索引（最低限）

```sql
CREATE UNIQUE INDEX ux_user_provider ON users(auth_provider, provider_user_id);
CREATE UNIQUE INDEX ux_museum_owner  ON museums(owner_user_id);
CREATE INDEX ix_exhibits_museum_event ON exhibits(museum_id, deleted_at, event_date DESC, id DESC);
CREATE INDEX ix_exhibits_museum_cat   ON exhibits(museum_id, category_id, deleted_at);
CREATE INDEX ix_media_exhibit         ON media_assets(exhibit_id, deleted_at, sort_order);
CREATE INDEX ix_media_museum          ON media_assets(museum_id);
CREATE INDEX ix_rooms_museum          ON rooms(museum_id, display_order);
```

各 TEXT カラムには長さの上限を CHECK と Zod の両方で入れる（`description` / `child_comment` / `parent_comment` は 4,000 文字）。D1 は1行 2MB の上限があるため、無制限 TEXT は保存不能の原因になる。

---

## 5. API 契約 v1.1

### エラー形式を統一する（RFC 9457）

```json
{
  "type": "https://museum.example.com/errors/version-conflict",
  "title": "Version conflict",
  "status": 409,
  "code": "VERSION_CONFLICT",
  "detail": "他の端末で更新されています",
  "currentVersion": 8,
  "current": { },
  "requestId": "01J..."
}
```

`code` の語彙を固定：`AUTH_REQUIRED(401)` / `FORBIDDEN(403)` / `NOT_FOUND(404)` / `VERSION_CONFLICT(409)` / `PAYLOAD_TOO_LARGE(413)` / `UNSUPPORTED_MEDIA_TYPE(415)` / `VALIDATION_ERROR(422)` / `RATE_LIMITED(429)` / `INTERNAL(500)`。フロントは `services/api/client.ts` の1箇所で `code` により分岐する。

### 楽観ロックをプロトコルとして固定する

- 取得系は `ETag: "v7"` を返す。
- 更新系は `If-Match: "v7"` を必須（欠落は 428）。不一致は 409 + サーバー側の最新レコードを同梱し、UI で「自分の版で上書き／サーバー版を採用」を選ばせる。
- SQL は条件付き UPDATE で判定する：`UPDATE ... SET version = version + 1 WHERE id = ? AND museum_id = ? AND version = ? AND deleted_at IS NULL RETURNING version`。影響行数 0 なら 409。

### 冪等性

- 主キーはクライアント生成 ULID とし、`INSERT ... ON CONFLICT(id) DO NOTHING RETURNING id` で再送を無害化。
- 加えて `Idempotency-Key` ヘッダを `POST /api/exhibits`、`POST /api/media/*`、`POST /api/backup/import` でサポート。同一キー + 同一ボディは保存済みレスポンスを返す。

### ページネーション

`GET /api/exhibits?limit=50&cursor=<base64url(event_date|id)>&category_id=&child_id=` のカーソル方式。`OFFSET` は使わない（登録・削除でページがずれる）。レスポンスは `{ items, nextCursor, hasMore }`。総数は `museum_stats` から取る。

### 追加・変更するエンドポイント

| Method | Endpoint | 備考 |
|---|---|---|
| GET | `/api/auth/login` / `/api/auth/callback` | B-2 |
| POST | `/api/auth/sessions/revoke-all` | B-1 |
| GET | `/api/exhibits/stats` | 年表用の集計。全件ロードを避ける |
| PATCH | `/api/exhibits/:id/placement` | 配置変更（C-1） |
| PATCH | `/api/rooms/:roomId/placements` | 並び替え一括（`batch()` + version） |
| GET | `/api/rooms/:roomId/slots` | 空きスロット一覧 |
| GET / POST / PATCH | `/api/children` | B-6 |
| GET | `/api/categories` | マスタ |
| GET | `/api/backup/manifest` | B-5。ZIP はブラウザ生成 |
| POST | `/api/backup/import/commit` | B-5 |
| DELETE | `/api/account` | 再認証 + `{"confirm":"DELETE"}` 必須 |
| POST | `/api/exhibits/:id/restore` | 論理削除の復元 |

---

## 6. セキュリティ要件の追記

1. **テナント分離をリポジトリ層で強制する。** `media_assets` に `museum_id` を持たせ、`findExhibitById(museumId, id)` のように **museum_id を引数必須**にした関数だけを公開する。`findById(id)` を作らない。他者リソースは 403 ではなく **404** を返して存在を秘匿する。§16 に「メディアID直指定・アップロード完了・バックアップAPIで他者データが404になる」テストを追加する。
2. **メディア配信は同一オリジンの Worker プロキシを基本**にする。`GET /api/media/:id?v=<updated_at>` で認可 → R2 binding からストリーム → `Cache-Control: private, max-age=604800, immutable`、`ETag`、Range 対応（音声再生）、`X-Content-Type-Options: nosniff`。`caches.default` は使わない（コロ内共有キャッシュに他人の画像が混ざる事故になる）。
3. **アップロードの MIME を allowlist で固定**し、マジックバイトを検証する。`image/jpeg, image/png, image/webp, audio/mp4, audio/webm, audio/mpeg`。**SVG は拒否**（同一オリジン XSS になる）。
4. **セキュリティヘッダを Phase 1 の完了条件に入れる。** `CSP`（`script-src 'self' 'wasm-unsafe-eval'` は R3F/DRACO 用に最初から設計）、`Strict-Transport-Security`、`Referrer-Policy: no-referrer`、`X-Content-Type-Options: nosniff`、`Permissions-Policy: camera=(self), microphone=(self), geolocation=()`、`COOP: same-origin`。後付けすると描画が壊れて `unsafe-eval` を足す羽目になる。
5. **レート制限**：`/api/auth/*` 10回/分/IP、`/api/media/upload` 20回/分/ユーザー、`/api/backup/*` 3回/時/ユーザー、全体 300回/分/ユーザー。超過は 429 + `Retry-After`。博物館あたり 5GB / 20,000 オブジェクトのクォータ。
6. **アカウント削除の実データ削除経路を用意する。** 即時に全セッション失効 + 論理削除 → 30日後に Cron で D1 行と R2 プレフィックスを物理削除。`purchases` は法定保存のため `user_id` をハッシュに置換して匿名化。削除受付・完了を通知し `security_events` に記録する。端末に保存済みのバックアップ ZIP は削除対象外である旨を UI に明示する。
7. **IndexedDB の消去条件を決める。** ログアウト・セッション失効・アカウント削除で該当 DB を `delete()`。Service Worker のランタイムキャッシュ対象から `/api/**` を除外する。SCR-010 に「この端末からデータを消去」を置く。
8. **バックアップ ZIP の復元を検証する。** エントリ数 ≤5,000、合計 ≤2GB、単一 ≤20MB。パスは `..`・絶対パス・`\`・NUL を拒否し、正規化後にベース配下であることを検証（zip slip）。`manifest.json` の SHA-256 を照合。JSON は Zod で `strict()` 検証し、`museum_id` / `exhibit_id` は破棄してサーバー採番（別博物館取り込み）。復元メディアも通常アップロードと同じ再エンコード経路を通す。
9. **監査ログ**：ログイン成功/失敗、セッション失効、バックアップ export/import、アカウント削除、権限エラー。IP は HMAC ハッシュのみ、保持180日。タイトル等の PII は入れない。
10. **法務**：プライバシーポリシー／利用規約／同意記録（`user_consents`）を §8 と画面一覧に追加。子供の表示名はフルネーム必須にしない。Cloudflare の保管地域（location hint は APAC）と越境移転の取扱いをポリシーに明記する。個人利用の間は不要だが、一般公開の判断前に必須。

---

## 7. スコープ調整

| 項目 | v1.0 | v1.1 提案 |
|---|---|---|
| 初期版の展示室 | 「3D展示室1室」＋アンロック必須（矛盾） | エントランス＋美術館＋思い出の展示室（3室、うち1室がアンロック対象） |
| 音声 | §3-2 の登録項目にあるが §15 の必須にも除外にも無い | 初期版に含める（写真の下に「声を録る」1ボタン）。難しければ §15 の「実装しないもの」に明記して曖昧さを消す |
| 並び替え・配置変更 | §3-5 で必須、API と画面が無い | 自動配置のみ初期版。手動変更は Phase 7（または SCR-011 を追加して Phase 3） |
| 受け入れ基準 | 「快適」「重大な不具合がない」など主観 | 数値で固定（例：Pixel 6a で平均 30fps 以上、一覧 LCP 2.5s 以下、`birth_date=2020-04-01` / `event_date=2026-03-31` → 「5歳11ヶ月」、JST 深夜登録でも `event_date` が変わらない） |
| 環境分離 | 記載なし | `wrangler.jsonc` の `env.staging` / `env.production` で D1・R2・秘密を分離。マイグレーション手順を `docs/runbook-migrations.md` に固定（前進のみ、expand → contract） |

---

## 8. 要決定事項（推奨付き）

回答は「D-1 は A」のように指定してもらえれば v1.1 に反映します。

| ID | 論点 | 選択肢 | 推奨 |
|---|---|---|---|
| D-1 | 認証方式 | A) Google OAuth のみ / B) Google + メール+パスワード | **A**（Phase 1 を最短で通す。家族利用なら Google 保有率は高い） |
| D-2 | ホスティング | A) Workers + Static Assets 単一オリジン / B) Pages + Workers | **A**（Cookie と CORS の問題が消える） |
| D-3 | アップロード経路 | A) Worker 受信→再エンコード / B) R2 直PUT→非同期で正規化 | **A**（EXIF 除去が確実。写真1枚 20MB 制限で家族利用には十分） |
| D-4 | メディア配信 | A) Worker プロキシ / B) 60秒の署名付きURL | **A**（漏洩耐性が最大。転送量は家族規模なら無視できる） |
| D-5 | ZIP バックアップ | A) ブラウザ生成 / B) サーバージョブ生成 | **A**（Workers の制約を回避。追加インフラ不要） |
| D-6 | 子供の人数 | A) 単一子供 / B) 最初から複数 | **B**（`children` テーブルだけ先に用意。兄弟が生まれた時の移行が高くつく） |
| D-7 | 音声 | A) 初期版に含める / B) Phase 7 | **A**（§18 の体験に「声」は含まれないが、§3-2 が必須級に書いている。曖昧さを消す方が重要） |
| D-8 | アンロック条件 | A) D1 の `unlock_definitions` / B) コード定数 | **B**（初期版はコード定数 + `rule_version`。条件調整はリリースで行い、テーブルは Phase 4 以降） |
| D-9 | 手動の配置変更 | A) 初期版に含む / B) 自動配置のみ | **B**（Phase 3 の工数を圧縮。§3-5 から Phase 7 へ移す） |

---

## 9. v1.1 改訂チェックリスト

- [ ] §3-2 登録項目を「入力必須／任意／自動」の3列に再整理（公開範囲・年齢を自動へ）
- [ ] §3-3 アンロック条件に `unlock_id` を付与し、条件の定義場所を明記
- [ ] §5-4 バックアップを「ブラウザ生成 + manifest API」に変更
- [ ] §6 に署名URLの TTL、メディア配信ヘッダ、アカウント削除フロー、同意記録を追加
- [ ] §7-1 ホスティングを Workers + Static Assets に変更、環境分離を追記
- [ ] §7-3 データフローを実際のアップロード順（upload → complete → exhibit 作成）に修正
- [ ] §7-4 認証を OAuth + PKCE + `sessions` テーブルに具体化
- [ ] §8 に §4 のテーブル・カラム・制約・索引を反映、日付規約を追加
- [ ] §8-3 から `room_id` / `slot_id` / `sort_order` を削除し、配置テーブルへ
- [ ] §9-3 に `room_slots` の実体と自動配置アルゴリズムを追記
- [ ] §10-1 に SCR-011「展示室レイアウト」（採用時）と SCR-012「初回設定（子供の登録）」を追加
- [ ] §11 にエラー形式・楽観ロック・冪等性・ページネーション・追加エンドポイントを反映
- [ ] §14 Phase 1 の完了条件にセキュリティヘッダとテナント分離テストを追加
- [ ] §15 の展示室数を3室に修正、音声の扱いを確定
- [ ] §16 を受け入れ基準の数値・フィクスチャに置き換え