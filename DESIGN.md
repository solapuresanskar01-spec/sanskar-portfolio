# Sanskar Solapure — Premium Bento Portfolio Specification

## Phase and reference note

This document is the Phase 2 design and implementation specification. It supersedes the current mosaic composition, its category tile colors, and its tile-flipping interactions. The portfolio remains a React + Vite application using JavaScript and vanilla CSS.

The screen recording identified by the user is the intended primary reference. It was not available in the current project/session context during this specification phase. The layout below therefore follows the requested page sections and hierarchy, but its exact arrangement, proportions, navigation treatment, and spacing still need visual comparison with that recording before implementation is considered reference-matched. Do not copy another developer's identity or personal information.

## Design principles

- Build a calm, premium interface from rounded rectangular cards arranged on a consistent Bento grid. The dark theme uses neutral black and gray surfaces, orange actions, and restrained cobalt hover borders.
- Let content determine card size and hierarchy. Projects and the hero receive the strongest emphasis; supporting facts and links remain quieter.
- Use a shared spacing, radius, typography, and color system. Align card edges to the grid and keep gutters consistent.
- Use neutral black and gray surfaces in dark mode. Keep the existing orange accent and cobalt hover border. The profile image uses a blue shadow tuned separately for light and dark themes.
- Use subtle borders and soft shadows to separate surfaces. Avoid neon bloom, strong gradients, decorative clutter, and continuous motion.
- Keep every visible claim grounded in the current repository or information supplied by Sanskar. Do not invent experience, awards, statistics, project results, contribution data, or active work.
- Do not carry forward the existing mosaic or any tile-flipping behavior.

## Color tokens

Define the palette once in `src/styles/global.css`. Components and section styles should reference tokens instead of repeating raw colors.

| Token | Light | Dark | Intended use |
| --- | --- | --- | --- |
| `--bg` | `#FFFFFF` | `#000000` | Page canvas |
| `--hero-bg` | `#F7F6F2` | `#0F0F0F` | Hero card |
| `--surface` | `#FFFFFF` | `#0B0B0B` | Cards and controls |
| `--surface-muted` | `#F7F6F2` | `#141414` | Inset areas and quiet hover surfaces |
| `--text` | `#111820` | `#F5F5F5` | Primary text |
| `--muted` | `#68727D` | `#A3A3A3` | Supporting text |
| `--border` | `#E8E6E0` | `#2A2A2A` | Surface boundaries |
| `--accent` | `#F28C28` | `#FF962F` | Primary actions |
| `--accent-hover` | `#DF7818` | `#FFAD58` | Action hover |
| `--nav-bg` | `rgba(255, 255, 255, 0.92)` | `rgba(0, 0, 0, 0.92)` | Navigation surface |

The project GitHub, Contact GitHub, View GitHub, and project Live demo buttons remain neutral in both themes and use their original hover treatment, including a 1px cobalt (`#0047AB`) border. View GitHub keeps its neutral `#181818` hover background, and project cards retain their original hover lift. The hero social pills and contribution graph are unaffected.

The dark primary and muted text colors have at least 7.30:1 contrast against the darkest card surfaces, and black CTA text has at least 9.66:1 contrast against the orange action color. These exceed WCAG AA's 4.5:1 normal-text threshold. Provide at least 3:1 contrast for control boundaries and focus indicators needed to identify an interactive element; decorative card separators may remain subtle. Keep the cobalt hover border and theme-specific blue profile-image shadows as intentional accents.

### GitHub graph colors

The contribution graph is the deliberate exception to the portfolio card palette: preserve the recognizable GitHub-style muted gray empty cells and green activity levels. Prefer the actual day colors and intensity scale returned by GitHub's contribution calendar rather than generating or estimating levels. Keep the graph on a dark/gray neutral inset surface with accessible labels and a legend. Do not recolor its levels cyan or coral.

## Typography

- Use a clean sans-serif family for the interface, such as `Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`; do not add a font dependency or remote font request for this phase.
- Use a clearly differentiated, heavy display treatment for the hero name. Keep supporting text and controls in the same sans-serif family.
- Suggested desktop scale: hero name 56–72px; page/section titles 28–36px; card titles 18–24px; body 16–18px; metadata 12–14px. Use `clamp()` to scale fluidly.
- Suggested mobile scale: hero name 40–52px; section titles 24–30px; card titles 18–22px; body at least 16px; metadata at least 12px.
- Use a compact line-height for display headings and a comfortable 1.45–1.65 line-height for body copy. Avoid all-caps for paragraphs and long labels.
- If a specific display font is important to matching the recording, request or supply its licensed font asset before implementation. No font files currently exist in the repository.

## Spacing, shape, and surface system

