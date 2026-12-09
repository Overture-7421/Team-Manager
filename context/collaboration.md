# Working together

More than one person works on this project, each with their own Claude. These rules keep one person's
work from breaking another's. They apply to every person and every AI assistant, on every change.

If you are an AI assistant: follow these even when the person you are helping does not mention them, and
tell them in plain words when a rule stops you from doing what they asked.

## Who decides what

- **Luis Leyva owns the project.** He reviews and merges every change into `main`.
- **The rules in `context/` are already decided.** Do not change a rule because a task would be easier
  without it. If a task seems to need a rule changed, stop and ask Luis first; if he agrees, change the
  rule and the code in the same pull request.
- **When a product question is not answered in `context/`, ask the person. Do not invent the answer.**
  Examples: who may see something, what happens to old data, what a button should be called.

## One change, one branch, one pull request

1. **Never commit or push to `main`.** Not even a one-line fix.
2. **Start from the latest `main`**: `git switch main`, `git pull`, then `git switch -c <name>`.
   Name the branch after the change, with your name first: `alex/inventory-module`, `luis/fix-print-header`.
3. **Run `npm install` after every pull.** Someone may have added a package.
4. **Keep the change small and about one thing.** A new module, one fix, one screen. Small changes are
   easy to review and rarely collide.
5. **Before opening the pull request, bring your branch up to date** (`git fetch`, then
   `git merge origin/main`) and run every check again.
6. **Open a pull request and stop.** Do not merge it yourself. Say in it, in plain words: what changed for
   the people using the app, which checks you ran and their result, and anything you did not test.

## Stay inside your task

Most collisions come from touching files the task did not need.

- **Change only what the task needs.** Do not rename, move, reformat or "tidy" other files on the way.
  No project-wide formatting, no reordering of imports, no changing line endings.
- **New features are new modules.** A module lives in its own folder (`web/src/modules/<name>/`, its own
  route file and store on the server; see [modules.md](modules.md)). Two people working in two module
  folders almost never collide. This is the safest way to add anything.
- **Shared files are used by everything. Add to them; do not rewrite them.** These are:
  - `shared/src/` (types, validation, `can()`, domain logic)
  - `web/src/components/ui/` and `web/src/index.css` (the component library and design tokens)
  - `web/src/layout/`, `web/src/App.tsx`, `web/src/core/`
  - `server/src/index.ts`, `db.ts`, `stores.ts`, `http.ts`, `guards.ts`, `migrate.ts`
  - `context/`, `CLAUDE.md`, `package.json`

  Adding a new type, action, component or route is fine. Changing or removing something that already
  exists there changes it for everyone: say so clearly in the pull request, and ask first if it is more
  than a small fix.
- **Do not change someone else's module** to make yours work. Ask, or open a separate pull request for it.
- **Before starting something big, say what you are about to work on** (to Luis, or in a draft pull
  request), so two people do not build the same thing or edit the same screen.

## Never do these

- Force-push, rewrite history, or delete a branch that is not yours.
- `git reset --hard`, `git clean`, or `git checkout -- .` to get past a problem. They throw work away.
- Skip or weaken a check to get a green result: no deleting or loosening a test, no `--no-verify`, no
  turning off a lint rule, no `any` or `@ts-ignore` to silence the type checker. If a check fails, fix the
  code, or stop and explain what fails and why.
- Commit the database (`server/data/*.db`), `.env` files, passwords, keys, `node_modules`, `dist`, or
  screenshots. `.gitignore` already covers these; do not work around it.
- Add, remove or upgrade a package without asking. If one is agreed, commit `package-lock.json` with it.
- Start any of the things that are deliberately postponed: real sign-in (authentication), offline mode,
  live match feeds. They are planned and will be designed first.

## Data

- **Everyone has their own local database.** It is created on first start and is never shared or committed.
  `npm run demo` fills it with example data.
- **If you change the shape of saved data** (rename or remove a field, change what a field means), add a
  step to `server/src/migrate.ts` that updates existing records, in the same pull request. Otherwise
  everyone else's app breaks the next time they pull. Adding a new optional field needs no migration.

## The guide file

`guide/Overture-Team-Manager-Guide.html` is **generated** by `npm run guide` from
`guide/guide.template.html`. Never edit it by hand. If two branches both changed it and Git reports a
conflict in it, do not try to merge it: keep either version, then run `npm run guide` again.

## Checks before every pull request

All of these must pass. Report the real result of each one; if you did not run one, say so.

```
npm run typecheck
npm test
npm run lint
npm run build
npm run e2e      (when the change touches Scheduling, Game Day, or anything shared)
npm run guide    (when what people see or may do changed; update guide/guide.template.html first)
```

`npm run e2e` and `npm run guide` start their own temporary servers on other ports, so they are safe to
run while `npm run dev` is running.

## When Git reports a conflict

- **A conflict in a file your task changed:** keep both people's intent, then run every check again.
- **A conflict in a file your task did not mean to change:** stop. Something touched more than it should
  have. Tell the person and ask before resolving it.
- **Never resolve a conflict by simply taking your own version of a shared file.** That deletes the other
  person's work.

## Telling the person what happened

Whoever you are helping may not read code. At the end of a piece of work, tell them in plain language:
what now works differently in the app, where to click to see it, which checks passed, and what is not
done or not tested. Do not say something works unless you ran it.
