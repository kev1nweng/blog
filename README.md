# blog

Personal blog: an Astro static site in a Bun workspace, same layout as `aldinelabs/website`.

```text
apps/
  blog/          Astro static blog (@kw/blog)
packages/        Shared libraries, when needed
```

## Requirements

- Bun 1.3.4 (see `.bun-version`)
- Node.js 22.12+

## Development

```sh
bun install
bun run dev        # http://localhost:4321
bun run check
bun run build
bun run preview
```

Add a dependency with `bun add --cwd apps/blog <package>`; commit the root `bun.lock`.

## Writing

Put Markdown or MDX in `apps/blog/src/content/blog/<locale>/` (`zh` or `en`). A file with the
same name in both folders is a translation. Frontmatter: `title`, `description`, `pubDate`, and
optionally `category` (default `Notes`), `updatedDate`, `heroImage` (relative path), `draft`
(drafts show only in `bun run dev`). Schema: `apps/blog/src/content.config.ts`.

Routes: `/<locale>/`, `/<locale>/posts/<slug>/`, `/<locale>/topics/<slug>/`, `/<locale>/rss.xml`.
`/` redirects to the visitor's language. UI strings live in `apps/blog/src/i18n.ts`.

## Deploying

Set the real origin at build time so canonical URLs, RSS and the sitemap are right:

```sh
SITE_URL=https://your-domain bun run build
```

Upload `apps/blog/dist/`.