- Use a 4px base rhythm: 4, 8, 12, 16, 24, 32, 40, 48, 64, and 80px.
- Desktop grid gap: 20–24px. Tablet gap: 16–20px. Mobile gap: 12–16px.
- Card padding: 24–32px desktop, 20–24px tablet, and 18–20px mobile. Keep text away from card edges.
- Use consistent rounded rectangles: 20–24px radius for large cards and 16–20px for compact cards and controls. Avoid pill-shaped cards.
- Use a 1px cyan-tinted border at low opacity for primary card boundaries and stronger cyan only for hover/focus. Borders must remain visible without reading as neon.
- Use broad, low-opacity shadows to establish depth. Avoid multiple stacked shadows and heavy blur.
- Prefer restrained transitions on color, border, and a small elevation change. Cards must not jump, rotate, flip, expand, or shift neighboring layout on hover.

## Bento grid and desktop composition

Use one centered page container, a maximum width near 1440px, and a 12-column desktop grid. The navbar sits above the page grid. All page sections share the same outer alignment and gutter scale.

The following is the proposed content hierarchy and card map pending comparison with the unavailable recording:

```text
┌────────────────────────────────────────────────────┬──────────────────────────┐
│ HERO: name, role, education, CTA, profile image     │ GITHUB STATS             │
│                                                    ├──────────────────────────┤
│                                                    │ CURRENTLY BUILDING*      │
├────────────────────────────────────────────────────┴──────────────────────────┤
│ CONTRIBUTION GRAPH (wide)                           │ SKILLS & TOOLING         │
├────────────────────────────────────────────────────┴──────────────────────────┤
│ PROJECTS: Smart Campus featured (wide)              │ Other verified projects  │
│                                                     │ in compact cards         │
├────────────────────────┬───────────────────────────┬──────────────────────────┤
│ ABOUT                  │ EDUCATION                 │ OPEN SOURCE*             │
├────────────────────────┴───────────────────────────┴──────────────────────────┤
│ EXPERIENCE* — include only when verified information is supplied             │
├───────────────────────────────────────────────────────────────────────────────┤
│ CONTACT CTA                                                                   │
└───────────────────────────────────────────────────────────────────────────────┘
Navbar above; footer below. *Conditional on verified information being available.
```

### Implemented overview layout

The current page places the Hero first, followed by an overview: GitHub Contributions and Skills sit side by side in the first row; the second row places Learning DSA and GeeksforGeeks Coding Score in equal-width columns at 1200px and wider. The coding cards have equal height and stack below 1200px, with GeeksforGeeks below Learning DSA. At 1200px and wider, their header blocks share an 89px minimum height so the first dashboard panels start at the same vertical position. GitHub Contributions and Skills stack below 900px. Learning DSA and Coding Score use the same `#000000` outer-card background in both themes as GitHub Contributions, with a `1px solid var(--border)` edge, `22px` radius, and `0 12px 30px rgba(0, 0, 0, 0.14)` shadow. Their inset panels use `#282828` and tiles use `#353535`. In both coding cards, the solved panel spans the dashboard width and places its ring/donut beside the level tiles; tiles wrap beneath the ring when they do not fit. LeetCode places the full-width badges strip below solved progress, followed by full-width submissions and its calendar. The badges label/count stay left and the most-recent label/name stay right, wrapping to two lines on narrow panels. The profile action is a direct LeetCode link; dashboard metrics remain visible without hover. The Skills card remains equal in height to the GitHub card and uses a fixed `#19376D` background in both themes, light text, a bright orange eyebrow, and translucent light chips.

### Projects section

The Projects section follows the overview. Its verified content and destinations live in `src/data/content.json` under `projects`, with the fields `badge`, `title`, `description`, `stack`, `repoUrl`, `liveUrl`, `image`, and `imageAlt`. Smart Campus is featured with its image beside its details at 900px and wider, and above its details below 900px. The two CampusCode cards form an equal-height two-column row from 700px, then stack below 700px. If an odd number of secondary projects exists, the last card spans the full row. Keep all project text grounded only in supplied, verified facts: do not infer features, outcomes, metrics, team size, or working authentication.

### Section placement and purpose

