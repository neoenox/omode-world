# 親子のデジタル博物館
## 要件定義・基本設計書 Version 1.1

- 文書種別：仕様書・基本設計書
- バージョン：1.1（2026-12-03）
- 対象：Webアプリケーション
- 対応端末：Windows PC・Androidスマートフォン・タブレット
- 想定インフラ：Cloudflare
- 3Dエンジン：Three.js
- 開発方針：個人家庭での利用を優先し、将来的な一般公開・買い切り販売に対応する

### 改訂履歴

| 版 | 日付 | 主な変更 |
|---|---|---|
| 1.0 | — | 初版 |
| 1.1 | 2026-12-03 | 仕様レビュー（`docs/spec-review-v1.0.md`）の指摘を反映。認証セッション・メディア経路・バックアップ生成方式の確定、子供プロフィールと配置情報のモデル化、アンロック条件の一元化、単一オリジン構成への変更、受け入れ基準の数値化 |

### v1.1 で確定した決定事項

| ID | 論点 | 決定 |
|---|---|---|
| D-1 | 認証方式 | Google OAuth のみ（認証モジュールは差し替え可能に分離） |
| D-2 | ホスティング | Workers + Static Assets の単一オリジン |
| D-3 | アップロード | Worker 受信 → サーバー側で再エンコード（メタデータ確実除去） |
| D-4 | メディア配信 | 同一オリジンの Worker プロキシ（署名URLは配布・バックアップ用のみ） |
| D-5 | ZIP バックアップ | ブラウザ生成 + manifest API |
| D-6 | 子供 | 最初から `children` テーブルで複数対応 |
| D-7 | 音声 | 初期版に含める（アプリ内録音のみ・最大60秒） |
| D-8 | アンロック条件 | コード定数 + `rule_version`（D1 化は Phase 7） |
| D-9 | 手動配置変更 | 自動配置のみ（手動は Phase 7） |
| D-10 | 衝突判定 | 自作 AABB（物理エンジン不採用） |
| D-11 | ルーティング / スタイル | React Router v7 / Tailwind CSS v4 |
| D-12 | サーバー状態管理 | TanStack Query（Zustand は UI・探索状態のみ） |

---

# 第1部：プロダクト仕様書

## 1. プロダクト概要

### 1-1. コンセプト

子供の絵、工作、写真、発見、思い出、言葉などを展示物として保存し、家族だけのデジタル博物館を育てていくサービス。

単なる写真アルバムや作品管理アプリではなく、保存した作品が3D空間の博物館に展示され、親子で実際に歩き回って鑑賞できることを最大の特徴とする。

展示物が増えると、新しい展示室やフロアがアンロックされ、博物館そのものが成長していく。

### 1-2. サービスの基本方針

1. 家族の思い出を長期間保存できる。
2. 子供の成長を視覚的に振り返れる。
3. 展示物を集めることで博物館が大きくなる。
4. PCでは一人称視点で探索できる。
5. スマートフォンでは作品の登録・鑑賞を簡単に行える。
6. PCとスマートフォンで同じデータを共有できる。
7. 基本機能は無料とし、追加展示室や建築テーマを買い切りで販売できる構造にする。
8. 家族のデータを課金の人質にしない。

### 1-3. 想定ユーザー

- 子供の作品や成長記録を残したい保護者
- 子供と一緒に思い出を振り返りたい家庭
- 写真アルバムとは違った形で家族の記録を残したい家庭

初期段階では1家族での利用を想定する。

子供自身のアカウント作成は必須としない。保護者がアカウントを管理し、子供は保護者と一緒に利用する。

---

## 2. 対応環境

| 項目 | 仕様 |
|---|---|
| PC | Windows 11、Chrome・Edge 最新版 |
| スマートフォン | Android、Chrome 最新版 |
| タブレット | Android タブレット、主要ブラウザ |
| iOS | 将来的な対応対象 |
| 配布形式 | Webアプリ |
| インストール | PWA 対応を検討（Phase 7） |
| ネット接続 | クラウド同期・認証時は必須 |
| オフライン | キャッシュ済み画面・一部データの閲覧を将来対応 |
| 必須機能 | WebGL 2.0、ES2022、Cookie、IndexedDB |
| 非対応時 | 2Dフォールバック（展示室一覧＋展示物詳細）へ自動誘導 |

PCとスマートフォンで同一のWebアプリケーションを使用する。端末ごとに別アプリを開発しない。

### 2-1. 描画品質ティア

端末を「PCかスマホか」ではなく**性能ティア**で判定する。判定は `useDeviceProfile()` に集約する。

| ティア | 判定 | 設定 |
|---|---|---|
| A（高） | デスクトップ GPU、`deviceMemory >= 8`、WebGL2 | dpr ≤ 2、影あり（1灯）、テクスチャ長辺 2048 |
| B（中） | モバイル GPU、`hardwareConcurrency >= 6` | dpr ≤ 1.5、影なし、テクスチャ長辺 1024 |
| C（低） | 上記未満、または WebGL2 不可 | dpr = 1、影なし、フォグで描画距離制限、テクスチャ長辺 512 |

操作モード（FPS / 鑑賞）は**性能ではなく入力と好み**で決める。`pointer: coarse` を初期値にし、`museums.default_view_mode` で上書きできる（タッチ対応ノートPCで FPS 操作が消える事故を防ぐ）。

---

## 3. 基本機能

### 3-1. 博物館探索機能

本サービスの中心となる機能。

#### PC操作

| 操作 | 動作 |
|---|---|
| W / A / S / D | 前進 / 左移動 / 後退 / 右移動 |
| マウス | 視点変更 |
| E | 展示物を調べる |
| ESC | メニュー・操作解除 |
| マウスクリック | 探索開始 |

- 一人称視点で博物館内を自由に歩ける。
- 壁・柱・展示台・展示物に衝突判定を設定する。
- 展示物に近づくと操作案内を表示する。
- Eキーで展示物の詳細を開く。
- 展示室間を移動できる。
- アンロック済みの展示室に自由に移動できる。
- 移動は加減速あり。ヘッドボブは既定オフ、`prefers-reduced-motion` で無効化。

#### スマートフォン操作

スマートフォンでは操作性を優先し、鑑賞モードを標準とする。

- 展示室を見渡す。
- スワイプで視点変更。
- タップで展示物を選択。
- 展示物をタップすると詳細を表示。
- 展示室一覧から移動できる。
- 仮想スティックによる移動は Phase 7 の追加機能とする。

スマートフォンで無理にPCと同じ一人称操作を要求しない。

### 3-2. 展示物管理機能

保護者が作品や思い出を登録する。登録は**1画面**で完結させ、必須は3項目のみとする。

#### 登録項目

| 項目 | 区分 | 説明 |
|---|---|---|
| タイトル | 必須 | 展示物の名前（100文字以内） |
| カテゴリ | 必須 | 下記5種類から選択 |
| 制作・発生日 | 必須 | `YYYY-MM-DD`。日付のみを保持し、タイムゾーン変換しない |
| 写真 | 任意 | 最大3枚。撮影または画像選択 |
| 子供 | 任意 | 未指定なら最初の子供。子供未登録なら非表示 |
| 説明 | 任意 | 4,000文字以内 |
| 子供のコメント | 任意 | 2,000文字以内 |
| 親のコメント | 任意 | 4,000文字以内 |
| 音声 | 任意 | アプリ内録音のみ・最大60秒・1件 |
| 年齢 | **自動** | 子供の生年月日と発生日から算出（読み取り専用表示） |
| 公開範囲 | **自動** | `family` 固定。UI には出さない（§6-1） |

#### カテゴリ

初期カテゴリは次の5種類とする。マスタは `categories` テーブルで管理し、アプリ側に文字列をハードコードしない。

| category_key | 表示名 | group_key |
|---|---|---|
| drawing | お絵かき | art |
| craft | 工作 | art |
| nature | 発見・自然 | nature |
| memory | 思い出 | memory |
| words | 言葉・エピソード | words |

