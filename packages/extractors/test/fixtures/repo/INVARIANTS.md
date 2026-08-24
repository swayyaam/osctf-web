# OSCTF Invariants (fixture)

Properties that hold regardless of load or failure, each with what enforces it.

## How to read this

Every heading below is an invariant. This one is not, and the extractor must skip it.

## Postgres is the authority

Postgres holds the truth; everything else is reconstructible from it. Redis can be lost and
rebuilt. *Pinned by:* `scoreboard.TestReadRepair`, `runtime.TestReconcileDecisions`.

## Plugins never receive secrets

A challenge-type plugin's `CheckFlag` receives the participant's guess, never the flag.
*Pinned by:* `handlers.TestFlagContainmentIntegration`.

## The one that is a tradeoff: async work happens after commit

Post-commit effects can be lost, and each has a named repair mechanism rather than a single
test that proves it cannot happen.

| Effect | Repair |
|---|---|
| Scoreboard recompute | read-repair |

## Keeping this honest

Also not an invariant.