1. **Navbar:** A compact top bar with the Sanskar wordmark/name, in-page links, a resume action, and a clear contact CTA. Keep it visually quiet so the hero remains the first focal point.
2. **Hero and profile photo:** The largest initial card. Show “Sanskar Solapure”, the current role label, the existing education card with AISSMS Institute of Information Technology, Pune and expected graduation 2029, and the Projects, Resume, and Email actions. The long hero introduction paragraph is intentionally absent; do not leave an empty paragraph or substitute new copy. Its social row orders GitHub, LinkedIn, LeetCode, then GeeksforGeeks; the final pill links to the verified GeeksforGeeks profile, opens in a new tab, and uses the installed Lucide `Binary` icon rather than a logo or external image. Use the supplied real profile photo in a cropped portrait frame. Its 5px-radius frame uses a `#19376D` drop shadow in light theme and a brighter `#2D709B` glow with a faint 1px ring in dark theme; do not apply filters to the profile image.
3. **GitHub statistics:** A compact card for only verifiable, live public profile metrics (for example, public repository and follower counts if sourced). Label the source and refresh time. If data is unavailable, show a clear unavailable state or omit the metrics; never render fabricated numbers or zero as a fallback.
4. **GitHub contribution graph:** A wide card with a GitHub-style calendar, month/day labels, intensity legend, accessible text summary, and source attribution. Use only real returned contribution data.
5. **Skills and tooling:** A concise card grouping verified skills: C++, Python, JavaScript, React, HTML, CSS, and Supabase. Git, VS Code, DSA learning, or SQL learning may be included only where supported by the current verified profile information; do not assign proficiency scores. Keep GitHub as a profile destination, not a duplicate skill entry.
6. **Currently building:** A supporting card for a project explicitly confirmed as active. Smart Campus is the verified featured project, but the repository does not establish that it is currently in progress. Show this section only if active status is confirmed; otherwise omit the card rather than imply ongoing work.
7. **About:** Keep the existing two sentences unchanged. At 900px and wider, place the introduction and “Ask me about” links in the left 40% and a content-sized “Highlights” card in the right 60%, aligned at their top edges; stack them below 900px. The card contains only the existing Achievements and Strengths rows plus Career objective when its value is non-empty. Omit Education, Technical skills, and Projects rows because those sections appear on the same page. Hide all rows whose values are empty. Style the paragraphs at about `1.0625rem` in the primary text color with comfortable line-height. Ask-me-about tags are 44px-minimum-height links: Smart Campus and CampusCode ReBuild '26 point to Projects, React (learning) points to Skills, and DSA and LeetCode points to Learning. Give each link an accessible destination label, visible hover/focus treatment, and a 96px sticky-header scroll offset for Learning.
8. **Open source:** A card for verified public contributions or maintainership, with direct repository links. The current repository lists personal projects but does not establish external open-source contributions. Hide this card until there are verified contribution details; do not equate a personal GitHub project with outside contributions.
9. **Education:** B.E. / Computer Science Engineering at AISSMS Institute of Information Technology, Pune; expected graduation 2029. Use the degree wording supplied by Sanskar and keep the date clearly marked as expected.
10. **Experience:** Include only verified roles, organization names, dates, and responsibilities supplied by Sanskar. No employment history is currently verified. Omit the section/card until accurate content is available; do not imply that no experience exists.
11. **Projects:** Feature Smart Campus first, followed by CampusCode, ReBuild '26 Round 1 and CampusCode, ReBuild '26 Round 2. Source their text, stack, image alt text, and destinations from the verified `projects` entries in `src/data/content.json`; do not add unverified features, outcomes, metrics, or claims.
12. **Contact:** A clear email-focused CTA using `mailto:solapuresanskar01@gmail.com`, with supplied GitHub, LinkedIn, and LeetCode destinations as secondary actions. Do not publish the phone number from the resume and do not introduce a form without a backend and a defined privacy/handling policy.
13. **Footer:** Name, compact section links, and verified profile destinations. A copyright year may be generated from the current date at runtime. Do not add generic claims or unsupported badges.

Keep the project section the main content showcase after the hero/GitHub overview. Use card spans to create deliberate hierarchy, not an equal grid of identical small cards. Provide enough room for the Smart Campus overview, the other verified project summaries, and their repository actions without making any card depend on hover for essential information.

## Content and link source of truth

- Name: Sanskar Solapure.
- Role: “Software Engineer / CSE Student” is the current hero UI label; do not infer an employment relationship from it.
- College: AISSMS Institute of Information Technology, Pune.
- Degree: Computer Science Engineering.
- Graduation: expected 2029.
- Email: `solapuresanskar01@gmail.com`.
- GitHub: `https://github.com/solapuresanskar01-spec`.
- LinkedIn: `https://www.linkedin.com/in/sanskar-solapure-0150413a1/`.
- LeetCode: `https://leetcode.com/u/sanskarsolapure/`.
- Do not display the phone number contained in the resume anywhere on the page, metadata, or analytics.
- External links should open in a new tab only where useful and use `rel="noopener noreferrer"`.
- Keep project details and links sourced from `src/data/content.json` through the data adapter. Do not add project claims beyond verified facts supplied for each project.

### Editable content and validation

`src/data/content.json` is the hand-editable source for the verified portfolio content:

| Key | Controls |
| --- | --- |
| `schemaVersion` | Content schema version; keep it at `1`. |
| `about.paragraphs` | The two About paragraphs. |
| `about.topics` | Ask-me-about links as `{ label, target }`; targets are `projects`, `skills`, `learning`, `certifications`, `education`, `about`, or `contact`. |
| `highlights.achievements` | Achievement strings shown in the Highlights row. One entry remains plain text; multiple entries appear as a list. |
| `highlights.strengths`, `highlights.careerObjective` | The Strengths and optional Career objective rows. An empty career objective stays hidden. |
| `education` | `institution`, `degree`, the full `graduation` string, `cgpaLabel`, and `cgpaValue`. Both the Hero education block and Education section use this object. |
| `projects` | Ordered project cards with badge, title, description, stack, HTTPS repository/demo URLs, image path, and image alt text. The first is featured; later items use the secondary grid. |
| `skills` | Ordered `{ group, items }` groups displayed by the Skills card. |
| `certifications` | Optional certification entries; starts empty and renders no section when empty. |
| `gfgBadges` | Optional `{ name }` badge entries; starts empty and renders no badge strip when empty. |

`src/data/content.js` defensively imports and normalizes this JSON. It defaults malformed arrays and strings to empty values, drops projects without titles, certifications without both title and issuer, badges without names, and topics with unknown targets. Non-HTTPS URLs are cleared so their items remain visible without a link. The existing data modules adapt these values to their current export shapes; components continue to consume those exports.

`scripts/validate-content.mjs` checks the schema version, required fields, title limits of 120 characters, description and paragraph limits of 600 characters, other short-field limits of 200 characters, HTTPS URLs, topic targets, project image path/extension/existence, control characters, and array limits (12 projects, 20 stack entries per project, 60 certifications, 8 skill groups, 20 items per skill group, 20 achievements, and 8 topics). Run `npm run validate-content` after editing. `npm run build` runs the same validator through `prebuild` and stops with a readable error list if the JSON is invalid. The validator can be pointed at a temporary JSON copy with `CONTENT_JSON_PATH` for testing; it does not modify the source file.

When editing by hand, preserve valid JSON syntax (double-quoted keys and strings, commas between entries, and no trailing commas), copy only verified facts, keep project images under `public/assets/projects/` with an allowed image extension, and use HTTPS destinations. Run the validator before building. Do not use HTML strings or `dangerouslySetInnerHTML`; content is rendered as text.

## Local content editor

Start the local-only editor with `npm run edit`. It opens at `http://127.0.0.1:5180` and starts the Vite development preview at `http://127.0.0.1:5173`. The editor is served from `scripts/editor/ui/`; it is not imported by the React app and is not deployed with the portfolio.

The form edits only the content represented in `src/data/content.json`: About text and topic links, Highlights, Education text including CGPA, project descriptions/details and project images, skills groups, certification details, and GfG badge names. Names, links and contact details, role, profile photo, resume, colors, theme, and layout are not editable. Uploaded project images are resized and converted to WebP in the browser before they are stored under `public/assets/projects/`.

The editor listens only on the IPv4 loopback address. It checks the request host and origin, rejects cross-site page navigation, and requires a fresh random per-launch token for its API. It serves only its three UI files, adds restrictive browser security headers, limits request sizes, validates every content save and restore, and uses an on-disk hash to detect edits made outside the form. Saves first keep a timestamped backup and then replace `content.json` atomically. These checks reduce accidental or browser-originated access; they do **not** protect against software already running on this computer or anyone with access to this PC.

Backups are kept in the ignored `.content-backups/` folder, with the 30 newest retained. Use the editor's Backups selector and Restore action to recover after a bad save; restore validates the backup and first saves the current content as another backup. The editor does not publish automatically. Its optional Publish panel shows the current branch and allowed changed files, runs a production build, asks you to type the branch name, then stages only content and project-image paths, commits them, and runs a normal `git push`. On `main`, it warns that publishing updates the live site. A failed push leaves the commit local so you can retry with `git push`.

The following remain in code rather than `content.json`: the name and role label; contact and social URLs and labels; API usernames and endpoints; navigation, resume actions, learning-card copy, section headings and presentation labels; theme colors, layout, and component behavior.

### Resume asset discrepancy

Use the supplied resume at `public/assets/Sanskar_Solapure_Resume.pdf` for the website resume link and preview. The current repository inspection found `public/assets/Sanskar_Solapure_Frontend_Developer_Resume.pdf` and did not find the requested filename. Keep the existing PDF untouched; do not delete, overwrite, or rename it. Make the supplied file available at the specified path before connecting the UI. Resume controls may offer view/download; do not label the PDF as a WEBP. Keep its phone number private from the site UI.

## GitHub statistics and contribution data

