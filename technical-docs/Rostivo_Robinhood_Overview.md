# ROSTIVO ($RSTV): Overview

Status: specification, not built, not audited. Facts checked 19 Dec 2026 unless a line gives another date. Chain: Robinhood Chain (chain id 4663). Data: the public, keyless API of Lighter's perps venue on Robinhood Chain ("the venue"). Trading: the player's own account on that venue. Prizes: USDG. PROPOSED marks a launch setting the owner can change before deploy. "Working" marks a first draft that needs owner sign-off. UNVERIFIED marks an item not confirmed live; each has a measurement task in Backend section 14 (the M0 list) or a check named beside it, and nothing that depends on it starts first.

---

## 1. One-liner

**Draft real traders. Their PnL is your score. Their trades are one tap away.**

Rostivo is a weekly fantasy league with a trading layer fused into it, all on Robinhood Chain. You pick five live trader accounts from a public pool on Lighter's perps venue there, and your team scores on what they really do that week: percentage return, drawdown, liquidations and consistency, read from the venue's public data and committed on chain. Every liquid perp market counts: crypto, single-stock, ETF, commodity and pre-IPO. A stock perp is a derivative on a price, not a share. Leagues are public, private between friends, or head-to-head. Prizes are in USDG.

The same five are also your live feed. When one of them opens, adds to, reduces or closes a position on a scored market, you get an alert with an order already sized to your own budget, and one tap places it on your own venue account. This layer is called **Tap-in**. Nothing is placed without your tap, and no Rostivo server holds your funds or your keys.

Three sentences for anyone who asks:
1. Every Thursday about 150 eligible trader accounts get a price, and you draft five under a 100-credit salary cap, with one captain.
2. From Monday to Monday your team gains or loses points from their real perp results, in percentages; scores go on Robinhood Chain as a root anyone can recompute, and prizes are claimed from a contract.
3. Your five are also a live feed: each of their trades arrives as an alert with a pre-filled order for your own account, placed only if you tap.

---

## 2. The 1/1 twist and the claim

### What we borrow