`group_key` はアンロック条件（§3-3）が参照する。カテゴリ追加は行の追加のみで行える。

#### 展示物の登録後

- 展示物データを D1 に保存する。
- 画像・音声を R2 に保存する（再エンコード済みの派生ファイルのみ。原本は保存しない）。
- 配置サービスが空きスロットを選び、自動配置する。
- 展示物の詳細画面から編集・削除できる。
- 博物館内に展示物が反映される。
- アンロック条件を同一トランザクション内で再評価する。

展示物の管理データと3D空間の配置情報は分離する（§17-1）。

### 3-3. 博物館アンロック機能

展示物の登録状況に応じて、博物館の展示室・フロアが増える。アンロックは単純な展示物数だけではなく、カテゴリ達成条件も組み合わせる。

#### アンロック定義

定義はコード定数（`shared/domain/unlockRules.ts`）に置き、`unlock_id` と `rule_version` で識別する。数値の調整はリリースで行う（D-8）。D1 化は Phase 7。

| unlock_id | エリア | 開放条件 | 初期版 |
|---|---|---|---|
| `room_entrance` | エントランス | 初期開放 | 対象 |
| `room_gallery_small` | 小さな美術館 | 初期開放 | 対象 |
| `room_memory` | 思い出の展示室 | 展示物5点 | 対象 |
| `room_nature` | 自然科学展示室 | `nature` カテゴリ3点 | Phase 4 |
| `room_art` | 作品ギャラリー | `art` グループ合計10点 | Phase 4 |
| `room_special` | 特別展示室 | 合計20点 かつ 3カテゴリ達成 | Phase 7 |

#### アンロックのルール

- 条件を満たした時点で自動開放する。判定はサーバー側（§17-2）。
- 判定は展示物の登録・削除と同じ `DB.batch()` 内で実行する。
- 開放時には演出を表示する。演出は「今回新規に開放された」レスポンス（`newlyUnlocked`）だけを契機にする。
- 開放済みの展示室は閉鎖されない。到達値は単調増加で記録し、削除で巻き戻さない。
- 有料展示室は通常アンロックとは別の購入権限（`entitlements`）で管理する。

### 3-4. 成長記録機能

登録された展示物を時系列で確認できる。

表示内容：

- 年齢ごとの展示物（子供の生年月日から算出）
- 年ごとの作品数
- カテゴリごとの登録数
- 過去と現在の作品
- 子供のコメント
- 特別な出来事

初期版ではシンプルな年表・一覧表示を実装する。全件ロードはせず、`GET /api/exhibits/stats` の集計＋カーソルページングで描画する。

将来的には同じカテゴリの作品を並べ、成長の変化を比較できる機能を追加する。

### 3-5. 博物館の管理機能

保護者向けの管理画面を用意する。

機能：

- 展示物の追加・編集・削除・復元（削除から30日以内）
- 展示室の開放状況確認
- 展示物の一覧・絞り込み
- アカウント情報の管理
- データのバックアップ・復元
- 子供プロフィールの管理

展示物の並び順は登録日時と発生日から自動決定する。**展示室内の手動配置変更は Phase 7** とする（D-9）。

3D探索画面と管理画面は明確に分離する。

---

## 4. 課金仕様

### 4-1. 基本方針

無料で博物館を育てられることを最優先とする。

有料要素は、博物館をより豪華にしたいユーザー向けの追加コンテンツとする。

家族の記録保存、閲覧、バックアップ、データの取り出しは基本的に無料で提供する。

### 4-2. 課金対象候補

| 商品 | 内容 | 仮価格 |
|---|---|---:|
| 自然科学館パック | 自然・科学系の展示室 | 500〜800円 |
| 大型美術館パック | 大規模な美術展示室 | 800〜1,200円 |
| ファンタジー建築パック | 特別な建築・内装テーマ | 500〜800円 |
| 特別展示パック | 特別な展示演出・装飾 | 500〜800円 |
| 全部入りパック | 複数の追加コンテンツ | 1,980〜2,480円 |

価格は市場調査前の仮設定であり、確定価格ではない。

### 4-3. 課金実装方針

初期リリースでは決済機能を実装しない。ただし、以下のデータ構造を最初から用意する。

- **コンテンツ定義**：`shared/content/contentPacks.ts` の静的マニフェスト（`content_pack_id`, 種類, 含まれる展示室, 表示名）。商品構成はリリース単位で変わるためコードで管理する。
- **購入記録**：`purchases`（購入ID・ユーザー・商品・決済元・取引ID・金額・状態・日時）
- **購入権限**：`entitlements`（博物館ID・コンテンツID・付与元・付与日時・取消日時）

購入権限はサーバー側で管理し、ブラウザ側のデータ改変だけで有料コンテンツが開放されないようにする。`rooms.is_premium = 1` の展示室は `entitlements` との JOIN が成立した場合のみ一覧・入室を許可する。

`purchases(provider, provider_transaction_id)` に一意制約を置き、Webhook 再送による二重付与を防ぐ。

決済導入時には、Web決済とAndroid向け配布形態に応じたストア規約・決済要件を別途確認する。

---

## 5. データ同期・保存仕様

### 5-1. 基本方針

最初からクラウド保存・同期を実装する。

PCとAndroidスマートフォンで同じアカウントにログインすれば、同じ博物館を利用できる。

### 5-2. 保存対象

| データ | 保存先 |
|---|---|
| アカウント・セッション | D1 |
| 展示物情報 | D1 |
| 展示室・配置情報 | D1 |
| アンロック状態 | D1 |
| 購入権限 | D1 |
| 写真・音声 | R2（再エンコード済み） |
| サムネイル | R2（クライアント生成） |
| 一時キャッシュ | IndexedDB（閲覧用のみ。認証情報は保存しない） |

### 5-3. 同期ルール

- データ変更時にサーバーへ保存する。
- 保存成功後に他端末から閲覧可能にする。
- 同時編集は **`version` による楽観ロック**で検出する。更新系 API は `If-Match: "v<version>"` を必須とし、不一致は `409 VERSION_CONFLICT` を返す（§11-3）。
- 競合時に古いデータを無条件で上書きしない。UI は「自分の版で上書き／サーバー版を採用」を選ばせる。
- 登録系 API はクライアント生成 ULID を主キーとし、再送を冪等にする（§11-4）。
- 削除は論理削除を基本とし、30日以内は復元できる。R2 の物理削除は期限後に Cron で行う。
- 画像アップロードが失敗した場合は同じ `uploadId` で再試行できる。
- 通信エラー時は未同期状態を明示する。

### 5-4. バックアップ

以下を実装する。

- 博物館データのエクスポート
- バックアップファイルのダウンロード
- バックアップからの復元
- 画像・音声を含む完全バックアップ

**ZIP はブラウザで生成する**（D-5）。Workers のメモリ・レスポンス上限では数千枚の写真をまとめられないため。

- `GET /api/backup/manifest` が `manifest.json` とメディア一覧（各ファイルの10分TTL取得URL・SHA-256・サイズ）を返す。
- ブラウザは `fflate` のストリーミング ZIP で1ファイルずつ取得して書き出す（`showSaveFilePicker`、非対応時は `streamSaver.js`）。
- 中断・再開のため、完了した `objectKey` を IndexedDB に記録する。

ZIP 構成を固定する。

```text
manifest.json          { formatVersion, exportedAt, appVersion, museum, counts, files[] }
data/exhibits.json
data/children.json
data/rooms.json
data/placements.json
data/unlock_states.json
data/categories.json
media/{asset_id}/original.webp
media/{asset_id}/thumb.webp
```

復元時は「既存データを上書き」か「別の博物館として取り込む」を選択できる。取り込み時は全 ID を再発行し、`museum_id` / `exhibit_id` はサーバーが採番する（§6-14）。

---

## 6. セキュリティ・プライバシー仕様

本サービスは子供の写真・音声・成長記録を扱うため、プライバシー保護を最優先とする。

### 必須要件