The `api/github-contributions.js` Vercel Function retrieves the public contribution calendar for `solapuresanskar01-spec` through GitHub GraphQL. Do not draw a hand-authored calendar or use random/demo contribution values.

For genuine contribution activity, use GitHub's GraphQL `contributionsCollection.contributionCalendar` and its day `date`, `contributionCount`, `contributionLevel`, and `color` fields. GitHub documents the contribution calendar fields and GraphQL authentication in its [GraphQL user reference](https://docs.github.com/en/graphql/reference/users) and [GraphQL call guide](https://docs.github.com/en/graphql/guides/forming-calls-with-graphql).

GraphQL authentication requires a credential. The GitHub function reads its token from a server-only environment secret and returns only the public fields needed by the UI. Do not use a `VITE_`-prefixed token, embed a token in client JavaScript, commit a secret, or expose it in logs. Vercel documents function runtime environment variables as a place for sensitive values in its [environment variable documentation](https://vercel.com/docs/environment-variables).

Cache the response server-side with a reasonable refresh interval and expose no private-repository contribution details. The user profile is `solapuresanskar01-spec`; display only data GitHub returns for that profile. On request failure, rate limiting, or missing configuration, replace the graph with an honest message such as “Contribution history is temporarily unavailable.” Keep the stats card unavailable/omitted too; do not convert a failed request into zeros or invent an update time. The contribution graph's visible legend and accessible labels must describe the actual data.

The function caches successful responses with `s-maxage=3600` and `stale-while-revalidate=86400`, so the edge cache refreshes at most hourly while a previously fetched public response can be served during revalidation. Local Vite development does not execute Vercel functions; the graph can therefore show its unavailable state when `npm run dev` is used directly.

## LeetCode profile and DSA dashboard

The Learning DSA dashboard uses public, unauthenticated data from `https://leetcode.com/graphql` through `api/leetcode-profile.js`. This is an unofficial LeetCode source, not a supported public API; its schema or availability may change, and requests may be blocked by LeetCode or its bot protection. Never use a session cookie, CSRF token, or login for this profile request. The function selects only verified `matchedUser` submission totals, `allQuestionsCount`, `userCalendar`, and badge fields. The question-progress V2 query supplies the sum of `numFailedQuestions.count` as Attempting in a separate request, so that request can fail without interrupting the rest of the profile response. There is no contest-history request or contest panel.

The charcoal dashboard remains black in both themes. Its full-width solved panel places the segmented ring on the left, with “Solved” and the Attempting count beneath it; three equal Easy, Med., and Hard tiles sit to the right in one row, wrapping below the ring when the panel is too narrow. The full-width badges strip follows: “Badges” and its count on the left, “Most Recent Badge” and its name on the right, wrapping to two lines on narrow panels. Full-width submissions, active days, all-time max streak, and calendar follow below. The ring arcs use LeetCode's Easy `#1CBABA`, Medium `#FFB700`, and Hard `#F63737` colors. Their dim tracks are 20% blends over the `#282828` panel (`#264545`, `#533D24`, and `#512B2B`); the progress arcs and endpoint dots keep the exact LeetCode colors. Difficulty labels use those colors too, except Hard text is lightened to `#FF7777` for WCAG AA contrast on `#353535`; its ring arc remains `#F63737`.

The 365 calendar dates are laid out in UTC from Sunday to Saturday; dates with no returned submission use neutral `#414141` cells on the `#282828` panel and are not activity data. This empty fill has at least 1.4:1 contrast against the panel and remains visibly distinct from blue level 1. Active days use four blue display levels derived from daily submission counts: 1 (`#3D7CAD`), 2–3 (`#438CC3`), 4–6 (`#4C9AD1`), and 7 or more (`#8CC8F0`). Level 1 retains at least 3:1 contrast against the calendar panel. These levels are an interface scale, not values returned by LeetCode. The 14px cells use 4px gaps and 4px corners. The calendar scrolls horizontally only when its content exceeds its container, with the same thin orange scrollbar, arrow buttons, and Firefox fallback as GitHub. Native overflow supports touch swipes and Shift+wheel without remapping a plain vertical wheel. On load it positions the newest week at the end; arrow-key movement keeps one tab stop and scrolls the focused cell into view with `inline: "nearest"`. The legend orders the empty swatch before the four active blue levels, bounded by “Less” and “More”.

### GeeksforGeeks Coding Score

The Coding Score card uses public, unauthenticated data from the unofficial `practiceapi.geeksforgeeks.org/api/v1/user/problems/submissions/` endpoint through `api/gfg-profile.js`. This is not a supported public API; its response schema or availability may change, and requests may be blocked. Never send a cookie, token, or login. The eyebrow uses the official `GeeksforGeeks` casing. The all-difficulties request supplies counts for School, Basic, Easy, Medium, and Hard by counting entries under each difficulty key; a key absent from a successful response is treated as zero. The yearwise request (`getYearwiseUserSubmissions`) supplies a date-to-count map for the current and previous UTC calendar years; the function merges these maps and returns only dates in the last 365 UTC days. The donut levels, in order, are School `#B2F7F9`, Basic `#CEEA98`, Easy `#AED581`, Medium `#FFB74D`, and Hard `#FF7043`; their dim tracks are about 20% opacity over the panel. Positive-count arcs have a thin 2-degree gap between them, while a zero-count level has no arc. The center remains the API's `solved.total`, and all five text-labeled tiles show their real counts, including zero. Keep each tile at least 64px wide: use one row when all five fit, otherwise a 3+2 grid, and wrap the tiles beneath the donut when the ring and tiles do not fit side by side. Hard label text is lightened to `#FF8A65` for WCAG AA contrast; its arc retains `#FF7043`. School, Basic, Easy, and Medium labels retain their level colors. The full-width Problems Solved panel places the donut beside the five tiles; the submissions panel remains below. The UI displays only aggregate counts and daily submissions, never problem names, slugs, or languages. Institute rank, articles, streaks, POTDs, and Activity Score are not returned or shown.

The card uses a segmented difficulty donut and text legend, plus a 365-day UTC submissions calendar with blue levels for 1, 2–3, 4–6, and 7 or more submissions. The calendar is horizontally scrollable, starts at the newest week, and supports one-tab-stop arrow-key navigation. Its panels degrade independently and may use a validated local saved copy. Responses are cached with `s-maxage=3600` and `stale-while-revalidate=86400`; local Vite development does not execute this Vercel function, so the card shows its unavailable state without a compatible function runtime.

The optional GfG badges strip reads `gfgBadges` from `src/data/content.json` through the existing data adapter, an array of `{ name }` items that starts empty. When populated, show the “Badges” label and count plus “Most Recent Badge” with the last item's name in a text-only strip below the solved panel. When empty, render no strip or empty-state message.

### About, Education, Contact, and Footer

After the existing overview rows, the page presents Certifications only when its data array is non-empty, then About, Education, Contact, and the footer. About, highlights, education, certifications, and badge values come from `src/data/content.json`; Contact details remain in code. All content must contain only verified facts supplied for this portfolio; do not infer or invent additional content. Each section uses the shared theme-aware card surface, border, and radius tokens. The education card reuses the hero graduation-cap icon. Contact provides only the supplied email, LinkedIn, and GitHub links; it does not collect form data. The footer contains only the current-year copyright and a Back to top link.

The About section keeps its existing eyebrow, heading, and two paragraphs. At 900px and wider, the introduction and linked “Ask me about” tags occupy the left 40% and a content-sized “Highlights” card occupies the right 60%, with top edges aligned; below 900px they stack in that order. The paragraphs use `1.0625rem` primary-color text and comfortable line-height. The card rows adapt the `highlights` object in `src/data/content.json`; keep Achievements and Strengths, and render Career objective only when its value is a non-empty string. A single achievement remains plain text; multiple achievements use a plain unordered list. Empty values stay hidden. Topic links come from `about.topics`, have a 44px minimum height and accessible destination labels, and navigate to their validated targets below the sticky navbar. The Learning wrapper uses a 96px scroll offset.

The standalone Certifications section follows the wrapper containing the LeetCode and GeeksforGeeks Learning cards and appears immediately before About. It renders nothing—not even a section or heading—while `certifications` in `src/data/content.json` is an empty array. When populated, it is a full-width card using the Education card's theme-aware surface, border, radius, and shadow treatment, with the Lucide `Award` icon, a `CERTIFICATIONS` eyebrow, and the existing section-heading style. Required item fields are `title` and `issuer`; optional fields are `year`, `url` (HTTPS only), and `project`. Items form a responsive grid of three columns at 1100px and wider, two at 700px and wider, and one below 700px. Each rounded item shows its bold title and a muted metadata line from the fields that exist, joined by ` · `. Items with an HTTPS URL are a single safe new-tab link with an external-link icon, an accessible label, visible keyboard focus, a cobalt hover border, and a 44px minimum height; items without a URL are plain non-interactive tiles. Show the first six items, then use a 44px See more/See less button with `aria-expanded` and `aria-controls` only when more than six exist. Links must go to issuer verification pages, not self-hosted certificate files. Keep titles and metadata untruncated and wrapping without horizontal overflow.

No optional content section appears after Contact, and the six-link navigation ends at Contact. Contact remains the active navigation item at the page bottom.

`api/leetcode-profile.js` accepts GET only, times out each upstream request after about eight seconds, rejects GraphQL errors even when returned with HTTP 200, validates normalized numeric fields, and emits a separate generic blocked response for challenge pages. It caches successful public results with `s-maxage=3600` and `stale-while-revalidate=86400`: one-hour freshness limits upstream traffic, while the one-day stale window lets an edge cache serve the last successful response during refresh. Errors are not cached as successful data. The browser may keep a validated last-successful response in local storage and identifies it with its saved date; missing fields display as unavailable rather than as zero. Legacy saved payloads may contain ignored contest data. Vite development does not run either Vercel function, so live API behavior must be checked after deployment or through a compatible local function runtime.

## Responsive behavior

Use content-first CSS Grid and Flexbox. Prevent page-level horizontal scrolling at all breakpoints. Cards should reflow and grow vertically; do not crop essential copy to preserve desktop proportions.

### Desktop: 1200px and wider

- Center a 12-column grid in a max-width container (about 1440px).
- Use 20–24px gutters and consistent outer padding.
- At 1200px and wider, place Learning DSA and GeeksforGeeks Coding Score in equal-width columns with equal height; below 1200px, stack Coding Score beneath Learning DSA.
- Hero: 8 columns; GitHub stats and conditional current-build card: 4-column right rail.
- Contribution graph: 8 columns; skills: 4 columns.
- Projects: 12-column section. Feature the Smart Campus image-and-details card first, followed by two balanced CampusCode cards.
- About, Education, and conditional Open Source cards can each use 4 columns. Experience occupies a balanced span only when content exists.
- Contact can span the full grid as a distinct CTA band.

### Tablet: 640–1199px

- Use an 8-column grid with 16–20px gaps and reduced outer padding.
- Keep Learning DSA and Coding Score stacked throughout the tablet range below 1200px, with Coding Score directly below Learning DSA.
- Hero and stats may use a 5/3 split when both cards remain readable; otherwise stack them.
- Contribution graph spans all columns; skills may sit beside a compact stats/current-build card only if their content remains readable.
- Keep Smart Campus first and visually featured. Put the CampusCode cards in two columns when each is at least 700px wide; stack them below that breakpoint.
- Reflow About, Education, Open Source, and Experience to two columns, then one where needed.

### Mobile: below 640px

- Use a single-column layout with 12–16px gaps and 16–20px page padding.
- Keep Learning DSA and Coding Score in a single-column stack, with Coding Score directly below Learning DSA.
- Order content: Navbar, Hero, GitHub stats, contribution graph, Skills, conditional Currently Building, Projects (Smart Campus first), overview rows, conditional Certifications, About, Education, conditional Open Source, conditional Experience, Contact, Footer.
- Keep all project cards full width and tall enough for their title, summary, and action. Stack rather than squeeze.
- Crop the profile image to a square or portrait frame without stretching; use the monogram fallback if no portrait was supplied.
- Scale headings with `clamp()` and allow normal text wrapping. Keep buttons at least 44px high and avoid horizontal scrolling except within a deliberately scrollable graph if a user elects that design.
- Replace desktop navigation links with a compact menu button. The menu must expose its expanded/collapsed state, provide large tap targets, close after a section link is selected, and remain keyboard operable. Keep a visible email CTA accessible without opening the menu if the reference supports it.

## Navigation and interaction behavior

- Use semantic in-page anchor links for Projects, Skills, About, Education, and Contact; include Experience only when a verified Experience section is rendered.
- Navbar behavior should follow the recording once it is available. Provisional behavior: normal document flow or a restrained sticky bar with a solid/mostly opaque background; no large blur. If sticky, offset anchor targets so headings are not hidden.
- Use native smooth scrolling for section links, but disable smooth scrolling under `prefers-reduced-motion: reduce`.
- Cards are informational surfaces, not buttons unless they contain a clear action. Do not make a whole card clickable when it contains multiple links. Use explicit project links/actions and a visible `:focus-visible` state.
- Card hover: subtle border brightening, slight elevation (around 2–4px), and a small shadow change. No scaling that shifts or overlaps content, no flip, no fullscreen expansion, and no pointer-following effect.
- Buttons: change background/contrast and border smoothly. Primary CTA uses coral with dark background text. Provide visible hover, active, disabled, and focus states.
- Project cards: show project title and concise verified summary without requiring hover. Use explicit repository link; if a valid live demo is later confirmed, a separate “Live demo” action may be shown. Do not fabricate a demo URL.
- Contact action uses the verified `mailto:` address. Do not collect or transmit form data.
- External social/repository actions must have understandable labels and safe new-tab attributes.
- Do not carry forward the current tooltip or independent tile-flip interactions unless the supplied recording explicitly shows equivalent behavior and accessibility is preserved.

## Accessibility and motion

- Use a single native `<h1>` for “Sanskar Solapure”; use hierarchical section headings (`<h2>`, then card `<h3>` as appropriate).
- Use `<header>`, `<nav>`, `<main>`, `<section>`, and `<footer>` landmarks. Give repeated sections clear accessible names.
- Use anchors for navigation/destinations and buttons only for actions. All links and menu controls must work by keyboard and touch.
- Provide a clear cyan `:focus-visible` outline with adequate offset and contrast. Never remove browser focus without a replacement.
- Do not use color alone to convey graph intensity or status; include labels, a legend, and an accessible text alternative for the graph.
- Supply meaningful alt text for the portrait and project image, or empty alt text when an image is decorative. Do not use the Smart Campus screenshot as the profile portrait.
- Maintain WCAG AA contrast for text and visible control states. Do not put secondary text over the primary background without rechecking its contrast.
- Respect `prefers-reduced-motion`: remove nonessential card movement, smooth scroll, and entrance animation. Keep state changes immediate and all content available.
- Ensure the mobile menu is announced with `aria-expanded` and `aria-controls`; ensure its state is understandable without visual animation.
- Avoid hover-only instructions, content, metrics, or controls.

## Recommended React architecture

Keep the project in React, Vite, JavaScript, and vanilla CSS. Reorganize only where it reduces coupling; avoid adding a component library or animation package.

```text
src/
  App.jsx
  main.jsx
  components/
    Navbar.jsx
    BentoGrid.jsx
    BentoCard.jsx
    HeroCard.jsx
    GithubStatsCard.jsx
    ContributionGraph.jsx
    SkillsCard.jsx
    ProjectCard.jsx
    AboutCard.jsx
    EducationCard.jsx
    ContactCard.jsx
    Footer.jsx
  data/
    content.json
    content.js
    hero.js
    profile.js
    projects.js
    skills.js
    certifications.js
  hooks/
    useReducedMotion.js (only if shared behavior requires a hook)
  styles/
    tokens.css or global.css
    layout.css
    components.css
public/
  assets/
    smart-campus.png
    Sanskar_Solapure_Resume.pdf (once supplied at this path)
    [profile photo only after supplied]
api/
  github-contributions.js (GitHub GraphQL Vercel Function)
  leetcode-profile.js (unofficial public LeetCode GraphQL Vercel Function)
scripts/
  validate-content.mjs
```

The current overview implementation includes `GitHubContributions.jsx` and `LearningCard.jsx`; the latter owns LeetCode loading, saved data, accessible interactions, and its dashboard panels. The two calendars remain separate because GitHub provides a complete week/day calendar and LeetCode provides a sparse epoch-keyed count map. Keep `main.jsx` as the React bootstrap and static Learning DSA copy in `src/data/learning.js`.

## Implementation and verification sequence

1. Confirm the recording/reference is available and reconcile the exact card placement, navbar behavior, and spacing against this provisional map.
2. Confirm the resume path and supply a real profile photo or approve the monogram fallback. Confirm whether Smart Campus is actively being built and provide verified experience/open-source details if those cards should appear.
3. Keep GitHub GraphQL credentials server-only. LeetCode profile data is fetched publicly and unauthenticated; verify its unofficial GraphQL availability without sending login credentials.
4. Update the React component structure and semantic navigation; replace mosaic/flip UI with the Bento layout.
5. Establish color, type, spacing, radius, and responsive tokens in shared CSS.
6. Add verified content and explicit destinations. Check that the phone number is absent from UI, metadata, and bundled client text.
7. Preserve the two serverless data routes' caching, loading/error states, accessible calendars, and honest unavailable states.
8. Verify desktop, tablet, and mobile card order, wrapping, page overflow, focus visibility, keyboard/touch navigation, reduced motion, contrast, links, resume delivery, and honest data fallbacks. Then run `npm run lint` and `npm run build`.

## Open items before implementation

- The primary recording/reference needs to be available in the implementation context to validate exact composition and navigation behavior.
- The supplied resume path is `public/assets/Sanskar_Solapure_Resume.pdf`, but that exact file was not found during this inspection. The existing `public/assets/Sanskar_Solapure_Frontend_Developer_Resume.pdf` was left untouched; provide the supplied file at the requested path before implementation.
- No profile photo is present. Supply one or use the `SS` monogram fallback.
- Confirm whether Smart Campus is currently active work. The repository verifies it as a featured project, not an in-progress status.
- No employment history or outside open-source contribution details are verified. Supply any content that should appear in those sections; otherwise those cards stay omitted.
- GitHub contribution data needs a valid server-only token in the deployed Vercel environment. Local Vite does not run either API function.
- LeetCode's unauthenticated GraphQL endpoint is unofficial and may change or block server requests; Vercel-side access remains unverified.
- The repository has no valid live-demo destination configured in project data. Only add one after its URL and availability are verified.