- **For the league:** the daily-fantasy salary cap (a budget, priced players, one captain), as used by Fantasy.top, which took over 10.6 million dollars in fees in two weeks after its 1 May 2024 launch ([DL News, 13 May 2024](https://www.dlnews.com/articles/web3/socialfi-platform-fantasytop-off-to-a-fast-start/)) and closed in June 2026, citing economics ([Decrypt, 21 May 2026](https://decrypt.co/368640/ethereum-crypto-influencer-game-fantasy-top-shutting-down)). We borrow the cap, not its card market, and score money, not likes.
- **For the trading layer:** the confirmed one-tap order paid for by a small per-order app fee, as shipped by fomo on Hyperliquid, which paid 2.69 million dollars of such fees in November 2026 ([Hyperdash, 5 Dec 2026](https://hyperdash.com/learn/hyperdash-vs-fomo)). This venue's version of that field is the **partner fee** (section 8).

### The twist

Each piece exists somewhere. The composition does not:

1. The roster is real trader accounts, not tokens, influencers or a paper portfolio.
2. The stat is real, risk-adjusted perp PnL from public per-account data, on every liquid perp class, stock and ETF perps included.
3. The score is committed on chain by a quorum of attesters, with a challenge window and a public recompute script.
4. A drafted trader can opt in by signature, get a public card and receive a share of fees by how often they are picked.
5. The line-up is a live feed the player can trade from with one confirming tap, all on one chain.

### The narrow, dated "first" claims

Two templates, each re-run on the day of use:

> As of [date of the post], Rostivo is the first fantasy draft league that scores real trader accounts on Robinhood Chain.

> As of [date of the post], Rostivo is the first draft league that scores stock-perp trading.

Status: UNVERIFIED. A line is used only when that part is live, after a fresh search that day that includes X and the venue's integrator explorer (Litscan), which the research tools could not read.

What they rest on (19 and 20 Dec 2026): drafting real traders is not new, so the first line stands only with "on Robinhood Chain" in it. Two searches for a fantasy, league or draft game on Robinhood Chain or Lighter found none, and the Lit Hub directory of 158 Lighter projects lists copy bots and duel games but no draft league ([Lit Hub](https://lit-hub.org/ecosystem)). That is absence of evidence. The second line is weaker: whether Fantasy Traders' score already counts stock perps is not known. If a draft league of traders appears on Robinhood Chain, both lines are dropped.

### Adjacent players (read 19 or 20 Dec 2026)

| Who | What it is | Why it does not overlap |
|---|---|---|
| [Fantasy Traders](https://fantasytraders.xyz/terms) | Draft "real hyperliquid traders" by PnL; waitlist only (terms of 6 Oct 2026) | Another venue; not open; no trading layer |
| [Trench Fantasy](https://www.trenchfantasy.com/) | Free prototype: five-trader roster, weekly PnL | Other apps' traders; no trading layer |
| [Fantasy Fomo](https://fantasyfomo.com/) | Draft three Fomo traders on 24 hour PnL; entries paused | Another app's traders; not open |
| [Dextrabot](https://lit-hub.org/ecosystem/dextrabot) | Copy bots on Lighter and Hyperliquid at about 2 basis points; 45 clients and 5.5 million dollars of volume in 30 days, with no split between Lighter's two instances | Automatic; no tap on each trade; no game |
| [Viky Markets](https://lit-hub.org/ecosystem/viky-markets) | Robinhood Chain testnet: a trader sells shares of future trading income | A claim on one trader; no draft |
| [MUTEX Arena](https://lit-hub.org/ecosystem/mutex) | Timed head-to-head trading for a pot, on Lighter's other instance; 3 clients in 30 days | You trade yourself; nobody is drafted |
| The venue's leaderboard, [Guild Duels](https://docs.lighter.xyz/trading/guilds/guild-duels.md) and [Guilds Competition](https://docs.lighter.xyz/programs/guilds-competition.md) | Staked team duels and a 100,000 dollar LIT competition, 21 Dec 2026 to 18 Jan 2027. Whether guilds run on this instance is UNVERIFIED | Teams trade their own accounts; here you draft other people's, free. The nearest rival for attention |
| [PnL World, Tralent](https://trading-tournaments.com/tournaments/competitions) | Buy-in trading tournaments (250 USDT entry) | Paid; entrants are scored on their own trading |
| Fantasy.top, [Sorare](https://www.gamblingcommission.gov.uk/about-us/freedomofinformation/sorare-prosecution) | Paid card games. The first closed in June 2026; the second faces a UK criminal trial set for 7 Jun 2027 | Social and sport scores, paid entry |

### Unsafe wordings (never use)

- "The first fantasy trading game", "the first game where you draft real traders", "the first crypto fantasy league", "the first fantasy stock game". Each has a prior product (the table; [Fantasy Trader](https://fantasytrader.co/), a free draft of stock tickers; [Invstr Fantasy Finance](https://invstr.com/support/learning-with-fantasy-finance/invstr/), a virtual stock portfolio game).
- Any "first" about copy or follow trading, or about trading competitions, on Lighter or Robinhood Chain.
- "Official", "partnered with", "backed by", "powered by" next to Robinhood, Lighter, Paxos, Uniswap or any trader's name.
- Any line that implies a drafted trader takes part, agrees or endorses, unless that trader is a signed-in Pro.

---

## 3. Sector state (dated facts)

**The venue: large volume, few accounts, falling.**
- 342.43 million dollars of perp volume in the 24 hours to 18 Dec 2026 and 14.865 billion in 30 days, down from 16.635 billion five days earlier; 111.93 million of open interest ([DefiLlama, 18 Dec](https://defillama.com/protocol/lighter-robinhood-perps), [13 Dec](https://defillama.com/perps/chain/robinhood-chain)).
- Its data starts 26 Jun 2026 (177 days old on 20 Dec 2026). Daily active accounts peaked at 15,710 on 16 Oct 2026, stood at 12,257 on 19 Nov and at 7,554 on 18 Dec: down about 38% in a month ([venue API](https://api.rh.lighter.xyz/api/v1/exchangeMetrics?period=m&kind=active_account_count)).

**Market mix: about half is not crypto.**
- 81 perp markets. In the 24 hours to Sat 19 Dec 2026 (a weekend session, 186.3 million dollars): crypto perps 49.0% (BTC and ETH were 83% of that), single-stock 26.0%, ETF 19.3%, commodity 4.3%, pre-IPO 1.2% ([venue API](https://api.rh.lighter.xyz/api/v1/exchangeStats)).
- SPY and QQQ were the third and fourth largest markets that day, behind BTC and ETH. Twenty markets traded more than 1.4 million dollars.
- Leverage reaches 50x on BTC, ETH, SPY and QQQ. Stock perps trade around the clock: when the underlying market is closed the mark comes from the order book, and on a split the venue delists the market and settles it at the mark ([venue docs](https://docs.lighter.xyz/trading/real-world-assets-rwas/corporate-actions.md)).

**Traders: a thin top.**
- 54,160 addresses are on the public leaderboard. 755 hold 10,000 dollars or more and about 1,250 hold 5,000 or more. The 755 hold 72.9 million dollars, 29.4 million of it in ten addresses ([venue API](https://api.rh.lighter.xyz/api/v1/pnlLeaderboard?time_window=30d&sort_by=account_value&limit=100&offset=0), 19 Dec 2026).
- 56 of the 755 traded over 50 million dollars in 30 days: the market-maker end.
- Any account's positions, fills (both counterparties named), funding and hourly PnL are public with no login ([venue docs](https://docs.lighter.xyz/developers/integration-guides/account-data.md)). Open orders and transfer history are not.

**Contests, copy products and the fee rail.**
- The venue runs its own contests (section 2). Copy trading on Lighter is small and bot-run: the largest listed tool had 45 clients in 30 days across both of Lighter's instances, and no one-tap follow product with the key on the device was found.
- The largest consumer router here is Robinhood Wallet, and the venue's standard tier charges no trading fee ([Robinhood support](https://robinhood.com/us/en/support/articles/robinhood-wallet-perpetual-futures/), [venue docs](https://docs.lighter.xyz/developers/reference/account-types.md)).
- Any account can collect a per-order partner fee with no application; the live cap is 1% on perps ([venue config](https://api.rh.lighter.xyz/api/v1/systemConfig)). All partners together collected 757.20 dollars of partner taker fees from 26 Jun to 18 Dec 2026 ([venue API](https://api.rh.lighter.xyz/api/v1/exchangeMetrics?period=all&kind=attribution_taker_fee)). A non-zero partner fee needs the user on a paid tier (section 4.9).

**The chain.** ETH gas and blocks about every 0.11 seconds (own RPC reads, 19 Dec 2026). No contract can read the venue's positions or PnL: only state roots and compressed differences are posted ([ETHBEAT](https://ethbeat.org/layer2s/projects/lighter-robinhood)).

What this means: traders, watchers, data, dollars and game sit on one chain, with no bridge in the product. The costs: a small trader pool, a venue whose own contests compete for attention, an unproven fee rail, and a scoring universe that is half stock and ETF perps (section 5).

---

## 4. How it works

### 4.1 The weekly season

Each season is one week. Times are UTC.

| When | What happens |
|---|---|
| Thursday 00:00 | Pool freeze. Eligibility and prices are computed on the trailing 28 days. |
| Thursday 12:00 | Pool and price list are posted on chain. Drafts open. |
| Monday 00:00 | Lock. No more entries. Line-ups are revealed. |
| Monday to Monday | Scoring week. Live scoreboard updates hourly. |
| Next Monday, about 04:00 | Attesters post the week's score root (06:00 at the latest, or the week is void). An 18 hour challenge window starts. |
| Next Monday, about 22:00 | Scores final if unchallenged. Teams are then ranked on chain and prizes become claimable. |
| Next Thursday 00:00 | Hard stop for a challenged week: resolved by now, or void and refunded. |

The next season's draft is already open while the last one settles.

### 4.2 The trader pool

About 150 trader accounts (working target; hard floor 100), rebuilt weekly from the venue's public data. A trader must pass all of these (all working):

- **Equity:** at least 5,000 dollars of account value at the freeze.
- **History:** a first trading day at least 60 days before the freeze, and 12 active trading days in the trailing 28.
- **A person, not a machine:** no market makers, pooled accounts or system accounts (Backend section 4).
- **One entity, one card:** a Robinhood Chain address and every venue account under it are scored together. Addresses that fund each other form one cluster with one pool slot.

Market class is not a filter: a trader who only trades SPY perps is as eligible as one who only trades BTC.

**The pool size is not known yet.** On 19 Dec 2026, 755 addresses held 10,000 dollars or more, and between 64 and 678 of them would pass a stricter screen (10,000 dollars, 90 days, 12 active days). Hence these floors and a target of 150. The exact count is the first M0 measurement. **If fewer than 100 pass, the league does not open.** That is a launch gate, and after launch a kill line (section 12).

Opted-out addresses are never shown or alerted on and leave the pool at the next freeze, and unverified traders appear as a short address with a neutral codename (section 10).

### 4.3 Pro traders (opt-in)

A trader can claim their card by signing one message with the key of their Robinhood Chain address. No account, no email, no gas: a relayer submits it. A Pro gets a public card with a chosen display name and link, and a share of protocol fees, Tap-in partner fees included, paid weekly in USDG by how many prize-league line-ups picked them (PROPOSED: one quarter of all protocol fees). The share follows picks, not PnL or trade count, so nobody is paid for performance or for churning.

An unclaimed address is paid nothing; its exit is the opt-out in section 10. Pros accept the integrity rules in section 9 and can leave with another signature.

### 4.4 Draft formats

**Pick Five (salary cap, public leagues).** You have 100 credits. Each trader costs between 6 and 44 credits, set by an open formula from the last four final weeks of scores and from how many teams picked them. Pick five, name a captain; many teams can hold the same trader. Your line-up is committed as a hash and revealed only after the lock, so nobody can copy a strong team in the last minute.

**Snake draft (private leagues).** Four to twelve friends, a live draft room, a 60 second clock, each trader on one team only. The order comes from a published rule that needs no randomness service (this chain has none) and reverses every round.

**Head-to-head.** Two friends, one invite link. Each drafts five under the cap, both line-ups stay hidden until the lock, higher team score wins.

### 4.5 Scoring in plain words

Every drafted trader earns a weekly score from four parts. Everything is in percentages of the trader's own capital, so size does not matter.

1. **Return points.** For each of the seven days, take the day's perp PnL (realised and unrealised, after fees and funding) as a percentage of the trader's capital base. Each percentage point is worth 10 points. One day can add or remove at most 100 points.
2. **Drawdown penalty.** Measure the worst peak-to-trough drop of the week on hourly marks. The first 5 percentage points are free. Each point beyond costs 15 points, up to 300.
3. **Liquidation penalty.** Each liquidation event costs 150 points, up to 300 a week.
4. **Consistency bonus.** Each green day (active and up at least 0.10%) earns 20 points. Five or more green days with no day worse than minus 3% earns 60 more. The bonus needs at least three active days.

A trader's weekly score is return points, minus the two penalties, plus the bonus, limited to between minus 500 and plus 900. A trader who does nothing all week scores zero.

The capital base starts at the account's equity when the week opens (never under the pool's equity floor, 5,000 dollars), rises with every deposit and with banked gains, and never falls during the week. A deposit counts against gains from the start of the day it arrives, and against losses and drawdown only from the next day. So pulling money out cannot pump the percentage, and a deposit can neither be counted as a gain nor shrink a loss.

Three traders, one week:

| Trader | Week | Return points | Penalties | Bonus | Score |
|---|---|---|---|---|---|
| Steady | +1.2%, +0.8%, minus 0.5%, +2.0%, +0.4%, idle, +1.1% | 50 | 0 | 160 | **210** |
| One lucky trade | +60% on Monday, then idle | 100 (capped) | 0 | 0 (under three active days) | **100** |
| Blow-up | +30%, then minus 25% with a liquidation | 0 | 300 drawdown, 150 liquidation | 0 | **minus 450** |

**Scored markets.** Every perp class counts: crypto, single-stock, ETF, commodity and pre-IPO. The only filter is liquidity: a trailing 30 day average daily volume of at least 1 million dollars, at most 40 markets, fixed at the Thursday freeze (working; at least 20 markets cleared that line on the sampled weekend day). Spot is never scored. Stock perps bring three integrity items (section 9): off-hours marks, markets settled early by a corporate action, and thin pre-IPO marks.

### 4.6 Captain

One of your five is captain. The captain's score counts 1.5 times, in both directions.

### 4.7 Live scoreboard

A provisional score updates hourly for every trader and team, with a shareable card and an hourly on-chain receipt. Only the final root pays.

### 4.8 Settlement

After the week, five separately run attesters compute every trader's score from the same public data: each fill, each funding payment and the venue's 1 minute mark prices. The venue's own PnL series is a cross-check, not the score. At least three must sign the same Merkle root (PROPOSED 3 of 5). Anyone can run the public recompute script and, with a USDG bond, challenge a wrong score within 18 hours. The same attesters judge it (section 11). When the root is final, the league contract scores each team from Merkle proofs, ranks the top places by a fixed rule, and winners pull their prize from the vault.

**Why the timetable is tight.** The venue serves hourly PnL rows for 10 days, and its fill history is confirmed only 10 days deep, so every dispute step must end within 10 days of the lock. Scores are posted about 4 hours after the week ends (6 at the latest), the challenge window is 18 hours, a challenge must be resolved within 36 hours, and a corrected root gets one more 6 hour window (all PROPOSED; Backend section 2.3). On the usual path a challenged week is settled 9 days and 10 hours after the lock, and never later than 10 days: past that hard stop an unresolved week is void and refunded. A challenger at the last moment of either window can still fetch the week's fills, marks and hourly rows from the venue (how deep funding rows go is an M0 check). After that only the attesters' archive is left. They archive each week's raw rows and publish the hash, which proves what they scored, not what the venue served.

### 4.9 Tap-in: trade from your line-up

Tap-in is one-tap follow trading on the player's own venue account. It is optional. Said plainly for internal use: it is confirmed copy trading, placed only after the player confirms each order. The mechanism is Backend section 18.

**Set-up, once.** Nothing is deposited with Rostivo. The device creates an **API key** (the venue's name for a trading key) that never leaves it. The player's wallet signs three messages: one registers the key; one limits it (a 30 day expiry, PROPOSED, and a whitelist of scored markets, which here also switches off withdrawals and transfers for that key); one approves Rostivo's partner fee up to a stated maximum. The device also moves the account to the venue's Plus tier, which a non-zero partner fee requires. The cost below is shown before the first signature.

**What Plus costs, said plainly.** The venue's standard tier is free. Plus charges 1.5 basis points a side on all trading under that address, not only Tap-in orders, and going back takes 24 hours. A Tap-in order at the base fee costs 4.5 basis points a side (3 to Rostivo, 1.5 to the venue), against zero for the same trade placed by hand on the standard tier. **Use a dedicated trading wallet for Tap-in,** so a main address stays on the standard tier. Whether the zero-fee top token tier can skip Plus is UNVERIFIED.

**Each trade.** A drafted trader opens, adds to, reduces or closes a position on a scored market, and the player gets an alert worded as a report of what that trader did. The device checks the move against the venue's public data and fills in an order sized from the player's budget, under their leverage cap. One tap signs it on the device and sends it to the venue; an opening order and its stop-loss go as one grouped action. Without the tap, nothing happens. The position sits in the player's own account, and Rostivo cannot block, delay or pause closing it.

**The rules, in short**

- **Scored markets only, stock perps included.** One key can whitelist at most 16 markets while up to 40 are scored, so it covers the 16 most traded, about 90% of perp volume on the sampled day (computed). Alerts on the rest carry no order (Backend section 18.1).
- **Small orders are refused, never rounded up.** The venue minimum is 10 USDG; a first order on a market must be about 13 dollars at the defaults. A realistic budget floor is 350 to 500 dollars.
- **Stop-loss on by default, free for everyone** (the reason: Backend section 18.5). Whether it resizes after a partial fill is UNVERIFIED. No safety control is ever behind a token tier.
- **Opening alerts go stale; closing alerts do not.** An alert to open or add expires after 10 minutes and is refused once the price is 1% worse than the trader's fill (both PROPOSED). Alerts to reduce or close never expire.
- **Same speed for everyone, no bonuses.** Nothing is paid, discounted or awarded for Tap-in volume.
- **Launch caps (PROPOSED, app rules).** Budget 5,000 dollars, leverage 5x (default 3x), single order 1,000 dollars; new orders pause when the account is down 20% on the week.
- **Signed on the device,** by the venue's open-source signer. Whether a browser may post to the venue directly is UNVERIFIED. The fallback is a forwarder that passes on signed orders and holds no key; if that fails too, Tap-in ships as alerts only.
- **No auto-follow in v1** (section 16). Funding the venue account is one step on the same chain, and money in and out is always the player's own act (section 7).

### 4.10 Veteran badge

Alerts are on by default only for **Veterans**: pooled traders with enough history (150 days for now, PROPOSED), a worst drawdown under 30% and a positive last 150 days. For anyone else the player switches alerts on, trader by trader, after a plain warning. The study behind the rule used a year of history, which no account here can have yet; the test rises to a year as the venue ages (Backend section 18.9). It was the only selection rule in the evidence that beat simply holding, in one simulation over another venue's vaults; whether it carries over, at a shorter history and to trader accounts, is UNVERIFIED. The badge describes history and is never a forecast.

---

## 5. Entry modes and the grey-zone map

This section states facts and design choices. It is not legal advice. Facts are as found on 19 and 20 Dec 2026. The status labels (clear, untested, penalised pattern) are the researchers' reading, not any regulator's wording, and nothing here says any part of the product is lawful anywhere. The owner accepted the untested areas on 20 Dec 2026.

### 5.1 The levers

| Lever | Default | On the facts found | The fact that moves it |
|---|---|---|---|
| **Mode A:** free entry; fixed prizes from money already arrived (treasury, community vault, sponsors); all markets scored | On | Untested. No action found against a free sponsor-funded contest or one scored on a trader's account | Anything of value staked or risked by the player |
| **Premier:** lock tokens to enter; no fee; lock returned in full | As specified | Untested. No case found either way; the argument that a lock is consideration exists | Whether a lock, or the purchase before it, is a stake |
| **Mode B1:** paid entry, pool flagged crypto-only | Built, off | Between untested and penalised pattern: contest and gambling law in most places; the swap question is open | A prize pool funded by entrants |
| **Mode B2:** paid entry on pools with stock, ETF or pre-IPO perps | Off; the factory rejects it | Penalised pattern (SEC, 2016) | An entry fee on a payout that references securities |
| **Staked head-to-head** | Off | As B1 or B2: a peer-to-peer wager | Money staked on the outcome |
| **Tap-in, crypto perps** | On | Untested for this design; shares features with penalised front-end cases | A tap per trade, against automatic execution; reach into the US |
| **Tap-in, stock perps** | On | Untested, closer to the penalised pattern: outside both 2026 US staff positions | The product is a derivative on a security |
| **Naming traders** | Codenames; names for Pros only | Clear for names and statistics in US cases; untested for addresses; EU erasure rights apply | Use in promotion; a link to a person |
| **Partner fee** | On, 3 basis points | Untested. No action found on per-order app fees; fees were cited in one penalised case | A flat approved fee, against pay tied to trades |

### 5.2 Facts behind the entry modes

- **Forcerank (SEC, 13 Oct 2016).** Paid weekly contests (about 5 dollars) ranking ten stocks or ETFs, with prizes from entry fees after a 10% cut. Each entry was found to be a security-based swap sold to retail; 50,000 dollar penalty. "Based on" a security "does not require an exclusive relationship" ([order](https://sec.gov/files/litigation/admin/2016/33-10232.pdf), [release](https://www.sec.gov/news/press-release/2016-216)).
- **Its free contests.** The order notes them and makes no finding; the release said staff "continues to evaluate paid and unpaid versions". Free entry has never been the basis of a finding that was located, and it was not declared outside the theory. No case applies the theory to a contest scored on a person's account.
- **Open file.** A joint SEC and CFTC comment file on the swap definitions, "including event-based products", opened on 18 Jun 2026 ([release](https://www.sec.gov/newsroom/press-releases/2026-57-sec-cftc-seek-public-comment-further-clarify-harmonize-derivatives-product-definitions)). No final guidance was found, nor any regulator statement on pre-IPO perps.
- **US payments statute** ([31 U.S.C. 5362](https://www.law.cornell.edu/uscode/text/31/5362)). A game where players "do not stake or risk anything of value other than" personal effort is outside "bet or wager". That makes nothing lawful under securities or derivatives law.
- **Paid entry.** UK paid fantasy leagues "could require a pool betting licence" ([Gambling Commission, 2017](https://www.gamblingcommission.gov.uk/news/article/gambling-commission-warns-fantasy-football-organisers-to-not-get-caught-out)); Canada bars paid games of mixed chance and skill ([Gowling WLG, 20 Nov 2026](https://gowlingwlg.com/insights-resources/articles/2026/online-prize-competitions)). No authority was found that a zero cut changes the outcome. One US appeals ruling of 6 Apr 2026 read "swap" broadly, as an "association" with an economic consequence ([Holland & Knight](https://www.hklaw.com/en/insights/publications/2026/04/federal-appeals-court-cftc-jurisdiction-over-sports-event-contracts)); another, on 28 Aug 2026, held that sports contracts are not swaps ([DLA Piper](https://www.dlapiper.com/en/insights/publications/2026/09/legal-status-at-odds-tracking-developments-in-prediction-markets-and-sports-betting)). The courts are split.
- **UAE, as general facts** ([Chambers Gaming Law 2026](https://chambers.com/practice-guides/guides/gaming-law-2026/uae/law-and-practice)). "Commercial gaming" covers games of chance or skill where money is staked to win money. Fantasy and skill games need an operator licence, and crypto is not permitted for licensed gaming. Unlicensed operators face up to 10 years and at least AED 100,000; players up to 2 years, AED 50,000 or both; online promotion AED 250,000 to 500,000. The laws reach outside the country, and over 6,500 sites were blocked in a year. Free-to-play with no money prize is outside commercial gaming; whether a USDG prize is a money prize is open.

### 5.3 Facts behind Tap-in

- **Who presses the button.** ESMA (30 Mar 2023) and the FCA (page updated 27 Jul 2026): copying without the client's action each time is portfolio management; with manual input on each trade it is not, though advice rules may still apply ([ESMA](https://www.esma.europa.eu/sites/default/files/2023-03/ESMA35-42-1428_Supervisory_Briefing_on_Copy_Trading.pdf), [FCA](https://www.fca.org.uk/firms/copy-trading)). Payments to copied traders, like the Pro pool, may be inducements.
- **Perps as CFDs.** ESMA, 24 Feb 2026: perpetuals likely fall under the existing CFD measures, which carry leverage limits, a risk warning and a ban on monetary and non-monetary benefits ([law-firm summary; the ESMA text itself was not read](https://www.regulationtomorrow.com/2026/02/esma-reminds-firms-of-their-obligations-under-cfd-product-intervention-measures-amid-rising-offerings-of-perpetual-futures/)).
- **Both 2026 US staff positions exclude Tap-in.** SEC staff, 13 Apr 2026: crypto asset securities only, and no solicitation of specific transactions ([statement](https://www.sec.gov/newsroom/speeches-statements/staff-statement-regarding-broker-dealer-registration-certain-user-interfaces-utilized-prepare-staff-statement-regarding-broker-dealer-registration-certain-user-interfaces-utilized)). CFTC Staff Letter 26-25, 17 Sep 2026: registered venues only, and not software that "generates express 'buy' or 'sell' signals" ([Jones Day](https://www.jonesday.com/en/insights/2026/09/cftc-extends-noaction-relief-for-introducing-broker-registration-to-all-providers-of-passive-software)).
- **Equity perps.** On 3 Nov 2026 the CFTC chairman said perps on single equities are security futures, tradable in the US only on dual-registered exchanges ([statement](https://www.cftc.gov/PressRoom/SpeechesTestimony/seligstatement110326)).
- **Penalised front ends.** Opyn, ZeroEx and Deridex ([CFTC, 7 Sep 2023](https://cftc.gov/pressroom/pressreleases/8774-23)), Uniswap Labs (2024), Ooki DAO (2023), Abra (SEC, 2020, contracts on stock and ETF prices). Shared with Tap-in: a front end to leveraged derivatives and a per-order fee. Added: a timed prompt about one trade.

### 5.4 Enforcement and region facts

- Every front-end order found named a known US company. No published action from 2022 to 2026 was found against a still-anonymous front-end team for unregistered derivatives or contests. Pseudonymous founders were reached in fraud cases.
- Credited by a regulator or court: contract immutability (one sanctions ruling) and cooperation. Expressly not credited: IP blocking alone (Opyn: "those steps were not sufficient"), the DAO form (Ooki), "non-US only" terms with US operations (Abra). No published credit was found for excluded-country terms or an open-source front end.
- With nobody identified, the Ooki judgment still ordered web hosts and domain registrars to shut the site ([CFTC](https://www.cftc.gov/PressRoom/PressReleases/8715-23)). Every registration route the regulators describe assumes an identified firm; this project has none and uses none.
- The venue's terms (updated 16 Dec 2026) exclude the United States, Canada, the UK, China, North Korea, Russia, Ukraine, Cuba, Iran, Venezuela, Sudan, Belarus, Myanmar, Syria and Turkey ([terms](https://lighter.xyz/terms)); its points terms add Singapore. An undated third-party listing adds Switzerland and the UAE: UNVERIFIED ([CoinLaunch](https://coinlaunch.space/events-contests/lighter-robinhood-trading-contest/)). Which countries the venue's API really blocks is UNVERIFIED.
- A region setting in Rostivo is a front-end measure only. The contracts are permissionless.

### 5.5 Design choices that follow

1. **Mode A is the product.** Entry is free. Prizes are fixed, shown before the draft opens, funded only from money that has arrived, and never depend on how many enter. Part of that money starts as players' own Tap-in fees; whether that changes how a free contest is read is unanswered.
2. **All perp classes are scored** (owner decision, 20 Dec 2026). Crypto alone is about half of this venue's trading.
3. **Mode B is built and off.** The factory rejects any entry fee unless the league's pool is flagged crypto-only (B1). Lifting that for B2 needs the multisig and the 48 hour timelock. If B1 is ever on, the default cut is 0%. This document recommends that B2 stays off: it is the one lever that matches a penalised structure fact for fact.
4. **Staked head-to-head is off;** free head-to-head stays. Players paying into the prize of their own free league would be a stake by another route, so the vault refuses an entry from any address that funded that league's prize; a second wallet gets round it (Backend section 2.1). **Premier as specified:** a lock is returned in full, is never an entry fee, and opens no larger prize.
5. **Tap-in.** A tap on every trade; no server key that can trade for a player; alerts worded as reports of what a drafted trader did; nothing paid or awarded for Tap-in volume; the risk line (section 14) on every Tap-in surface; Pro pay by picks.
6. **Regions and traders.** By default the front end hides Tap-in in the places on the venue's own exclusion list, Singapore included. Traders get codenames, opt-out by signature and hiding on request, and are never used in promotion (section 10).
7. **Small pots, no custody, no identity checks.** Launch caps (PROPOSED, app rules): no single prize above 250 dollars, 10,000 dollars across open pots. No Rostivo admin key can move an entry or a prize, the contracts cannot be upgraded, and a pause stops the creation of new leagues only, never a withdrawal, refund or claim.

### 5.6 What the owner must decide, and what stays unanswered

The owner decides (defaults in section 17): Mode B1, Mode B2, pre-IPO and thin markets in scoring, the Tap-in fee, and the regions the front end hides, the UAE and Switzerland included.

Unanswered by the research, for a lawyer: whether a free contest scored on stock-perp traders is a swap at all; whether a token lock is consideration; whether a USDG prize is a money prize in each target place; whether an alert with a pre-filled order is a recommendation; whether a partner fee makes a front end a broker; what the UAE provisions above mean for an operator, promoter or player there.

---

## 6. Why Robinhood Chain perp traders and their followers will share it

**Traders**
- A public card with a clean, risk-adjusted weekly record, and a fee share for being picked, paid in USDG once they claim it. Nothing is revealed that is not already public.
- A second stage. The venue's own contests rank a trader's PnL. Here other people pick you: "captained by 41 teams this week" is a line a trader will post unasked.
- **The honest cost.** Being followed is not free. The 63 basis point cost in section 11 was measured on copy bots on another venue. What confirmed one-tap follows cost a trader here is unmeasured, and many markets here are thin. Drafting alone moves no money. Tap-in does.
- **The exit.** One free signature opts a trader out, and a plain request hides the card's detail at once (section 10).

**Followers and watchers**
- The audience is already on this chain: 54,160 addresses on the venue's leaderboard and about 7,500 accounts trading a day, most of them small. Rostivo gives the watching a team, a rival and a weekly result.
- It is free to start, on the wallet, chain and dollar the player already uses, and stock-perp traders get a captain who trades SPY and NVDA perps.
- Every Monday produces a card worth posting: your five, your captain, your rank, the trader who saved or sank you.

**The loop:** a Pro posts their card, followers draft them, the line-up becomes their feed, some tap in, the fee adds to the Pro pool and the prize money, and rivals in the same private league answer. The fee starts small (section 8).

---

## 7. One chain: league, prizes, traders and trades all on Robinhood Chain

- **Everything is on chain id 4663:** the league contracts, the USDG prizes, the venue's deposit contract, the fee path and the token. No bridge sits inside the product.
- **Cheap contracts, and trades off-contract.** Gas is ETH; a 300,000 gas transaction cost about 0.0094 dollars on 19 Dec 2026 (0.02 gwei floor, ETH at 1,557.62 dollars, own RPC reads). No contract can reach the venue's order book, so a Tap-in order is signed on the player's device and sent to the venue's public API.
- **Gasless by signature and a plain relayer.** A free player never needs ETH. Entries, reveals, claims, Pro, lock and link calls are signed messages that a self-run relayer submits (Backend section 11). USDG accepts both signed-approval standards (`permit` and `transferWithAuthorization`): each succeeded in simulation on 19 Dec 2026, and one real broadcast of each is an M0 task. Hosted gas sponsorship here needs a card on file or stops at 10 dollars a month, so it is not used. Anyone with a little ETH can call the contracts directly.
- **Money in, one step.** Putting USDG on the venue is one ordinary call on this chain: `deposit` on the venue's contract (`0x94bAB9693Ba2f6358507eFfcbd372b0660AFfF9d`), minimum 1 USDG. The `TopUpRouter` contract (Backend section 2.12) makes it gasless: it pulls USDG by the player's signed authorization and deposits it to the signer's own venue account in the same transaction. It holds nothing after a call, and the relayer cannot choose the recipient.
- **Money out, and onto the chain, are the player's own acts.** Withdrawals go from the venue to the account owner's own address; the Tap-in key cannot make them. Routes onto the chain are shown as links: Relay and Across (seconds), or the chain's own bridge (about 10 minutes in; 7 days out) ([chain docs](https://docs.robinhood.com/chain/bridging)).
- **Self-hosted keepers.** The chain has no keeper network and no randomness service. Since 17 Dec 2026 transactions are ordered by tip, and one not included within 12 seconds is dropped ([chain docs](https://docs.robinhood.com/chain/priority-gas-auction)). Keepers and the relayer set explicit tips and resend. Line-ups are hidden by commit and reveal, so a higher tip cannot copy a draft (other flows: Backend section 2).
- **Built on public data and public contracts.** Rostivo reads Lighter's public API, uses its public key and partner-fee rules, and deploys its own contracts. It has no relationship with Robinhood, Lighter, the USDG issuer or any listed trader, and says so.

The league places no orders and never touches a drafted trader's funds. No Rostivo server stores a key that can trade or holds player funds; section 11 says what a tampered copy of the app could do.

---

## 8. Business, fees and the token

### Revenue lines (all PROPOSED)

| Line | When | Rate |
|---|---|---|
| Tap-in partner fee | A player confirms a Tap-in order on their own venue account | 3 basis points of the order's value (working; owner choice of 2, 3 or 5), down to 0 with a $RSTV tier. Far inside the venue's 1% cap. The player's wallet approves the maximum once |
| Sponsor fee | A sponsor funds a free league's prizes | 10% on top of the prize amount, sent to the fee splitter beside the prize (Backend open question 40) |
| League fee | Paid leagues (Mode B1 only, off) | 0% by default: all entry money goes to prizes |
| Premium stats | Optional pass: full trader history and splits | 5 USDG a week or 15 a month |

**Choosing 2, 3 or 5.** The facts: the standard tier is free; a Tap-in player pays the venue 1.5 basis points a side for Plus; the largest listed copy tool on this rail charges about 2. The player's all-in cost a side is 3.5 at a fee of 2, 4.5 at 3 and 6.5 at 5.

**The honest arithmetic.** At 3 basis points, 1 million dollars of Tap-in volume is 300 dollars of fee. A 500 dollar budget that turns over ten times in a week is 5,000 dollars of volume and 1.50 dollars of fee. Worked sums, not forecasts. The record on this venue:

- The venue did 14.865 billion dollars of perp volume in 30 days, with 7,554 accounts active on 18 Dec 2026. All partners on the whole instance collected 757.20 dollars of partner taker fees in 176 days, lately about 60 dollars a day.
- The largest listed copy tool had 45 clients, 5.5 million dollars of volume and about 1,100 dollars of fees in 30 days, by bot. Its page covers both of Lighter's instances without a split, and its 30 day fees are more than all partner taker fees on this instance since launch, so most of that is probably on the other instance. That volume at 3 basis points would be 1,650 dollars.
- So a realistic early month is tens of dollars, a few hundred at best. Fifty Tap-in wallets at the worked budget would make about 320 dollars of fee a month, about a sixth of what every partner on this instance collects together at the latest daily rate.
- Consequence: prizes are not sized on this line. Early prizes come from treasury and sponsor money put in up front, and the fee is treated as unproven until the checks in section 12 say otherwise.

Every Tap-in order confirmed in the app pays the fee (owner decision: all orders, or opening orders only). A position can always be closed in the venue's own interface with no Rostivo fee.

**Limits of this line, stated plainly** (Backend sections 18.6 and 18.7)

- **Two hot keys collect the fees.** They accrue in USDG on the venue to one account, `ROSTIVO_INTEGRATOR`, a fresh address for this brand. Its owner key and a sweeper key sit on one host. The sweeper key withdraws the fees, and the venue lets that withdrawal land only at the owner address on Robinhood Chain, which pays them into the `FeeIntake` contract. Like any venue key with no market whitelist, the sweeper key can also trade that account, so a thief holding it could trade the unswept balance away against their own orders. The owner key can do anything an owner can for that one account and can move the USDG that lands at its address. Nothing forces the weekly step, but every fee is on the public trade rows at once. Either key stolen: about a week of unswept fees can be taken. Owner key lost: they are stranded. Either way players must approve a new fee account. Neither key can touch a player's account, raise a fee or move anything in the league contracts. Whether a Safe can own the account instead is UNVERIFIED.
- **The fee is voluntary for anyone who modifies the app,** because the player's own device signs the order. The fee and the tiers hold for the app as shipped.
- **The rail is documented, and untested by us.** One testnet order with the fee field is the first Tap-in check. If it fails, Tap-in ships as alerts only and this line is gone.

### Where fees go: 80 / 10 / 5 / 5

Every fee that reaches the fee splitter is divided by fixed shares in the contract:

- **80% work:** 25 points to the Pro pool (paid to verified traders by pick count), 55 to running costs (attesters, keepers, data, relayed gas).
- **10% treasury:** seeds free-league prizes and development.
- **5% community prize vault:** prizes for open free leagues, never paid to token holders.
- **5% burn:** buys $RSTV on the market and burns it.

Each Thursday the coming week's fixed prizes are set from treasury, sponsor and community-prize money already on hand (PROPOSED: at most half of it), never from fees that have not arrived.

### $RSTV utility

$RSTV is a utility token: a plain fixed-supply ERC-20 with no pause, blocklist, tax or hook. It is never needed to play, to use Tap-in or to exit anything, and it gives no claim on fees. Every use is a lock or a burn. A lock returns in full on request; nothing is wagered or paid on it.

**How a lock counts.** By default one address plays, locks and trades, and no link is needed. A player who uses a dedicated trading wallet can link it to the game address (the `WalletLink` contract: each side signs, and the pairing is public), so the tier applies to the trading wallet. Only tokens seven days in the lock count, and a link must be seven days old too (both working), so a borrowed balance gets no tier. Unlocking is never gated, delayed or paused (Backend sections 2.8 and 2.9).

**Tiers 1 to 4 (working):** 50,000, 250,000, 1,000,000 and 5,000,000 tokens in the lock; the amounts are placeholders until the supply is set.

**What the token is for**

| Use | How | What it gives | Limits |
|---|---|---|---|
| Lower Tap-in fee | Lock on the trading address, or lock and link | 3 basis points at tier 0, then 2.5, 1.5, 0.5 and 0 | Applied by the player's device, so it holds for the shipped app only. No tier removes the venue's own 1.5 |
| Premier division | Lock | 1, 2, 3 and 3 line-ups a week in free public leagues open only to tier holders | Same prizes as open leagues. Not an entry fee; returned in full. Unlocking mid-week takes the line-up out of the prize ranking |
| League creation | Lock | More than one private league at a time; custom public leagues | A first private league and every head-to-head stay free |
| Bigger feed | As for the fee | 2, 5, 10 and 15 extra traders beyond the drafted five; finer guard settings | Never faster alerts. Every loss-limiting control is free for everyone |
| Discounts, cosmetics, season badge | Lock; burn; mint | Lower price on the stats pass; crests and skins; a soulbound badge for a Pro's week or a prize finish | No effect on play |

**Launch route (owner decision).** The lock and the burn need a plain token and a plain pool. Launchpads here put fees or launch taxes in pool hooks; one charges 1% on every trade for good ([Datawallet, 3 Sep 2026](https://www.datawallet.com/crypto/pons-explained)). The specified route is a self-deployed token with a hookless Uniswap v3 or v4 pool. Nothing is paid to holders or on locks, and the game and Tap-in work without the token.

### What we chose not to build

Three shapes of "an asset people hold and use" were left out because the evidence says they fail (Backend F58 and F60). **Tradable trader cards or shares:** Fantasy.top's monthly fees fell 93% by June 2025 before it shut; its co-founder said "You stop building a game and start managing an economy" ([The Block, 21 May 2026](https://www.theblock.co/post/402144/fantasy-top-to-shut-down-says-trading-card-game-model-was-never-built-for-crypto)). **Trader basket or index tokens:** on Hyperliquid, following the top-ranked vault leader ended far below simply holding, and most depositor wallets in user-run vaults were in the red (dated figures in section 11). **A pooled team vault:** one leader key over depositors' money is custody. What is left is the asset this venue's users already hold: their own trading account.

---

## 9. Manipulation and integrity policy

Thresholds (all PROPOSED) and the full list of what cannot be detected are in Backend section 6.

| Attack | Rule | What the rule does not do |
|---|---|---|
| Gaming your own score with deposits or withdrawals, or one lucky trade | The capital base never falls in a week; a deposit counts at once against gains and only from the next day against losses; 5,000 dollar floor; a daily cap of 100 points. Flows come from the venue's public totals, cross-checked against deposit and withdrawal events on the chain | A top-up and a loss on the same day are scored on the smaller base |
| Wash trading between own accounts | Only liquid markets are scored; fills against a linked account or one dominant counterparty are re-priced at the reference price whenever that lowers the score, and so is any price edge of more than 25 points taken from one counterparty, however few the fills. Every public trade row names both accounts (live-checked 19 Dec 2026) | The venue's standard tier charges no fee, so a wash costs nothing; arranged prices spread over many fresh counterparties stay under the thresholds. Whether transfers between accounts can be listed publicly is UNVERIFIED; deposits on the chain do show who funded whom |
| Off-hours marks on stock perps | The reference price is a median of five 1 minute marks; fills far from it are re-priced; the daily cap applies. Each week opens and closes while stock markets are closed, so at a day or week boundary in closed hours a mark more than 0.5% from that hour's median is replaced by the median for everyone (working) | A mark held off for most of an hour by an unlinked wallet still counts. How far an off-hours mark drifts, and what holding it costs, are M0 measurements |
| Corporate actions | The venue settles the market at the mark; the settlement row is scored as a close at that price (Backend section 3.12) | No such row has been observed yet |
| Thin and pre-IPO markets | The liquidity floor decides what is scored, not the market's class. Pre-IPO marks have no outside price, so re-pricing is the only guard | Whether they are scored at all is an owner decision |
| Drafting yourself | Blocked for the same address, the Pro payout address, a linked trading wallet, and any address tied by funding in 90 days | An entry from an address with no such tie is not detected |
| Hedged pump (the opposite position is held elsewhere), sandbagging, collusion with a trader | Daily cap, penalties, the five-trader team, prize caps; prices use four weeks; flagged patterns remove the trader from the pool and cost a Pro the fee share | Catches patterns, not motives. A hedge or a deal off chain is invisible |
| Pick farming and multi-entry farming | One entry per account; all accounts under one address merged; one pool slot per funding cluster; public free prize leagues need a linked X or Telegram account older than 90 days | A linked social account is a speed bump, not identity |
| Copying line-ups, or jumping ahead with a higher tip | Commit by hash, reveal after lock: nothing to copy before the lock | The draft service holds the line-ups it reveals (section 11) |
| Wrong scores | 3 of 5 signatures, attester bonds, public recompute script, bonded challenges, a guardian who can only void a week | Challenges are judged by the same attesters (section 11) |
| Trading against followers, follower pumps, alert churn | Liquid markets only; a minimum move and a daily cap on opening alerts; Pro pay by picks. No opening order is built once the price is 1% worse than the trader's fill, which bounds the take near 1.3% of follower flow (computed). Three exits into followers in a week: no pre-filled alerts for four weeks | Acts after the fact and is blind to a second address |
| Fake alerts | Alerts are signed, and the device checks the trade, its price and its size against the venue's public data before the confirm button works | A withheld or delayed alert is not caught |
| Borrowed tokens, stripped fees | Seven days of age on the lock and the link. Each fill's fee rate and collecting account are public at once, so a fee below the player's tier shows the same day | A modified client can still strip the fee: the order is the player's own |

**The scale.** With a 5,000 dollar equity floor, moving one trader's score by 100 points takes about 500 dollars of PnL in one day: at 20x, a 0.5% move on a 100,000 dollar position. A trader hedged in a second wallet or on another venue pays only funding and spread for it, because the venue's standard tier charges no trading fee. Bending a score is therefore cheap here. The real limits are the daily cap, the penalties, the five-trader team and the 250 dollar prize cap, which is why prizes stay small.

**Penalties.** A flag re-prices the affected fills so they cannot add to the score. Two flags in four weeks remove the trader from the pool for eight weeks, and a flagged Pro forfeits that week's fee share. Flags are public and name a rule and a pattern, not a motive.

---

## 10. Privacy and consent for drafted traders

- **Public data only.** Rostivo reads only what the venue's API serves to anyone without a login: positions, fills, funding and PnL totals per account. A trader's resting orders are not public on this venue, so Rostivo never sees or shows them.
- **No doxxing, and never in promotion.** Unverified traders show a short address and a generated codename. No real name, social handle or outside identity data is attached to one, and none is used in any post or advert. A Pro appears only in the ways that Pro has claimed.
- **Opt-out by signature.** One free signature from the address owner: the card is hidden and Tap-in alerts stop at once, and the trader leaves the pool at the next freeze. A week already locked finishes scoring under the codename.
- **Hide on request, at once.** A request with no signature (lost key, harassment, or simply asking) takes the address, the history page and the per-market detail off the front end, the bot and the public listings immediately, under a published policy that errs toward removal. The trader stays in the pool as a codename with a price and weekly points, nobody new can follow them, and alerts to open or add stop; players already in a position still get the alerts to reduce and close. Leaving the pool takes the signature above.
- **That path can be abused.** Anyone can ask for any trader. Requests are limited per requester and per day, an unsigned hide lapses after four freezes unless it is renewed or signed, and scores, prizes and exit alerts are never affected (Backend section 2.5; owner decision 13).
- **Why both paths exist.** The EU data-protection board's final blockchain guidelines (adopted 7 Jul 2026) say identifiers derived from a private key "qualify as personal data" where a person is identifiable, that wallet addresses "may constitute personal data", and that erasure and objection "must be complied with by design" ([EDPB Guidelines 02/2025 v2](https://www.edpb.europa.eu/system/files/2026-07/edpb_guidelines_202502_blockchain_v2_en.pdf)). In US cases a fantasy operator's use of names and statistics was protected; use to advertise "likely lies outside" that ([Daniels v. FanDuel, 2018](https://law.justia.com/cases/indiana/supreme-court/2018/18s-cq-134.html)).
- **Less detail than the source.** Cards show weekly percentages and points. An alert shows the market, the direction and the move as a share of the account, never the dollar size.
- **What players reveal.** Every Tap-in order appears on the venue's public trade rows under the player's account with Rostivo's fee account beside it, so anyone can list Tap-in users. A link between a game address and a trading wallet is public too. A player who wants neither uses a dedicated wallet and does not link.
- **Honest position.** Drafted traders did not ask to be in a game, or to be followed with real orders. The data is public by the design of the venue they chose. Rostivo gives them an exit that works at once and, if they claim their card, a share. An unclaimed trader is paid nothing, and past weeks' published data still lists the address.

---

## 11. Honest limits

- **Scores are attested, not proven.** No contract can read the venue. Five attesters sign what a public script computes. If three collude, a wrong root can be posted; the defences are bonds, the challenge window, public recomputation and the guardian's power to void the week. If one team runs all five, the quorum guards against faults, not against that team.
- **Disputes are judged by the same attesters. This is the weakest part of the design.** A challenge is resolved by 4 of the same 5 who signed the root, so against a dishonest quorum a justified challenge ends in a void week and refunds, not a corrected payout. With two attesters offline, any challenge voids the week and the challenger's bond comes back, so a void can cost nothing. A wrong root that passes unchallenged is final and pays the wrong people.
- **One data source, read on keyless limits.** Scoring reads one venue's API at 60 requests a minute and 100 fills a page. Hourly rows are served for 10 days, and fill history deeper than that is UNVERIFIED; afterwards only the attesters' published archive can be checked, and it shows what they scored, not what the venue served. An account with more fills than can be paged in the window cannot score above zero (Backend section 3.12). If the venue changes its API, scoring stops until the spec is updated.
- **Some manipulation cannot be detected** (section 9): unlinked self-drafting, hedges held elsewhere, paid collusion. Caps limit what these can win. The pool is small (about 150 traders on a shrinking venue), and stock perps add off-hours marks, early settlements and pre-IPO marks with no outside price.
- **USDG can be frozen.** Its issuer can freeze or wipe any address, pause all transfers and upgrade the token (own chain reads, 19 Dec 2026). "No admin can move prize funds" means no Rostivo admin. Prizes are pulled one winner at a time, so one frozen address cannot block the others; a freeze of the vault itself would block everyone.
- **One sequencer, and an upgradeable venue.** The chain has a single sequencer and can halt or reorder. The venue's contract can be upgraded with its delay cut to zero, and every upgrade so far was fast-tracked ([ETHBEAT](https://ethbeat.org/layer2s/projects/lighter-robinhood)). That concerns player funds on the venue, not league escrow.
- **The contest position is untested** (section 5), and so are the token gate and the follow layer. Prize caps and region settings bind the app, not the contracts, and a front end can be reached through its domain and host. The draft service sees line-ups before the lock unless a player reveals alone. Sybil limits are soft.
- **No guarantee of prizes won.** Most entries win nothing, and past scores say nothing reliable about next week.

**Limits that come with Tap-in**

- **The evidence says most followers lose** (Hyperliquid, outside facts). In a simulation over all 9,470 vaults there, following the top-ranked leader and switching monthly turned a median 10,000 dollars into 237 in six months, against 10,316 for holding BTC and ETH ([CoinSpectator, 3 Nov 2026](https://coinspectator.com/mainstream/2026/11/03/following-the-1-copy-trader-for-6-months-turned-10k-into-237-holding-btc-and-eth-10316-i-tracked-all-9470-copy-trading-vaults-on-hyperliquid/), a secondary summary). On 20 Nov 2026, 64% of 45,275 depositor wallets in user-run vaults were in the red ([CoinAlertNews, 22 Nov 2026](https://coinalertnews.com/news/2026/11/22/hyperliquid-vaults-us-access-path)). About 400,000 wallets trading perps through six consumer apps lost 280 million dollars combined (Hyperdash research published 20 Oct 2026, through a [KuCoin summary](https://www.kucoin.com/blog/hyperliquid-retail-traders-280-million-losses)). No outcome data exists for confirmed one-tap follows.
- **High leverage, a higher cost, and a draft that leans the wrong way.** The venue offers up to 50x, and Tap-in costs more than trading by hand (section 4.9). Salary prices follow recent scores, so a line-up is close to a basket of recent winners, the pattern that lost most in that study.
- **Followers enter late, and a followed trader can trade against them,** on markets thinner than a large venue's. Being followed also costs the trader: the median added execution cost for traders copied by bots on Hyperliquid was 63 basis points ([The Block, 28 Oct 2026](https://theblock.co/news/defi/2026-10-28-avail-launches-shieldtx-privacy-tool-targeting-copy-trading-bots-on-hyperliquid-431977)).
- **The API key lives on the player's device, and the app is code Rostivo ships.** A lost or infected device, or a tampered copy of the app, can trade with the key on its whitelisted markets until it expires. In a browser the app is whatever the web host serves, so one compromised host reaches every browser player. The key cannot withdraw or transfer, but it can lose money by trading. The real bound is the balance of the dedicated wallet.
- **A stop-loss is not a promise.** Once triggered it fills at what the book gives, and it covers one position, not the account. A position worth under 10 USDG may not close in the app; that is tested first, and Tap-in orders do not ship without an answer.
- **The fee rests on a hot key and an honest client** (section 8). Tier thresholds can change by the guardian behind a 48 hour timelock; a change never touches locked tokens.

---

## 12. Kill criteria (dated from public launch, pivots decided now)

**Before launch.** Fewer than 100 traders pass the M0 pool count: the league does not open.

| Day | Continue only if | If not |
|---|---|---|
| **14** | League: at least 150 distinct accounts drafted across the first two seasons, and 25% of season one players drafted again. Tap-in: at least 15 wallets have placed an order | Fix the first-run flow and the set-up screen, and push head-to-head invites through the bot for two more seasons. No new features |
| **30** | League: at least 400 accounts drafting in a week, 12 Pros registered, 20% of season one players still active in season four. Tap-in: at least 45 wallets in the month (the largest copy tool's client count across both Lighter instances) and 150,000 dollars of volume a week (45 dollars of fee at 3 basis points, arithmetic) | League fails: **Pivot 1: friend challenges only.** Drop public leagues; keep the escrow, the oracle and the bot; free head-to-head is the whole product. Tap-in fails: **Pivot T: alerts only** |
| **60** | League: at least 1,000 weekly drafting accounts. Tap-in: at least 100 wallets and 500,000 dollars of volume a week (150 dollars of fee, arithmetic). Either line also passes if fee and sponsor income covers monthly running costs | Both fail: **Pivot 2: pay-per-win calls,** on crypto markets only. A follower escrows a fee for a trader's posted call, paid only when the call hits; leagues settle and wind down. One fails: the rules below |

Thresholds are working numbers, scaled to about 7,500 active accounts a day. How far they reach: between 8,100 and 9,000 addresses traded on the venue in the 7 days to 19 Dec 2026, so 1,000 drafting accounts a week is about one in eight of them, or players from outside the venue. The day 60 Tap-in line, 150 dollars of fee a week, is about a third of what all partners on this instance collected together at the latest daily rate. Both are stretch lines on purpose: missing one triggers a pivot that is already decided. When only one half fails:

- **League passes, Tap-in fails: Pivot T.** Stop work on Tap-in orders and keep the feed as free read-only alerts. $RSTV utility falls back to Premier, league creation and cosmetics.
- **League fails, Tap-in passes.** Day 30: Pivot 1 with the feed kept. Day 60: **Pivot F: feed first.** The weekly five becomes a follow list with the score beside each trader, head-to-head stays as the game, and Tap-in is the product.

Under every pivot each entry, prize and locked token stays claimable, and positions in players' own accounts are untouched.

Environmental triggers at any time:
- **The pool falls under 100 at two freezes in a row:** new seasons stop. Pre-decided: re-measure with the levers in section 17, then consider the chain's second perps venue as an added data source (not in v1).
- **The venue's daily active accounts stay under 3,500 for 14 days** (about half the 18 Dec 2026 figure): prize funding pauses until the pool is re-measured.
- **The venue stops serving per-account fills without a login:** scoring stops, and open weeks void and refund.
- **The venue changes its key or partner-fee rules** so a device-signed order cannot carry the fee: Tap-in falls back to alerts only, with no Rostivo fee. The league is unaffected.

---

## 13. Frictions

**Competitive**
- The venue itself: guild duels, a leaderboard and a prize competition aimed at the same traders. Defence: drafting other people's accounts, free entry, the Pro registry and weekly history.
- Robinhood Wallet routes to the venue's free tier, so a Tap-in order costs more than the same trade there.

**Environmental**
- The venue is 177 days old, its active accounts are falling, and it can change its API, limits, tiers or partner rules. A user can hold only four partner approvals.
- USDG can be frozen or paused, and the chain can halt (section 11).
- Contest, gambling, derivatives and follow-trading rules differ by country and can change; X automation rules can break the bot.

**Self-induced**
- Scoring too clever to explain: the plain-words version in 4.5 must fit on one card.
- Sizing prizes on fee income that has not arrived, or attesters run by too few hands.
- Switching on paid entry before the detections have run for several weeks, or unlocking Mode B2 at all.
- Showing too much about unverified traders, or using one in promotion.
- Followers lose money and blame the game.
- Building auto-follow before the measurements exist, or putting a safety control behind a token tier.
- Missing a weekly fee sweep, the one step that rests on a person.

---

## 14. What not to say

- Never "win money", "earn", "profit", "passive income", "guaranteed", "risk-free". Say "prizes", "free to play", "your score".
- Never APY, yield, expected winnings, projections or odds of winning. The word "return" appears only as the name of a scoring stat for a drafted trader, never as something a player receives.
- Never "bet" or "wager" in Mode A copy.
- Never "legal", "licensed", "regulated", "compliant" or "approved" about any part of the product, anywhere.
- Never "invest in traders", "back a trader", "signals", "advice" or "recommendation". An alert reports what a trader did. It never says what a player should do.
- For Tap-in, public words are "follow", "Tap-in" and "one-tap trade". Public copy does not call it "copy trading". If someone asks whether it is, the honest answer is: "Tap-in lets you place the same trade as a trader you follow, after you confirm it. Yes, that is a form of copy trading, with your confirmation on every order."
- Never "passive", "automatic", "set and forget" or "hands-free" about Tap-in, and never imply that following a Veteran, a Pro or a high scorer leads to gains.
- Never "protected", "safe" or "limited risk" about the stop-loss. Say "a stop-loss order is sent with the entry".
- Never "free for traders" about being followed (section 6), and never a bonus, rebate, prize or rank for trading through Tap-in.
- Every Tap-in surface carries this line, at least as visible as any score on the screen: **"In the public record, most people who followed other traders lost money. You can lose everything in your trading wallet. Every order is your own decision: nothing is placed until you tap."**
- Never "official", "partner", "integrated with", "endorsed by" about Robinhood, Lighter, Paxos, Uniswap, any app or any trader. Say "built on Robinhood Chain's public contracts" and "reads Lighter's public API".
- Never name or picture a trader who has not registered as a Pro, never use an unverified trader's address or codename in promotion, and never suggest who is behind an address.
- Never call a flagged trader a cheat, and never "trustless" for scores: say "attested, challengeable and recomputable".
- Never "stocks", "shares", "own" or "invest" about a stock perp. Say "stock perps": derivatives on a price, with no ownership.
- Never "holders earn", "staking", "rewards" or "revenue share" about $RSTV, and never "locked tokens are safe". The token is utility only: say "lock", "tier", "lower fee".
- Never a calendar date for anything unreleased.

---

## 15. Launch lines and KOL angle

**One line:** Draft real traders. Their PnL is your score. Their trades are one tap away.

**Three sentences:** the three in section 1.

**Demo clip (20 seconds):** pick five under the cap, tap a captain, lock; an alert slides in ("your captain opened SPY"), the order is already filled in, one tap, done; cut to the Monday card with the team's rank and the one trader who got liquidated. The risk line stays on screen through the Tap-in shots.

**Other lines**
- "Fantasy football, but your squad is five perp traders on Robinhood Chain."
- "Your captain just got liquidated. Minus 225."
- "Free to play. No deposit. Your five against everyone else's."

**KOL angle for Robinhood Chain**
- Weekly "Team of the Week" and "Wreck of the Week" cards from the final root, every Tuesday. Use counts ("captained by N teams"); name a trader only if that trader is a Pro.
- Recruit ten known traders on this venue as Pros before launch, each with a private league for their followers and a sponsored prize.
- The stock-perp angle: about half this venue's volume is stock and ETF perps, and SPY was its third-largest market on 19 Dec 2026. Always "stock perps", never "stocks".
- Data hook for the first post: liquidations on this venue ran from 12 to 1,719 a day over 30 days ([venue API](https://api.rh.lighter.xyz/api/v1/exchangeMetrics?period=m&kind=liquidation_count)). "Can you draft five who survive the week?"
- Tap-in posts always carry the risk line, never a result.

---

## 16. Rollout

**Phase 0: M0, measure first.** Nothing else starts until the measurement list is done (Backend section 14). The main items: the pool count (the launch gate); public access to every data field the score needs; 30 day volume per market; one real `permit` and one real `transferWithAuthorization` in USDG; on the venue's testnet, the key and fee approvals, one order with the fee, a grouped entry and stop, a close under 10 USDG and a withdrawal of collected fees; whether a browser can post to the venue; which regions its API blocks.

**Phase 1: closed season.** Free to play, no prizes, invite only, about 50 players and 5 Pros. Attesters and Tap-in run in shadow mode: scores are computed and alerts timed, and no order is sent. Goals: two seasons with the root matching an independent recomputation, and a week of measured delay and price gap.

**Phase 2: public free to play (Mode A) with Tap-in.** Public Pick Five leagues with fixed prizes funded up front, private snake leagues, free head-to-head through the bot. Opt-out and hide-on-request are live from the first hour. Tap-in goes live with the launch caps, the flat fee, the stop-loss default and the risk line. Day 14 and day 30 checks run here.

**Phase 3: sponsors and the token.** Sponsored leagues, community prize vault, $RSTV utility, season badge.

**Phase 4: paid entry on crypto-only pools (Mode B1), only if the owner decides,** after four clean seasons of detections. Mode B2 is not a phase.

**Phase 5: auto-follow, only if the owner decides, and never before the Tap-in measurements exist.** It needs a server-held key and falls on the portfolio-management side of the facts in section 5.

**Later.** The venue posts its state roots on this same chain, so a score checked by a contract is conceivable. No verifier for that was found, so it has no plan and no date.

---

## 17. Owner decisions

Each is an open question in Backend section 17. A default stands until the owner says otherwise.

1. **Mode B1** (paid entry on crypto-only pools). Default: built, off. If ever on: 0% cut.
2. **Mode B2** (paid entry on pools with stock, ETF or pre-IPO perps). Default: off, rejected by the factory; unlocking needs the multisig and the 48 hour timelock. Recommended to stay off.
3. **Pre-IPO and thin markets in scoring.** Default: scored if they pass the liquidity floor (1 million dollars a day over 30 days, at most 40 markets). Alternatives: exclude pre-IPO markets by name, or raise the floor. With it, the closed-hours boundary guard (section 9). Default: on at 0.5% until M0 measures it. Alternative if a push proves cheap: value stock perps at the last session mark at the week's open and close.
4. **Tap-in fee level.** Default: 3 basis points (choices 2, 3 or 5), tiers 3 / 2.5 / 1.5 / 0.5 / 0, charged on every confirmed order.
5. **Regions the front end hides.** Default: Tap-in is hidden in the places on the venue's own lists (its terms, plus Singapore); the free league is shown everywhere. The UAE and Switzerland appear only on an undated third-party list (UNVERIFIED), so by default they are not hidden until M0 shows what the venue itself refuses there; after that they follow the venue. Alternative: hide both until that test is done. To decide: those two, and whether the free league itself is hidden anywhere (default: shown everywhere; facts in section 5).
6. **Keys and operators.** Default: `ROSTIVO_INTEGRATOR` is a fresh hot address with a sweeper key, moved to a Safe if M0 shows a Safe can own the account; the guardian is a multisig behind a 48 hour timelock; five separately run attesters. To decide: who holds each.
7. **Token launch route.** Default: a self-deployed plain token with a hookless Uniswap pool; timing open. Alternative: a launchpad, with its hook fee on the pool for good.
8. **Pool thresholds.** Default: 5,000 dollars of equity, 60 days of history, 12 active days in 28, target 150, floor 100. Levers if the count is short: a lower equity floor or a shorter history test.
9. **Launch caps.** Default: prizes of at most 250 dollars each and 10,000 dollars across open pots; Tap-in budget 5,000 dollars, 5x leverage, 1,000 dollars an order.
10. **Smaller Tap-in choices.** Defaults: alerts on by default for Veterans only, with the history test at 150 days until the venue is a year old (alternative: keep one year, so alerts start off for everyone); signing in the browser; key expiry 30 days; no auto-follow.
11. **Premier prizes.** Default: the same as open leagues.
12. **Numbers.** The dispute timetable (post within 6 hours, 18 hour challenge window, 36 hours to resolve, one 6 hour second window with 6 hours to resolve; together the 72 hours the venue's data allows), the fixed-prize rule (at most half of the money on hand) and the kill thresholds in section 12.
13. **Hide on request without a signature.** Default: kept, with request limits and a lapse after four freezes (section 10). Alternative: signed requests only, which ends the abuse and fails a trader who lost the key.
14. **Smaller defaults, listed in Backend section 17:** unrevealed paid entries, who assigns the community prize balance, tier amounts, league-creation locks, the opening floor and stop distance, Tap-in coverage (one key for the 16 most traded markets; alternative: up to three keys), and whether the caps are enforced by the app or the factory.
