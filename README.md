# 株式会社 木村水道店 ホームページ

このリポジトリは公式ホームページとAI記事運営のためのものです。

## ファイル構成
- `site/` 公開するホームページ
- `.github/workflows/` GitHub Pages公開・AI記事下書きの自動化
- `automation/` AI記事作成スクリプト
- `content/` 記事原稿
- `operations/` 運営・公開手順

公開設定は Settings → Pages → Build and deployment → Source を GitHub Actions にしてください。

AI記事の定期生成には Actions Secrets に `OPENAI_API_KEY` の登録が必要です。APIキーは公開ファイルに絶対に保存しないでください。
