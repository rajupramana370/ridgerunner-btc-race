[![make.fun · btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/rajupramana370/ridgerunner-btc-race/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/rajupramana370/ridgerunner-btc-race/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)

# RidgeRunner — Donchian breakout BTC bot for make.fun

A trading bot for the make.fun competition `btc-race-24h-20261201-1800`
("Race a BTC trading bot live for 24 hours"). It trades Coinbase Wrapped
BTC (cbBTC) against USDC on 1-minute bars, starting with $1,000 of paper
money. Nothing is traded for real.

## What it does

One idea, kept small on purpose. The dev window is a slow uptrend
($58,778 → $60,463, +2.87% over 24 hours) with ~7 bps of 1-minute noise,
and every fast signal tested on it (EMA crosses, RSI, SMA crosses) loses
money to the ~26 bps round-trip cost. What survives is a breakout rider
with a hard trailing exit:

- **Entry:** the close makes a new 60-bar high **and** sits above its
  240-bar simple moving average (no buying into a downtrend).
- **Exit:** the close falls 1% below the highest close since entry
  (trailing stop). After an exit, no re-entry for 180 bars, so a choppy
  market cannot whipsaw the bot trade after trade.
- **Size:** the whole cash balance on every entry, one position at most.

Local backtest on the frozen dev window, using the competition's own fill
math (fill at the next bar's open, 4 bps fee, 2 bps slippage,
constant-product impact against the bar's open depth):

- **Net PnL +$26.97, 2 trades, $0.81 fees, max drawdown 1.22%.**
- Trades: BUY bar 239 (22:00 UTC) at $58,944.02 — a new 60-bar high above
  SMA240; SELL bar 1174 (13:35 UTC) at $60,760.36 on the 1% trail from
  the $61,400.72 peak.
- Same rules on two other real 24-hour cbBTC windows: +$3.01 and −$15.07;
  on the dev window time-reversed (a falling market): −$17.87. The worst
  case stays a small, bounded loss, far inside the 25% drawdown guardrail.

Deterministic: a pure function of the bars seen so far (float64
indicators, integer micro-USDC amounts), no network, no clock, no files
outside the repo, no randomness. Two executions reproduce byte for byte.

## Run it

Grade locally against the competition kit (from the kit directory):

```sh
node cli/makefun.mjs grade-local --kit . --bot <this directory> --driver process
```

The bot itself runs as `node main.ts` (Node 22, type stripping, standard
library only plus the vendored SDK in `vendor/`).

---

Built for the [make.fun](https://make.fun?ref=raju-pramana) bounty
[btc-race-24h-20261201-1800](https://make.fun/bounty/btc-race-24h-20261201-1800) by @raju-pramana.
