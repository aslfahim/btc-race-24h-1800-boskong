[![make.fun · btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/aslfahim/btc-race-24h-1800-boskong/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/aslfahim/btc-race-24h-1800-boskong/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)

# Donchian Channel Breakout — btc-race-24h-20261201-1800 (@boskong)

A bot for the make.fun BTC race: it trades Coinbase Wrapped BTC (CBBTC)
against USDC on 1-minute on-chain bars, starting with $1,000 of paper money.

## Concept

Donchian channel breakout, confirmed by a margin, with a wide trailing stop:

- **Enter** (flat): the close breaks above the 25-bar Donchian high (the max
  close of the previous 25 bars) by more than 10bp. Buy 100% of cash.
- **Exit** (holding): the close falls more than 250bp below the peak close
  seen since entry. Sell the whole position.
- **Cooldown**: 5 bars after an exit decision before a new entry.

No Donchian-low exit, no max hold, no reversal exit, no partial
profit-taking, no pyramiding — each of those was tested locally on the dev
window and made the result worse (they chop the ride or pay the ~26bp
round-trip cost repeatedly). All comparisons are exact integer arithmetic on
closes; no floats for money, no randomness, no wall clock.

## Dev-window result (grade-local, process driver)

See `main.ts` header for the tuned numbers. Neighbouring settings (margin
8–12bp, trail 200–300bp, N 20–30) all give the identical +$36.51 dev PnL,
so the chosen point sits mid-plateau rather than on a peak. Net PnL
+$36.509126, 1 trade, maxDD 1.94%, fees $0.81, 2x-fees PnL +$35.68,
0 rejected, guardrails met. Deterministic: identical action_log_sha256
across two grade-local runs.

## Files

- `main.ts` — the bot (Node 22, erasable TypeScript).
- `vendor/makefun-bars.ts` — byte-identical copy of the kit SDK shim.
- `LICENSE` — MIT.
