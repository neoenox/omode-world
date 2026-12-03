# D1 マイグレーション手順

D1 のマイグレーションは**前進のみ**で、ロールバックできない。途中で失敗すると部分適用が残るため、必ずこの順序で行う。

## 前提

- 環境は `local` / `staging` / `production` の3つ（`wrangler.jsonc` の `env`）。
- それぞれ別の D1 データベースと R2 バケットを使う。

## 手順

### 1. バックアップ

```powershell
npx wrangler d1 export museum-db --remote --env production --output "backup-$(Get-Date -Format yyyyMMdd-HHmm).sql"
```

Time Travel も併用できる（有料プラン30日 / 無料7日）。

```powershell
npx wrangler d1 time-travel info museum-db --env production
```

### 2. ローカルで検証

```powershell
npm run db:migrate:local
npm test
npm run dev
```

一覧・詳細・登録が動くことを確認する。

### 3. ステージングへ適用

```powershell
npx wrangler d1 migrations apply museum-db-staging --remote --env staging
```

### 4. 本番へ適用

```powershell
npx wrangler d1 migrations apply museum-db --remote --env production
```

## ルール

- 列の削除・改名は禁止。削除は「新テーブル作成 → `INSERT SELECT` → `RENAME`」を1ファイル内で行う。
- 破壊的変更は expand → contract の2リリースに分ける。
- 追加した列は `NOT NULL` にする場合、`DEFAULT` を付けるか、3ステップ（追加 → 埋める → 制約）に分ける。
- マイグレーションファイルは適用後に編集しない。修正は新しい番号で追加する。