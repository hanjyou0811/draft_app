# Topic Candidates Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Issue #18 の複数お題コピーを実装する。
**Architecture:** 既存 API の公開お題を画面で選択し、純粋関数で合成する。
**Tech Stack:** TypeScript, React, Node test, Playwright.
**Spec:** docs/superpowers/specs/2026-12-02-topic-candidates-design.md

## Global Constraints
- コピー操作まで入力保持。元データは変更しない。候補上限500件。
- 一覧順を基準とし、trim後の完全一致で比較。

## Review Focus
- 選択順と一覧順が異なる場合の結果順。
- 3件以上の積集合。
- 空集合時の既存入力保持。
- 500件を超える結果の非切り捨て。
- 単一選択のタイトル補完と非公開設定保持。

## Task 1: 合成と画面の実装
**Files:** domain/topicCandidates.ts, domain/topicCandidates.test.ts, src/components/PublicTopicCopy.tsx, src/components/CreateTopicForm.tsx, src/landing.css, e2e/landing.spec.ts
**Interfaces:** combineTopicCandidates(groups: readonly (readonly string[])[], mode: 'union' | 'intersection'): string[]。onCopy は sources、candidates、mode を持つ結果を受け取る。
- [x] 単体テストで重複・trim・順序・3集合・空・単一・501件を検証し、未実装の失敗を確認。
- [x] E2E で複数選択・入力保持・空集合・単一互換・上限案内を追加し失敗を確認。
- [x] 合成関数とチェックボックス、ラジオ選択、件数、通知、タイトル補完を実装。
- [x] npm test、npm run typecheck、npm run build、npm run test:e2e を実行し成功を確認。
- [ ] 差分レビュー後に commit、push、main 向けPRを作成する。

## 検証結果
Node.js 22.22.0。単体・サーバーテスト50件、E2E25件、型チェック、ビルドが成功。レビュー指摘の候補順テストを強化し、選択順で合成する誤実装で失敗することを確認した。