1. 初期状態では全データを非公開にする（`visibility = 'family'` 固定、API で `public` を拒否）。
2. 認証済みユーザーのみデータにアクセスできる。
3. 他ユーザーのデータを取得できないようにする。他者リソースは **403 ではなく 404** を返して存在を秘匿する。
4. R2 のオブジェクトを公開しない。パブリックアクセス・`r2.dev`・公開カスタムドメインを無効化し、バインディング経由のみとする。
5. 画像・音声へのアクセスはサーバー側で認証・認可する（§6-7）。
6. API でユーザーIDを偽装しても他人のデータを取得できないようにする。所有者判定はリポジトリ層で `museum_id` を引数必須にして強制する。
7. 決済情報や認証情報をクライアント側だけで管理しない。トークンは `HttpOnly` Cookie、秘密は Workers Secrets。
8. データ削除・アカウント削除の手段を提供する（§6-10）。
9. 通信はHTTPSを使用する（HSTS 有効）。
10. APIの入力値を Zod で検証する。TEXT カラムにも長さの CHECK 制約を置く。
11. アップロードは MIME allowlist とマジックバイト検証を行う（§6-8）。
12. 変更系 API は `Origin` / `Sec-Fetch-Site` を検証し、CSRF を防ぐ。
13. 主要操作にレート制限を設ける（§6-11）。
14. セキュリティヘッダを全レスポンスに付与する（§6-12）。
15. 法務文書と同意記録を用意する（§6-15）。

### 6-7. メディア配信

- 通常表示は同一オリジンの Worker プロキシ `GET /api/media/:id/content?v=<updated_at>`。
- セッション認可 → `media_assets` を `exhibits` と JOIN して `museum_id` を検証 → R2 バインディングからストリーム返却。
- ヘッダ：`Cache-Control: private, max-age=604800, immutable`、`ETag`、`Accept-Ranges: bytes`（音声再生のため Range 対応）、`X-Content-Type-Options: nosniff`、`Content-Disposition: inline`。
- `Content-Type` は DB 値ではなく allowlist から決定する。
- `caches.default` は使用しない（コロ内共有キャッシュに他家族の画像が混ざる事故を防ぐ）。
- 署名付きURLは**バックアップ・エクスポート用途のみ**、TTL 10分。`Referrer-Policy: no-referrer` を全レスポンスに付与する。

### 6-8. アップロード

- 受信は Worker 経由（`POST /api/media/upload`）。上限は画像 20MB・音声 50MB。
- 画像は `@jsquash` でデコード→再エンコード（長辺 2048px / WebP q0.85）。再エンコードにより EXIF（GPS・撮影日時・端末情報）は完全に失われる。**原本は保存しない**。
- 音声はアプリ内録音（MediaRecorder）のみ許可し、ファイル選択アップロードは受け付けない。録音データに位置情報は含まれない。
- MIME allowlist：`image/jpeg`, `image/png`, `image/webp`, `audio/webm`, `audio/mp4`, `audio/mpeg`。**SVG は拒否**。
- `object_key` はサーバー生成のみ：`m/{museum_id}/{asset_id}/original.webp`、`m/{museum_id}/{asset_id}/thumb.webp`。クライアント指定は受け付けない。
- 未完了アップロードは24時間後に Cron で削除する。

> **実装追記（2026-12-03）**：再エンコードはクライアント（Canvas → WebP）で行う。Workers 上の WASM 画像コーデックは実行時間・メモリ・デプロイの面で不安定なため。サーバーはマジックバイト検証・形式 allowlist・容量上限・キー採番・所有者検証を担い、WebP 以外の画像は受け付けない。経緯は `docs/decisions/0001-media-pipeline.md` を参照。

### 6-10. アカウント削除

- `DELETE /api/account` は5分以内の再認証と `{"confirm":"DELETE"}` を必須とする。
- 即時に全セッションを失効させ、`users.deleted_at` を設定する（30日間はログインで復元可能）。
- 30日後に Cron で D1 の全行と R2 の `m/{museum_id}/` 配下を物理削除する。
- `purchases` は法定保存のため `user_id` をハッシュに置換して匿名化する。
- 受付・完了をメール通知し、`security_events` に記録する。
- 端末に保存済みのバックアップ ZIP は削除対象外である旨を UI に明示する。

### 6-11. レート制限

| 対象 | 制限 |
|---|---|
| `/api/auth/*` | 10回/分/IP |
| `/api/media/upload` | 20回/分/ユーザー |
| `/api/backup/*` | 3回/時/ユーザー |
| 全体 | 300回/分/ユーザー |
| 容量 | 博物館あたり 5GB / 20,000オブジェクト |

超過は `429` + `Retry-After`。Cloudflare Rate Limiting Rules と Durable Object のユーザー単位バケットを併用する。

### 6-12. セキュリティヘッダ

```text
Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval';
  style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:;
  worker-src 'self' blob:; connect-src 'self'; frame-ancestors 'none';
  base-uri 'none'; object-src 'none'; form-action 'self'; upgrade-insecure-requests
Strict-Transport-Security: max-age=31536000; includeSubDomains
Referrer-Policy: no-referrer
X-Content-Type-Options: nosniff
Permissions-Policy: camera=(self), microphone=(self), geolocation=()
Cross-Origin-Opener-Policy: same-origin
```

R3F / DRACO が WASM を使うため `'wasm-unsafe-eval'` を最初から許可する。後付けで CSP を入れると描画が壊れ、`unsafe-eval` を足して形骸化するため、Phase 1 の完了条件に含める。

### 6-13. 監査ログ

`security_events` に記録する：ログイン成功/失敗、セッション失効、バックアップ export/import、アカウント削除、権限エラー。IP は HMAC ハッシュのみ、保持180日。タイトル等の PII は保存しない。

### 6-14. バックアップの安全性

