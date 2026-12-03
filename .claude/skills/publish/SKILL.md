---
name: publish
description: Publish notes ticked 发布 in creation-flywheel's Personal Output to the site (translate, tag, test, deploy). Use when Yachen says 发布 or publish, and for the weekly publish run.
---

# 发布: Personal Output → site

Yachen writes in `~/Documents/creation-flywheel/内容/Personal Output` and ticks the `发布` checkbox property on a note to publish it. The tick is the approval: publish every ticked note that is ready, then report. Unticked notes never leave the vault.

Yachen's vault is read-only to this workflow: read notes, change nothing there (not the `发布` box, not the text).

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
- `changed`: a post this workflow made, and the note changed since → step 2, keep the post's `slug` and `date`.
- `unchanged`: nothing to do.
- `hand-made`: the post was edited by hand (it has `source` but no `sourceHash`). Leave it; list it in the report as "changed in Obsidian, site copy is hand-edited, tell me if you want it replaced".

Nothing `new` or `changed` → report "nothing to publish" and stop (on the weekly run, one line is enough).

## 2. Prepare each note

Done when every `new`/`changed` note is either a post file or on the **held** list with a reason.

**Find the final version.**
- If the note has the line `%% 以下不发 %%`, publish only the text above it.
- Otherwise the final is the top version: Yachen's writing SOP puts the newest version first in the same file. Stop where an older or derived version begins: a heading or note saying 旧版 / 初稿 / 原始笔记 / 原稿 / v1, or a rewrite for another format (口播稿, 视频版, an `_EN` script). A `---` alone can be a section break inside the article, so read the content on both sides before cutting there.
- Boundary unclear → hold: "add `%% 以下不发 %%` under the final version".
- Record the line range you used; it goes in the report.

**Ready check.** Hold the note, with the reason, if the final version has any of:
- `【待确认】` or `【AI 建议】` still in it,
- contact details, or a private person's name or story (public figures and public podcasts are fine),
- interview material from someone who has not agreed to it being public,
- the same piece already on the site as a hand-made post (compare titles and opening paragraphs with `src/content/posts/*.md`; renamed files and `_EN` copies are the usual duplicates).

**Write the post** at `src/content/posts/<slug>.md`, modelled on `curiosity-project.md`:
- Chinese half (`<div class="lang-zh">`): Yachen's text as written, fixing only obvious typos. Turn Obsidian syntax into plain HTML: `[[link|text]]` → text, drop `%% comments %%`, images that only exist in the vault are dropped (say so in the report).
- English half (`<div class="lang-en">`): read `~/.claude/.agent-style/RULES.md` first. Faithful to the Chinese, simple English, same tone and quirks (keep "hhhh", emoji, her phrasing); add nothing. A note written in English gets one language only, no divs.
- Front matter:
  - `title`: the Chinese title; `titleEn`: the English title; `lang: zh`
  - `tags`: exactly one of `Learning AI`, `Building 0→1`, `Thinking`
  - `series`: only when it continues an existing series
  - `date`: today for `new`, unchanged for `changed`
  - `readTime`: Chinese characters ÷ 400, rounded up, at least 1
  - `slug`: short English kebab-case from `titleEn`, unique
  - `draft: false`, `featured: true`
  - `source`: the note's file name; `sourceHash`: the `hash` from the scan

Related posts, sitemap, RSS and search metadata follow automatically.

## 3. Check

```bash
npx astro check && npm run build && npx vitest run
```

`build.test.ts` lists every published slug: add new slugs there. Fix only files this run wrote. Still red → stop, push nothing, report the failure.

## 4. Ship

```bash
git add src && git commit -m "content: publish <slugs> from Personal Output"
git push origin HEAD:main
```

Push rejected → `git fetch && git rebase origin/main`, rerun step 3, push again. Then wait for Vercel: each new URL `https://navi-liart-nine.vercel.app/posts/<slug>` returns 200 with the title in it (poll up to 5 minutes). Then:

```bash
npx tsx scripts/indexnow.ts
```

## 5. Report and log

Append an entry to `/Users/liyachen/Documents/Obsidian Vault/Raw/Navi Site — Build Log.md` (same format as the entries above it, with a `[[Navi Site  学习笔记]]` link).

Tell Yachen, in Chinese, short:
- **Published**: title, live link, which lines of the note were used.
- **Held**: title and the one thing she needs to do.
- **Hand-made, not replaced**: title.
- Taking a post down: one sentence to you, and you revert its commit.
