# @holocron.so/vite

## 0.39.3

1. **Keep the page title visible.** Opening a page or following a link now scrolls only the sidebar to reveal the active link. The page stays at the top even when a large hero pushes the sidebar below the fold.
2. **Align sidebar labels and icons** with the left edge of the search box, tab, and logo.

## 0.39.2

1. **Native controls now follow the site theme.** Holocron sets `color-scheme: dark` on dark pages and `color-scheme: light` otherwise. On dark sites the theme picker and version dropdown popups, form fields and scrollbars now render dark. Before, they used the browser default and showed light popups with almost invisible text on Windows and Linux. The standalone chat widget does the same.

## 0.39.1

1. **Fixed `holocron deploy` failing with `Failed to prerender /__spiceflow/prerender-routes: 404 Not Found`** on projects without a wrangler config, like a fresh template. The deploy build now gives the Cloudflare plugin a Worker entry, so the prerender step runs the real Worker instead of an assets-only one.
2. **Fixed the footer layout on mobile.** The logo, social icons and link columns now line up with the page content instead of getting double side padding, and the color mode select moves to its own line so the bottom row no longer overflows the screen. Desktop is unchanged.

## 0.39.0

1. **Mermaid diagrams now render with [pele](https://pele.run) instead of the `mermaid` package.** Pages load far less JavaScript: each diagram type is a small chunk loaded only where it is used, instead of a multi-megabyte renderer.

   Diagrams follow the site theme. Node, edge and text colors come from `--foreground`, `--background`, `--primary` and the semantic colors, so they match your docs and switch with dark mode without re-rendering. On narrow screens diagrams re-layout to fit the column.

   Nodes and subgraphs get category colors with no `classDef`:

   ```mermaid
   flowchart LR
     ui[Browser]:::green --> api[API]:::blue --> db[(Postgres)]:::amber
   ```

   Available colors are `blue`, `green`, `purple`, `pink`, `red`, `amber`, `orange` and `teal`. A new `--teal` semantic color token is available for your own CSS too. The Mintlify `actions` and `placement` fence options control the zoom controls.

2. **Compact sites use one frame for every page, so navigating never shifts the layout.** Before, `mode: center` and `mode: default` replaced the site-wide `compact`, so blog posts, changelogs and opt-out pages jumped to the wide 1200px frame.

   Now `layout.mode: "compact"` puts every page in the narrow frame (930px by default). The frame holds two columns, and the page mode picks which:

   ```diagram
     ┌──────────┬──────────────────────┐     ┌──────────────────────┬──────────┐
     │ sidebar  │ content              │     │ content              │ aside    │
     └──────────┴──────────────────────┘     └──────────────────────┴──────────┘
     compact, default, wide, frame           center (blog posts, changelog tabs)
   ```

   - **`center`** pages keep the right aside and the Ask AI widget, inside the narrow frame.
   - **`default`**, `wide` and `frame` behave like `compact` on a compact site. Three columns do not fit in 930px, so their asides render inline.
   - The content column is 660px in both shapes.
   - OpenAPI and MCP tabs keep the wide frame for request examples. `custom` pages are unchanged.

   ```json
   { "layout": { "mode": "compact" } }
   ```

   The compact sidebar font size now keys on a new `data-compact` attribute on `.slot-page`, so it applies to every page in the compact frame.

3. **MDX pages now parse and serialize with [mdastic](https://github.com/remorses/mdastic) instead of remark.** Pages render the same, parsing is much faster, and remark, unified, micromark and the `mdast-util-*` packages are gone from the dependencies. safe-mdx is updated to 2.1. Single-line components like `<Note>Use `x` here.</Note>` are now kept on one line in the served `.md` export, and `<!-- -->` comments are still removed.

   If you call `processMdx` directly, two things change:

   - `normalizeMdxOptions.prependPlugins` is now `normalizeMdxOptions.prependTransforms`. It takes plain `(tree) => void` functions instead of remark plugins.
   - `ProcessedMdx['mdast']` is typed with mdastic node types. Import node types from `mdastic` instead of `mdast`.

   ```ts
   import { visit, type Root } from 'mdastic'
   import { processMdx } from '@holocron.so/vite'

   const result = processMdx(source, 'fontawesome', '/page', {
     normalizeMdxOptions: {
       prependTransforms: [
         (tree: Root) => visit(tree, 'text', (node) => { node.value = node.value.trim() }),
       ],
     },
   })
   ```

   Tree-only remark plugins still work through `remarkTransform(plugin)` from `mdastic/remark`.

4. **Every build and dev sync now processes every page, and the page cache is gone.** MDX parsing got fast enough (about 0.2 ms per page) that reusing processed pages from `dist/` was no longer worth its complexity and stale-cache bugs. A 258-page site syncs in about 100 ms.

   - The `pageCache` plugin option is removed. Delete it from your `vite.config.ts`.
   - `dist/holocron-cache.json` and `dist/holocron-mdx.json` are no longer written. Icon SVGs are cached in `dist/holocron-icons.json` and image sizes in `dist/holocron-images.json`.
   - `NavPage.gitSha` is removed from the navigation data.

5. **Faster image processing on rebuilds and dev saves.** Remote images are downloaded once and their size and placeholder are kept in `dist/holocron-images.json`, so a sync no longer waits on the network for images it already knows. Local images that did not change (same size and modification time) are not read again.

6. **Pages with images load faster.** Images show as soon as their bytes arrive instead of staying transparent until JavaScript hydrates, so the largest image no longer waits for hydration. Every image after the first one on a page gets `loading="lazy"`, so below-the-fold screenshots no longer get `<link rel="preload">` tags that compete with fonts and scripts. Set `loading="eager"` on an `<Image>` to opt out.

7. **Smaller pages: Motion is gone.** The Ask AI pill and sidebar widget now open into the chat drawer with native view transitions. This removes `motion` from the dependencies and about 140KB of JavaScript from every docs page. The morph also works in the standalone `ChatWidget` inside its Shadow DOM. Browsers without view transitions, or with reduced motion enabled, open and close the drawer instantly.

8. **Ask AI is back in the right aside on API endpoint and MCP tool pages**, above the request and response examples. Only compact sites keep the floating Ask AI pill on those pages.

9. **X accounts now render the current X logo instead of the old Twitter bird.** Footer socials and navbar links with type `x`, `x-twitter` or `twitter` use the X glyph in both icon libraries. `twitter` still works as a key alias and is now labeled "X".

10. **Sites with `appearance.strict` now follow OS light/dark changes while the page is open.** Before, the page kept the theme it loaded with until a reload.

11. **Fixed dark mode switching back to light** when navigating client-side to a prerendered page like `/`.

## 0.38.0

1. **New `prerenderOrigin` option for `rendering: static` pages.** Absolute URLs in a prerendered page (`og:url`, the OG image label) come from the single host in the Worker `routes`. When routes list several hosts, like the apex and `www`, the build used the local preview origin and shipped `og:url` as `http://localhost:…`. Pass the public origin instead:

   ```ts
   holocron({ prerenderOrigin: 'https://example.com' })
   ```

   `rendering: static` is now documented in the [page frontmatter reference](https://holocron.so/docs/create/pages) and the [Cloudflare guide](https://holocron.so/docs/deploy/cloudflare#prerendered-pages).

## 0.37.2

1. **Smaller pages, faster renders.** The sidebar no longer renders the hidden heading lists of every other page; only the current page and pages matching a search show their headings. On holocron.so this removes about 225 KB of HTML per page (about 37%). The sidebar search index is now built on the first search query, not on every server render, hydration and client navigation. Before, that was about 30% of server CPU per page on a large docs site.

2. **Ask AI no longer sits above the API playground.** Pages whose right aside holds `RequestExample` or `ResponseExample` (OpenAPI endpoint pages, MCP tool pages, or authored pages using them) show the floating Ask AI pill instead, so the request and response examples keep the full aside. Overview pages in OpenAPI and MCP tabs still show the Ask AI widget at the top of the right aside.

3. **Cleaner footer on API reference pages.** OpenAPI and MCP tabs no longer show the footer logo, socials and link columns. The bottom row with the theme select and prev/next links stays.

4. **Generated OpenAPI, MCP and changelog pages are valid MDX for any spec text.** Text like `{"lease":"studio:42"}`, `<id>` or a stray ``` in a description or example can no longer break a page.

   - Endpoint, MCP tool and MCP resource descriptions are now escaped Markdown inside the page, not a JSON prop. They show up in the page's `.md` export.
   - Code fences in request and response examples are longer than any backtick run inside them.
   - Raw HTML blocks in spec Markdown stay separate paragraphs instead of joining the text around them.
   - OpenAPI `x-holocron.content` (and `x-mint.content`) is now page content placed before the endpoint, not a child of it.

5. **`<Markdown>` never returns a 500.** When its text is not valid MDX (for example `{"lease":"studio:42"}`), it logs a warning and shows the raw text.

6. **`vite build` no longer hangs after prerender** when `wrangler.jsonc` has remote bindings (for example `ai`). Holocron now uses spiceflow `1.26.0-rsc.22`.

## 0.37.1

1. **React 19.3 and Vite 8.3.** Holocron now runs on spiceflow `1.26.0-rsc.21`, which needs React 19.3 and Vite 8.2 or newer. Update your docs project:

   ```bash
   pnpm add react@^19.3.0 react-dom@^19.3.0 vite@^8.3.4
   ```

   Error pages no longer leak secrets like API keys or tokens in stack traces. An open tab that navigates after a new deploy reloads to the new assets instead of crashing with `client reference not found`.

2. **Faster page renders.** The cached MDX tree is no longer deep-copied with `structuredClone` on every request; all requests share one tree. On a long page (a 63k character README) the copy was about 14% of server CPU per request.

3. **No more `dummy-non-existing-folder/` when running vitest.** Dev and test servers keep the Holocron cache in Vite's cache folder (`node_modules/.vite/holocron`). Builds still cache in `dist/`.

## 0.37.0

1. **OpenAPI pages read much more of the spec.** Big fidelity pass, with Mintlify conventions:

   - **`oneOf` / `anyOf` schemas render.** A union request or response body shows one expandable panel per option (named by its `title`, else `Option N`). A property or array item that is a union of objects gets a "Show options" panel, and its type shows the option titles (`Point | Text`, `(Point | Text)[]`). Before, a union request body rendered an empty section. This also applies to MCP field lists.
   - **Server variables** are filled with their defaults, so `{scheme}://{host}:{port}` gives a working cURL URL.
   - **Optional auth**: `security: [{}, ...]` shows an "optional" badge. cURL sends the first non-empty requirement, with `apiKey` in its real header, query param or cookie, and `-u` for basic auth. Schemes sent together are each marked required.
   - **More schema keys**: `examples`, `const`, `exclusiveMinimum` / `exclusiveMaximum` (shown as `> 0`), `readOnly` / `writeOnly`, `minItems` / `maxItems`.
   - **Enum descriptions**: `x-enumDescriptions` (map) and `x-enum-descriptions` (list) show one line per enum value.
   - **Overview page**: in a tab without authored pages, `info.description` becomes an Overview page at `<base>/overview`.
   - **Tag labels follow Mintlify**: `x-group`, then the OpenAPI 3.2 tag `summary`, then `x-displayName`, else the tag name exactly as written. Before, tags were title-cased (`users` showed as "Users"); set `x-group` to keep a custom label.
   - **Visibility**: `x-hidden: true` keeps the page out of the sidebar, `x-excluded: true` skips the page.
   - **Parameter pills**: `x-mint.pre` / `x-mint.post` show labels around the field name.
   - **Descriptions are plain Markdown**: `{lease}` and `<token>` in OpenAPI and MCP descriptions stay as text instead of vanishing or failing the build.
   - **Primitive response bodies** (`const`, `enum`, plain `type`) render instead of being hidden.

2. **OpenAPI spec served as JSON.** Each OpenAPI tab serves its spec as formatted JSON under the tab base path (`/api/openapi.json`; `openapi-<name>.json` when a tab has several specs). Endpoint pages show **Copy OpenAPI schema URL** instead of "Copy page as Markdown". The spec is also in `docs.zip` and `llms.txt`, so the AI assistant can read it. Custom `virtual:holocron-mdx` modules must now export `getStaticFiles()`.

3. **Ask AI goes where the page has room.** Pages with a right aside show the Ask AI widget at the top of it. Pages without one (`compact` mode) show the floating bottom pill. On phones the mobile bar "Ask AI" button now shows on compact pages too.

   **Breaking:** `assistant.display` is removed from `docs.json`. Delete the field if you set it.

4. **Minimal navbar, theme select in the footer.** Header links use regular `text-sm` text with more spacing, and `navbar.primary` renders as a filled rounded pill. A primary CTA no longer gets an automatic external-link icon; set `icon` if you want one. The light/dark toggle moved to the footer as a native select with **System**, **Light** and **Dark**. System follows the OS preference live. The `d` shortcut still flips light and dark.

5. **New `decorativeLines` ornaments**: `lines-with-crosses`, `lines-with-x` and `lines-with-circles`, next to `lines-with-dots`:

   ```json
   { "decorativeLines": "lines-with-crosses" }
   ```

6. **`VideoBackgroundShader` hover lens.** The fluid simulation is replaced by a lens that follows the pointer, magnifies the video, and sends rings outward. It works on bright and dark parts of the video and under content on top of the shader. The `fluid*` props are removed; use `hoverRadius` (CSS pixels, default 160, `0` disables it):

   ```mdx
   <VideoBackgroundShader src="/hero-bg.mp4" hoverRadius={200} />
   ```

7. **Long code blocks hide line numbers.** Blocks longer than 15 lines hide line numbers by default. Add `lines=true` to force them on; `lines=false` still turns them off for short blocks.

8. **Smaller default column gap**: `40px` instead of `60px`. The content column grows by the same amount. Set `layout.columnGap: 60` in `docs.json` to keep the old spacing.

9. **Callout colors follow your brand `colors.primary`.** `Note` uses the primary color, `Info` is neutral gray (like Mintlify), and `Tip`, `Check` and `Warning` shift their hue slightly toward the primary so they never clash with it. `Danger` stays red. Callout backgrounds are also more visible.

10. **Sidebar scrollbar shows only on hover**, fading in when the pointer is over the sidebar.

11. **Headings use `text-wrap: pretty`**, so a long heading no longer ends with a single orphan word.

12. **Fixed bash highlighting splitting words that start with a keyword.** `done` was colored as `do` + `ne`; keywords now only match whole words.

## 0.36.0

1. **New `FAQ` and `FAQ.Item` MDX components.** `FAQ` renders a divider-separated question list where each row expands inline. When the site assistant is enabled, a trailing ask row lets readers type their own question; the answer is generated from the docs and shown under the input. Editing the question re-arms the arrow to ask again. Ask requests are ephemeral and never touch the chat drawer session.

   ```mdx
   <FAQ askPlaceholder="Ask anything about Holocron...">
     <FAQ.Item question="What is Holocron?">
       A Vite plugin that turns MDX files and a docs.json into a docs site.
     </FAQ.Item>
   </FAQ>
   ```

   See the [FAQ docs](https://holocron.so/docs/components/faq).

2. **Every page now has exactly one H1, plus default Open Graph tags.** Docs pages that opened with `##` previously shipped with **no H1**. The generated title is now always injected as the H1 unless the page uses `<Above>` or `hideTitle`. Open Graph now always includes `og:type` (`website` on `/`, `article` elsewhere) and `og:url` (the canonical absolute page URL). Frontmatter still overrides both.

3. **Broken `docs.json` links fail the build.** Production builds already failed on broken MDX links. Footer, navbar, and anchor hrefs in `docs.json` are now validated the same way, so a footer link to a missing page fails the build instead of going live as a 404.

4. **Page titles use a hyphen separator.** `<title>` is now `Page Title - Site Name` instead of `Page Title — Site Name`. The hyphen is narrower, so less of the title gets truncated in Google results. The 404 page title uses the same separator.

5. **Frosted floating Ask AI pill, desktop and tablet only.** The band under the floating pill now uses a masked `backdrop-filter: blur()` instead of a `--background` color gradient, so images, colored blocks and dark code no longer get a tint at the bottom of the viewport. The floating pill and its frost now render only at `lg` and up; phones no longer show the floating pill at all. The pill clearance is now **60px** of padding under the footer instead of empty space on the page.

6. **AI chat drawer is full screen on mobile.** On phones the open chat is edge to edge with no inset gap. The pill width is capped to the viewport instead of `100vw`, so it no longer overflows when focused. Desktop keeps the rounded side panel.

7. **Quieter AI chat tool calls.** Tool rows use a `└` tree glyph, smaller muted monospace, and tighter spacing between consecutive calls, so they sit behind the answer instead of competing with it.

8. **Right aside stays on MCP and OpenAPI tabs in compact layout.** Compact still applies to authored docs pages. Every page in an MCP or OpenAPI tab, including authored overview pages, uses the default three-column frame so request examples and the aside stay visible. Short MCP and API pages keep the left nav pinned.

9. **`VideoBackgroundShader` opacity fixes.** `canvasClassName` opacity classes now apply after the canvas fades in; before, an inline `opacity: 1` overrode them. The `dotAlphaMultiplier` prop (0-1, default 1) is now documented for washing the dots out without fading the whole canvas:

   ```mdx
   <VideoBackgroundShader
     src="/hero-bg.mp4"
     canvasClassName="dark:opacity-60 opacity-40"
     dotAlphaMultiplier={0.4}
   />
   ```

10. **Holocron logo is an inline SVG.** The wordmark in AI chat, login, and the dashboard now inherits `currentColor`, so it follows light and dark text.

11. **Removed the DialKit config panel.** The live docs.json tweak pane on dev and preview subdomains is gone, and `dialkit` is no longer in the client bundle. The dashboard live preview still works through `?configOverride=` and the `config-override` postMessage listener.

12. **Fixed dotted MDX components.** `<Tree.Folder>`, `<Tree.File>`, `<Color.Row>` and `<Color.Item>` no longer render as "Unsupported jsx component".

13. **Code-block bleed keeps a gap to the right sidebar.** With a tight `layout.columnGap`, fenced code no longer sits flush against the Ask AI widget. Bleed now leaves a 16px gap to the adjacent column. The default 60px gap is unchanged.

14. **Sidebar search highlight only shows while the input is focused.** The arrow-key active-row highlight no longer stays painted after the search input loses focus.


## 0.35.2

1. **Keep sidebar search compact.** Parent pages of heading hits stay visible. Sibling pages and sibling headings hide. **Search with AI chat** sits at the top of the filtered tree.

   Heading hits on a group root page now appear under that group row. Matched words longer than 3 characters are highlighted with the same primary wash used for text selection. Highlighting splits on punctuation, folds diacritics, and maps indexes back onto the original label.

2. **Fade page content under the floating Ask AI pill.** When `assistant.display` is `floating`, the bottom of the viewport now dissolves into the page background so body text does not sit under the pill. The fade hides while the chat drawer is open.

3. **Keep left-sidebar TOC headings tight.** Page and group rows still use `--sidebar-row-padding-y` for the hover pill. Heading links under the active page override that to `padding-block: 0`, so TOC sections match the denser spacing from before the padding restore.

## 0.35.1

1. **Remove `<Aside wide>`** — the right rail stays a **fixed** width. Extra viewport space is gap, not a growing aside.

   API pages already match Mintlify. Wrap `RequestExample` and `ResponseExample` in `<Aside full>`. That bumps the rail to **460px**:

   ```mdx
   <Aside full>
   <RequestExample>
   curl example
   </RequestExample>
   </Aside>
   ```

   Use `width` for any other size:

   ```mdx
   <Aside full width={560}>
   <Note>
   This rail is 560px.
   </Note>
   </Aside>
   ```

   `RequestExample` and `ResponseExample` already use 460px. You only need `width` when you want a different size.

## 0.35.0

1. **`<Aside wide>`** — the right rail can take leftover viewport space, like API reference pages. The middle content column stays capped at **720px**. Extra width goes to the aside instead of becoming gap:

   ```mdx
   <Aside wide>
   <Note>
   This rail grows into leftover space on the right.
   </Note>
   </Aside>
   ```

   Use `width` for a fixed pixel size, or combine it with `wide` as the minimum:

   ```mdx
   <Aside wide width={480}>
   <Panel>
     Large examples, diagrams, or embeds.
   </Panel>
   </Aside>
   ```

   `RequestExample` and `ResponseExample` already bump the rail to **460px**. `wide` still works with them: 460px is the minimum, then the rail grows. Combine `wide` with `full` to keep that rail sticky while you scroll.

2. **Local SVG file icons** — root-absolute paths like `/icons/vercel.svg` and relative paths like `./icons/vercel.svg` now render as the same sized `currentColor` SVG as Lucide icons, instead of a plain `<img>`. Holocron looks in `public/`, then the project root. A missing file fails the production build. Remote `https://` icons still render as images:

   ```mdx
   ---
   title: Vercel deployments
   icon: /icons/vercel.svg
   ---
   ```

   ```json
   {
     "group": "Integrations",
     "icon": "/icons/slack.svg",
     "pages": ["integrations/slack"]
   }
   ```

   The SVG should use **`currentColor`** for `fill` and `stroke`. A `../` path is rejected and fails the production build.

3. **Keep the docs page usable while AI chat is open.** The chat drawer no longer locks page scroll, no longer covers the site with a click-catcher, and no longer closes when you click a page link. Close it with the × button. You can keep reading, scrolling, and navigating while the conversation stays on screen.

4. **Keep one H1 on landing pages.** Pages with `<Above>` no longer get an extra injected title heading. Extra H1s after the first are demoted to H2, so a hero heading stays the main title and body sections stay H2.

   Holocron also warns when frontmatter YAML looks nested because of an unquoted `:`, or when a parsed key contains a space and `:`. Quote those strings.

5. **Keep Ask AI sticky on pages whose only asides sit in the intro.** If later headings have no asides of their own, Holocron now injects a page-spanning `<Aside full>` and collects those intro callouts into it. Ask AI no longer unsticks after the first section.

   Also restore vertical padding on left-sidebar TOC heading rows. A later commit zeroed `paddingBlock` on those links, which made section items look cramped.

## 0.34.0

1. **Built-in `/github` shortcut** — if the site config links to GitHub from the navbar, navigation, logo, or footer, Holocron adds a temporary redirect from `/github` to that URL:

   ```text
   /github → https://github.com/owner/repository
   ```

   An authored `github.mdx` page or an explicit redirect whose source matches `/github` takes priority.

2. **`assistant.supportEmail` in `docs.json`** — the AI chat can send people to a human when the docs are not enough:

   ```json
   {
     "assistant": {
       "supportEmail": "support@example.com"
     }
   }
   ```

   When this is set, the assistant answers from the docs first. It only shares that address if the user wants to talk to a human, or if the docs cannot answer the question. It does not invent other support channels.

3. **Clickable folder pages** — a navigation group with `root` is now a real page, not only a label:

   ```json
   {
     "group": "Guides",
     "root": "guides/index",
     "pages": ["guides/setup", "guides/deploy"]
   }
   ```

   The folder label opens the root page. A separate chevron expands and collapses its children. Root pages participate in search, previous/next navigation, sitemap and LLM output, internal-link validation, version ownership, and hidden-page filtering. Version matching also includes `group.root` hrefs, so nested docs in `navigation.versions` stay on the right language.

4. **Compact layout defaults Ask AI to the floating pill** — `layout.mode: "compact"` in `docs.json` no longer needs `assistant.display`. Compact removes the right aside, so Holocron shows the bottom-center pill unless you set `"display": "sidebar"` to opt out. The pill no longer leaves its background behind after the chat panel opens.

5. **Compact sidebar is 12px** — compact mode sets `--sidebar-font-size` to 12px at every breakpoint. Default pages stay at 13px (14px at `xl`). Override the token on `:root` to change the size globally.

6. **Ask AI stays at the top of the right sidebar** on pages with no asides, and on pages with a single `<Aside full>`. The widget uses a page-spanning `<Aside full>` in those cases, so it stays aligned with the top of the page instead of unsticking with the first heading. Pages with other per-section asides are unchanged.

7. **Untitled code fences have no header** — Holocron no longer uses the fence language as a title. Pass an explicit title when you want a label:

   ````md
   ```ts filename.ts
   export const n = 1
   ```
   ````

8. **Richer bash highlighting** — bash blocks color the command at the start of each statement, plus npm-style packages like `@scope/cli`. Docs commands such as `npx`, `wrangler`, and `pi` now highlight as commands. Arguments that share a Unix name, such as `file`, stay arguments:

   ```bash
   npx @subrouter/cli login anthropic
   cat file | wrangler deploy
   ```

9. **Expandable panels use the page background** instead of the elevated card surface. OpenAPI schema and response expandables match the surrounding page.

10. **Chat tool calls show only the summary label.** Completed tools no longer expand with a Show more button or dump raw tool output. The description line stays. Errors still render.

11. **`Prev Page` and `Next Page`** footer labels are capitalized consistently.

12. **Duplicate heading titles get unique HTML ids.** Two headings named Accounts used to both render as `id="accounts"`. Heading ids now use GithubSlugger suffixes, same as the TOC, so the sidebar highlights the section you are in.

13. **Left sidebar active heading tracks the sticky header line** (`scroll-margin-top`) instead of a fixed 50px offset. Hash links park a heading on that line, so the previous heading no longer stays active while you scroll.

## 0.33.1

1. **Compact layout never opens a right aside** — `layout.mode: "compact"` used to promote the page back to the full three-column layout when it saw an `<Aside>`. That re-injected the sidebar Ask AI widget.

   Compact now always wins. Authored asides and API examples render in the main column. The sidebar Ask AI widget stays hidden.

## 0.33.0

1. **Compact page mode** — keep the left navigation, drop the optional right aside, and narrow the page frame without changing the reading column width.

   Set it for the full site in `docs.json`:

   ```json
   {
     "layout": {
       "mode": "compact"
     },
     "assistant": {
       "display": "floating"
     }
   }
   ```

   Or set `mode: "compact"` in page frontmatter. Pages with authored asides, table-of-contents panels, or generated API examples keep their required right rail. Compact hides the default sidebar assistant, so pair it with `assistant.display: "floating"` if you still want Ask AI.

2. **Floating Ask AI pill** — `assistant.display` in `docs.json` can use the same bottom-center chat pill as the embeddable ChatWidget:

   ```json
   {
     "assistant": {
       "display": "floating"
     }
   }
   ```

   `sidebar` (default) keeps the Ask AI widget in the right aside. `floating` hides that widget and the mobile Ask AI button, and shows the bottom-center textarea pill that morphs into the chat drawer.

3. **Locale-aware version navigation** with `navigation.versions[].lang`:

   ```json
   {
     "navigation": {
       "versions": [
         { "version": "English", "lang": "en", "pages": ["en/index"] },
         { "version": "Nederlands", "lang": "nl", "pages": ["nl/index"] }
       ]
     }
   }
   ```

   Holocron sets the document `lang` from the version that owns the current page. The tab bar, sidebar, search, and previous/next navigation use only that version's tree.

4. **`prompt` frontmatter for Holocron Maintain** — pages can record the source files, folders, and URLs used to generate them:

   ```yaml
   ---
   $schema: https://holocron.so/frontmatter.json
   prompt: |
     Write the authentication guide from @/src/auth/.
     Use @https://github.com/example/project/releases for recent behavior.
   ---
   ```

   `holocron maintain` in `@holocron.so/cli` reruns those prompts when the referenced sources change.

5. **`pageCache` plugin option** — set `pageCache: false` to skip reuse of processed navigation and MDX during Holocron development. Image metadata still caches. The default remains `true` for published sites:

   ```ts
   import { holocron } from '@holocron.so/vite/vite'

   export default defineConfig({
     plugins: [holocron({ pageCache: false })],
   })
   ```

6. **Report every invalid MDX page** through a typed `HolocronDataGenerationError` instead of stopping at the first parser failure.

   Multi-tenant deploy pipelines can import the narrow data API and inspect every page failure without parsing error messages:

   ```ts
   import {
     generateHolocronData,
     isHolocronDataGenerationError,
   } from '@holocron.so/vite/data'

   try {
     await generateHolocronData({ config, slugs, getMdxSource })
   } catch (error) {
     if (!isHolocronDataGenerationError(error)) throw error

     for (const { slug, error: parseError } of error.pageErrors) {
       console.error(slug, parseError.line, parseError.reason)
     }
   }
   ```

   Each page is parsed once. Each parse error includes a stable code, source location, reason, code frame, and raw MDX source.

7. **Previous/next links move to the footer** — they now sit next to **Powered by Holocron**, with compact **Prev page** / **Next page** labels, chevrons, and tooltips for the target title. The sidebar copy action reads **Copy page as Markdown**. The Ask AI widget stays the full 230px aside width. Short pages pin the footer to the bottom of the viewport instead of leaving a gap below it.

8. **Markdown tables bleed into the right content gap** the same way fenced code blocks do, so wide tables use the space before the sidebar before they start scrolling.

9. **Code block titles match the code font size** — filename and language labels above fenced blocks now use `--type-code-size`.

10. **Softer scrollbar thumbs** in the page and chat widget. Hover no longer jumps to a bright opaque thumb.

11. **Sidebar page icons align with the first line** of wrapped labels instead of centering against the full multi-line label. Table of contents labels stay at full opacity instead of muting outside the active section.

12. **Fix markdown images, nested links, and callout icons** — images keep author `width`, `height`, and `style` separate from placeholder dimensions, and responsive height follows the constrained frame so `object-fit: contain` does not leave blank bands. Card, Tile, and linked Badge content can contain valid interactive links without nested anchors. Unknown-language code blocks keep their controls, and custom callout icons fall back cleanly.

13. **Fix page titles, encoded routes, and sitemaps** for large migrated sites. One frontmatter H1 is generated when MDX starts with a callout or has no body heading; it is skipped when the body already starts with a heading. Percent-encoded apostrophes and parentheses resolve through one canonical route. Sitemap entries come from the same valid page manifest as HTML and `.md` routes. Missing root-relative icon files are validated, and development recovers loader data after RSC program reloads instead of returning a transient 500.

## 0.32.0

1. **Customize generated OpenAPI pages with `x-holocron`** — override page metadata, insert compatible Markdown and MDX content, or choose the endpoint URL directly on an OpenAPI operation:

   ```yaml
   paths:
     /users:
       post:
         x-holocron:
           metadata:
             title: Create a new user
             sidebarTitle: Create user
             description: Add a user to the current organization.
           content: |
             <Badge color="blue">1 Credit</Badge>

             <Note>
             User email addresses must be unique.
             </Note>
           href: /api-reference/users/create
   ```

   `metadata` supports `title`, `sidebarTitle`, and `description`. `content` renders before the generated endpoint header, description, authorization, parameters, and request fields. `href` replaces the generated slug and bypasses the OpenAPI tab's `base` prefix. It must be a non-root, root-relative internal path without a query string, hash, backslash, double slash, or `.` / `..` segment.

   The same page override subset works through Mintlify's `x-mint` extension. `x-holocron` wins field by field when both extensions define a value. Existing `x-mint` specifications can also place `title`, `sidebarTitle`, and `description` directly inside the extension; nested `metadata` values take priority.

2. **Fix Ask AI and right-sidebar layout** — the page-level AI widget now behaves like a regular first-section aside. It scrolls and unsticks with that section, while later authored asides stay attached to their own headings. Explicit `<Aside full>` blocks keep their multi-section behavior, including when the first full aside owns the AI widget. Like any per-section aside, the widget can make a short first section taller.

   Tall regular and full asides now scroll within the available viewport instead of clipping or shrinking their children. Ask AI also stays still during client navigation between layouts such as OpenAPI and changelog pages, while the intended open and close morph into the chat drawer remains enabled.

3. **Style tables in generated OpenAPI and MCP descriptions** — GitHub Flavored Markdown tables now use the same editorial components as documentation pages and AI chat, including styled headers, row separators, cell padding, and horizontal scrolling on narrow screens.

4. **Make code samples denser** — fenced code now renders at about 12px with the default 14px body size. Copyable API request and response panels also use 10px left padding, giving long examples more usable horizontal space while regular MDX tabs keep their existing padding.

## 0.31.1

1. **Scale the sidebar with `--sidebar-font-size`** — sidebar type, icons, padding, and row spacing now use `em` relative to `--sidebar-font-size` (13px default, 14px at `xl`). Override on `:root` to change globally. The sidebar no longer scrolls when the active row is already in view.

   ```css
   :root {
     --sidebar-font-size: 13px;
   }
   ```

   New spacing variables that scale with the font size: `--sidebar-icon-size`, `--sidebar-leading-gap`. `--sidebar-indent` is now derived from these two automatically.

2. **Improved code fence highlighting** — Prism grammars now register on first highlight instead of at module load, so Cloudflare Worker isolates skip that cost on routes that never highlight code. MDX fences color YAML frontmatter, JSX tags, and ESM `import`/`export`. Markdown fences highlight nested fences (e.g. ` ```ts ` inside ` ```md `). HTML `<style>`/`<script>`, HTTP JSON bodies, and CSS/JS extra tokens stay colored.

3. **Cache the request-time MDX parse** — repeat page views reuse the parsed tree. Cloudflare Workers with a custom domain keep the tree in the Cache API across isolate restarts.

4. **AI chat polish** — the Ask AI widget morphs smoothly on open/close (440ms open, 340ms close). Reasoning tokens are hidden; only the final answer is rendered. The input clears immediately after sending. The widget uses opaque backgrounds so page content does not show through.

5. **OpenAPI endpoint pages** — the first response and nested properties open by default. Long endpoint paths are truncated so the HTTP method badge stays visible.

6. **Color diagram connectors** — Unicode arrows (`►` `◄` `▼` `▲`) and ASCII connectors (`^` `+` `/` `\`) in ` ```diagram ` fences now use the structural connector color.

7. **Thin Lucide icon strokes from 3 to 2.5** — 12px sidebar and tab icons stay sharp instead of looking filled in.

## 0.30.0

1. **Highlight fenced code on the server** — token colors are in the first HTML response and stay after in-site navigation. MDX fences no longer wait on a client `useEffect` + Prism load.

   The highlighter loads a docs-focused refractor set, not all 297 Prism grammars. That keeps the RSC worker much smaller. Common product-docs languages still highlight: `ts`, `js`, `python`, `go`, `rust`, `bash`, `json`, `yaml`, `php`, `docker`, `scss`, `dart`, `elixir`, `scala`, `lua`, `nix`, `solidity`, `mermaid`, and the rest of the keep list.

   These languages now render as **plain text**:

   - editors and templates: `vim`, `textile`, `pug`, `haml`, `stylus`, `twig`, `ejs`, `erb`, `rest`
   - functional and academic: `lisp`, `scheme`, `racket`, `haskell`, `ocaml`, `elm`, `purescript`, `reason`, `prolog`, `clojure`, `julia`, `matlab`
   - systems and hardware: `llvm`, `nasm`, `armasm`, `wgsl`, `verilog`, `vhdl`, `wren`, `nim`, `odin`, `v`, `pascal`
   - other long-tail: `applescript`, `arduino`, `awk`, `basic`, `bnf`, `coffeescript`, `dot`, `ebnf`, `erlang`, `fsharp`, `javadoc`, `jsonp`, `perl`, `promql`, `puppet`, `rego`, `rescript`, `tcl`, `uri`, `vbnet`

   Unknown languages already rendered as plain text. That behavior is unchanged.

   The code theme now covers every official Prism standard token (https://prismjs.com/tokens) plus the language-specific aliases used in Holocron docs. YAML keys, Dockerfile instructions, CSS selectors, bash variables, JS property access, and diff insert/delete no longer inherit the default text color.

   The `@holocron.so/vite/prism` export is removed.

2. **New `tailwindSources` plugin option** — extra directories, files, or globs appended as Tailwind `@source` directives next to the pagesDir source. Use this when MDX content is generated outside the project at deploy time (e.g. multi-tenant shells that swap `holocron-data.js` per site), pointing at the code that emits the classNames so those utilities are compiled into the shell CSS.

   ```ts
   holocron({
       pagesDir: './src',
       tailwindSources: ['../converters/src/**/*.ts'],
   })
   ```

   Paths resolve relative to the vite root. The static prefix of each path is validated at build time so a wrong path fails loudly instead of silently missing classes.

3. **Allow a URL or root-absolute path in page frontmatter `icon`** — runtime provider pages can now set `icon: https://cdn.example.com/rocket.svg` (or `/icons/rocket.svg`) and the sidebar renders it as an image. Library names, prefixed names, and emoji still work. This lets request-time pages show icons without adding them to the build-time icon atlas.

   ```mdx
   ---
   title: Hello World
   icon: https://cdn.example.com/rocket.svg
   ---
   ```

4. **Normalize nested sidebar folders so they match page rows** — collapsible nested groups used to render at `--type-nav-group-size` (12px) with a tighter gap under the label, which made folders read as a smaller, separate tier from the pages around them. A nested group row is now visually a page row: same inherited font size, same medium weight, same `gap-1.5` leading slot (the chevron sits where a page's icon sits), and the same vertical rhythm between every row.

   `--sidebar-indent` now defaults to `18px` instead of `12px` so one nesting step equals the width of that leading slot. Nested pages line up exactly under their group's label while the chevron stays in the gutter, giving the sidebar a proper file-tree alignment with or without page icons. Override the token to get a tighter tree.

   Sidebar row highlights are no longer clipped. Hover, active and focus states used to be painted *outside* the row with a `box-shadow` spread, but the sidebar `<nav>` is `overflow-y-auto`, which per spec also clips horizontally, so the left rounded corners were sliced flat against the clip edge. Rows now carry real horizontal padding (`--sidebar-row-padding-x`, cancelled by an equal negative margin so the text column is unchanged) and the highlight is the row's own background, which can never be clipped. The browser focus ring is pulled inside with a negative `outline-offset` for the same reason.

   `--sidebar-link-radius` now defaults to `6px` instead of `0px`, so hover and active states read as a rounded pill. Set it back to `0px` for square rows.

5. **Give sidebar nav rows more padding inside the hover and active pill** — the highlight used to hug the label with no vertical padding and only `6px` on the sides. Rows now use `--sidebar-row-padding-y` (`4px`) and a slightly wider `--sidebar-row-padding-x` (`8px`). `--sidebar-row-gap` drops from `10px` to `4px` so the space between items stays about the same.

   Override the tokens if you want a tighter or roomier tree:

   ```css
   :root {
     --sidebar-row-padding-x: 8px;
     --sidebar-row-padding-y: 4px;
     --sidebar-row-gap: 4px;
   }
   ```

6. **Scroll the left sidebar to the current page on load and on client navigation** — deep links into a long nav used to leave the tree at the top, so the active row sat off-screen. The current page now gets `aria-current="page"`. Chrome and Edge use `scroll-initial-target` for the first paint. Other browsers and client-side navigations call `scrollIntoView({ block: 'nearest' })` from a stable ref. Ancestor groups of the current page still open so the row exists in the layout before that scroll runs.

7. **Replace the temporary AI model warning on free sites with a Holocron promotion** — the callout shows the Holocron wordmark, the product headline, a link to holocron.so, and a note for site owners that a Pro subscription removes it.

8. **Keep the sidebar AI textarea as a normal input when a past chat exists** — the heading switches to **Open existing chat** with a message-circle icon; focusing the textarea no longer opens the drawer.

9. **Keep used icon SVGs in the build cache** instead of shipping every Lucide and Font Awesome glyph in the worker.

   The request loader used to import the full Iconify packs (~2 MB of SVG JSON) so it could look up `lucide:rocket` and similar names. The worker now reads a small atlas of the icons the site actually uses, stored in `dist/holocron-mdx.json` next to the other sync caches. Later builds and dev reloads reuse those bodies and only load Iconify when a new icon name appears.

   Icons in the navbar, sidebar, and MDX still render the same way. No `docs.json` change is required.

10. **Fix AI chat answers that never arrived** — assistant text is buffered and rendered as one markdown block, so a stream that ended without a `text-end` chunk (provider hiccup, dropped connection) silently discarded the whole answer and left an empty bubble. The buffer is now always flushed when the stream ends.

    Also fixed in the same path:

    - Provider failures are shown instead of swallowed. The AI SDK reports them as `error` chunks rather than throwing, and those chunks were ignored.
    - Error notices are no longer hidden behind the "Temporary AI model" advisory, which used to suppress every later notice in the conversation. Notices now carry a `display` policy: standing advisories show once, per-turn outcomes (rate limits, credit limits, errors) show every time.
    - Reasoning output is kept and rendered as a collapsed "thinking" preview, so a turn whose answer lands in reasoning is still visible.
    - Scratchpad tags some models emit (`<think>`, `<thinking>`, …) are rendered as nothing instead of taking the surrounding answer down with them.
    - A turn that produces nothing renderable now says so instead of showing an empty message, and exhausting the client-tool round limit reports a clear error instead of stopping without an answer.
    - Every chat turn logs a one-line outcome (`[holocron:chat] turn …`) with text size, tool calls and timings, so lost answers are visible in worker logs.

11. **Fix dev HMR for new OpenAPI and MCP pages** — editing a spec or MCP definition now creates the new page without a dev-server restart. Refractor grammar registration is idempotent, so the RSC remount after a provider sync no longer crashes the module runner.

12. **Avoid repeating the site name in SEO titles** when a page title already starts with it. For example, a page titled `Holocron - Quickstart` now stays unchanged instead of becoming `Holocron - Quickstart — Holocron`.

13. **Escape slugs in `generateHolocronData` `import()` paths** with `JSON.stringify`.

    A page slug that contains `"` used to emit invalid JS in `holocron-data.js`:

    ```js
    import("./holocron-page-quotes-"-broken.js")
    ```

    The object key was already stringified. The import specifier is now too, so quotes, backticks, and newlines in slugs no longer crash the worker.

    ```js
    import("./holocron-page-quotes-\"-broken.js")
    ```

14. **Update the bundled Spiceflow RSC runtime** to `1.26.0-rsc.18`, including the latest Vite RSC plugin fixes.

## 0.29.0

1. **Render OpenAPI `x-codeSamples` as Request example tabs** — SDK snippets from Stainless, Speakeasy, hey-api, or hand-written samples now show up next to the generated cURL block on endpoint pages.

2. **Tab selection syncs by title across panels** — a new `sync` prop makes `<Tabs>` publish the active tab title so other synced tab groups follow along:

   ```mdx
   <Tabs sync>
     <Tab title="npm">...</Tab>
     <Tab title="pnpm">...</Tab>
   </Tabs>
   ```

   OpenAPI Request example panels enable it by default, so a language choice sticks while browsing between endpoints.

3. **New `sidebar.animate` config field** — enables expand/collapse and hover transitions on the left navigation tree:

   ```json
   {
     "sidebar": {
       "animate": true
     }
   }
   ```

   The `sidebar` object is extensible for future sidebar settings.

4. **Sidebar heading list hidden on pages with `<TableOfContentsPanel />`** — the table of contents is already visible in the right aside, so repeating it under the active page entry was redundant. Detection is automatic at build time. A new `sidebarToc` frontmatter field overrides the behavior in either direction:

   ```yaml
   ---
   title: My Page
   # false: always hide sidebar headings for this page
   # true: always show them, even with a TableOfContentsPanel present
   sidebarToc: false
   ---
   ```

   Search results still show matched headings regardless of suppression, so heading hits stay reachable.

5. **OpenAPI endpoint pages no longer render Path, Header, and Cookie Parameters sections** — path params are already visible in the endpoint path shown at the top of the page, and header/cookie params are internal plumbing better documented in the endpoint description. Only Query Parameters and Request Body keep dedicated sections.

6. **Fixed images breaking when a Vite `base` path is configured** — images resolved from `public/` (e.g. `/images/inbox.png`) and copied `/_holocron/images/<hash>` paths are now prefixed with the Vite base at render time (`Image`, `LazyVideo`, `Card img`, and frontmatter `og:image`/`twitter:image` meta tags), so a site served under `base: '/docs'` no longer 404s on images. The page cache key now also includes each image's resolution state (resolved file path, whether it needs copying, and content hash), so moving an image between the project root and `public/` — or replacing its pixels in place — invalidates the cache instead of serving stale paths until `dist/` is deleted.

7. **Fixed Cloudflare Workers deploys 404ing every asset when `base` is set** — a site built with `base: '/docs'` emits HTML referencing `/docs/assets/app.js`, but Cloudflare's Asset Worker resolves requests against the uploaded directory tree and deliberately does not strip the base ([cloudflare/workers-sdk#11857](https://github.com/cloudflare/workers-sdk/issues/11857)), so it only had `assets/app.js`. Every script, stylesheet, font, and image failed and the deployed site rendered unstyled. The client build output is now nested under a folder named after the base whenever the Cloudflare plugin is in use, which is the layout Cloudflare documents for serving a subdirectory. Node deploys and `holocron deploy` are unchanged.

8. **Fixed hosted deploys breaking when `base` is set in `vite.config.ts`** — the Vite plugin now records the resolved base in `dist/.holocron/holocron-deploy.json` during deploy builds, so `holocron deploy` can detect it and forward it as the deployment `basePath`. Previously the deployment metadata had no base path, the hosting worker looked up assets at root, and every CSS/JS request 404ed.

9. **Fixed transient 500 ("There is a new version of the pre-bundle") on the first dev server requests** — the SSR optimizer discovered `motion/react` mid-request on the first page render, re-optimized, and invalidated in-flight module graphs. The dep is now pre-included in `optimizeDeps` for the SSR and client environments (along with `github-slugger` and `@radix-ui/react-dropdown-menu`), eliminating the post-startup "optimized dependencies changed. reloading" churn.

10. **Changelog release dates are formatted in UTC** — a release published at `2026-01-05T00:00:00Z` was labelled with the build machine's local calendar day, so the same GitHub release rendered as `Jan 5, 2026` in Europe and `Jan 4, 2026` in the US. The generated page (and its cache entry) now reads the same everywhere.

11. **Code blocks in the AI chat panel drop line numbers and right-edge bleed** — the chat column is much narrower than a docs page, so the number gutter ate horizontal space and the bleed pushed code past the panel padding. Docs pages are unchanged.

## 0.28.0

1. **New card, table, and blockquote theming tokens** — cards, tables, and blockquotes are now fully customizable from `global.css` via CSS variables:

   ```css
   :root {
     --card-padding: 12px;          /* default 16px */
     --card-border: none;           /* default 1px solid var(--border-subtle) */
     --card-shadow: 0 0 0 1px ...;  /* default none */
     --table-radius: 6px;           /* default 0px */
     --blockquote-font-weight: 500; /* default inherit */
   }
   ```

2. **Compact search input for all sites** — search input vertical padding reduced from 6px to 4px (~30px tall instead of ~38px). Focus state now shows a subtle ring glow using `--ring` at 25% opacity.

3. **Fixed sidebar nav scrollbar overlapping items** — the scrollable nav uses padding + negative margin so the OS scrollbar gutter sits outside the content area. Sidebar hover and active pill spread reduced from 4px to 2px for a tighter feel.

## 0.27.1

1. **Fixed broken logo and favicon on sites with a Vite `base` path** — `logo` and `favicon` paths in `docs.json` are now treated as site-root-relative (Mintlify convention) and the Vite `base` (e.g. `/docs/`) is prepended automatically at render time. Previously the raw path was emitted as-is, which 404'd whenever the built site was served from a different mount point than the hardcoded prefix. If your `docs.json` manually included the base prefix in logo/favicon paths (e.g. `"/docs/logos/logo.svg"` with `base: '/docs/'`), remove the prefix: write `"/logos/logo.svg"` instead.

## 0.27.0

1. **New sidebar theming tokens** — four new CSS variables let you restyle the sidebar and code blocks without touching internal selectors:

   ```css
   :root {
     /* Pill behind the deepest active sidebar item — the active TOC heading
        when the current page's TOC is expanded, otherwise the page link */
     --sidebar-active-background: rgba(6, 122, 34, 0.1);

     /* Hover background on sidebar links, group toggles, and TOC headings.
        Defaults to var(--accent); override to decouple sidebar hover from
        the brand accent */
     --sidebar-hover-background: rgba(0, 0, 0, 0.06);

     /* Corner radius of the sidebar search input (default var(--radius-xl)).
        Lower it for a compact rectangular input */
     --search-input-radius: 4px;

     /* Box shadow around the code block frame, alongside the existing
        --code-block-* tokens (default none) */
     --code-block-shadow: 0 0 0 1px rgba(0, 0, 0, 0.06);
   }
   ```

2. **Mintlify-compatible `wrap` code fence flag** — add the bare `wrap` flag after the language (and optional title) to soft-wrap long lines instead of horizontal scrolling, useful for prose-like content such as prompts:

   ````mdx
   ```text Example prompt wrap
   Use the Holocron skill. I have a docs site with a broken sidebar link and ...
   ```
   ````

   Wrapped blocks always hide line numbers and ignore `highlight`, since a wrapped logical line spans several visual rows and per-line decorations would misalign. The bare `lines` flag is also recognized now (equivalent to `lines=true`).

3. **Fixed chat input corner radius to be concentric with its frame** — the "Ask AI about this page" sidebar widget and the chat drawer footer now follow the concentric radius rule (outer radius minus gap), so the tinted frame ring keeps uniform thickness around the corners.

## 0.26.0

1. **Redesigned AI chat welcome screen with configurable suggestions** — the empty chat drawer now shows a sparkle illustration, a short pitch of what the assistant can do, and suggestion links styled in the primary color. Suggestions are customizable via `assistant.suggestions` in `docs.json`:

   ```jsonc
   {
     "assistant": {
       "suggestions": [
         "How do I deploy my site?",
         "What MDX components are available?",
         "Search the docs for ..."
       ]
     }
   }
   ```

   The standalone `ChatWidget` accepts the same list via a `suggestions` prop. When omitted, three defaults based on the site name are shown. A suggestion ending with `...` fills the chat input and focuses it instead of submitting, so the user can complete the query.

2. **Primary-colored chat input** — the drawer input frame and send button now use the primary color instead of gray, with a soft halo on focus.

3. **Fixed missing chat styles in the embedded widget** — drawer shadow, dropdown animation, and pill styles were silently missing in the embedded holocron path (only the standalone shadow-DOM widget loaded them). Shared chat component styles are now loaded in both paths.

## 0.25.2

1. **Disable `externalizeShared` by default** — shared dependency externalization is now opt-in. Set `externalizeShared: true` in the Holocron plugin options to re-enable it.

2. **Improve AI chat drawer close animation** — the drawer now stays in the DOM while closing (via Motion `AnimatePresence`) so it visibly morphs back into the sidebar "Ask AI" widget or the chat pill with a crossfade, instead of vanishing instantly.

## 0.25.1

1. **Fixed client hydration failure** — disabled `externalizeShared` which caused a circular import map cycle (`Detected cycle while resolving name 'default' in 'react/jsx-runtime'`). This broke all client-side interactivity on deployed sites. Will be re-enabled once spiceflow ships the fix for CJS require errors in federation shared entries.

## 0.25.0

1. **CSS variables for code blocks, blockquotes, and sidebar navigation** — customize these elements without targeting internal selectors. New variables:

   **Code blocks:**
   ```css
   :root {
     --code-block-background: var(--muted);
     --code-block-border: 1px solid var(--border-subtle);
     --code-block-radius: var(--radius-md);
     --code-block-padding-x: 8px;
     --code-block-padding-y: 12px;
   }
   ```

   **Blockquotes:**
   ```css
   :root {
     --blockquote-border-width: 2px;
     --blockquote-border-color: var(--border-subtle);
   }
   ```

   **Sidebar navigation:**
   ```css
   :root {
     --sidebar-group-margin-top: 16px;
     --sidebar-link-radius: var(--radius-sm);
     --sidebar-indent: 8px;
   }
   ```

2. **Search with AI chat** — sidebar search results now show a "Search with AI chat →" action at the bottom. Clicking it opens a new AI chat session with the current search query, so users can get deeper answers when keyword results aren't enough.

3. **Shadow DOM isolation restored for ChatWidget** — the standalone `ChatWidget` renders inside a shadow root again (host page CSS can no longer paint chat text). The pill → drawer morph now uses Motion `layoutId` instead of CSS view transitions, which Chrome ignores inside shadow roots.

   ```tsx
   import { ChatWidget } from '@holocron.so/vite/chat'

   // Unchanged public API
   <ChatWidget domain="docs.myapp.com" navigate={navigate} />
   ```

4. **Chat drawer border and layout polish** — the drawer panel and textarea now have visible borders. The Motion layout morph uses `layout="position"` to prevent text stretching during the pill → drawer transition.

5. **Live config override for dashboard preview** — Holocron sites embedded in the Notaku dashboard can receive live config overrides via query parameters, `postMessage`, or cookies. This enables real-time theme preview without rebuilding.

## 0.24.0

1. **Imageboard tab type** — render a folder of images and videos as a masonry moodboard page. Point a tab at a directory and Holocron walks it recursively, rendering every image and video in a responsive CSS-columns grid sorted newest-first by git history. Images get sharp dimensions, pixelated placeholders, and click-to-zoom. Videos get dimensions probed from container headers (no ffmpeg needed).

   ```json
   {
     "navigation": {
       "tabs": [
         {
           "tab": "Moodboard",
           "icon": "images",
           "imageboard": "./public/moodboard",
           "columns": 3
         }
       ]
     }
   }
   ```

2. **Persistent AI chat sessions** — conversations now survive page refreshes. Every conversation gets a 256-bit session id stored as a cookie (same-origin) or in localStorage (cross-origin embeds). The full message history is persisted server-side and restored automatically on the next visit. New proxy endpoints: `GET /holocron-api/chat/session` (restore) and `POST /holocron-api/chat/session/clear` (delete). Sessions expire after 30 days.

3. **Session switcher with AI-generated titles** — the chat drawer top bar now has a session select dropdown. Past conversations are listed with AI-generated titles (one-shot cheap model call on the first message). Picking a session restores it from the server snapshot. The "New chat" button rotates to a fresh session instead of deleting the old one.

4. **WebMCP `document.modelContext` integration** — custom tools defined via `defineTool()` are auto-registered on `document.modelContext`, the emerging browser standard for AI agent tool discovery. Third-party tools already registered by other code on the page are automatically discovered and available in the chat. New exports: `unregisterTool()`, `getRegisteredTools()`, `registerToolOnModelContext()`, `getNativeModelContextTools()`.

5. **Persistent highlight overlay for `browser_highlight`** — the spotlight overlay now stays visible until the user clicks the × button, clicks the highlighted element, or the element leaves the DOM. The dim is lighter (15%), an optional `message` renders as a description card, and the tool returns immediately so the model can keep responding while the highlight stays up. Brief pre-action highlights use a quick glow ring with no page dim.

6. **Fin-style textarea pill trigger** — the standalone `ChatWidget` floating bubble is replaced by a fin.ai-style textarea pill (bottom-right on desktop, bottom-center on mobile). The pill expands on focus with a width transition and morphs into the chat drawer via a view transition. The widget now renders in light DOM (not shadow DOM) so view transitions work. CSS is scoped at build time under `.holocron-chat` via PostCSS. The `trigger` prop still works for custom triggers.

7. **Human-readable tool call labels** — every tool input schema now carries a `description` field the model fills with a short action summary. The chat UI shows that description as the label, with the command/selector in a dimmer detail line. `defineTool` auto-injects the field. Also fixes a stream ordering bug where assistant text rendered below the tool call instead of above.

8. **Tool approval prompts** — tools defined with `needsApproval` (boolean or per-call function) show an Approve/Deny card before executing. Browser automation tools auto-require approval when the target element has `data-holocron-requires-approval`. Browser tools gained a `description` input field for human-readable approval messages.

9. **Fixed VideoBackgroundShader WebGL crash** — the shader component no longer crashes the entire site when WebGL is unavailable or the context is lost. Null returns from `createShader`/`createProgram` throw controlled errors, init failures are caught gracefully, and framebuffer texture type is probed for actual renderability with fallback chain (half-float → float → unsigned byte).

10. **Fixed `getServerSnapshot should be cached` warning** — `useChatWidget()` now returns a cached empty array for the server snapshot instead of a fresh `[]` per call.

## 0.23.1

1. **Fixed excess top padding when Above/Hero is present** — pages with an `above` section (hero content) no longer get 36px of dead space between the header and the hero. The `pt-(--layout-gap)` padding is now conditionally applied only when there is no above content.
2. **Sitemap.xml now uses navigation tree order** — URLs in `sitemap.xml` now follow the same order as the sidebar, `llms.txt`, and `llms-full.txt` instead of being alphabetically sorted.

## 0.23.0

1. **Custom page mode** — `mode: "custom"` in frontmatter now strips the editorial grid entirely, giving full control over the page content area. Only navbar, tab bar, banner, footer, mobile nav, and AI assistant are rendered. Useful for landing pages, pricing pages, or any page where you want to own the entire layout.

   ```yaml
   ---
   mode: "custom"
   maxWidth: 700
   ---
   ```

   The new `maxWidth` frontmatter field constrains the content container width (in pixels). The navbar still spans full width; only the content area is narrowed.

2. **HTML comment support in MDX** — `<!-- comments -->` in MDX files are now stripped before parsing so they don't cause JSX parse errors. Supports all edge cases: indented code fences, inline code spans, JSX tag attributes, expressions with `>` operator, tilde fences, and unterminated comments.

3. **Simplified AI agent redirect** — the `/<slug>.md` redirect for AI coding agents now triggers only on `Accept: text/markdown` instead of User-Agent pattern matching. This eliminates false positives for SEO crawlers (Googlebot, AhrefsBot) that were getting 302 redirected. Raw markdown URLs now include `x-robots-tag: noindex, nofollow` to prevent search engines from indexing duplicate content.

## 0.22.0

1. **Runtime provider system for custom tab content** — tabs in `docs.json` can now reference a provider file that generates navigation groups and MDX pages at request time. The provider result is cached with configurable TTL and promise coalescing prevents thundering herd on concurrent requests.

   ```json
   {
     "tab": "Blog",
     "provider": "./providers/blog.ts",
     "base": "blog"
   }
   ```

   The provider file default-exports a `CustomTabProvider` object:

   ```ts
   import type { CustomTabProvider } from '@holocron.so/vite'

   const provider: CustomTabProvider = {
     name: 'my-blog',
     static: false,
     ttlMs: 60_000,

     async generate({ tab }) {
       const articles = await fetchArticles()
       return {
         groups: [{ group: 'Posts', pages: articles.map(a => `blog/${a.slug}`) }],
         mdxContent: Object.fromEntries(
           articles.map(a => [`blog/${a.slug}`, `---\ntitle: "${a.title}"\n---\n\n${a.body}`])
         ),
       }
     },
   }

   export default provider
   ```

   Sidebar titles are extracted from MDX frontmatter so runtime pages show real article titles instead of slug-derived fallbacks. Set `static: true` on the tab to run the provider at build time instead (same pipeline as OpenAPI/changelog providers).

2. **Strict production builds** — production builds now fail when content errors are detected. MDX parse errors, unknown component names, broken internal links, broken asset references, and unresolved icon refs all cause the build to fail after every error has been logged. All errors are collected and displayed first, so you see every issue at once instead of fixing them one by one. Set `HOLOCRON_SKIP_BUILD_ERRORS=true` to bypass and deploy anyway.

3. **`/llms-full.txt` route** — every site now serves `/llms-full.txt` alongside `/llms.txt`. The full-content endpoint concatenates all documentation pages into a single markdown response in docs.json navigation order, separated by frontmatter blocks (title, url, description).

4. **`iconColor` support** — icons in page frontmatter, tabs, groups, anchors, navbar links, dropdowns, and products now accept an `iconColor` field. Named colors (`green`, `blue`, `red`, `purple`, `orange`, `yellow`, `pink`) resolve to CSS variables that adapt to dark mode. Sidebar page icons with `iconColor` are desaturated 30% by default and go to full saturation on hover/active.

5. **Site links in sitemap.xml and llms.txt** — external links from the navbar, tab bar, sidebar anchors, and footer are now included in `sitemap.xml` (as XML comments) and `llms.txt` (as a `## Links` section). AI agents and crawlers get the same external links that humans see in the UI.

6. **Redirect destination validation** — redirect destinations in `docs.json` are now validated at build time. Typos in destination paths are caught alongside broken internal links. Dynamic destinations (`:param`, `*`) and external URLs are skipped. Destinations that match a dynamic redirect source pattern (e.g. `/users/42` matching `/users/:id`) are valid.

7. **Schema validation warnings at startup** — `docs.json` is validated against the schema at build/dev startup. Unknown or invalid fields produce warnings so misconfigurations are caught early.

8. **Fix heading hash links** — headings with special characters like `+` no longer produce mismatched IDs between the DOM and navigation/TOC links. All heading ID generation now uses `github-slugger` directly.

9. **Fix footer not reaching viewport bottom** — the section grid no longer creates an extra gap on short pages that pushed the footer below the fold.

10. **Fix version selector not resolving hidden pages** — hidden pages now correctly resolve to their owning version in the version dropdown.

11. **Visual refinements** — frame background pattern opacity reduced for subtler effect, lucide icon stroke-width increased for better legibility at small sizes, footer link font size reduced from 14px to 12px.

## 0.21.0

1. **Standalone ChatWidget with shadow DOM isolation** — the AI chat component is now available as a drop-in widget via `@holocron.so/vite/chat`. It renders inside a shadow DOM host so styles don't leak in or out. Supports a `theme` prop (`'light'` | `'dark'` | `'auto'`), a zustand-based `useChatWidget()` hook for programmatic control, and works outside of holocron sites as a standalone component.

2. **GitHub star count in navbar and footer** — links pointing to GitHub repos now automatically show the star count (e.g. "3.6k stars"). Stars are fetched server-side with a 3-layer cache (in-memory 1h, Cloudflare Cache API 1h, GitHub API fallback) and streamed to the client via RSC flight so the page renders instantly without blocking.

3. **Broken asset detection at build time** — local image, video, and audio references in MDX are validated during the build. Missing files produce warnings with page source and line number. Covers markdown images, JSX `<Image>`, `<img>`, `<video>`, `<audio>`, `<source>`, `poster` attributes, and frontmatter `og:image`/`twitter:image` paths. Remote image fetches now have a 5-second timeout to prevent builds from hanging.

4. **`generateHolocronData` for multi-tenant pipelines** — new export for building holocron data programmatically outside the Vite plugin, useful for multi-tenant hosting platforms that serve many doc sites from a single deployment.

5. **Deferred virtual tab providers in dev** — OpenAPI, changelog, and MCP providers now run in the background instead of blocking dev server startup. Doc pages are available immediately; provider-generated pages appear a moment later via `rsc:update`. Build mode is unchanged.

6. **Resolve relative `og:image` and `twitter:image` URLs to absolute** — social crawlers (Twitter, Discord, Slack, LinkedIn) require absolute URLs. Relative paths like `/images/my-og.png` in frontmatter are now resolved against the request origin automatically. Frontmatter image paths also go through the image pipeline for cache-busted hashing.

7. **Footer layout improvements** — sites with 2 or fewer link columns now render them inline with the logo on the same row. Sites with 3+ columns center the logo above. Footer group titles are smaller and more refined.

8. **Tooltips on navbar and footer icons** — icon-only navbar links and footer social icons now show a tooltip on hover with the link label or platform name.

9. **Auto-unwrap `<p>` from native JSX headings in MDX** — multi-line `<h1>`, `<h2>`, etc. in MDX no longer get wrapped in an `editorial-prose` div. Both single-line and multi-line JSX headings now produce identical clean output.

10. **Fixed Safari `VideoBackgroundShader` compositing** — premultiplied shader color output before WebGL canvas compositing so low-opacity dots and ASCII glyphs fade correctly in Safari.

11. **Fixed slug collision in page chunk names** — pages with similar slugs (e.g. `api/users` vs `api--users`) no longer collide. Chunk filenames now include a short hash suffix.

12. **Fixed sidebar horizontal overflow** — nav items with badges (API method, deprecated, custom tags) now truncate the title instead of pushing the sidebar wider.

13. **Deterministic named RSC chunks** — virtual modules emit stable chunk names for better caching across builds.

## 0.20.0

1. **Auto-generate `<meta name="description">` from page body text** — pages without an explicit `description` in YAML frontmatter now get a meta description extracted from the first paragraphs of the MDX content, truncated at ~160 characters on a word boundary. Headings, code blocks, and JSX elements are skipped. Frontmatter `description` always takes precedence. No extra MDX parsing needed; reuses the mdast tree already produced during the build.

2. **Resolve relative MDX links to absolute paths at build time** — relative markdown links like `[guide](./getting-started)` are now resolved to absolute paths during the build so they work correctly regardless of the page's nesting depth. The `.md` and `.mdx` extensions are stripped automatically.

3. **Subpath hosting support** — when deploying with `--base-path /docs`, the Vite plugin reads `HOLOCRON_BASE_PATH` at build time and injects it as Vite's `base` config, so all routes and assets get the subpath prefix without touching the user's `vite.config.ts`.

4. **AI chat drawer improvements** — the sidebar AI widget now morphs into the full chat drawer using the View Transitions API with blur cross-fade. Copy/regenerate footer buttons appear on all assistant messages, and the footer visibility gap between submitting a prompt and receiving a response is fixed.

5. **Fixed `VideoBackgroundShader` crash from culled `texelSize` uniform** — on GPUs that strip inactive uniforms during shader linking, the splat program threw "Unknown uniform: texelSize". The splat program is now excluded from the `texelSize` setup loop since its fragment shader never uses it.

6. **Fixed inlined MDX imports with overlapping export/import paths** — when an imported `.mdx` partial contained both an exported string constant and an import with the same relative path, only the actual import source is rewritten now; nearby exported constants keep their original value.

7. **Fixed base path link collision** — replaced spiceflow's built-in `Link` with the holocron wrapper in components that were still using it, preventing broken links when the Vite `base` path collides with a page slug prefix.

## 0.19.0

1. **MCP documentation tabs** — auto-generate documentation pages from MCP (Model Context Protocol) definitions. Point a tab at a local JSON file or a remote Streamable HTTP MCP server:

   ```jsonc
   {
     "tab": "MCP",
     "mcp": "mcp-tools.json",
     "base": "mcp"
   }
   ```

   Each tool becomes a page with its input schema rendered as a parameter field list and a sampled JSON-RPC request example in the sidebar. Resources get their own pages with URI and MIME type. Supports selective mode with `"..."` rest expansion to interleave custom MDX pages with auto-generated ones, same as OpenAPI tabs.

2. **Changelog `initialContent` field** — prepend custom MDX content above auto-generated release entries in changelog tabs:

   ```jsonc
   {
     "tab": "Changelog",
     "changelog": "https://github.com/owner/repo",
     "initialContent": "changelog/intro"
   }
   ```

   The referenced file goes through the same URL rewriting pipeline as inline `.md` imports, so relative image paths and links resolve correctly.

3. **OpenAPI multi-status response examples** — the Response panel now shows examples for every response status, not just the first 2xx. When multiple statuses have examples, tab titles are prefixed with the status code for clarity. Closes #98

4. **OpenAPI spec HMR** — editing a local `.yaml` or `.json` OpenAPI spec now triggers an automatic re-sync so generated API reference pages update without restarting the dev server.

5. **VideoBackgroundShader MDX component** — a WebGL-powered dotted video background available directly in MDX as `<VideoBackgroundShader>`. Supports `dotStyle="ascii"` for an ASCII character atlas effect, configurable dot size, color, and fade gradients. Includes proper resource cleanup and async guard for mask image loading.

6. **Same-origin absolute URLs treated as internal links** — absolute URLs pointing to the same site are now handled as internal navigations with client-side routing instead of triggering full page reloads.

7. **Stripped HTTP method from OpenAPI sidebar labels** — the sidebar already shows a colored method badge (GET, POST, etc.), so the text label now omits the method to avoid redundancy. Operations with a `summary` or `operationId` are unchanged.

8. **Fixed nested list spacing** — added gap spacing inside `<Li>` so nested lists are properly spaced.

9. **Fixed duplicate title in code blocks inside Tabs** — code blocks nested inside `<Tabs>` no longer show the panel title twice.

10. **Fixed HMR race condition** — concurrent `syncNavigation` calls during rapid file saves are now serialized, preventing interleaved state corruption.

11. **Fixed AI widget aside overlap** — the synthetic AI chat widget aside now only uses `full` mode when the page has no other asides, preventing layout collisions.

12. **Fixed query string and hash preservation on redirects** — root and markdown-index redirects now carry through query parameters and hash fragments.

13. **Fixed sidebar layout shift** — removed font weight change on active sidebar items that caused text to shift.

14. **Fixed AI chat drawer close behavior** — the chat drawer now closes on any link click, not just pathname changes.

## 0.18.2

1. **Fixed false broken link warnings for imported files outside pagesDir** — when a markdown file outside `pagesDir` (e.g., a repo-root `README.md`) is imported into a page and contains relative links back to pages, those links are now correctly resolved to absolute slug paths instead of raw filesystem-relative paths. Previously all relative links in such imported files showed as broken even when the target page existed.

   For example, a `README.md` at the repo root imported via `import Readme from '../../README.md'` that contains `[OpenAPI](./website/src/openapi.md)` now resolves to `/openapi` instead of the unresolvable `../../website/src/openapi`. Hash fragments and query strings are preserved through the conversion.

## 0.18.1

1. **Restored `motion` as optional dependency** — `motion` was accidentally removed in 0.18.0. Added it back as an optional dependency so user projects that import it don't break.

## 0.18.0

1. **Build summary with actionable tips** — after all individual warnings are logged, the build now prints a final summary at the end:

   ```
   ▲ holocron found 3 invalid internal links across 2 pages. Fix them or add paths to knownPaths in docs.json.
   ▲ holocron 2 pages with MDX errors. Fix the syntax issues in the pages listed above.
   ```

   The broken links summary includes a link to the docs page explaining `knownPaths`.

2. **`HOLOCRON_TOKEN` accepted as env var alias for `HOLOCRON_KEY`** — the Vite plugin, deploy command, and AI chat auth now check both `HOLOCRON_TOKEN` and `HOLOCRON_KEY` (first defined wins). Useful when your CI already has a `HOLOCRON_TOKEN` secret.

3. **Fixed OpenAPI renderer CJS crash in dev** — `render-openapi.tsx` was incorrectly marked `'use client'`, pulling `safe-mdx` and its transitive chain (`remark-frontmatter` -> `micromark-extension-frontmatter` -> `fault` -> `format`) into the client bundle. The `format` package (CJS-only, last updated 2013) caused:

   ```
   The requested module "format/format.js" does not provide an export named "default"
   ```

   The fix removes the `'use client'` directive so the OpenAPI renderer stays server-side.

4. **Trimmed Prism syntax highlighting bundle (891 KB -> 471 KB)** — removed ~170 obscure languages (Agda, ABAP, Bro, GAP, etc.), keeping ~130 popular ones. If you need a removed language, open an issue.

5. **Deduplicated acorn in RSC bundle (180 KB saved)** — acorn ships both CJS and ESM entries. Some transitive deps use `require("acorn")` while others use ESM imports, causing both copies to end up in the bundle. A resolve alias now forces all acorn imports to the ESM entry. RSC bundle: 3,998 KB -> 3,818 KB.

6. **Removed dead dependencies** — dropped `@fastify/deepmerge`, `image-size`, and `motion` from the package. These were unused leftovers that added install weight.

## 0.17.1

1. **Fixed OpenAPI double-framed code panels** — when an operation defined multiple named request body or response examples, `RequestExample` and `ResponseExample` wrapped them in a `CodeGroup` inside a `CodeCard`, producing a double frame. Now they render as a single tabbed panel with each example as a named tab.

2. **Fixed app entry CSS crash without the Vite plugin** — importing `@holocron.so/vite/app` outside the holocron Vite plugin (e.g. inside a `@cloudflare/vitest-pool-workers` test) crashed with `Cannot find module './styles/globals.css'`. The import now resolves from the package `src/` directory which is stable from both `src/` and `dist/`.

3. **Hidden tab scrollbars and press feedback** — the horizontal tab scroll container no longer shows a scrollbar on overflow, and tab buttons no longer flash a press/active highlight.

## 0.17.0

1. **Changelog tab generated from GitHub releases** — add a tab with a `changelog` URL and Holocron fetches the repository's published releases at build time, rendering one page with a Mintlify-compatible `<Update>` entry per release (newest first, drafts skipped):

   ```jsonc
   {
     "tab": "Changelog",
     "changelog": "https://github.com/owner/repo"
   }
   ```

   The generated page uses `mode: center` (left nav hidden) with a right-side notice explaining it's generated from GitHub releases. Release notes are Markdown and are safely escaped so a release body can never break the page. Set a `GITHUB_TOKEN` / `GH_TOKEN` to avoid rate limits; the token is only ever sent to `api.github.com`. Transient GitHub outages render a warning page instead of failing the build.

2. **Page mode frontmatter (`mode: center`)** — hide the left navigation sidebar on a per-page basis, matching Mintlify's `mode` layout control:

   ```mdx
   ---
   title: Landing
   mode: center
   ---
   ```

   Holocron collapses Mintlify's five mode values into two real layouts: `default` / `wide` / `frame` keep the left nav; `center` / `custom` hide it and center the content. All five names are accepted so existing Mintlify frontmatter works unchanged.

3. **Static page prerendering with `rendering: static`** — opt a page into build-time prerendering. Static pages are rendered to HTML + RSC data at build for faster delivery and cheaper hosting. Use it for pages whose content never depends on the incoming request:

   ```mdx
   ---
   title: Overview
   rendering: static
   ---
   ```

   The default is `ssr`, which renders on every request so pages can react to per-request data like cookies.

4. **Multiple OpenAPI examples render as switchable tabs** — when an operation defines several named examples for a request body or response (the `examples` map), Holocron renders all of them as a tabbed code group instead of showing only the first. Example names become the tab labels:

   ```yaml
   responses:
     '201':
       content:
         application/json:
           examples:
             Confirmed order:
               value: { id: 'order-001', status: 'pending' }
             Empty order:
               value: { id: 'order-002', items: [] }
   ```

5. **Markdown in OpenAPI descriptions** — `description` fields (which are Markdown by spec) now render as formatted HTML — headings, lists, inline code, links, emphasis, code blocks — everywhere they appear: endpoint summary, parameters, schema properties, request bodies, and responses. Previously they were dumped as plain text. The page `<meta>` description is still flattened to clean plain text. (Closes #96)

6. **Mix MDX pages with endpoint pages in OpenAPI tabs** — an API Reference tab can now interleave hand-written MDX pages (overviews, authentication guides) with auto-generated endpoint pages, instead of being limited to generated endpoints only.

7. **`/index` paths resolve to their canonical href** — pages authored as `index.mdx` serve at `/` and `guide/index.mdx` at `/guide`. The `*/index` forms now 308-redirect to the canonical href at runtime (query strings preserved) and are treated as valid targets by build-time broken-link detection, so links to `/guide/index` no longer 404 or get flagged as broken.

8. **New `@holocron.so/vite/prism` export** — reuse Holocron's vendored Prism bundle (prismjs core + ~300 grammars in one ESM module) to highlight code outside MDX, without shipping a duplicate Prism bundle in your client output:

   ```tsx
   import { Prism } from '@holocron.so/vite/prism'

   const html = Prism.highlight(code, Prism.languages[lang], lang)
   ```

9. **`bleed` prop on CodeBlock accepts `'both' | 'right' | 'none'`** — control how a code block bleeds into the page margins. `'both'` (or `true`) bleeds both sides, `'right'` only the right margin, `'none'` (or `false`) stays inside the parent.

10. **Scroll-driven fade mask on the left navigation sidebar** — the sidebar top/bottom edges now fade as you scroll, for a cleaner overflow appearance.

11. **Collapsible TOC headings in the left sidebar** — nested headings in the left navigation can now collapse and expand.

12. **Broken link validation runs during builds** — links pointing to non-existent pages are now reported at build time.

13. **`base` slug prefix accepts a leading slash** — the `base` field on OpenAPI and Changelog tabs is a slug prefix, not a route, so a leading slash is now allowed and ignored (`"/docs/api"` behaves like `"docs/api"`); trailing slashes are also trimmed. Useful when mounting docs inside your own app via custom entry. The field was renamed from `openapiBase` to `base` and is now shared across virtual-tab providers.

14. **`<Above>` hero spans the full grid width** including the side rails.

15. **Restyled inline code pills** — GitHub-style with baseline alignment; body prose softened so bold text and headings stand out at full foreground color.

16. **Seamless HMR for `globals.css` edits** — editing Holocron's global stylesheet now hot-reloads without a full page refresh.

17. **Skip auto H1 injection for non-default page modes and JSX-first pages** — pages in `center`/`custom` mode, or pages that start with a JSX component, no longer get an automatic H1 prepended from the title.

18. **Fixed per-section asides scoped on heading-first pages** — asides stay scoped to their section even when a page begins with a heading.

19. **Updated spiceflow to 1.26.0-rsc.3**

## 0.16.0

1. **New `@holocron.so/vite/mdx` export** — import Holocron MDX components in your own `.tsx` files. Useful when building custom components that compose Holocron primitives:

   ```tsx
   import { Card, CardGroup, Callout, Steps, Step } from '@holocron.so/vite/mdx'
   ```

   In MDX pages all components remain available globally without imports.

2. **Image processing preserves user-specified dimensions** — when you set `width` or `height` on `<Image>` or `<img>` in MDX, those values are now preserved instead of being overridden with the natural image size. When only one dimension is provided, the other is computed proportionally from the aspect ratio.

3. **SVG images skip placeholder generation** — SVG files no longer get a pixelated 16px rasterized WebP placeholder. Since SVGs are vector and render instantly, the placeholder system is bypassed entirely for `.svg` sources.

4. **Fixed images in flex containers** — images inside `<Marquee>`, card grids, and other flex layouts now use a definite pixel width capped at 100% instead of `width: 100%`, which caused circular sizing dependencies in flex items.

5. **AI logo proxy moved to `/holocron-api/` namespace** — the internal AI-generated logo proxy route moved from `/api/ai-logo/` to `/holocron-api/ai-logo/` to avoid collisions with user API routes.

6. **AI logo cache improvements** — stale SVG fallback responses are now evicted from the Cache API, and SVG fallbacks are never cached. This ensures retries can fetch the real AI-generated image once it's ready.

7. **Reduced nav group font size** — sidebar group titles decreased from 13px to 12px for a tighter, more refined sidebar.

8. **Thinner search clear icon** — the X icon in the sidebar search input uses strokeWidth 1.5 instead of 2.

9. **Reduced chat input placeholder opacity** — the AI chat input placeholder text is now rendered at 75% opacity for a subtler appearance.

10. **Removed vertical margin from Marquee** — the `my-6` class was removed from the Marquee wrapper, letting the component inherit spacing from its parent layout gap.

## 0.15.0

1. **Keyboard shortcut `d` to toggle dark mode** — press `d` anywhere on the page to switch between light and dark mode. Skips when focus is in an input, textarea, or contenteditable, and ignores modifier combos (Cmd+D, Ctrl+D, etc.).

2. **Styled `<blockquote>` for plain MDX** — standard markdown `> quoted text` now renders with a left border accent and italic muted text. GitHub-style callouts (`> [!NOTE]`, etc.) still render as Callout components.

3. **New `--type-nav-group-size` CSS variable** — controls font-size of sidebar group titles (both section labels and collapsible group buttons). Override it in your CSS to customize sidebar typography:

   ```css
   :root {
     --type-nav-group-size: 14px;
   }
   ```

4. **Smarter AI chat assistant** — the documentation chat assistant now gives shorter, messenger-style answers. Prefers linking to relevant docs pages over re-explaining content, and only includes code when explicitly asked.

5. **Fixed ai-logo proxy crash in Dynamic Workers** — the `caches.open()` call in the ai-logo proxy route could throw in hosted environments where the Cache API is unavailable, causing a 500. Now gracefully falls back to a direct fetch.

6. **Fixed theme shortcut firing during input** — custom interactive components (search, code playgrounds) that call `preventDefault()` no longer accidentally trigger the dark mode toggle.

7. **Removed paragraph `opacity: 0.82`** — body text no longer renders at reduced opacity. The compensating counter-opacity on `<strong>` and inline code is also removed.

8. **Fixed `@holocron.so/vite` subpath externalization in client builds** — `addNoExternal` for the `@holocron.so/vite` package pattern now runs in all Vite environments (client, ssr, rsc) instead of only rsc/ssr, preventing client bundles from failing to resolve subpath imports.

9. **Updated spiceflow to 1.26.0-rsc.0**

## 0.14.5

1. **Fixed dev-server `module is not defined` crashes** — Holocron now uses `spiceflow@1.25.5-rsc.2`, which prebundles `@vitejs/plugin-rsc`'s browser RSC client instead of letting Vite serve the raw CommonJS vendor file to browsers.
2. **Resolved production static middleware through Holocron** — Spiceflow's production virtual app entry now imports `serveStatic` through `@holocron.so/vite/src/serve-static`, so strict pnpm projects resolve the static middleware from Holocron's package context.

## 0.14.4

1. **Fixed `module is not defined` browser error** — removed the custom spiceflow `resolveId` hook that was interfering with `@vitejs/plugin-rsc`'s browser entry resolution. The underlying issue (bare `'spiceflow'` import in a virtual module) is now fixed upstream in spiceflow 1.25.5-rsc.0.
2. **Updated spiceflow to 1.25.5-rsc.0**

## 0.14.3

1. **Fixed spiceflow resolution in strict pnpm workspaces** — spiceflow is a transitive dependency of `@holocron.so/vite` and is not hoisted to the user's `node_modules` in strict pnpm. Spiceflow's own `virtual:app-entry` module imports from `spiceflow`, but virtual modules have no filesystem location so Vite falls back to resolving from the project root where spiceflow doesn't exist. A `resolveId` hook now resolves `spiceflow` from holocron's own source directory where pnpm places it as a sibling in the `.pnpm` store.
2. **Logo text uses heading font** — the logo text in the navbar now renders with the configured heading font-family, heavier weight (560), and tighter letter-spacing at 22px, matching the editorial heading style.
3. **Removed preserveSymlinks resolver** — eliminated the custom `@holocron.so/vite/src/*` resolveId hook that was only needed when spiceflow was a workspace dependency.
4. **Updated spiceflow to 1.25.4-rsc.0**

## 0.14.1

1. **DialKit config panel persists open/closed state** — the config panel no longer resets to its default state on page refresh or RSC remount. Open/closed state is saved to localStorage so the panel stays how you left it.
2. **Reduced main bundle size** — DialKit is now fully lazy-loaded. A stray value import was pulling the entire dialkit package into the eager bundle; switching to `import type` ensures it only loads when the config panel is opened.

## 0.14.0

1. **Analytics integrations for 14 providers** — new `integrations` field in docs.json injects client-side analytics scripts. Supports Fathom, Plausible, Pirsch, GA4, GTM, PostHog, Mixpanel, Hotjar, Heap, Segment, Clarity, Amplitude, LogRocket, and Clearbit. Mintlify-compatible config shape:

   ```json
   {
     "integrations": {
       "ga4": { "measurementId": "G-XXXXXXXXXX" },
       "plausible": { "domain": "docs.example.com" },
       "fathom": { "siteId": "ABCDEF" }
     }
   }
   ```

2. **New `<Marquee>` MDX component** — infinite scrolling content strip, available directly in MDX without imports. Supports horizontal and vertical directions, fade edges, configurable speed, and hover deceleration. Safe with multiple instances per page via `React.useId()` scoped keyframes:

   ```mdx
   <Marquee duration={30} fade slowOnHover>
     <img src="/logos/github.svg" />
     <img src="/logos/vercel.svg" />
     <img src="/logos/stripe.svg" />
   </Marquee>
   ```

3. **`logo.text` config field** — display a site name next to the logo in the navbar:

   ```json
   {
     "logo": {
       "light": "/favicon.svg",
       "dark": "/favicon.svg",
       "text": "My Docs"
     }
   }
   ```

4. **Layout and typography controls in docs.json** — new `layout` and `fonts` fields for customizing page geometry and font sizes without custom CSS:

   ```json
   {
     "layout": {
       "maxWidth": 1200,
       "sidebarWidth": 230,
       "columnGap": 60,
       "radius": 10
     },
     "fonts": {
       "fontSize": 14,
       "heading": { "fontSize": 16 }
     }
   }
   ```

5. **Live config panel on preview deployments** — a DialKit-powered config panel appears in dev mode and on preview deployments, letting you live-tweak colors, layout, fonts, decorative lines, and assistant settings. Changes are stored as config overrides via a Durable Object backend and applied via cookie.

6. **Relative-path global anchors with client-side navigation** — anchors pointing to relative paths now use client-side navigation instead of full page reloads, and no longer show the external link arrow icon.

7. **Version/dropdown inner tabs visible in the tab bar** — when a version or dropdown contains inner tabs (e.g. "Documentation" + "API Reference"), those tabs now correctly appear in the header tab bar instead of being hidden.

8. **Search UI improvements** — keyboard-layout-aware shortcut hints (shows "/" on US layouts, ⌘K/Ctrl K on layouts where "/" requires a modifier), accent border on focus, clear button, and the "/" shortcut now works alongside ⌘K/Ctrl K.

9. **Lazy-loaded Prism.js for faster initial page render** — syntax highlighting is now loaded via dynamic `import()` instead of blocking the initial bundle. Code blocks render unhighlighted text immediately (matching SSR output), then syntax highlighting appears asynchronously.

10. **Safe-mdx render errors shown in-page during development** — missing components, invalid expressions, and unsupported JSX now display as a Warning callout directly on the page in dev mode, instead of only logging to the terminal.

11. **CSS variable border-radius tokens** — all hardcoded border-radius values are now derived from the `--radius` CSS variable, making border radius globally customizable via `layout.radius` in docs.json.

12. **`sidebarTitle` frontmatter for SEO-friendly page titles** — use a long `title` for search engines while keeping the sidebar label short:

    ```yaml
    ---
    title: "Holocron — Open Source Documentation Site Generator"
    sidebarTitle: "Holocron"
    ---
    ```

13. **Fixed ordered list numbering** — lists split by code blocks now continue their numbering correctly instead of restarting at 1.

14. **Fixed theme token cascade** — Holocron design tokens now use a low-priority CSS cascade layer so user CSS overrides them regardless of stylesheet load order. Theme cookie renamed to `color-theme` for cross-app compatibility.

15. **Fixed sidebar search filtering** — search results now update synchronously instead of being wrapped in a transition, fixing flaky no-results states.

16. **Fixed mobile overflow** — removed hardcoded `display:flex` from grid-dot that caused horizontal overflow on mobile.

17. **UI polish** — hover background on clickable cards, bottom border on last table row, removed faux-bold text-shadow from active tabs, differentiated group labels from page links in sidebar, tighter heading section padding in navigation, wider API reference aside panel (460px), hidden line numbers in API reference examples, removed `white-space:nowrap` from heading text spans, removed bleed class from footer wrapper.

## 0.13.0

1. **Anchor placement in tabs or sidebar** — anchors now support a `placement` field that controls where they render. `"sidebar"` (the new default) places anchors at the top of the left navigation sidebar with icon and label. `"tabs"` places them in the header tab bar, preserving the previous behavior. You can mix both placements in the same config:

   ```json
   {
     "navbar": {
       "links": [
         { "label": "GitHub", "url": "https://github.com/...", "placement": "sidebar" },
         { "label": "Changelog", "url": "/changelog", "placement": "tabs" }
       ]
     }
   }
   ```

2. **Copy-to-clipboard button on code blocks** — every fenced code block now shows a copy button on hover in the top-right corner. The button fades in, transitions to a checkmark icon on success, and gracefully handles clipboard write failures in insecure contexts.

3. **`.md`/`.mdx` extensions stripped from internal links** — links like `[guide](/getting-started.md)` are now automatically rewritten to `/getting-started` at build time. Previously these links were excluded from broken-link validation and would serve raw markdown or 404. Reference-style links and JSX `href` attributes are also handled.

4. **Dark mode persists across reloads** — a blocking `<script>` now reads the `color-theme` cookie before first paint, preventing the theme from flashing or resetting during RSC streaming. Previously the theme script existed but was never injected into the page.

5. **Stale build artifacts cleaned before each build** — `vite build` now removes old `client/`, `rsc/`, `ssr/` directories from `dist/` before building, preventing stale artifacts from leaking into fresh builds. Cache files (`holocron-cache.json`, `holocron-images.json`, `holocron-mdx.json`) are preserved for incremental builds.

## 0.12.0

1. **Code block meta props: bleed, lines, title, highlight** — fenced code blocks now support meta string options parsed at build time:

   ````md
   ```ts title="vite.config.ts" highlight="3-5" lines=false bleed=true
   import { defineConfig } from 'vite'
   import holocron from '@holocron.so/vite'

   export default defineConfig({
     plugins: [holocron()],
   })
   ```
   ````

   - `title="..."` or bare words → filename/label header above the code block
   - `highlight="1-3,7"` → dims non-highlighted lines with a background overlay
   - `lines=false` → hides line numbers (on by default)
   - `bleed=true` → extends the code block into page margins

2. **Improved inline code in headings** — inline code inside headings now inherits the heading's font size and weight instead of shrinking to `0.875em`. Background pill is hidden, and color uses full-contrast `var(--foreground)` to match heading text. H2 headings also get a decorative divider line (previously h1 only).

3. **Theme-adaptive diagram labels** — ASCII diagram labels in code blocks now use `var(--primary)` instead of hardcoded green values, so they automatically match the site's color theme.

4. **Tighter line-height for diagram code blocks** — code blocks with diagram languages (`diagram`, `ascii`, `box`) use `line-height: 1.3` instead of `1.6`, improving vertical alignment of box-drawing characters and connected lines.

5. **Inline code color fix** — `.inline-code` now uses `var(--foreground)` in both light and dark mode instead of hardcoded `rgba()` values, so it adapts to custom themes.

## 0.11.0

1. **Inline `.md`/`.mdx` imports at remark level** — imported markdown files are now spliced directly into the page's mdast tree before any remark plugins run, replacing the previous multi-pipeline approach. Headings from imported files appear in the TOC automatically, images go through the normal build-time processor, and all remark plugins (callouts, code groups, mermaid, etc.) apply to the inlined content. Recursive imports are supported with cycle detection.

2. **New `knownPaths` config field** — suppress false broken-link warnings when mounting docs alongside other routes (API endpoints, dashboards, external apps). Supports exact paths and prefix wildcards:

   ```json
   {
     "knownPaths": ["/api/*", "/dashboard", "/blog/*"]
   }
   ```

3. **Imported `.md`/`.mdx` files included in AI chat context** — imported markdown snippets and shared fragments are now sent to the AI chat agent during local dev, matching production behavior where they were already included via `docs.zip`.

4. **Content column capped at 720px** — the derived `--grid-content-width` is now wrapped in `min(720px, ...)` so it never grows beyond 720px regardless of grid geometry.

5. **Fixed heading anchor scroll offset** — `scroll-margin-top` now uses `--sticky-top` instead of `--header-height`, adding breathing room below the navbar when navigating to `#id` anchors.

6. **Fixed AI chat loading dots alignment** — loading indicator dots are now aligned to top-start instead of vertically centered.

7. **Reduced parse count for imported `.md`/`.mdx` files** — each imported file is parsed exactly once and the mdast is reused for import extraction, image dep collection, and pre-building spliced nodes. Pages without `.md` imports skip the full AST parse entirely via a regex fast path.

## 0.10.2

1. **Fixed custom entry CSS under Cloudflare dev** — custom-entry apps now correctly load Holocron's global stylesheet when running under `wrangler dev`. The Spiceflow RSC entry now uses the real custom entry file instead of routing through a virtual module, so vite-rsc can walk the import graph and collect all CSS dependencies.

2. **Removed manual safe-mdx aliases** — safe-mdx 1.11.1 ships a package-level `react-server` export map fallback, so Holocron no longer needs to carry private path aliases for `safe-mdx`, `safe-mdx/parse`, and `safe-mdx/client`.

3. **Fixed broken 0.10.1 publish** — 0.10.1 was published with npm instead of pnpm, leaving `workspace:^` references unresolved in the published package.json.

## 0.10.0

1. **Build-time processing for imported `.md`/`.mdx` files** — imported markdown files (e.g. `import Guide from "./snippets/guide.md"`) now go through the same build pipeline as regular pages: all remark plugins (GitHub callouts, code groups, etc.), image resolution (dimensions, placeholders, copy to public), and normalization. Previously these were loaded as raw strings and parsed at render time without any processing.

2. **Imported MDX headings appear in sidebar TOC** — headings from imported `.md`/`.mdx` files now show up in the left sidebar table of contents in correct document order. Previously imported components were opaque JSX nodes, so their headings were invisible to the TOC.

3. **Broken internal link warnings during sync** — Holocron now walks the mdast tree during sync and resolves every internal link against the page index and redirect sources. Links pointing to non-existent pages log a warning with source location. Handles absolute (`/foo`), relative (`./foo`, `../bar`), hash fragments, and query strings.

4. **Serve raw markdown at `.mdx` URLs** — pages were already served as raw markdown at `/<slug>.md` for AI agents. Now `.mdx` URLs work identically, returning the same content with `text/markdown` content-type.

5. **Imported files included in `/docs.zip`** — the `/docs.zip` endpoint now includes imported markdown files (snippets, shared fragments, files outside pagesDir) alongside navigation pages.

6. **Global CSS loads for custom entries** — custom-entry apps that mount Holocron through a user-owned Spiceflow entry now correctly load Holocron's global stylesheet. Previously the CSS dependency could be missed under Cloudflare dev when vite-rsc collected stylesheets only from the virtual module.

7. **Spiceflow moved to regular dependencies** — users no longer need to install spiceflow separately. It ships as a regular dependency, so `pnpm install` resolves it automatically.

8. **Fixed copy-as-markdown button on index pages** — the "Copy as Markdown" button was fetching `/.md` (404) on the root page instead of `/index.md`. Now correctly appends `index.md` for root and trailing-slash paths.

9. **Fixed link hydration mismatch** — `isExternalHref` used `new URL()` origin comparison that produced different results on server vs client for relative paths like `docs/openapi.md#section`. Replaced with a simple regex that's consistent across environments.

10. **Fixed empty sidebar group labels** — unnamed sidebar groups no longer render an empty `<div>` wrapper.

11. **Fixed config HMR** — editing `docs.json` colors and styles now hot-reloads correctly without stale CSS artifacts.

## 0.9.0

1. **New prev/next page navigation in the right sidebar** — every page now shows chevron arrows linking to the previous and next pages in navigation order, plus a "Copy as Markdown" button that copies the current page content to clipboard. Tooltips on the arrows show the target page title via portal-based rendering to avoid clipping.

2. **Frontmatter JSON Schema** — a new `frontmatter-schema.json` is generated alongside the config schema, describing all supported MDX frontmatter fields (title, description, icon, SEO meta, hidden, etc.). Add `$schema: "https://holocron.so/frontmatter.json"` to your MDX frontmatter for IDE autocomplete and validation.

3. **Icon name autocomplete in `docs.json`** — the config JSON schema now references external enum schemas for lucide and Font Awesome icon names. IDEs that support `$ref` resolution fetch icon name lists on demand from holocron.so, giving you autocomplete for all 4,000+ supported icon names.

4. **Shared `cn()` utility (clsx + tailwind-merge)** — all components now use a shared `cn()` following the shadcn convention. This fixes a bug where passing `className` to `<Logo>` would completely replace the base sizing classes instead of merging with them. All components with className props now merge correctly via `tailwind-merge`.

5. **`text` prop on `<Logo />`** — pass `<Logo text="My Docs" />` to render an AI-generated logo using that text, bypassing the site config logo entirely.

6. **Fixed Tailwind HMR for MDX page edits** — editing MDX files or imported components no longer triggers a full page reload. New Tailwind utility classes are now compiled and injected in-place during HMR, preserving client state. Previously, Tailwind treated MDX files as external template changes and forced a reload.

7. **Upgraded Spiceflow to 1.25.3-rsc.0** — aligns all workspace packages on the same RSC build, avoiding duplicate framework versions.

8. **Search bar focus styling** — replaced the thick box-shadow focus ring with a subtle border-color change to `muted-foreground` for a cleaner active state.

9. **AI chat polish** — reduced the ShowMore collapsed height from 80px to 40px for tighter tool output previews.

## 0.8.0

1. **New `<Logo />` MDX component** — render the configured site logo directly inside docs content. It uses the same resolved light, dark, and generated logo variants as the navbar and footer.

   ```mdx
   <Logo />
   ```

2. **Tailwind scans your docs tree** — Holocron now adds your configured `pagesDir` as a Tailwind source, so utility classes used in MDX content and imported docs components are included in the generated CSS.

3. **Better MDX error pages and build failures** — MDX parse failures stay attached to their page route in dev, rendering a focused error page instead of turning into a 404. Production builds fail with the formatted code-frame message so broken docs do not deploy silently.

4. **MDX component validation during sync** — Holocron validates rendered MDX against the supported component map while syncing navigation. Unknown components and invalid imported MDX now surface earlier with the page source that caused the failure.

5. **Self-hosted JetBrains Mono** — code now uses `@fontsource-variable/jetbrains-mono`, avoiding a third-party font request for the default monospace font.

6. **JSONC syntax highlighting** — fenced `jsonc` code blocks now reuse Prism's JSON grammar instead of rendering without highlighting.

7. **OpenAPI success responses open by default** — generated endpoint pages now expand successful response examples first, making the useful response shape visible immediately.

8. **Navigation and layout polish** — browser scroll restoration works across docs navigation, unnamed sidebar groups no longer break search, responsive images keep their intended sizing, Frame captions align better, and the page AI widget stays hidden on mobile.

## 0.7.1

1. **Fixed internal links opening in new tabs** — relative links, hash links, and same-origin links in docs content now navigate in-place using client-side navigation instead of opening a new browser tab. External links still open in a new tab as expected.
2. **Table edges align flush with page content** — removed left padding from the first table column and right padding from the last column so table data aligns with surrounding editorial content.
3. **Improved AI chat scroll behavior** — after submitting a message, the chat drawer now scrolls your message to the top of the viewport instead of jumping to the bottom. The loading state and assistant response area get enough height to keep the scroll position stable during streaming.
4. **Fixed chat message overflow** — resolved an issue where `overflow-x-hidden` on chat text containers silently triggered vertical scrollbars due to CSS spec behavior. Content now grows naturally without nested scroll regions.

## 0.7.0

1. **Auto-derive dark mode `--primary` when `colors.light` is not set** — previously, if you only configured `colors.primary` without an explicit `colors.light`, the dark mode accent color was identical to light mode, making links and buttons hard to read on dark backgrounds. Now it auto-generates a lighter variant via `color-mix(in oklch, <primary> 40%, white)`, roughly matching Tailwind's 200-scale lightness. If you explicitly set `colors.light`, your value is still used as-is.
2. **Fixed Cloudflare Workers deploy crash ("No such module ssr/isbot")** — the `@cloudflare/vite-plugin` was loaded via async `import()`, leaving an unresolved Promise in the plugins array. Spiceflow's `hasPluginNamed()` couldn't detect it, so `noExternal: true` was never set for SSR/RSC environments. Bare npm imports like `isbot` and `history` stayed external in the bundle, crashing Dynamic Workers at runtime. The plugin is now imported synchronously and placed before spiceflow in the plugin array so detection works correctly.
3. **Fixed image height override in content area** — a blanket `.slot-main img { height: auto !important }` rule was overriding the explicit `height: 100%` set by the Image component for pixelated placeholder grid overlays. The global rule has been removed; `height: auto` and `max-width: 100%` are now applied only on the specific image paths that need them (bare fallback images and Card img props).
4. **Tighter TOC panel spacing** — reduced right-sidebar table of contents item vertical padding from `py-1.5` to `py-1` so headings feel less spread out while keeping comfortable click targets.
5. **Excluded spiceflow from RSC/SSR optimizeDeps** — prevents Vite from pre-bundling spiceflow in RSC and SSR environments so it stays in the transform pipeline as-is.
6. **Deploy output writes to `dist/.holocron`** — when `HOLOCRON_DEPLOY=1` is set, the Vite plugin now sets `build.outDir` to `dist/.holocron` instead of `dist/`, keeping deploy artifacts separate from normal platform-specific builds.

## 0.6.1

1. **`@cloudflare/vite-plugin` is now a direct dependency** — users deploying to Cloudflare Workers no longer need to install it separately. It ships as a transitive dep of `@holocron.so/vite`.

2. **Fixed OpenAPI spec resolution when `pagesDir` is set** — specs inside a custom `pagesDir` (e.g. `pagesDir: "./src"` with `api.yaml` in `src/`) now resolve correctly. Previously only the project root was probed, causing "OpenAPI spec not found" errors. The error message now lists all probed locations when neither has the file.

3. **Removed build-time OIDC registration from the Vite plugin** — the OIDC token minting and `.env` write path has been moved to the CLI deploy command. The Vite plugin no longer writes `HOLOCRON_KEY` or `HOLOCRON_BRANCH` to `.env` during build. This is a security improvement; deploy authentication is now fully handled by `holocron deploy`.

4. **Bumped spiceflow peer dep to `>=1.25.1-rsc.0`** — fixes deploy failures where the SSR entry wasn't nested inside the RSC output directory, causing "deployment must include worker/ssr/index.js" errors.

## 0.6.0

1. **Self-hosted Inter font** — the default Inter font is now bundled via `@fontsource-variable/inter` instead of loading from third-party CDNs (`rsms.me`, Google Fonts). No external font requests on default config. Google Fonts preconnect tags only appear when you explicitly configure a custom Google font.

2. **OIDC keyless deploys from GitHub Actions** — when `permissions: id-token: write` is set, the Vite plugin automatically mints a GitHub OIDC token and registers the deployment without any secret configuration. The API key is derived from the verified JWT and persisted to `.env`:

   ```yaml
   # No HOLOCRON_KEY secret needed
   permissions:
     id-token: write
   steps:
     - run: npx -y @holocron.so/cli deploy
   ```

3. **Prism excluded from SSR** — syntax highlighting now runs client-only via a `#prism` conditional import. SSR/RSC get a noop stub that returns unhighlighted text, then the client adds highlighting during hydration. Reduces SSR bundle by ~500KB and avoids the CJS global crash in Dynamic Workers.

4. **Stable dependency code splitting** — framework and vendor code is grouped into a single `holocron-stable` chunk in the RSC build. The entry chunk shrinks to ~20KB of virtual modules that change every deploy, while the stable chunk stays content-addressable across deploys for maximum KV dedup.

5. **`listen()` guard moved to renderChunk** — the auto-start `listen()` call is now appended to the final RSC entry chunk after bundling, not in the virtual module. This keeps `import.meta.url` correct even when code splitting moves framework code into dependency chunks.

6. **Dynamic Workers `createRequire` fix** — `createRequire(import.meta.url)` calls in bundled CJS helpers are replaced at build time when `HOLOCRON_DEPLOY=1`, preventing module evaluation crashes in Dynamic Workers where `import.meta.url` is undefined.

7. **Auto-inject Cloudflare plugin** — when `HOLOCRON_DEPLOY=1` is set (by `holocron deploy`), the `@cloudflare/vite-plugin` is auto-injected if not already present. Users don't need it in their `vite.config.ts`.

8. **Headings with inline code** — `extractText` now handles `inlineCode` nodes, so headings like `` ### `config` `` appear correctly in the sidebar and table of contents instead of showing as empty entries.

9. **Empty headings filtered** — headings with no text content are silently dropped from the sidebar TOC and right-side table of contents instead of rendering as blank items.

10. **User entry exports preserved** — when a user provides a custom spiceflow entry, all their named exports are re-exported alongside `app` and `default`, so custom middleware and routes stay accessible.

11. **`yaml` browser entry alias** — the `yaml` package is aliased to its browser entry at build time, fixing resolution issues in the browser bundle.

12. **`@cloudflare/vite-plugin` optional peer dependency** — added as an optional peer so `pnpm install` doesn't warn when deploying to non-Cloudflare targets.

## 0.5.0

1. **Decorative grid lines** — configurable vertical lines with dot ornaments at intersections. Set `decorativeLines` in your config to `"none"`, `"lines"`, `"dashed"`, or `"lines-with-dots"` (default):

   ```json
   { "decorativeLines": "dashed" }
   ```

   Lines respect the tab bar and footer borders, adapting their style automatically.

2. **Per-page CDN caching via frontmatter** — set `cache-control` in page frontmatter to control HTTP caching headers per page:

   ```yaml
   ---
   title: My Page
   cache-control: public, max-age=3600
   ---
   ```

3. **`?raw` imports in MDX modules** — MDX files can now import raw text content from other files using Vite's `?raw` query suffix.

4. **`docs.jsonc` config discovery** — Holocron discovers config files in Mintlify-first order: `docs.json`, `docs.jsonc`, then `holocron.jsonc`. JSONC comments and trailing commas work without renaming your Mintlify config.

5. **`holocron` CLI bundled with vite package** — installing `@holocron.so/vite` now also provides the `holocron` CLI command. No separate `@holocron.so/cli` install needed.

6. **Deploy with just `HOLOCRON_KEY`** — deployment registration now only needs `HOLOCRON_KEY` (removed `HOLOCRON_PROJECT`). The project is resolved from the key server-side.

7. **Generated entry guards `listen()` with `import.meta.main`** — the built `dist/rsc/index.js` can now be imported by another framework (e.g. Next.js catch-all route) without starting a second server.

8. **OG images and logos served from holocron.so** — OG image rendering and logo generation moved to a dedicated Cloudflare Worker. This drops ~5 MiB from the vite plugin bundle.

9. **Sidebar nav animations disabled by default** — sidebar expand/collapse transitions are off by default, gated behind a `.sidebar-animate` CSS class for users who want them.

10. **Config types and schema exported from index** — `@holocron.so/vite` now exports config types and the JSON schema, useful for programmatic config validation.

11. **Darker dark mode** — dark mode background darkened from `0.21` to `0.16` oklch lightness for better contrast.

12. **Tab link style refinements** — removed lowercase transform, fixed indicator height to 2px, polished hover states.

13. **Scrollbar and search input polish** — thinner 4px scrollbar thumbs with subtler opacity, focus ring on search input.

14. **Fixed TOC heading highlight** — same-hash re-click and scrollbar drag edge cases now correctly update the active heading.

15. **Fixed sidebar heading click** — clicking a heading in the sidebar now highlights correctly after scroll.

16. **Fixed page overflow** — decorative grid dots no longer extend below the content container.

17. **Fixed title injection** — pages that already start with any heading level are left untouched (was only checking H1 before).

18. **Softer light mode borders** — border contrast reduced for a cleaner appearance.

## 0.4.0

1. **Agent discovery endpoints for every docs site** — Holocron now serves the well-known agent-skills discovery files automatically so coding agents can discover and install a docs-specific skill:

   ```txt
   /.well-known/agent-skills/index.json
   /.well-known/agent-skills/{name}/SKILL.md
   /.well-known/skills/index.json
   /.well-known/skills/{name}/SKILL.md
   ```

   The generated skill points agents at `/sitemap.xml`, raw `.md` page URLs, and `/docs.zip`. Base-path deployments use relative URLs, and AI-user-agent redirects skip the well-known routes so JSON discovery stays machine-readable.

2. **Added `/llms.txt`** — every docs site now exposes a standard agent entry point that links to `/docs.zip` first, then individual raw markdown pages:

   ```txt
   https://docs.example.com/llms.txt
   ```

   Rendered pages and raw markdown responses also include hidden discovery hints that point back to `/llms.txt` and `/docs.zip`.

3. **Imported MDX and Markdown snippets** — MDX pages can import local `.mdx` and `.md` snippets, including files outside the docs root, and Holocron resolves them through the same safe-mdx rendering pipeline as normal pages:

   ```mdx
   import Intro from './snippets/intro.mdx'
   import Readme from '../../README.md'

   <Intro />
   <Readme />
   ```

4. **Added Mintlify-compatible `<Visibility>`** — docs can render content only for humans or only for agent-facing markdown output:

   ```mdx
   <Visibility for="humans">
   This appears on the website.
   </Visibility>

   <Visibility for="agents">
   This appears in `.md` routes and docs.zip.
   </Visibility>
   ```

   Frontmatter is preserved in raw markdown output, and expression props like `for={"agents"}` are supported.

5. **More Mintlify-compatible MDX components** — callouts, badges, cards, expandables, frames, tooltips, trees, accordions, and tabs accept more Mintlify props without requiring docs rewrites. Tabs now include proper IDs, ARIA wiring, tab panel linkage, and keyboard navigation.

6. **HTML `<details>` support** — copied docs that use native HTML details/summary blocks are normalized into Holocron's existing `Expandable` component. Markdown inside the summary and body keeps Holocron styling.

7. **GitHub-style callout quotes** — Markdown alerts like `> [!NOTE]`, `> [!TIP]`, and `> [!WARNING]` now render as Holocron callouts.

8. **Search shortcut changed to Cmd/Ctrl+K** — docs search now uses the standard docs-site shortcut. The sidebar renders separate key pills for `⌘ K` on Mac and `Ctrl K` on Windows/Linux.

9. **Page-level grid gap overrides** — pages can override the editorial grid gap through frontmatter, and generated OpenAPI pages use tighter spacing automatically.

10. **Client-side routing is used consistently** — navigation links, configured links, footer links, MDX links, and TOC hash links now go through Spiceflow `Link` where appropriate while preserving external-link behavior.

11. **Docs chat uses the hosted typed API** — the vite package no longer bundles the local AI SDK/bash implementation. Chat requests go through the hosted Holocron API, with preserved model history for tool calls and local-development support for inline docs content.

12. **Temporary AI fallback for previews** — preview docs can use a low-cost temporary model when no Holocron API key is configured. The chat shows a one-time setup notice instead of repeating it on every message.

13. **New docs pages hot-reload in dev** — adding Markdown or MDX files now invalidates the relevant virtual modules and refreshes navigation without needing a server restart.

14. **Better code highlighting for MDX snippets** — `mdx` fences now reuse Prism's Markdown grammar so nested fenced code blocks inside MDX examples get syntax highlighting.

15. **Smaller server bundles for Mermaid sites** — Mermaid is resolved through an SSR stub and loaded only in the browser, reducing the SSR bundle for the real-world Polar fixture from about 7.55 MiB to 2.17 MiB. Mermaid browser chunks are still lazy-loaded when diagrams render.

16. **Cleaner build output for Mermaid** — Mermaid's dynamic diagram dependencies are grouped into one lazy chunk instead of dozens of tiny files.

17. **Table and layout polish** — Markdown tables use lighter row dividers, stay inside the content column, and preserve visible borders. Footers now sit inside the documentation content column and stay near the bottom on short pages.

18. **Sidebar and scrollbar polish** — navigation spacing, scrollbar thumbs, page breathing room, and border contrast were tuned for better readability in light and dark mode.

19. **Fixed sidebar hydration state** — sidebars now use loader-provided route state for the first render, preventing hydration mismatches on non-default tabs.

20. **Fixed active TOC tracking** — the active heading now updates when a section reaches the top reading position instead of using the viewport center.

## 0.3.0

1. **OpenAPI auto-generated API reference pages** — add `"openapi": "spec.yaml"` to any navigation tab and Holocron processes the spec at build time, extracts all operations grouped by tag, and generates virtual pages with full endpoint documentation:

   ```json
   {
     "navigation": {
       "tabs": [
         { "tab": "Docs", "pages": ["index"] },
         { "tab": "API Reference", "openapi": "openapi.yaml" }
       ]
     }
   }
   ```

   Each endpoint page includes parameter tables, request/response bodies with JSON Schema types, cURL examples, and response code expandables. Code examples render in a sticky right sidebar.

2. **Configurable `openapiBase` slug prefix** — control the URL prefix for generated OpenAPI pages (defaults to `"api"`). Set to `""` for no prefix:

   ```json
   { "tab": "API", "openapi": "spec.yaml", "openapiBase": "reference" }
   ```

3. **VirtualTabProvider plugin interface** — internal architecture for pluggable virtual page sources. Adding a future virtual content source (GitHub releases, MCP definitions, etc.) means implementing one interface and adding it to the providers array.

4. **Mermaid dark mode** — Mermaid diagrams now detect `<html class="dark">` and re-render with the correct theme when the user toggles dark/light mode. Uses a hydration-safe `useSyncExternalStore` pattern with MutationObserver.

5. **Auto-inject H1 from frontmatter title** — when an MDX page has a frontmatter `title` but no H1 in the body, a heading is automatically injected. Pages that already have their own H1 are left untouched.

6. **Uniform 16px heading sizes and code-font-size utility** — editorial typography uses consistent heading sizes. Monospaced text inside headings and UI chrome uses the `--code-font-size` variable for optical matching.

7. **Narrower, more focused content column** — max page width and content column reduced for better reading experience. Content width is now derived from grid tokens via CSS `calc()`.

8. **Sidebar typography improvements** — sidebar and tab bar use parent-level `text-sm` instead of `text-xs` for better readability. H1 headings restored to sidebar TOC.

9. **Tabs component restyled** — replaced `bg-foreground/8` with `bg-accent` for a cleaner tab panel appearance.

10. **OpenAPI field styling** — divider lines between fields, proper spacing, copy button on request examples, Mintlify-style rounded `CodeCard` containers.

11. **Fixed `@tailwindcss/vite` and `tailwindcss` moved to dependencies** — these were incorrectly in devDependencies, causing missing styles in production.

12. **Fixed OpenAPI active tab matching** — navigating between OpenAPI pages now correctly highlights the active tab.

13. **Fixed H1 headings filtered from TOC** — page title no longer duplicates in the table of contents.

14. **Fixed OpenAPI description color and default response label** — muted description text and "Default" label for unspecified response codes.

## 0.2.0

1. **MDX import support** — import components from anywhere in your project using standard MDX import syntax:

   ```mdx
   import { Greeting } from '/snippets/greeting'
   import { Badge } from '../components/badge'
   ```

   Imports are discovered at build time and resolved at render time. No magic directories — any local file can be imported from any location.

2. **Auto-detect user global CSS** — Holocron automatically discovers and loads user global CSS files, making Mintlify migration smoother.

3. **AI Assistant control** — new `assistant.enabled` config field to disable the AI chat widget entirely.

4. **Default icon library switched from Lucide to FontAwesome** — all plain icon strings now resolve to FontAwesome by default. Use explicit `lucide:icon-name` syntax to keep using Lucide icons.

5. **Wider content column with flexible grid** — better use of horizontal space. Tables and tabs now bleed properly. Table cells get a minimum width of 150px with horizontal scroll on overflow.

6. **H3 headings** now use the same foreground color as h1/h2 (no longer muted).

7. **Unified vertical spacing** — Steps, lists, and all container components now use the `--prose-gap` token for consistent vertical rhythm. This replaces ad-hoc margins and gaps across the component library.

8. **Code block line numbers** now use `--text-tertiary` for a more subtle appearance.

9. **Component rename: `<Hero>` → `<Above>`** — update your MDX files if you use the Hero component directly.

10. **Tab panels** now have proper padding and no-bleed scope. External link indicators shown on anchor tabs.

11. **Fixed phantom 48px gap** from empty first section in the editorial page grid.

12. **Fixed imported components inside `<Above>`** — components in this section now render correctly. MDX errors surface in the dev terminal.

13. **Fixed sticky sidebar** — sidebar now sticks below the navbar even when no tab bar is present.

14. **Fixed active TOC tracking** — uses 50% viewport scroll threshold with hash-change detection for pushState navigation. More reliable heading highlighting.

15. **Fixed heading text rendering** — heading text is no longer wrapped in a prose-styled `<p>` element (was causing incorrect visual weight on headings).

16. **Fixed callout content** — no longer split incorrectly during MDX serialization.

17. **Fixed spiceflow dual-instance crash** — deduplicated `@types/node` in dependency graph to prevent duplicate React instance errors.

18. **Chat/AI fixes** — fixed stale text propagation in drawer, textarea preservation after submit/close, and split vanilla store from React hook boundary for hydration safety.

19. **Scrollbar gutter prevention** — `scrollbar-gutter: stable` prevents layout shift in scrollable panels.

20. **Performance** — pre-parsed mdast tree is shared between module resolution and page rendering, reducing redundant parsing.

21. **Improved sidebar link contrast** — page link opacity increased from 0.45 to 0.65 for better readability.

22. **Fixed implicit "Docs" tab visibility** — when versions + anchors are both configured, the implicit Docs tab now shows correctly.

23. **Fixed nested index slugs** — loader titles resolve correctly for pages with nested directory structures.

24. **Fixed tab indicator** — height set to 2px for consistency. Zustand import path fixed.

## 0.1.0

Initial release — drop-in Mintlify replacement as a Vite plugin. Point your `vite.config.ts` at holocron and get a full documentation site from MDX files + a `docs.json` config file.

1. **Full Mintlify-compatible docs site from MDX** — reads `docs.json` (or `holocron.jsonc`) for navigation, tabs, groups, anchors, redirects, footer, banner, fonts, colors, SEO metadata, and favicon. Renders MDX pages with editorial typography, code blocks (Prism with all languages), callouts, tables, accordions, expandable fields, cards, steps, frames, panels, badges, tooltips, and more.

2. **React Server Components on Vite 8** — powered by spiceflow. Server-rendered pages with full client hydration, client-side navigation, and per-page loaders. No static site generation step required.

3. **Navigation with tabs, versions, and dropdowns** — supports `navigation.tabs` for switching sidebar content, `navigation.versions` for a version selector dropdown, and `navigation.dropdowns` (or `navigation.products`) for product-scoped navigation. Each switcher owns its own inner tab/group tree.

4. **Custom entry point support** — mount holocron as a child of your own spiceflow app to add custom API routes, middleware, and pages alongside your docs:
   ```ts
   import { createHolocronApp } from '@holocron.so/vite/app'
   const holocronApp = await createHolocronApp()
   const app = new Spiceflow().use(holocronApp)
   ```

5. **HMR for config and MDX** — editing MDX content, adding/removing pages, and changing `docs.json` all hot-reload without a full page refresh.

6. **AI agent support** — serves raw markdown at `/<page>.md` URLs, redirects AI user-agents (ClaudeBot, ChatGPT-User, etc.) to `.md` endpoints, exposes `/sitemap.xml` with `.md` hints, and bundles all docs as `/docs.zip` for bulk ingestion.

7. **Built-in icon atlas** — resolves Lucide and Font Awesome icons at build time into a virtual module. Icons render inline as SVGs that inherit `currentColor`. Supports emoji, URL, and structured `{ name, library }` icon objects.

8. **Image processing with pixelated placeholders** — local images get dimensions extracted and compact WebP placeholders generated at build time. Images render with a blur-to-sharp transition and click-to-zoom via `react-medium-image-zoom`.

9. **OG image generation** — auto-generates Open Graph PNG images per page using Takumi. Emits `og:image` and `twitter:image` meta tags.

10. **Generated fallback logo** — when no logo is configured, uses the hosted Holocron AI logo generator so fallback logos share the same Flux-based style as the dashboard.

11. **Sidebar search** — Orama full-text index over all pages with keyboard navigation, wrap-around, and visual highlight. Custom placeholder text via `search.prompt` config.

12. **Dark mode** — class-based dark mode with cookie persistence and a blocking `<script>` that prevents flash of wrong theme. Respects OS preference as fallback. Theme toggle button in navbar.

13. **CSS `@layer holocron`** — all Holocron styles are wrapped in a CSS layer so user styles can override without specificity fights. Uses shadcn v2 CSS variable convention (`--foreground`, `--primary`, `--border`, etc.) for full theme customization.

14. **Redirects** — config-driven URL redirects supporting exact match, named parameters (`:id`), and trailing wildcards (`*`). Query strings are preserved. Emits 301 status.

15. **Base path support** — set `base` in Vite config to mount the docs site under a subpath like `/docs`.

16. **Footer with socials** — configurable footer with logo, social icons (GitHub, Twitter/X, Discord, LinkedIn, etc.), and up to 4 link columns.

17. **Banner** — dismissible top banner with MDX content rendering and configurable background/text colors.

18. **Custom virtual modules** — override `virtual:holocron-config` and `virtual:holocron-pages` for programmatic control over navigation and page content.

19. **Sticky per-section asides** — `<Aside>` components scope their sticky behavior to the section they belong to. `<Aside full>` spans multiple sections. `RequestExample`/`ResponseExample` auto-widen the sidebar grid.

20. **404 page** — renders a styled 404 inside the editorial layout with the missing path, a link home, and `noindex` meta.
