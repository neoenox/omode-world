# 親子で育てる仮想世界

[![CI](https://github.com/neoenox/omode-world/actions/workflows/ci.yml/badge.svg)](https://github.com/neoenox/omode-world/actions/workflows/ci.yml)

家族の記録（絵・工作・写真・音声・発見・言葉）を追加すると、3Dの世界に家・植物・展示物が増え、
少しずつ広がっていく家族向けWebアプリ。

- 世界への移行設計: [`docs/world-redesign.md`](docs/world-redesign.md)
- 旧仕様書: [`docs/spec-v1.1.md`](docs/spec-v1.1.md)
- レビュー記録: [`docs/spec-review-v1.0.md`](docs/spec-review-v1.0.md)

## デザイン

「夜のギャラリー」をテーマにしています。墨色の壁に、記録が灯りとして浮かぶ構成です。

- 背景は `#0b0d13`、文字は象牙色 `#f4efe4`、アクセントは灯りの琥珀 `#e2a869`
- 見出しは明朝体、ラベルと数字はモノスペース。数字は等幅（tabular-nums）
- 写真のない記録には、カテゴリごとの線画（`CategoryMotif`）を敷いて空の箱に見えないようにする
- 3Dの世界は暗がりに開いた「ジオラマ窓」として額縁に入れる
- カードはホバーで灯りがともる（`pointer: coarse` では無効）

トークンは `src/index.css` の `@theme` にまとまっています。

## 技術構成

| 層 | 採用技術 |
|---|---|
| フロントエンド | React 19 / TypeScript / Vite / React Router / Tailwind CSS v4 |
| 3D | Three.js / React Three Fiber / Drei（Phase 2 から） |
| サーバー状態 | TanStack Query |
| API・配信 | Cloudflare Workers + Static Assets（同一オリジン） |
| DB | Cloudflare D1 |
| ファイル | Cloudflare R2 |
| 認証 | Google OAuth 2.0 + PKCE、D1 セッション |
| テスト | Vitest |

Pages は使いません。静的配信と API を別オリジンにすると `SameSite` Cookie が送信されず、`__Host-` プレフィックスも使えないためです（§7-1）。

## セットアップ

```powershell
npm install
Copy-Item .dev.vars.example .dev.vars   # 秘密情報を書く（commit しない）
npm run db:migrate:local                # D1 にマイグレーションを適用
npm run dev                             # Vite (5180) + Workers (8787)
```

`http://localhost:5180` を開きます。Vite が `/api` を `127.0.0.1:8787` へプロキシします。

### 開発用ログイン

`wrangler.jsonc` の `ALLOW_DEV_LOGIN=true` かつ `ENVIRONMENT !== "production"` のときだけ、
`POST /api/auth/dev-login` が有効になります。ログイン画面の「開発用ログイン」から使えます。

本番では `ALLOW_DEV_LOGIN=false` にしてください。エンドポイント自体が 404 を返します。

### Google OAuth の設定

1. Google Cloud Console で OAuth クライアント ID（Web アプリケーション）を作成する
2. 承認済みのリダイレクト URI に `http://localhost:5180/api/auth/callback` を追加する
3. `.dev.vars` に `GOOGLE_CLIENT_ID` と `GOOGLE_CLIENT_SECRET` を書く
4. `SESSION_PEPPER` にランダムな文字列を設定する（本番では必須）

本番は `wrangler secret put GOOGLE_CLIENT_SECRET --env production` で登録します。

## スクリプト

| コマンド | 内容 |
|---|---|
| `npm run dev` | Vite と Workers を同時に起動 |
| `npm run dev:web` / `npm run dev:api` | 個別に起動 |
| `npm run build` | フロントエンドを `dist/` にビルド |
| `npm run preview` | ビルドして Workers で配信（本番に近い形） |
| `npm run typecheck` | フロントと Worker の型チェック |
| `npm test` | Vitest |
| `npm run test:e2e` | Playwright の E2E（要ローカルD1マイグレーション） |
| `npm run test:e2e:ui` | E2E を UI モードで実行 |
| `npm run db:migrate:local` | ローカル D1 にマイグレーション適用 |
| `npm run db:migrate:remote` | 本番 D1 に適用（`docs/runbook-migrations.md` 参照） |

## ディレクトリ

```text
src/          画面・フック・3D（Phase 2 以降）
shared/       フロントと Worker で共有する Zod スキーマ・ドメインロジック
worker/       API（routes → services → repositories）
worker/migrations/  D1 マイグレーション（前進のみ）
docs/         仕様書・レビュー・運用手順
```

### 設計上の約束

- リポジトリ層は `museumId` を引数必須にする。`findById(id)` を作らない（IDOR 防止）。
- 表示用の日付（`event_date` / `birth_date`）は `YYYY-MM-DD` の文字列のまま扱い、タイムゾーン変換しない。
- 年齢は保存せず、`birth_date` と `event_date` から `shared/domain/age.ts` で算出する。
- アンロック条件は `shared/domain/unlockRules.ts` に集約し、判定はサーバーで行う。
- メディアは Worker 経由で配信し、署名付きURLは配布用途のみに使う。

## 実装状況

| Phase | 状態 |
|---|---|
| 1. 基盤構築 | 実装済み（認証・D1/R2・セキュリティヘッダ・主要画面） |
| 2. 3D博物館 | 実装済み（エントランス＋小さな美術館、一人称探索、AABB衝突、Eキー詳細、鑑賞モード） |
| 3. 展示物管理 | 実装済み（登録・画像・音声・一覧・編集・削除・復元） |
| 4. アンロック・成長 | 実装済み（思い出の展示室・開放演出・成長年表・展示室一覧） |
| 5. スマートフォン対応 | 実装済み（モバイルナビ・鑑賞モード・タップ鑑賞・登録最適化） |
| 6. データ保護 | 実装済み（ZIPバックアップ／復元、クォータ、メディア削除、30日猶予のアカウント削除） |
| 7. 世界への移行 | 実装済み（エリア・物体生成・アンロック・室内） |
| 8. 自動テスト | 実装済み（Vitest 30件＋Playwright E2E 9件、CI で実行） |

## セキュリティ

- 認証 Cookie は本番で `__Host-sess`（`HttpOnly; Secure; SameSite=Lax`）。http のローカル開発のみ `sess` に切り替わる。
- 変更系 API は `Origin` を検証する。
- CSP・HSTS・`nosniff`・`Referrer-Policy: no-referrer` を全レスポンスに付与する。
- 他者のリソースは 403 ではなく 404 を返して存在を秘匿する。
## 世界と記録の関係

| 記録のカテゴリ | 世界での見え方 |
|---|---|
| お絵かき | 家の壁の額縁 |
| 工作 | 庭の展示台 |
| 発見・自然 | 庭の植物と花 |
| 思い出 | 木の飾り |
| 言葉 | 道しるべ |

記録を追加すると世界に物体が生まれ、家の壁や庭が埋まっていきます。物体をタップ／Eキー／クリックで選ぶと元の記録が開きます。
アンロック条件は `unlock_conditions` テーブルに保存され、コードに散在しません。

## 記録と家族の管理

- **ごみ箱**（`/exhibits/trash`）: 削除した記録は30日間ここに残り、いつでも元に戻せます。
  復元すると世界の物体も元の場所に戻ります。期限を過ぎた記録は写真ごと自動で消えます。
- **子供の管理**（`/settings`）: 呼び名と生年月日の追加・編集・削除ができます。年齢と年表はここから計算します。
  子供を削除しても記録は消えません。
- **年表**（`/timeline`）: 子供ごとの絞り込みができます。

## 3D の見た目

- 空は3段グラデーションのシェーダ（頂点の青 → 地平の暖色）に、太陽の光芒と地平の霞を重ねています
- 草はインスタンス描画（1株3枚の三角形）。性能ティアで本数を変えます（A: 14,000 / B: 9,000 / C: 4,500）
- 地面の色むら、敷石、花壇、ポスト、道あかり、ベンチ、遠景の木など、家のまわりは静的な小物で構成
- 霧の色を空の地平色に合わせ、地形の縁が見えないよう地平線まで地面を敷いています
- 思い出の森は丘・岩・シダ、発見の島は海・潮だまり・滝の飛沫（パーティクル）で構成
- 走ると視界がわずかに広がり、足音が鳴ります（音源ファイルなし・WebAudioで合成、世界画面の右上で消音可）
- 時間帯は朝・夕・夜の3つ。空の色・太陽の向き・光の色・霧・露出・星をまとめて切り替えます（世界画面の右上）
- 環境音は風・鳥・虫・水を合成。夜は虫、島では水音、森では水の気配が混ざります。雨の日は雨音に切り替わります
- 天気は晴・雨・雪。空・光・霧・粒子（雨/雪）・音がまとめて変わります
- 雪の日は地面と屋根が白くなり、木に雪が積もり、吹き溜まりができ、歩いた跡が足あととして残ります
- 雨の日は地面が濡れて暗くなり、水たまりに波紋が広がり、地面に雨粒の跳ね返りが出ます
- 家の中は夜になると照明が落ち、窓が藍色になります
- 音は「全体／足音／環境音」を設定画面で個別に切り替えられます
- 雨脚（15〜100%）で雨音・波紋・跳ね返りの強さが連動します
- 雪の足あとは同じ場所を歩くほど濃く・大きく踏み固められます
- 設定で「時間帯を端末の時刻に合わせる」「天気を2分ごとに変える」を選べます

## 3D の操作

| 操作 | 動作 |
|---|---|
| クリック | ポインタロック（探索開始） |
| W / A / S / D | 移動 |
| Shift | 走る |
| マウス | 視点 |
| E / クリック | 注視中の展示物を開く（開くとカーソルが戻る） |
| ESC | 解除 |
| 右上の朝／夕／夜 | 時間帯の切り替え（プレビューにも反映） |
| 右上の晴／雨／雪 | 天気の切り替え |

ポインタロックが使えない環境（自動操作・一部ブラウザ）では、自動でドラッグ操作に切り替わります。
カーソルは出たままで、ドラッグで視点・WASD で移動・クリックで展示物を開けます。

タッチ端末と `?mode=gallery` では OrbitControls の鑑賞モードになる（Phase 5 で調整）。

### 画像の扱い

写真は端末側で WebP へ再エンコードするため、EXIF（GPS・撮影日時）は保存されません。
長辺 2048px の表示用と 512px のサムネイルを R2 に置き、原本は設定で残すか選べます。
R2 は非公開で、配信は所有者認証つきの Worker 経由です。詳細は
[`docs/decisions/0001-media-pipeline.md`](docs/decisions/0001-media-pipeline.md)。

動画は現時点では取り下げています（テーブル定義とサーバー側の受け口だけ将来用に残し、
UI・カテゴリ・世界のオブジェクトからは外しています）。

### E2E テスト

```powershell
npm run db:migrate:local
npm run test:e2e
```

`playwright.config.ts` が `npm run dev` を自動起動します（起動済みなら再利用）。
ローカルはインストール済みの Chrome、CI は Playwright の Chromium を使います。
認証・記録の登録・ごみ箱からの復元・子供の管理・3Dの鑑賞モード・スマホ表示・バックアップ API を確認します。

### 開発用エンドポイント

`ALLOW_DEV_LOGIN=true` かつ本番以外でのみ有効。

- `POST /api/dev/seed-exhibits` — 3D 確認用のサンプル展示物を5点作成し、空きスロットへ自動配置する
- `POST /api/auth/dev-login` — Google 設定なしでログインする

デバッグ用に `window.__museumDebug`（位置・キー・フレーム数・テレポート）を開発ビルドでのみ公開している。

## ライセンス

MIT License（[`LICENSE`](LICENSE)）。個人利用・改変・再配布・商用利用が可能です。
再配布時は著作権表示とライセンス文を残してください。

> 有料販売を前提に、他者によるクローズドなホスティングを制限したい場合は
> AGPL-3.0 や PolyForm Noncommercial への変更を検討してください。