- 展開時の上限：エントリ数 5,000、合計 2GB、単一 20MB。
- パスの `..`・絶対パス・`\`・NUL を拒否し、正規化後にベース配下であることを検証する（zip slip 対策）。
- `manifest.json` の SHA-256 とサイズを全ファイルで照合する。
- JSON は Zod の `strict()` で検証し、`museum_id` / `exhibit_id` は破棄してサーバー採番する。
- 復元メディアも通常アップロードと同じ再エンコード経路を通す。

### 6-15. 法務・同意

- `docs/legal/privacy.md` / `terms.md` を用意し、`/legal/privacy`・`/legal/terms` で公開する。
- `user_consents`（`user_id`, `doc_type`, `version`, `agreed_at`）で同意版を記録し、版が上がったら再同意を求める。
- 子供の表示名はフルネームを必須にしない（呼び名・続柄で可）。
- Cloudflare の保管地域（location hint は APAC）と越境移転の取扱いをプライバシーポリシーに明記する。
- 個人利用の段階では簡易版でよいが、一般公開の判断前に法務確認を必須とする。

### 6-16. 端末側のデータ

- ログアウト・セッション失効・アカウント削除で IndexedDB の該当 DB を `delete()` し、`localStorage` / `sessionStorage` のユーザー由来キーも消去する。
- Service Worker のランタイムキャッシュ対象から `/api/**` を除外する（`NetworkOnly`）。
- SCR-010 に「この端末からデータを消去」を置く。

---

# 第2部：基本設計書

## 7. システム構成

### 7-1. 採用技術

| 分類 | 採用技術 | 用途 |
|---|---|---|
| フロントエンド | React 19 | UI |
| 言語 | TypeScript 5.x | 型安全性 |
| ビルド | Vite | 開発・ビルド |
| 3D | Three.js | 3D空間 |
| React連携 | React Three Fiber | 3D描画 |
| 3D補助 | Drei | カメラ・操作・補助機能 |
| ルーティング | React Router v7 | 画面遷移 |
| スタイル | Tailwind CSS v4 | UI |
| サーバー状態 | TanStack Query | 取得・キャッシュ・再試行 |
| 状態管理 | Zustand | UI・探索状態 |
| フォーム | React Hook Form + Zod | 入力と検証 |
| ローカルDB | IndexedDB / Dexie | 閲覧キャッシュ・アップロード再開 |
| ホスティング | Cloudflare Workers + Static Assets | 配信とAPIを同一オリジンで提供 |
| DB | Cloudflare D1 | 構造化データ |
| ファイル | Cloudflare R2 | 画像・音声 |
| 画像処理 | @jsquash/webp, @jsquash/jpeg, @jsquash/png | サーバー側再エンコード |
| バリデーション | Zod | API入力検証・共有スキーマ |
| テスト | Vitest + @cloudflare/vitest-pool-workers | 単体・Worker統合 |
| E2E | Playwright | ブラウザテスト |

**Pages は使用しない**（D-2）。静的配信と API を別オリジンに分けると、`SameSite` Cookie が送信されず `__Host-` プレフィックスも使えないため、認証が成立しない。

### 7-2. システム構成図

```text
                   ┌─────────────────────────────┐
                   │  PC / Android Browser       │
                   └──────────────┬──────────────┘
                                  │ HTTPS（同一オリジン）
                   ┌──────────────▼──────────────┐
                   │ Cloudflare Worker           │
                   │  /api/*  → API              │
                   │  その他   → Static Assets   │
                   │                             │
                   │  Authentication (OAuth)     │
                   │  Authorization              │
                   │  Rate Limiting              │
                   └───────┬──────────────┬──────┘
                           │              │
                  ┌────────▼─────┐   ┌────▼─────────┐
                  │ D1           │   │ R2           │
                  │              │   │              │
                  │ users        │   │ original.webp│
                  │ sessions     │   │ thumb.webp   │
                  │ museums      │   │ audio        │
                  │ children     │   └──────────────┘
                  │ exhibits     │
                  │ media_assets │   ┌──────────────┐
                  │ placements   │   │ Cron Triggers│
                  │ unlocks      │   │ 掃除・削除    │
                  └──────────────┘   └──────────────┘
```

### 7-3. データの流れ（展示物登録）

1. 保護者が管理画面で展示物を登録する（写真はクライアントで縮小してから送信）。
2. フロントエンドで Zod による入力検証を行う。
3. `POST /api/media/upload` でアップロード枠を作る（サーバーが `asset_id` と `object_key` を採番）。
4. 画像を Worker へ送る。Worker は認証・容量・MIME を検証し、再エンコードして R2 へ保存する。
5. `POST /api/media/complete` でメタデータ（幅・高さ・SHA-256）を確定する。
6. `POST /api/exhibits` で展示物を作成する。同一 `DB.batch()` 内でメディア紐付け・配置・アンロック判定を行う。
7. レスポンスに `newlyUnlocked` を含めて返す。
8. フロントエンドは TanStack Query のキャッシュを更新し、3D空間へ反映する。

### 7-4. 認証方式

- **Google OAuth 2.0 Authorization Code + PKCE**（D-1）。
- `GET /api/auth/login`：`state`（32byte 乱数）と `code_verifier` を生成し、`__Host-oauth_state`（`HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=600`）に保存して Google へリダイレクト。
- `GET /api/auth/callback`：`state` を単回照合し、`iss` / `aud` / `exp` / `nonce` を検証、`email_verified === true` を必須とする。`sessions` に INSERT し、`__Host-sess` を発行して `/` へ 302。
- セッションは D1（強整合）。トークンは 32byte 乱数、DB には SHA-256 のみ保存。アイドル7日 / 絶対30日。
- `POST /api/auth/logout` で `revoked_at` を更新。`POST /api/auth/sessions/revoke-all` で全端末から失効。
- 認証処理は `worker/src/auth/` に閉じ込め、プロバイダー追加時もデータ構造を変えない。
- 将来のメール+パスワード追加に備え、`users.auth_provider` で識別する。

### 7-5. 環境分離

| 環境 | 用途 | D1 | R2 |
|---|---|---|---|
| local | 開発 | `--local`（Miniflare） | `--local` |
| staging | 受け入れ確認 | `museum-db-staging` | `museum-media-staging` |
| production | 本番 | `museum-db-prod` | `museum-media-prod` |

- 秘密は `wrangler secret put <NAME> --env production` で環境ごとに登録する。
- マイグレーションは前進のみ。破壊的変更は expand → contract の2リリースに分割する。
- 手順は `docs/runbook-migrations.md` に固定する（`d1 export` でバックアップ → local 検証 → staging → production）。

---

## 8. データベース設計

D1（SQLite 互換）。すべての日時は UTC ISO8601 ミリ秒（`2026-12-03T04:05:06.789Z`）。制作・発生日のみ `YYYY-MM-DD` の**日付文字列**として保持し、タイムゾーン変換しない。

### 8-1. users

```sql
CREATE TABLE users (
  id                 TEXT PRIMARY KEY,
  auth_provider      TEXT NOT NULL CHECK (auth_provider IN ('google')),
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
```

論理削除済みの同一プロバイダIDで再ログインした場合は、既存行を復元する（新規作成しない）。

### 8-2. sessions

```sql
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
```

`last_seen_at` の更新は5分に1回までに間引く（毎回 UPDATE すると D1 の書き込みを浪費する）。

### 8-3. museums

```sql
CREATE TABLE museums (
  id                TEXT PRIMARY KEY,
  owner_user_id     TEXT NOT NULL REFERENCES users(id),
  name              TEXT NOT NULL,
  theme_id          TEXT NOT NULL DEFAULT 'default',
  visibility        TEXT NOT NULL DEFAULT 'family' CHECK (visibility IN ('private','family')),
  timezone          TEXT NOT NULL DEFAULT 'Asia/Tokyo',
  schema_version    INTEGER NOT NULL DEFAULT 1,
  default_view_mode TEXT NOT NULL DEFAULT 'auto' CHECK (default_view_mode IN ('auto','fps','gallery')),
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  deleted_at        TEXT
);
CREATE UNIQUE INDEX ux_museums_owner ON museums(owner_user_id) WHERE deleted_at IS NULL;
```

### 8-4. children

```sql
CREATE TABLE children (
  id           TEXT PRIMARY KEY,
  museum_id    TEXT NOT NULL REFERENCES museums(id),
  display_name TEXT NOT NULL,
  birth_date   TEXT NOT NULL
               CHECK (birth_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  sort_order   INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL,
  deleted_at   TEXT
);
CREATE INDEX ix_children_museum ON children(museum_id, deleted_at, sort_order);
```

年齢は保存せず、`birth_date` と `event_date` から算出する。算出は `shared/domain/age.ts` の1関数に集約し、年表・詳細・一覧で同じ結果を使う。

### 8-5. categories

```sql
CREATE TABLE categories (
  id            TEXT PRIMARY KEY,
  category_key  TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  group_key     TEXT NOT NULL,
  display_order INTEGER NOT NULL,
  is_active     INTEGER NOT NULL DEFAULT 1
);
```

初期データはマイグレーションで投入する（drawing / craft / nature / memory / words）。

### 8-6. exhibits

```sql
CREATE TABLE exhibits (
  id                   TEXT PRIMARY KEY,               -- クライアント生成 ULID
  museum_id            TEXT NOT NULL REFERENCES museums(id),
  child_id             TEXT REFERENCES children(id),
  title                TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 100),
  category_id          TEXT NOT NULL REFERENCES categories(id),
  description          TEXT CHECK (description IS NULL OR length(description) <= 4000),
  child_comment        TEXT CHECK (child_comment IS NULL OR length(child_comment) <= 2000),
  parent_comment       TEXT CHECK (parent_comment IS NULL OR length(parent_comment) <= 4000),
  event_date           TEXT NOT NULL
                       CHECK (event_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  event_date_precision TEXT NOT NULL DEFAULT 'day' CHECK (event_date_precision IN ('day','month','year')),
  age_days             INTEGER,                        -- 登録時に確定するスナップショット
  visibility           TEXT NOT NULL DEFAULT 'family' CHECK (visibility IN ('private','family')),
  version              INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at           TEXT NOT NULL,
  updated_at           TEXT NOT NULL,
  deleted_at           TEXT
);
CREATE INDEX ix_exhibits_museum_event ON exhibits(museum_id, deleted_at, event_date DESC, id DESC);
CREATE INDEX ix_exhibits_museum_cat   ON exhibits(museum_id, category_id, deleted_at);
```

`room_id` / `slot_id` / `sort_order` は持たない（§17-1）。配置は §8-9 で管理する。

### 8-7. media_assets

```sql
CREATE TABLE media_assets (
  id                   TEXT PRIMARY KEY,
  museum_id            TEXT NOT NULL REFERENCES museums(id),
  exhibit_id           TEXT REFERENCES exhibits(id),    -- 紐付け前は NULL
  object_key           TEXT NOT NULL UNIQUE,
  thumb_object_key     TEXT,
  media_type           TEXT NOT NULL CHECK (media_type IN ('image','audio')),
  role                 TEXT NOT NULL DEFAULT 'gallery' CHECK (role IN ('hero','gallery','audio_comment')),
  mime_type            TEXT NOT NULL,
  file_size            INTEGER NOT NULL CHECK (file_size > 0),
  width                INTEGER,
  height               INTEGER,
  duration_ms          INTEGER,
  sha256               TEXT,
  sort_order           INTEGER NOT NULL DEFAULT 0,
  status               TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','ready','failed')),
  purge_after          TEXT,
  created_at           TEXT NOT NULL,
  updated_at           TEXT NOT NULL,
  deleted_at           TEXT
);
CREATE INDEX ix_media_exhibit ON media_assets(exhibit_id, deleted_at, sort_order);
CREATE INDEX ix_media_museum  ON media_assets(museum_id, deleted_at);
```

`museum_id` を直接持つことで、展示物を経由せずに所有者検証できる（IDOR 対策）。

### 8-8. rooms / room_slots

```sql
CREATE TABLE rooms (
  id            TEXT PRIMARY KEY,
  museum_id     TEXT NOT NULL REFERENCES museums(id),
  room_type     TEXT NOT NULL,
  name          TEXT NOT NULL,
  content_pack_id TEXT,
  is_premium    INTEGER NOT NULL DEFAULT 0,
  floor_id      TEXT NOT NULL DEFAULT 'f1',
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL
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
  display_type TEXT NOT NULL CHECK (display_type IN ('frame','pedestal','panel','text')),
  capacity     INTEGER NOT NULL DEFAULT 1 CHECK (capacity >= 1),
  UNIQUE (room_id, slot_key)
);
```

`rooms.unlocked_at` は持たない。開放状態は `unlock_states` を唯一の真実とする。

### 8-9. exhibit_placements

```sql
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
```

自動配置アルゴリズム（`worker/src/services/placement.ts`）：

1. 展示物のカテゴリから `display_type` を決める（drawing → `frame`、craft → `pedestal`、nature/memory → `panel`、words → `text`）。
2. `rooms.display_order` の昇順、`room_slots.slot_key` の昇順で、`display_type` が一致し未使用のスロットを選ぶ。
3. 空きが無ければ、その部屋の最後のスロットの `sort_order` に +1 して壁沿いに追加する（スロットは静的に増やさない）。
4. 割当結果は `exhibit_placements` に保存し、`exhibits` は変更しない。

### 8-10. unlock_states / unlock_progress

```sql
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
```

`unlock_id` は `shared/domain/unlockRules.ts` の定数と対応する（D-8）。到達値は `max_value` で単調増加を保証し、削除で巻き戻さない。

### 8-11. purchases / entitlements

```sql
CREATE TABLE purchases (
  id                       TEXT PRIMARY KEY,
  user_id                  TEXT NOT NULL REFERENCES users(id),
  museum_id                TEXT NOT NULL REFERENCES museums(id),
  product_key              TEXT NOT NULL,
  provider                 TEXT NOT NULL CHECK (provider IN ('web','google_play','grant')),
  provider_transaction_id  TEXT,
  amount_jpy               INTEGER,
  currency                 TEXT NOT NULL DEFAULT 'JPY',
  status                   TEXT NOT NULL CHECK (status IN ('pending','paid','refunded','failed')),
  purchased_at             TEXT,
  created_at               TEXT NOT NULL
);
CREATE UNIQUE INDEX ux_purchases_txn ON purchases(provider, provider_transaction_id)
  WHERE provider_transaction_id IS NOT NULL;

CREATE TABLE entitlements (
  id              TEXT PRIMARY KEY,
  museum_id       TEXT NOT NULL REFERENCES museums(id),
  content_pack_id TEXT NOT NULL,
  source          TEXT NOT NULL CHECK (source IN ('purchase','grant','migration')),
  purchase_id     TEXT REFERENCES purchases(id),
  granted_at      TEXT NOT NULL,
  revoked_at      TEXT
);
CREATE UNIQUE INDEX ux_entitlement ON entitlements(museum_id, content_pack_id)
  WHERE revoked_at IS NULL;
```

### 8-12. user_consents / security_events / idempotency_keys

```sql
CREATE TABLE user_consents (
  id        TEXT PRIMARY KEY,
  user_id   TEXT NOT NULL REFERENCES users(id),
  doc_type  TEXT NOT NULL CHECK (doc_type IN ('terms','privacy')),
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
```

### 8-13. 制約・索引の原則

- すべての外部キーに `REFERENCES` を付ける。
- `deleted_at` を除く `*_at` は `NOT NULL`。
- 一覧系は必ず `museum_id` を先頭にした複合索引を使う。
- TEXT は長さの CHECK と Zod の上限を二重化する（D1 は1行 2MB の上限がある）。
- 論理削除を含む一意制約は部分索引（`WHERE deleted_at IS NULL`）で表現する。

---

## 9. 3D空間設計

### 9-1. 基本方針

博物館の3D空間は展示物データと独立して管理する。展示物は「何を残すか」、空間は「どう見せるか」だけを持つ。

### 9-2. 空間構成

| エリア | room_id | 初期版 | 内容 |
|---|---|---|---|
| エントランス | `room_entrance` | 初期開放 | 入口・案内板 |
| 小さな美術館 | `room_gallery_small` | 初期開放 | 最初の展示室 |
| 思い出の展示室 | `room_memory` | 5点で開放 | 写真・出来事 |
| 自然科学展示室 | `room_nature` | Phase 4 | 自然・発見 |
| 作品ギャラリー | `room_art` | Phase 4 | 絵・工作 |
| 特別展示室 | `room_special` | Phase 7 | 特別展示 |

初期版は**エントランス＋小さな美術館＋思い出の展示室**の3室で構成する（§15）。

### 9-3. 展示物配置

- 展示室ごとに `room_slots` を定義する（位置・回転・表示形式・容量）。
- 表示形式：`frame`（額縁）、`pedestal`（展示台）、`panel`（壁面パネル）、`text`（壁面テキスト）。
- 初期版は画像を額縁に表示する方式を中心にし、`panel` と `text` も同時に実装する（実装コストが低いため）。
- 配置は §8-9 の自動配置のみ。手動変更は Phase 7。
- 3Dモデルのアップロード機能は初期版では実装しない。

### 9-4. 展示物詳細表示

展示物の近くで操作すると詳細パネルを表示する。3D空間と詳細パネルは独立した UI として実装する（`features/exhibits/ExhibitDetailSheet`）。

表示項目：タイトル、写真（複数枚はスワイプ）、制作・発生日、当時の年齢、説明、子供のコメント、親のコメント、音声再生。

### 9-5. 衝突判定

物理エンジンは採用しない（D-10）。低ポリゴンの箱型の部屋では AABB で十分で、依存とバンドルサイズを増やさないため。

- プレイヤーは半径 0.3m の円柱として扱う。
- 壁・柱・展示台は AABB の配列としてレベル定義（`three/environments/*/colliders.ts`）に持つ。
- 移動は「軸ごとに分割して衝突判定 → めり込みを押し戻す」方式。斜め移動で壁に引っかからない。
- フレームレート非依存にするため、移動量に `delta` を掛ける（上限 50ms）。

### 9-6. 展示物への接近判定

- 各展示物に `interactionRadius`（既定 2.0m）を持たせ、カメラとの距離で判定する。
- 最も近い1件のみを「注視中」とし、画面中央のレイキャスト結果と一致した場合に操作案内を出す（壁越しに反応しない）。
- E キー / タップで詳細を開く。

### 9-7. パフォーマンス

- 低ポリゴンモデルを使用する（部屋あたり 5,000 ポリゴン以下）。
- リアルタイム影はティア A のみ、1灯まで。
- テクスチャは長辺 2048px を上限とし、3D では**サムネイル（512px）を優先**する。詳細表示時のみ原寸を読む。
- 展示室単位でオブジェクトを読み込み、離脱時に `dispose()` する。
- 未使用のテクスチャ・ジオメトリを解放する（`useEffect` のクリーンアップで明示）。
- ティア B/C では dpr を下げ、フォグで描画距離を制限する。
- 目標：PC 60fps、Android 中間機（Pixel 6a 相当）で 30fps 以上。

---

## 10. 画面設計

### 10-1. 画面一覧

| 画面ID | 画面名 | 主な機能 |
|---|---|---|
| SCR-001 | ログイン | Google 認証 |
| SCR-002 | 博物館トップ | 博物館への入口・サマリ |
| SCR-003 | 3D探索 | 博物館内の移動・鑑賞 |
| SCR-004 | 展示物詳細 | 展示物の鑑賞 |
| SCR-005 | 展示物登録 | 新しい展示物の追加 |
| SCR-006 | 展示物一覧 | 登録済み作品の管理 |
| SCR-007 | 成長年表 | 時系列表示 |
| SCR-008 | 展示室一覧 | 開放済み展示室の移動 |
| SCR-009 | 博物館設定 | 名前・テーマ・表示モード |
| SCR-010 | アカウント設定 | アカウント・データ管理・端末データ消去 |
| SCR-011 | 初回設定 | 子供プロフィールの登録 |

Phase 7 で SCR-012「展示室レイアウト」（手動配置）を追加する。

### 10-2. 博物館トップ

- 博物館名
- 3D博物館への入口（表示モード選択：歩く／見渡す）
- 展示物総数・開放済み展示室数
- 最近追加した展示物（最新6件）
- 新しい展示室の開放通知（未確認の `newlyUnlocked`）
- 展示物登録ボタン

### 10-3. 展示物登録画面

スマートフォンでの利用を重視し、1画面で完結させる。

1. 写真（撮影／選択、最大3枚）
2. タイトル
3. カテゴリ（5種のチップ）
4. 日付（既定値は今日）
5. 「もっと書く」を開くと：子供、説明、子供のコメント、親のコメント、音声録音

年齢と公開範囲は表示のみ（自動）。保存後はトップへ戻り、登録した作品をハイライトする。

### 10-4. 成長年表画面

- 子供ごとにタブで切り替える。
- 年ごとにまとめ、その中を月齢順に並べる。
- カテゴリで絞り込める。
- 作品を選択すると詳細を開く。
- 年間の作品数とカテゴリ内訳を表示する。

### 10-5. 初回設定

- 子供の呼び名（必須）と生年月日（必須）
- 博物館名（既定値「〇〇の博物館」）
- 完了後、最初の作品登録へ誘導する

---

## 11. API設計

すべての API は Cloudflare Workers に集約し、同一オリジンで配信する。ベースパスは `/api`。

### 11-1. エンドポイント一覧

#### 認証

| Method | Endpoint | 内容 |
|---|---|---|
| GET | `/api/auth/login` | Google へリダイレクト（state + PKCE） |
| GET | `/api/auth/callback` | コールバック処理・セッション発行 |
| GET | `/api/auth/me` | ログイン状態・ユーザー・博物館 |
| POST | `/api/auth/logout` | ログアウト（セッション失効） |
| POST | `/api/auth/sessions/revoke-all` | 全端末からログアウト |

#### 博物館・子供・カテゴリ

| Method | Endpoint | 内容 |
|---|---|---|
| GET | `/api/museum` | 博物館情報・サマリ |
| PATCH | `/api/museum` | 博物館情報更新（`If-Match`） |
| GET | `/api/children` | 子供一覧 |
| POST | `/api/children` | 子供登録 |
| PATCH | `/api/children/:id` | 子供更新（`If-Match`） |
| GET | `/api/categories` | カテゴリ一覧 |

#### 展示物

| Method | Endpoint | 内容 |
|---|---|---|
| GET | `/api/exhibits` | 一覧（カーソル） |
| GET | `/api/exhibits/stats` | 年・カテゴリ・子供別の集計 |
| POST | `/api/exhibits` | 登録（ULID・冪等） |
| GET | `/api/exhibits/:id` | 詳細 |
| PATCH | `/api/exhibits/:id` | 更新（`If-Match`） |
| DELETE | `/api/exhibits/:id` | 論理削除（`If-Match`） |
| POST | `/api/exhibits/:id/restore` | 復元（30日以内） |
| PATCH | `/api/exhibits/:id/placement` | 配置変更（Phase 7） |

#### メディア

| Method | Endpoint | 内容 |
|---|---|---|
| POST | `/api/media/upload` | アップロード枠の作成（`uploadId`, `assetId`） |
| PUT | `/api/media/upload/:uploadId` | 本体送信（Worker で再エンコード） |
| POST | `/api/media/complete` | 完了確定（サイズ・幅・高さ・SHA-256） |
| GET | `/api/media/:id/content` | 認証付き配信（Range 対応） |
| GET | `/api/media/:id/url` | 署名付きURL（バックアップ用・10分） |
| DELETE | `/api/media/:id` | 論理削除 |

#### 展示室・アンロック

| Method | Endpoint | 内容 |
|---|---|---|
| GET | `/api/rooms` | 展示室一覧（開放状態・プレミアム判定込み） |
| GET | `/api/rooms/:id/slots` | スロット一覧（空き状況つき） |
| GET | `/api/unlocks` | 開放状況・次の条件 |

#### バックアップ・アカウント

| Method | Endpoint | 内容 |
|---|---|---|
| GET | `/api/backup/manifest` | ZIP 生成用マニフェスト |
| POST | `/api/backup/import/commit` | 検証済みデータの取り込み |
| GET | `/api/account/export` | 開示等請求用エクスポート（manifest と同一） |
| DELETE | `/api/account` | アカウント削除（要再認証） |

### 11-2. 共通仕様

- 認証：`__Host-sess` Cookie。未認証は `401 AUTH_REQUIRED`。
- 変更系は `Origin` / `Sec-Fetch-Site` を検証する。
- リクエスト ID を発行し、`X-Request-Id` で返す。
- 入力は Zod で検証し、未知のキーは拒否する（`strict()`）。
- レスポンスは `application/json`、エラーは `application/problem+json`。

### 11-3. エラー形式

RFC 9457 に準拠する。

```json
{
  "type": "https://museum.example.com/errors/version-conflict",
  "title": "Version conflict",
  "status": 409,
  "code": "VERSION_CONFLICT",
  "detail": "他の端末で更新されています",
  "currentVersion": 8,
  "current": {},
  "requestId": "01J..."
}
```

| code | status | 意味 |
|---|---|---|
| `AUTH_REQUIRED` | 401 | 未ログイン・セッション失効 |
| `FORBIDDEN` | 403 | 権限なし（存在は秘匿しない範囲） |
| `NOT_FOUND` | 404 | 存在しない、または他者のリソース |
| `VERSION_CONFLICT` | 409 | `If-Match` 不一致 |
| `PAYLOAD_TOO_LARGE` | 413 | 容量超過 |
| `UNSUPPORTED_MEDIA_TYPE` | 415 | MIME 非対応 |
| `VALIDATION_ERROR` | 422 | 入力不正 |
| `RATE_LIMITED` | 429 | 回数超過 |
| `INTERNAL` | 500 | 想定外 |

### 11-4. 楽観ロックと冪等性

- 取得系は `ETag: "v7"` を返す。更新系は `If-Match: "v7"` を必須とし、欠落は `428`。
- 条件付き UPDATE の影響行数 0 で `409` を返す。409 にはサーバー側の最新レコードを同梱する。
- 登録系はクライアント生成 ULID を主キーとし、`INSERT ... ON CONFLICT(id) DO NOTHING RETURNING id` で再送を無害化する。
- `Idempotency-Key` ヘッダを `POST /api/exhibits`・`POST /api/media/*`・`POST /api/backup/import/commit` でサポートする。同一キー・同一ボディは保存済みレスポンスを返し、異なるボディは `422`。

### 11-5. ページネーション

`GET /api/exhibits?limit=50&cursor=<base64url(event_date|id)>&category_id=&child_id=`

```sql
SELECT ... FROM exhibits
WHERE museum_id = ? AND deleted_at IS NULL
  AND (event_date, id) < (?, ?)
ORDER BY event_date DESC, id DESC
LIMIT ?;
```

`limit` は既定50・最大200。レスポンスは `{ items, nextCursor, hasMore }`。`OFFSET` は使わない。総数は `museum_stats` 相当の集計 API から取得する。

---

## 12. フロントエンド構成

```text
src/
├── app/
│   ├── App.tsx
│   ├── router.tsx
│   └── providers/          # QueryClient, Auth, Toast
│
├── components/
│   ├── common/             # Button, Sheet, EmptyState
│   ├── forms/              # FormField, ImagePicker, AudioRecorder
│   └── museum/             # MuseumCard, ExhibitCard
│
├── features/
│   ├── auth/
│   ├── setup/              # SCR-011
│   ├── exhibits/
│   ├── museum/
│   ├── rooms/
│   ├── unlocks/
│   ├── timeline/
│   └── backup/
│
├── three/
│   ├── MuseumCanvas.tsx
│   ├── camera/
│   ├── controls/           # FPSControls, OrbitControls
│   ├── environments/
│   ├── exhibits/
│   ├── rooms/
│   └── interactions/
│
├── services/
│   ├── api/                # client.ts, exhibits.ts, media.ts
│   ├── auth/
│   └── storage/            # Dexie
│
├── stores/                 # Zustand（UI・探索状態のみ）
│
└── hooks/                  # useDeviceProfile など

shared/
├── schemas/                # Zod（API・フォーム共有）
├── domain/
│   ├── age.ts
│   ├── unlockRules.ts
│   └── categories.ts
└── types/

worker/
├── src/
│   ├── index.ts
│   ├── routes/
│   ├── middleware/         # auth, csrf, rateLimit, error
│   ├── services/           # media, placement, unlock, backup
│   ├── repositories/       # museum_id 必须
│   ├── auth/
│   ├── storage/
│   └── validators/
├── migrations/
└── wrangler.jsonc

docs/
├── spec-v1.0.md
├── spec-v1.1.md
├── spec-review-v1.0.md
├── runbook-migrations.md
└── legal/
```

- フロントエンドから D1 や R2 へ直接アクセスしない。必ず Workers API を経由する。
- リポジトリ層は `museumId` を引数必須にし、`findById(id)` を作らない。
- 型と Zod スキーマは `shared/` に置き、フロントと Worker で共有する。

### 12-1. 状態管理の分担

| 対象 | 管理 |
|---|---|
| サーバーデータ（展示物・部屋・子供） | TanStack Query（キャッシュ・再取得・楽観更新） |
| 認証状態 | TanStack Query（`/api/auth/me`）+ Context |
| 探索状態（カメラ・注視対象・モーダル） | Zustand（`explorationStore`） |
| フォーム | React Hook Form + Zod |

---

## 13. 非機能要件

### 13-1. パフォーマンス目標

| 対象 | 目標 |
|---|---|
| 管理画面の LCP | 2.5s 以下（4G 相当） |
| API 応答（読み取り） | p95 300ms 以下 |
| API 応答（書き込み） | p95 800ms 以下 |
| 3D 初期表示（PC） | 5s 以下 |
| 3D フレームレート | PC 60fps / Pixel 6a 相当で 30fps 以上 |
| 部屋あたり draw call | 150 以下 |
| 画像 | 長辺 2048px・WebP、サムネイル 512px |

### 13-2. 可用性・データ保護

- サーバーエラー時にデータを誤って削除しない。
- 更新処理は失敗時に再試行できる（冪等キー・指数バックオフ）。
- 削除は論理削除を基本とし、30日以内は復元できる。
- バックアップと復元を提供する。
- 同期状態をユーザーに表示する（保存中・保存済み・未同期・競合）。

### 13-3. 保守性

- 3D空間とデータ管理を分離する。
- API と DB アクセスを分離する（routes → services → repositories）。
- 型定義と Zod スキーマを共有する。
- テスト可能な単位で機能を分割する。
- コンテンツ追加時に既存機能を大きく変更しない設計にする。
- アンロック条件・カテゴリ・コンテンツパックは `shared/` の定数に集約する。

### 13-4. 運用

- 監視：Workers Logs、Cloudflare Analytics、`security_events`。
- エラートラッキングを導入する場合、URL のクエリ文字列を除去し、リクエストボディを送らない設定を既定にする。
- ログ保持7日、監査ログ180日。
- Workers Paid プランを前提とする（画像再エンコードの CPU と、D1/R2 の書き込み量のため）。

---

# 第3部：開発計画

## 14. 開発フェーズ

初期版＝Phase 1〜6 とする。

### Phase 1：基盤構築

- React + TypeScript + Vite、React Router、Tailwind
- Workers + Static Assets の単一オリジン構成
- D1・R2 バインディング、マイグレーション
- Google OAuth + セッション
- セキュリティヘッダ、レート制限の骨組み
- 基本画面（SCR-001/002/010/011）
- PC・Android での表示確認

完了条件：

- PC と Android から同じ URL にアクセスできる。
- Google でログイン・ログアウトでき、セッションが D1 で失効する。
- D1 へ読み書きでき、R2 へテストオブジェクトを保存・取得できる。
- 他ユーザーの博物館 ID を指定して 404 になる（テナント分離テスト）。
- CSP を含むセキュリティヘッダが付与されている。

### Phase 2：3D博物館の実装

- エントランス・小さな美術館
- 一人称カメラ、WASD、マウス視点
- AABB 衝突判定
- 接近判定と E キーでの詳細表示
- 描画品質ティア

完了条件：

- PC で博物館を歩ける。壁を通り抜けない。
- 展示物を選択でき、詳細が表示される。
- Pixel 6a 相当で 30fps 以上。

### Phase 3：展示物管理

- 展示物登録（1画面）
- 画像アップロード（Worker 再エンコード・サムネイル生成）
- 一覧・編集・削除・復元
- 自動配置
- 音声録音

完了条件：

- 画像を登録でき、EXIF が残っていない。
- 登録した画像が博物館内に表示される。
- 別端末でも同じ展示物を閲覧できる。
- 展示物を削除して30日以内に復元すると、画像込みで戻る。

### Phase 4：アンロック・成長機能

- 展示物数・カテゴリの集計
- アンロック判定（`newlyUnlocked`）
- 開放演出
- 成長年表
- 展示室一覧

完了条件：

- 条件を満たすと展示室が開放される。
- 一度開放された展示室は閉じない（削除しても維持）。
- 年齢・日付で展示物を振り返れる。

### Phase 5：スマートフォン対応

- レスポンシブ UI
- 鑑賞モード（スワイプ・タップ）
- 登録の最適化
- 描画品質調整

完了条件：

- Android Chrome から展示物を登録できる。
- 同じ博物館を鑑賞できる。
- 主要な操作がタッチで完結する。

### Phase 6：データ保護・公開準備

- ZIP バックアップ（ブラウザ生成）・復元
- 論理削除の復元 UI
- アカウント削除（30日猶予）
- API セキュリティテスト
- 監査ログ・エラー処理
- E2E テスト

完了条件：

- 他ユーザーのデータを取得できない（全エンドポイントのテスト）。
- バックアップから復元できる。
- 同期失敗時にデータが消失しない。
- PC・Android の主要操作が正常に動作する。

### Phase 7：拡張

- 有料展示室・建築テーマ・買い切り決済
- 音声解説、複数の保護者アカウント、家族招待
- 展示室のカスタマイズ（手動配置）
- 3Dモデル展示、特別イベント展示
- PWA・オフライン閲覧
- アンロック条件の D1 化

---

## 15. 初期リリースの実装範囲

### 必須実装

- 保護者アカウント（Google）
- クラウド保存・同期
- 博物館トップ・初回設定
- 3Dエントランス・小さな美術館・思い出の展示室（3室、うち1室はアンロック対象）
- PC 一人称探索
- Android 鑑賞モード
- 展示物登録（写真・音声）
- 画像アップロード（再エンコード・サムネイル）
- 自動配置
- 展示物詳細
- 展示室アンロック
- 成長年表
- ZIP バックアップ・復元

### 初期版では実装しないもの

- 決済
- 家族招待・複数の保護者アカウント
- 複数ユーザーによる同時編集（競合検出のみ実装）
- 一般公開・SNS共有
- 子供用アカウント
- 3Dモデルアップロード
- 展示室内の手動配置変更
- AI による作品解説
- 音声の自動文字起こし
- 複雑な建築エディター
- オフラインでの新規登録

---

## 16. テスト・受け入れ基準

数値とフィクスチャで判定できる形にする。

### 認証・データ

- [ ] Google アカウントでログインでき、ログアウト後は `/api/auth/me` が 401 を返す。
- [ ] セッションを `revoke-all` した端末は即座に 401 になる。
- [ ] 他ユーザーの博物館 ID・展示物 ID・メディア ID を指定すると 404 になる（全エンドポイント）。
- [ ] アップロード完了 API で他人の `uploadId` を指定すると 404 になる。
- [ ] PC と Android で同じ展示物が同じ並び順で表示される。
- [ ] 展示物を登録・編集・削除・復元できる。
- [ ] 画像が R2 に保存され、ダウンロードしたファイルに EXIF の GPS 情報が無い。
- [ ] 通信断で保存した場合、UI に「未同期」が表示され、復帰後に再送できる。
- [ ] `If-Match` なしの PATCH が 428、古い version が 409 を返す。

### 3D

- [ ] PC で一人称探索でき、WASD とマウスで移動・視点変更できる。
- [ ] 壁・柱・展示台を通り抜けない（10箇所のコリドールで確認）。
- [ ] 展示物に 2.0m まで近づくと操作案内が出て、E で詳細が開く。
- [ ] 壁越しに展示物を選択できない。
- [ ] 展示物の画像が額縁に正しく表示される。
- [ ] Pixel 6a 相当で 10秒歩行時の平均フレームレートが 30fps 以上。

### スマートフォン

- [ ] Android Chrome で表示崩れがない。
- [ ] スワイプで視点変更、タップで展示物を選択できる。
- [ ] 撮影から登録までが3タップ＋入力のみで完了する。
- [ ] 3D 画面が操作不能になる不具合がない（連続10分の操作で確認）。

### アンロック

- [ ] 展示物 5 点で `room_memory` が開放される。
- [ ] `nature` カテゴリ 3 点で条件が満たされる（Phase 4）。
- [ ] 開放時に `newlyUnlocked` が1回だけ返り、演出が1回だけ出る。
- [ ] 展示物を削除しても開放状態が維持される。
- [ ] 同時に2端末から登録しても二重開放されない。

### バックアップ

- [ ] データを ZIP 形式で出力でき、`manifest.json` の SHA-256 が全件一致する。
- [ ] 画像を含めて復元でき、復元後も画像が表示される。
- [ ] 「別の博物館として取り込む」で既存データが変更されない。
- [ ] パスに `../` を含む ZIP を拒否する。
- [ ] 復元中に中断しても既存データが破壊されない。

### 年齢・日付

- [ ] `birth_date=2020-04-01`、`event_date=2026-03-31` の展示物が「5歳11ヶ月」と表示される。
- [ ] JST の 2026-03-01 00:30 に登録した展示物の `event_date` が、UTC 環境のテストでも `2026-03-01` のままである。

---

## 17. 開発時の重要な設計判断

### 17-1. 3D空間とデータを分離する

展示物データに3D座標を埋め込まない。展示物は「何を残すか」、空間は「どう見せるか」だけを持つ。配置は `exhibit_placements` が仲介する。これにより、建築テーマ変更・展示室追加・スロット再設計で記録データを失わない。

### 17-2. アンロックはサーバー側で管理する

ブラウザ側だけでアンロックを管理しない。判定は展示物の書き込みと同じトランザクションで行い、`unlock_states` の主キーで二重開放を防ぐ。

### 17-3. メディアはD1に保存しない

画像や音声は R2 に保存し、D1 にはメタデータとオブジェクトキーのみを保存する。

### 17-4. データの所有権を明確にする

すべての博物館データは所有者に紐づける。API のすべての読み書き処理で所有者を検証する。検証はリポジトリ層で `museum_id` を引数必須にして強制し、呼び忘れを型で防ぐ。

### 17-5. 課金と基本データを分離する

課金コンテンツは博物館データ本体とは別に管理する。購入した展示室を削除しても購入権限（`entitlements`）は維持する。課金を停止しても基本データへのアクセスやバックアップは維持する。

### 17-6. 原本を保存しない

アップロードされた画像は再エンコードした派生ファイルのみを保存する。原本を持たないことで、EXIF の残留・容量増加・形式の揺れを同時に解消する。

### 17-7. バックアップはクライアントで作る

ZIP 生成をブラウザに置くことで、サーバーの実行時間・メモリ上限を回避する。データの所有権をユーザーに返す機能なので、サーバーを介さずダウンロードできること自体が利点になる。

### 17-8. 認証は差し替え可能な境界に置く

`worker/src/auth/` に閉じ込め、`sessions` と `users` の構造はプロバイダーに依存させない。将来メール+パスワードや passkey を追加しても、展示物・博物館データの構造は変えない。

---

# 第4部：初期開発の完了目標

## 18. 最初に完成させるべき体験

最初から巨大な博物館を作る必要はない。

初期版で最も重要なのは、次の一連の体験が成立すること。

1. 保護者がスマートフォンで子供の絵を撮影する。
2. 展示物として登録する。
3. PCで博物館を開く。
4. 一人称視点で展示室に入る。
5. 登録した絵が額縁に飾られている。
6. 作品に近づいて詳細を確認する。
7. 展示物が増えると新しい展示室が開放される。
8. スマートフォンからも同じ展示物を確認できる。

この体験が完成すれば、サービスの中核価値を検証できる。

## 19. 開発上の優先順位

1. データを安全に保存できること
2. PCで博物館を歩けること
3. 自分の家族の作品が展示されること
4. スマートフォンから登録・鑑賞できること
5. 博物館が成長すること
6. 将来的に課金できること

課金機能や大量の展示室を先に作らない。まずは、実際に家族が使い続けられる博物館を完成させる。

## 20. 初期開発の最終方針

本プロジェクトは、Cloudflare を基盤とする Web アプリケーションとして開発する。

PC では一人称視点の3D探索を中心にし、スマートフォンでは展示物の登録と鑑賞を中心にする。

データは最初からクラウド保存し、D1 に構造化データ、R2 に写真・音声を保存する。

無料で基本的な博物館を育てられるようにし、将来的には追加展示室や建築テーマを買い切りで販売する。

最初の完成目標は、家族の作品を登録すると3D博物館に展示され、別の端末からも同じ博物館を鑑賞できる状態とする。