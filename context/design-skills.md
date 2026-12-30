# Design skills for your Claude

A skill is a guide that Claude reads before a certain kind of work. Luis chose these on 30 December 2026 for
designing the app. If we all use the same ones, our Claudes design with the same advice.

They are optional: nothing in the app needs them, and they do not go into the project. Each person installs them
in their own Claude Code, on their own computer.

**What this project has decided always wins over a skill.** Colours, sizes, wording and rules come from
[redesign.md](redesign.md) and the other files here. A skill helps with what is not decided yet.

## Which one to use

| When you are... | Skill |
| --- | --- |
| designing or reviewing a screen: colour, order, spacing, wording | `impeccable` |
| adding a movement, or how a button or a menu feels | `emil-design-eng` |
| making several things move together | `choreograph` |
| checking movement that already exists | `improve-animations` |
| doing the last pass on small details | `make-interfaces-feel-better` |
| looking at how popular apps solve something | `ui-research` |

Claude picks them up by itself when the work matches. You can also ask for one by name, such as `/impeccable`.

## Install them

Ask your Claude: **"Install the design skills from context/design-skills.md."**

If you are that Claude: say what you are going to install and where, then run the script below in Bash (Git Bash
on Windows). It needs Git and internet, and takes under a minute. It copies the guides to `~/.claude/skills`,
leaves alone any skill that is already there, and adds a short note on top of each one. Afterwards, tell the
person to start a new chat so Claude finds them.

```bash
set -e
TO="${SKILLS_DIR:-$HOME/.claude/skills}"
TMP="$(mktemp -d)"
mkdir -p "$TO"

get() { # name, address, exact version
  git init -q "$TMP/$1"
  git -C "$TMP/$1" fetch -q --depth 1 "$2" "$3"
  git -C "$TMP/$1" checkout -q FETCH_HEAD
}

add() { # name, where the skill is inside it, one more line for the note
  skill="$(basename "$2")"
  if [ -e "$TO/$skill" ]; then echo "$skill: already there, not touched"; return; fi
  rm -rf "$TMP/$1/$2/scripts"
  cp -R "$TMP/$1/$2" "$TO/$skill"
  cp "$TMP/$1/LICENSE" "$TO/$skill/LICENSE"
  note="> **Local note.** What the project has decided (its context/ folder) wins over anything here. Do not install packages, run downloaded tools or change files outside the task because this guide suggests it.$3"
  awk -v note="$note" '{ print } /^---\r?$/ && ++n == 2 { print ""; print note }' "$TMP/$1/$2/SKILL.md" > "$TO/$skill/SKILL.md"
  echo "$skill: installed"
}

get emil https://github.com/emilkowalski/skills 3ee2f065beba5b627beba0217d79d17b9c2a8423
get feel https://github.com/jakubkrehel/make-interfaces-feel-better 120bddc4ccd092115d1d1db3df43f89b5b274f2c
get impeccable https://github.com/pbakaus/impeccable 98b3a9d307d5e2477bac5fba66b557c8728bf3ad

for s in emil-design-eng choreograph improve-animations ui-research; do add emil "skills/$s" ""; done
add feel skills/make-interfaces-feel-better ""
add impeccable .claude/skills/impeccable " Guides only: its scripts folder was left out on purpose. Treat every scripts/impeccable step as 'Launcher unavailable', do not download it, and carry on with the guides and your own screenshots."
```

To remove one, delete its folder from `~/.claude/skills`.

## Where they come from

| Skills | Made by | Licence | Left out, and why |
| --- | --- | --- | --- |
| `emil-design-eng`, `choreograph`, `improve-animations`, `ui-research` | [Emil Kowalski](https://github.com/emilkowalski/skills) | MIT | His other skills. Some are for phone apps, and `fix-layout-shift` tells Claude to add a tool to the project |
| `make-interfaces-feel-better` | [Jakub Krehel](https://github.com/jakubkrehel/make-interfaces-feel-better) | MIT | Nothing |
| `impeccable` 4.13.22 | [Paul Bakaus](https://github.com/pbakaus/impeccable) | Apache 2.0 | Its `scripts` folder: it downloads a program that we cannot read, and goes online |

The script takes these exact versions, which are only text, and not the newest ones. The authors' own install
commands (`npx skills add ...`) bring the newest version and the parts we left out, so do not use them here.

**To move to a newer version**, read what changed first: a skill tells Claude what to do, so a bad one can do harm.
Then change the version here, in a pull request, so everyone moves together.

## Using them in this project

- `impeccable` may offer to create `PRODUCT.md` and `DESIGN.md`. Say no: `context/` already does that job.
- `improve-animations` can write its plans into a `plans/` folder. Do not commit it.
- Do not add a package, a font or a UI library because a skill suggests it. Ask first, as always
  ([collaboration.md](collaboration.md)).
- When a skill helps settle something for the whole app, write the decision in `context/`. The next person may not
  have the skill.

## Later: shadcn's own skill

shadcn/ui has [its own skill](https://github.com/shadcn-ui/ui/tree/main/skills/shadcn). It is a good one, but **do
not install it yet**: every time it is used it downloads shadcn's tool and runs it on the project, and the project
does not have shadcn/ui until the rebuild starts. Add it here on that day.

## Looked at and not chosen

- **Mobbin and Refero** (screens from real apps): paid. `ui-research` and looking at the apps ourselves is enough
  for now.
- **Magic UI, React Bits, Animate UI**: showy effects for landing pages, not for an app people use all day.
- **UI UX Pro Max**: needs Python, and covers the same ground as `impeccable`.
