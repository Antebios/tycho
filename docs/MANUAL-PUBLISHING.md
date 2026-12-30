# Maintaining the user manual

Edit [the topic files](manual/index.md) once. Vite bundles them for offline
Help and MkDocs publishes only `docs/manual/`. The [old entry](USER-MANUAL.md)
is a pointer, not a second copy. Link to a topic directly; old fragments on
the single-file URL cannot select a section in another file.

## Author a topic

1. Use `NN-topic-title.md` with a unique two-digit position and one first-line
   `# Topic Title`. Match the lowercase, hyphenated Help ID. Both readers
   sort by filename. Keep existing names and IDs stable; changing either
   requires checking inbound links and contextual Help routes.
2. Use `##` for sections and `###` for subsections. Use ordinary Markdown
   tables, lists and fenced code, not raw HTML or site-only syntax. Write to
   "you", use exact UI labels and shortcuts, and describe current behavior.
   Keep release planning, implementation notes and TODOs outside the manual.
3. Link between topics with relative `.md` paths and optional fragments.
   Use meaningful labels: desktop Help renders links as plain text and only
   opens external references approved in the app's curated catalog.
4. Link new pages from [the website home](manual/index.md). It is not a
   desktop Help topic. Update the ordered topic contract in
   [helpContent.test.ts](../tests/unit/helpContent.test.ts). Verify search,
   the dock and relevant dialog buttons with `bun run test:ts tests/unit/helpContent.test.ts`
   and the affected Help workflows.

## Preview the site

From the repository root, use a separate Python environment (CI uses 3.12):

```sh
python3 -m venv .venv-docs
source .venv-docs/bin/activate
python -m pip install -r docs/requirements.txt
mkdocs build --strict
mkdocs serve
```

On Windows use `py -3.12 -m venv .venv-docs` and
`.\.venv-docs\Scripts\Activate.ps1` in PowerShell. Follow the local URL
printed by MkDocs. Check navigation, search, tables, examples and shortcuts
in both color schemes. Do not commit `site/` or the virtual environment.
Desktop and web app builds require neither Python nor generated Markdown.

## Publication

See [GitHub Pages](CI_CD_PIPELINE.md#user-manual-on-github-pages) for
setup, version labeling and triggers. One site serves the last deployment;
the installed app always carries its own build's manual.
