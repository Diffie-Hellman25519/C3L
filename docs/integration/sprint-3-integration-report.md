# Sprint 3 Integration Report — All Modules

**Branch:** `integration/sprint-3-all-modules`  
**Base:** `Diffie-Hellman25519/C3L` `main` at `f06bddc`  
**Class origin merged:** `JGreyScales/C3L` `main` at `94ea497`  
**Status:** integration checks pass; Module 10 verified end to end.

## Purpose

Test Module 10 (Attendance & Participation Tracking) against the final Sprint 3 work from the other module teams, using the same host application and test suite that will be merged into the class origin. This branch is a test integration, not a replacement for the team branches.

## Branches merged

| Module | Source branch | Source commit | Merge commit | Result |
|---|---|---|---|---|
| 10 Attendance | `arda/feature/attendance-sprint-3-plan` | `4abf498` | `fdb15a5` | Clean; placeholder `index.ts` deleted, real `index.js` added |
| 2 Courses | `jas/feature/catalog-search`, then `jas/main` | `2502bfd`, `e4c9339` | `2f51231`, `bdb55d5` | Clean; catalog search, persistence, dashboard search |
| 3 Content | `jaydev/feature/content-s3-presentation-demo` | `b3737d4` | `236f34a` | 4 conflicts; took Module 3 Sprint 3 versions |
| 4 Assignments | `ameer/docs/m04-sprint3-final` | `21d6f7f` | `c44523c` | 7 conflicts in stale Module 2/3 copies; kept integrated versions |
| 8 Notifications | `barkell/main` | `7643c5a` | `53feec1` | Clean; auth, messages, conversation tests |
| 6 Gradebook | `modular/main` | `5f283f4` | `3941936` | Clean; C# API, Razor pages, Docker, static assets |

Module 1 and Module 7 were already in the class origin. Modules 5, 9, 11, and 12 had no Sprint 3 branch to merge. The Module 8 demo-only branch was skipped because its commit says “Demo page, not to be PR'd DO NOT PR”.

## Conflict resolutions

**Module 3 merge (4 files).** `src/modules/03-content/index.ts`, `module.integration.test.ts`, `module.model.ts`, and `module.service.ts` conflicted with the older origin Sprint 2 router. Resolved by taking the Module 3 Sprint 3 branch versions.

**Module 4 merge (7 files).** The branch carried older copies of Module 2 (`index.test.ts`, `index.ts`, `views.ts`) and Module 3 (`index.ts`, `module.integration.test.ts`, `module.model.ts`, `module.service.ts`). Resolved by keeping the integrated Module 2/3 Sprint 3 versions. Module 4’s own files merged cleanly.

No conflict markers remain.

## Verification

Environment: Bun `1.4.3`.

```text
bun install      48 packages installed
bun run check    lint + typecheck + test + sanity
```

Results:

- Biome lint: passed after excluding Module 6’s vendored `wwwroot` tree.
- TypeScript: `tsc --noEmit` passed.
- Tests: **682 passed, 0 failed, 2,208 assertions, 69 files**.
- Module sanity: **all 12 modules OK**.
- Every module root returned HTTP 200.

### CI/CD and SonarQube changes

The integration branch now has two workflows:

- `ci.yml` runs on every push and pull request. It pins `actions/checkout` and `setup-bun` by commit SHA, uses Bun `1.4.3`, installs with `--frozen-lockfile`, and runs lint, type check, tests, module sanity, and advisory formatting.
- A separate `gradebook` job installs .NET `10.0.x` and runs the C# Gradebook tests. This closes the gap where Module 6 was never executed by the Bun suite. The job is not verified locally because the container's `dotnet` installation is incomplete.

SonarQube Cloud now runs on every push, not only `main`, with a guard that skips fork pull requests because they do not receive the `SONAR_TOKEN` secret. The scanner scope was corrected:

- `src/**/*.test.js` is excluded from production analysis, matching the existing `.test.ts` rule. Module 10's three test files are JavaScript.
- `**/wwwroot/**`, `**/bin/**`, `**/obj/**`, and `**/GradebookAPI.Tests/**` are excluded so vendored Bootstrap/jQuery and generated .NET output are not counted as application code.
- The gate waits only on `main` and pull requests into `main` (`-Dsonar.qualitygate.wait=true`). Feature and integration branches still scan and report, but a branch with known work in progress does not fail the workflow.

The first Sonar run on this branch is the real test of that scope. The merged Bun coverage is **93.09% of lines (5,159 / 5,542)**; Module 10 is 100% except `router.js` at 94.74%. The C# Gradebook is not analyzed by the JavaScript/TypeScript scanner, and no .NET coverage report is wired in yet, so Module 6 coverage is absent from Sonar.

### Module 10 functional checks

Course `INT101`, date `2026-12-03`:

| Requirement | Check | Result |
|---|---|---|
| Record attendance | Saved `s1` present, `s2` unexcused | IDs 1 and 2 |
| Attendance history | Filtered by course/student | Both rows returned |
| Excused/unexcused | Corrected `s1` from present to excused | Same row ID 1; one row only |
| Participation | Score 4 corrected to 2; second activity score 5 | Same row ID 1; second row ID 2 |
| Statistics | Course totals | 2 marks, 1 excused, 1 unexcused, 7 participation points, average 3.5 |
| Reports | Attendance report and CSV | 2 student rows; CSV download 200 |
| Validation | Status `maybe` | HTTP 422 |
| Persistence | Restart the app, query again | Both attendance rows survived |

### Module 10 review fixes

- Participation scores are validated as whole numbers 0-5, or a single digit string from a form. Hexadecimal, binary, floats, and leading-zero strings are rejected.
- OpenAPI request limits now match business validation: course/student 50, notes 300, activity 100, score one digit.
- History date filters trim surrounding whitespace before validation.
- Participation scores and fallback status labels are HTML-escaped even though database constraints normally prevent invalid values.

Remaining documented limits: course and student IDs are case-sensitive by design, unknown legacy statuses are not normalised, malformed form posts return JSON, and the module has no authentication or enrollment check.

### Remaining limitations

- **Module 6 was not executed locally.** The C# Gradebook needs .NET; the container has Docker 29.1.3 but its `dotnet` installation is incomplete. Its files merged cleanly, the TypeScript host still loads all modules, and a .NET CI job is now configured, but the C# API/Razor UI is outside the local Bun test run.
- **Modules 5, 9, 11, and 12 are still placeholders.** No Sprint 3 branches were available.
- **No cross-module identity/enrollment integration.** Module 10 still uses free-text course/student IDs and has no authentication, matching its documented limit #5. Module 8’s auth code is loaded but is not enforced by Module 10.
- **This branch includes the owner’s SonarQube configuration** from `f06bddc`, which is not part of the team’s Module 10 branch.
- **The branch is published, but no pull request targets the class origin.** It remains an integration candidate; opening a PR is a separate decision.

## How to run

```bash
git clone -b integration/sprint-3-all-modules https://github.com/Diffie-Hellman25519/C3L.git
cd C3L
bun install
bun run check
bun src/index.ts
```

Open `http://localhost:3000/10-attendance`. `bun run start` invokes Docker for Module 6; `bun src/index.ts` starts the TypeScript host directly for Module 10 testing.
