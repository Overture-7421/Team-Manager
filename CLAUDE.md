# Overture Team Manager

Before changing anything, read `context/README.md` and the files it points to. They hold the project's
rules: domain, permissions, architecture, conventions, and how to add a module.

Several people work on this project, each with their own Claude. Read `context/collaboration.md` first and
follow it on every change. The short version:

- Never commit or push to `main`. One small change per branch (`yourname/what-it-is`), then a pull request;
  Luis reviews and merges.
- Change only what the task needs. New features go in their own module folder. Add to shared files
  (`shared/`, `web/src/components/ui/`, `context/`...); do not rewrite them.
- Never force-push, discard work, weaken a check, or commit the database or secrets.
- If a product rule is unclear or in the way, ask the person. Do not invent or change a rule.
- Explain what you did in plain language, and report the real result of every check.

Non-negotiables (details in `context/`):

- Access decisions go through `can()` in `shared/src/permissions.ts`, enforced on the server, mirrored in the UI.
- Roster, Seasons and Events are core. Everything else is a module.
- Students see modules only, and only published content.
- Every page follows the same shape (title or event switcher, scope buttons, tabs, content). A module opens
  straight on its content; no page exists only to pick something. See "Page shape" in `context/conventions.md`.
- UI uses design tokens from `web/src/index.css`, never raw palette classes; both themes must work.
- Domain types and validation live in `shared/`.
- Scheduling has two views: Plan (build) and Live (run the day). Live never edits the plan.
- Verify with `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, and `npm run e2e` for scheduler or shared UI changes.
- When a rule changes, update `context/` in the same change. When what people see or may do changes, also update `guide/guide.template.html` and run `npm run guide`.
