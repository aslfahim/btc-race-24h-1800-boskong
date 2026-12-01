// Donchian Channel Breakout — @boskong entry for btc-race-24h-20261201-1800.
//
// Idea: ride a genuine trend, ignore chop. Enter 100% of cash when a bar's
// close breaks above the N-bar Donchian high (the highest close of the
// previous N bars) by more than a small margin, then stay in until the close
// trails 250bp below its peak since entry. No Donchian-low exit, no max
// hold, no reversal: on this dev window every low-exit variant churned on
// noise and lost money, while the trail-only exit held the one real rally.
//
// Tuned on the dev window (1,440 bars, +2.87% drift, rally then flat):
//   N = 25 bars, margin = 10bp, trail = 250bp, cooldown = 5 bars.
// Sweep evidence: N 20-30 x margin 8-12bp x trail 200-300bp all give the
// identical +$36.51 dev PnL (same entry bar 156, same hold to the end), so
// the chosen point sits in the middle of a wide flat plateau, not on a peak.
// Margin 15bp drops to +$28.65 (later entry); trail 150bp churns to
// +$28.98 with 3 trades and a bigger drawdown. Cooldown 0-10 makes no
// difference on dev (single trade); 5 bars keeps re-entries honest.
//
// Dev grade (grade-local, process driver, confirmed over two runs):
// net PnL +$36.509126, 1 trade, maxDD 1.9393%, fees $0.814770, exposure
// 89.17%, 2x-fees PnL +$35.680979, 0 rejected, guardrails met.
// action_log_sha256 28cb13d0a502040d6ad595669b4df6ef361b65007ad4b8f3341e874931386b97
// (identical across both runs; L1 regrade reproduced byte for byte).
// One round trip: buy fill bar 156 ~$58,205.80, flattened at the end
// ~$60,379. H1 +$35.44, H2 -$6.52 standalone (flat-window entry risk,
// bounded by the 250bp trail). Deterministic: exact integer arithmetic on
// closes only, no clock, no randomness, no network, no files.
//
// Account: @boskong, wallet HVcLBs79gVfdEXFw3s6kaKiwKyHCTtRQuYUPyi4uoT4y.

import { runBars } from './vendor/makefun-bars.ts';
import type { BarsState, Batch } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
const BPS = 10000n;

// Tuned parameters (see header).
const DONCHIAN_BARS = 25;
const ENTRY_MARGIN_BPS = 10n;
const TRAIL_BPS = 250n;
const COOLDOWN_BARS = 5;
// Generous slippage cap: a fill sits ~9bp from the latest close (2bp
// modelled slippage + ~7bp impact on a full-size buy); 500bp only ever
// binds on a violent 1-minute gap, where refusing is the right call.
const MAX_SLIPPAGE_BPS = 500;

interface BotState {
  /** Closes seen so far, oldest first (one per batch). */
  closes: bigint[];
  /** Highest close since the current position was opened (0 when flat). */
  peak: bigint;
  /** Seq of the batch whose exit fill landed; no entry before + cooldown. */
  lastExitSeq: number;
}

const state: BotState = { closes: [], peak: 0n, lastExitSeq: -1_000_000 };

/** Highest of the last `n` closes before the latest one (the Donchian high). */
function donchianHigh(closes: readonly bigint[], n: number): bigint {
  let hi = 0n;
  const start = closes.length - 1 - n;
  for (let i = start; i < closes.length - 1; i++) {
    if (closes[i]! > hi) hi = closes[i]!;
  }
  return hi;
}

/** True when the latest close breaks above the Donchian high by the margin. */
function isBreakout(closes: readonly bigint[]): boolean {
  if (closes.length <= DONCHIAN_BARS) return false;
  const close = closes[closes.length - 1]!;
  const hi = donchianHigh(closes, DONCHIAN_BARS);
  return close * BigInt(BPS) > hi * (BigInt(BPS) + ENTRY_MARGIN_BPS);
}

/** True when the latest close has fallen `TRAIL_BPS` below the peak. */
function isTrailStop(closes: readonly bigint[], peak: bigint): boolean {
  const close = closes[closes.length - 1]!;
  return close * BigInt(BPS) < peak * (BigInt(BPS) - TRAIL_BPS);
}

await runBars({
  onBatch(s: BarsState, batch: Batch) {
    if (s.warmingUp) return [];
    const close = s.close(SYMBOL);
    if (close === null) return [];
    state.closes.push(close);

    const held = s.positions.get(SYMBOL);
    const qty = held === undefined ? 0n : held.qty;

    if (qty === 0n) {
      // Flat: look for a breakout entry, once the cooldown has passed.
      state.peak = 0n;
      if (batch.seq < state.lastExitSeq + COOLDOWN_BARS) return [];
      if (!isBreakout(state.closes)) return [];
      // Full size: the position cap allows 100% of equity in one asset.
      state.peak = close;
      return [
        {
          side: 'buy',
          symbol: SYMBOL,
          notional_quote_units: s.cash,
          max_slippage_bps: MAX_SLIPPAGE_BPS,
        },
      ];
    }

    // Holding: ratchet the peak up, exit on the trailing stop.
    if (close > state.peak) state.peak = close;
    if (!isTrailStop(state.closes, state.peak)) return [];
    state.lastExitSeq = batch.seq;
    state.peak = 0n;
    return [
      {
        side: 'sell',
        symbol: SYMBOL,
        qty,
        max_slippage_bps: MAX_SLIPPAGE_BPS,
      },
    ];
  },
});
