# Google OAuth の設定手順

ログインは Google OAuth 2.0（Authorization Code + PKCE）を使います。
クライアントIDとシークレットは**ユーザー自身の Google Cloud Console で発行**してください。

## 1. プロジェクトとクライアントの作成

1. https://console.cloud.google.com/ を開く
2. 画面上部のプロジェクト選択 → 「新しいプロジェクト」→ 名前を入力して作成
3. 「APIとサービス」→「OAuth 同意画面」
   - User Type: 外部
   - アプリ名: 親子で育てる仮想世界
   - サポートメール・デベロッパー連絡先を入力
   - スコープ: `openid`, `email`, `profile` のみ
   - テストユーザーに自分の Google アカウントを追加（公開前は必須）
4. 「APIとサービス」→「認証情報」→「認証情報を作成」→「OAuth クライアント ID」
   - アプリケーションの種類: **ウェブ アプリケーション**
   - 承認済みのリダイレクト URI:
     - `http://localhost:5180/api/auth/callback`（ローカル開発）
     - `https://<本番ドメイン>/api/auth/callback`（本番）
5. 表示された **クライアント ID** と **クライアント シークレット** を控える

## 2. ローカル開発への設定

`.dev.vars` を開いて値を入れる（このファイルは commit されません）。

```dotenv
GOOGLE_CLIENT_ID=xxxxxxxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=xxxxxxxxxxxxxxxxxxxx
SESSION_PEPPER=ランダムな文字列
```

設定後、`npm run dev` を再起動し、`http://localhost:5180/login` を開く。
`/api/health` の `oauthConfigured` が `true` になっていれば認識されています。

## 3. 本番（Cloudflare）

```powershell
npx wrangler secret put GOOGLE_CLIENT_ID --env production
npx wrangler secret put GOOGLE_CLIENT_SECRET --env production
npx wrangler secret put SESSION_PEPPER --env production
```

`wrangler.jsonc` の `APP_ORIGIN` を本番ドメインに合わせ、
Google 側のリダイレクト URI も同じ URL にしておく。

## 4. 動作確認

1. `/login` → 「Google でログイン」
2. Google の同意画面 → アカウント選択
3. `/` に戻り、博物館（世界）が作成されている
4. Cookie `__Host-sess` が `HttpOnly; Secure; SameSite=Lax` で発行されている
5. `/api/auth/me` が自分のメールアドレスを返す

## 5. よくあるつまずき

| 症状 | 原因 |
|---|---|
| `redirect_uri_mismatch` | Google に登録した URI と `APP_ORIGIN` が一致していない（末尾スラッシュ・ポート番号に注意） |
| `invalid_grant` | 認可コードの再利用、または `code_verifier` の不一致 |
| `state` エラーで `/login?error=state` に戻る | Cookie が保存されていない（http で `__Host-` を使っていないか。開発時は `oauth_state` を使う） |
| `email_verified` で失敗 | 未確認メールの Google アカウント |