# Adding a module

A module is a self-contained feature area (Scheduling today; inventory, travel, budgets later). The shell
builds the sidebar and the routes from a registry, so a module never edits the shell.

## What a module is allowed to do

- Read core through hooks: `useAuth()`, `usePeople()`, `useSeasons()`, `useEvents()`.
- Store its own records, scoped to the active season, normally attached to an event by `eventId`.
- Own its pages, its nested routes and its store.

## What it must not do

- Create or change core records (people, seasons, events) except through the core stores and their
  permissions.
- Keep its own copy of a core concept. If two modules need the same thing, it belongs in core.
- Decide access by looking at `user.role`. Add actions to `can()`.

## Checklist

1. **Shared**: add types and zod schemas in `shared/src/<module>.ts`, export them from `shared/src/index.ts`.
   Add the module's actions to `shared/src/permissions.ts` and to [permissions.md](permissions.md).
   Put pure logic here with tests.
2. **Server**: add a table in `server/src/db.ts` with a foreign key to its parent
   (`REFERENCES events(id) ON DELETE CASCADE`) so deletes clean up. Add a store in `stores.ts`, a router in
   `server/src/routes/`, and mount it in `server/src/index.ts`. Every route authorises and validates.
3. **Web**: create `web/src/modules/<name>/` with
   - `index.tsx` exporting an `AppModule` (see `web/src/core/modules.ts`): id, name, path, icon, optional
     `minRole`, and a root `page` component that wraps its provider and its nested `<Routes>`;
   - a store built on `useCollection` + `apiCollection`;
   - its pages, **in the app's page shape** (see "Page shape" in [conventions.md](conventions.md)): if the
     module is about events, its index route redirects to `useModuleEvent('<id>').landing` and its page
     title is the `EventSwitcher`. Do not add a page that only lists events to choose from.
4. **Register** it in the `MODULES` array in `web/src/modules/index.ts`. Order there is the sidebar order.
5. **Document** its rules in [domain.md](domain.md).

`web/src/modules/scheduling/` is the reference implementation.

`web/src/modules/gameday/` is the example of a module with **no data of its own**: it reads core events
(including their day info) and wraps its routes in the Scheduling module's `SchedulingProvider` to read
schedules. Reading another module's store like this is allowed; writing its records is not.

## Student visibility

Students see modules only. Decide explicitly what a student may see in yours, enforce it on the server by
filtering what the API returns, and set `minRole` on the module if students should not see it at all.
