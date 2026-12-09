# Overture Team Manager

Before changing anything, read `context/README.md` and the files it points to. They hold the project's
rules: domain, permissions, architecture, conventions, and how to add a module.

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
