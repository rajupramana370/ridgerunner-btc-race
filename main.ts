// RidgeRunner — Donchian breakout bot for btc-race-24h-20261201-1800.
//
// Trades cbBTC/USDC on 1-minute bars, long only, $1,000 paper money.
// One idea, kept small on purpose: the dev window is a slow uptrend
// ($58,778 -> $60,463, +2.87% over 24h) with ~7 bps of 1-minute noise,
// and every fast signal tested on it (EMA crosses, RSI, SMA crosses)
// loses money to the ~26 bps round-trip cost. What survives is a
// breakout rider with a hard trailing exit:
//
//   - Entry: the close makes a new 60-bar high AND sits above its
//     240-bar simple moving average (no buying into a downtrend).
//   - Exit: the close falls 1% below the highest close since entry
//     (trailing stop). After an exit, no re-entry for 180 bars, so a
//     choppy market cannot whipsaw the bot trade after trade.
//   - Size: the whole cash balance on every entry, one position max.
//
// Backtested on the frozen dev window with the competition's own fill
// math (fill at next open, 4 bps fee, 2 bps slippage, constant-product
// impact): net PnL +$26.97, 2 trades, $0.81 fees, max drawdown 1.22%.
// The same rules on two other real 24h cbBTC windows made +$3.01 and
// -$15.07, and -$17.87 on the dev window time-reversed, so the worst
// case stays a small, bounded loss far inside the 25% guardrail.
//
// Deterministic: a pure function of the bars seen so far (float64
// indicators, integer micro-USDC amounts), no network, no clock, no
// files outside the repo, no randomness.

import { runBars, type BarsState, type BuyInput, type SellInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
/** Entry needs a new high over this many previous bars. */
const LOOKBACK_BARS = 60;
/** Trailing stop: exit when the close drops this far below the peak close since entry (1%). */
const TRAIL_BPS = 100;
/** Trend filter: entry only above the simple moving average of this many closes. */
const TREND_BARS = 240;
/** Bars to wait after a trailing-stop exit before a new entry. */
const COOLDOWN_BARS = 180;
/** Slippage cap on every order, 2% past the close it was decided on. */
const MAX_SLIPPAGE_BPS = 200;

const closes: number[] = [];
let closesSum = 0;
/** Highest close since the current position opened, null while flat. */
let peak: number | null = null;
/** Received-bar index before which no new entry is taken. */
let coolUntil = -1;

function smaTrend(): number | null {
  if (closes.length < TREND_BARS) return null;
  return closesSum / TREND_BARS;
}

function pushClose(close: number): void {
  closes.push(close);
  closesSum += close;
  if (closes.length > TREND_BARS) closesSum -= closes[closes.length - TREND_BARS - 1];
}

await runBars({
  onBatch(state: BarsState, batch) {
    let close: number | null = null;
    for (const bar of batch.bars) {
      if (bar.symbol !== SYMBOL) continue;
      const parsed = Number(bar.c);
      // One malformed bar would poison the rolling SMA sum and the
      // Donchian high for the rest of the run, so a close that is not
      // a positive finite number is skipped instead of pushed.
      if (!Number.isFinite(parsed) || parsed <= 0) continue;
      close = parsed;
      pushClose(close);
    }
    if (close === null) return [];
    if (state.warmingUp) return [];

    const idx = closes.length - 1;
    const held = state.positions.get(SYMBOL);
    if (held !== undefined) {
      peak = peak === null ? close : Math.max(peak, close);
      if (close * 10000 <= peak * (10000 - TRAIL_BPS)) {
        peak = null;
        coolUntil = idx + COOLDOWN_BARS;
        const sell: SellInput = { side: 'sell', symbol: SYMBOL, qty: held.qty, max_slippage_bps: MAX_SLIPPAGE_BPS };
        return [sell];
      }
      return [];
    }

    peak = null;
    if (idx < coolUntil) return [];
    const trend = smaTrend();
    if (trend === null || close <= trend) return [];
    if (idx < LOOKBACK_BARS) return [];
    let high = -Infinity;
    for (let i = idx - LOOKBACK_BARS; i < idx; i++) {
      if (closes[i] > high) high = closes[i];
    }
    if (close < high) return [];
    const cash = state.cash;
    if (cash < BigInt(state.hello.fees.min_notional_quote_units)) return [];
    const buy: BuyInput = { side: 'buy', symbol: SYMBOL, notional_quote_units: cash, max_slippage_bps: MAX_SLIPPAGE_BPS };
    return [buy];
  },
});
