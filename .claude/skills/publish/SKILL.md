---
name: publish
description: Publish notes ticked 发布 in creation-flywheel's Personal Output to the site (translate, tag, test, deploy). Use when Yachen says 发布 or publish, and for the weekly publish run.
---

# 发布: Personal Output → site

Yachen writes in `~/Documents/creation-flywheel/内容/Personal Output` and ticks the `发布` checkbox property on a note to publish it (YAML `发布: true`; the vault declares it a checkbox). The tick is the approval: publish every ticked note that is ready, then report. Unticked notes never leave the vault.

Yachen's vault is read-only to this workflow: read notes, change nothing there (not the `发布` box, not the text).

Two kinds of run: **interactive** (Yachen said 发布 in chat) and **weekly** (the scheduled task). They differ only where marked.

## 0. Workspace

Work in the publish worktree so the main checkout is never disturbed:

```bash
cd ~/Documents/fang/navi-site
[ -d ../navi-site-publish ] || git worktree add ../navi-site-publish -B publish origin/main
cd ../navi-site-publish
git status --short            # must be empty; else stop and report
git fetch origin && git checkout -B publish origin/main
[ -e node_modules ] || ln -s ../navi-site/node_modules node_modules
```

Done when `git log -1` matches `origin/main`.

## 1. Scan

```bash
npx tsx scripts/publish-scan.ts
```

Each ticked note comes back as one of:

- `new`: no post yet → step 2.
- `changed`: a post this workflow made, and the note changed since → step 2, keeping the post's `slug` and `date`.
- `unchanged`: nothing to do.
- `hand-made`: the post was edited by hand (it has `source` but no `sourceHash`). Leave it; list it in the report as "changed in Obsidian, site copy is hand-edited, tell me if you want it replaced".

Nothing `new` or `changed` → report "nothing to publish" and stop (weekly run: one line).

## 2. Prepare each note

Done when every `new`/`changed` note is either a post file or on the **held** list with a reason.

### Find the final version

- If the note has the line `%% 以下不发 %%`, publish only the text above it.
- Otherwise the final is the top version: Yachen's writing SOP puts the newest version first in the same file. Stop where an older or derived version begins: a heading or note saying 旧版 / 初稿 / 原始笔记 / 原稿 / v1, or a rewrite for another format (口播稿, 视频版, an `_EN` script).
- A `---` is often a section break inside the article: read both sides before cutting there. A `---` with nothing meaningful after it is just the end.
- Boundary unclear → hold: "add `%% 以下不发 %%` under the final version".
- Record the line range you used; it goes in the report.

### Ready check

Hold the note, with the reason, if the final version has any of:
- `【待确认】` or `【AI 建议】` still in it,
- contact details, or a private person's name or story (public figures and public podcasts are fine),
- interview material from someone who has not agreed to it being public,
- a duplicate on the site. Pick 3–5 distinctive phrases or terms from the note (names, coined terms, unusual phrases) and `grep -ril` each across `src/content/posts/`. Two or more hits in one post → that post likely covers it: hold and name the post. Renamed files and `_EN` copies are the usual duplicates.

### Write the post

File: `src/content/posts/<slug>.md`. Layout reference: `curiosity-project.md` (a Chinese original with both halves).

```yaml
---
title: "<Chinese title>"
titleEn: "<English title>"
lang: zh
tags: ["<one tag>"]
date: <YYYY-MM-DDTHH:MM>
readTime: <minutes>
slug: <slug>
draft: false
featured: true
source: "<note file name, with .md>"
sourceHash: "<hash from the scan>"
---
```

- **title**: the note's first `#` heading; without one, the file name minus `.md`. Drop the heading from the body.
- **tags**: exactly one.
  - `Learning AI`: AI itself, learning AI, AI tools and research.
  - `Building 0→1`: products, business, startups, getting users, growth, marketing, sales.
  - `Thinking`: everything else (curiosity, life choices, how she decides).
- **series**: add only when the note names itself as part of a series already in some post's `series` field (e.g. "AI Infra 学习笔记 03" → the AI Infra series). Copy that value exactly.
- **date**: the current date and time for `new`, as `YYYY-MM-DDTHH:MM` (e.g. `2026-12-08T15:31`), so posts from the same day keep their order; unchanged for `changed`.
- **readTime**: Han characters in the Chinese half ÷ 300, rounded up, at least 1.
- **slug**: short English kebab-case from `titleEn`, not already used.
- A note written in English: `lang: en`, `title` in English, no `titleEn`, one language, no divs.

Body: two blocks, English first:

```html
<div class="lang-en">
...
</div>

<div class="lang-zh">
...
</div>
```

Inside the divs write HTML, since Markdown inside an HTML block does not render:
- paragraph → `<p>`; a heading or a bold line that works as a section title (`**01｜…**`) → `<h2>`
- `**bold**` → `<strong>`; lists → `<ul>/<ol><li>`; `>` quote → `<blockquote><p>`
- hard line breaks inside a paragraph → `<br>`; links → `<a href>`
- Obsidian: `[[note|text]]` → text; drop `%% comments %%`; images that only exist in the vault are dropped (say so in the report)

**Chinese half**: Yachen's text as written, fixing only obvious typos.

**English half**: read `~/.claude/.agent-style/RULES.md` first. Faithful to the Chinese, in simple English, same tone and quirks (keep "hhhh", emoji, her questions and asides). Adding meaning is out; the clarifications RULES.md asks for (expanding an acronym once) are in. Headings in Title Case. Section numbers `01｜标题` become `01 | Title`.

## 3. Check

```bash
npx astro check && npm run build && npx vitest run
```

Tests read the posts themselves, so a new post needs no test edit. A failure → fix the files this run wrote; still red → stop, push nothing, report the failure.

Then look at each built post `dist/posts/<slug>/index.html`: both languages present, title right, the language toggle (`id="post-lang"`) there.

**Interactive run**: also open the post in the browser preview (`npm run dev`, then `/posts/<slug>`) and look at the English and Chinese views before shipping.

## 4. Ship

```bash
git add src
git commit -m "content: publish <slugs> from Personal Output" -m "Co-Authored-By: Claude <noreply@anthropic.com>"
git push origin HEAD:main
```

Push rejected → `git fetch && git rebase origin/main`, rerun step 3, push again. Then wait for Vercel: each new URL `https://navi-liart-nine.vercel.app/posts/<slug>` returns 200 with the title in it (poll up to 5 minutes; a 404 in the first minute is the deploy still rolling out). Then:

```bash
npx tsx scripts/indexnow.ts
```

## 5. Report and log

Append an entry to `/Users/liyachen/Documents/Obsidian Vault/Raw/Navi Site — Build Log.md` (same format as the entries above it, with a `[[Navi Site  学习笔记]]` link).

Tell Yachen, in Chinese, short:
- **已发布**: title, live link, which lines of the note were used.
- **没发**: title and the one thing she needs to do.
- **网站版是手改过的，没覆盖**: title.
- Taking a post down: one sentence in chat; revert its commit.
