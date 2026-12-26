# P2P Bet (working title)

Bets between friends on Base, without a bookmaker. Two people bet against each other on a football
match; a smart contract holds both stakes and pays the winner once the result is confirmed through
UMA's Optimistic Oracle. Custom claims ("it rains tomorrow") work too, decided by the two sides.

**Testnet beta only:** bets use `tUSD`, a free test token with no value, on Base Sepolia. Real-money
betting offered to the public needs a licence in Switzerland (Geldspielgesetz) and similar rules
apply in the EU, so the deploy script refuses to run on mainnet.

## Layout

| Folder | What |
|---|---|
| `contracts/` | Foundry project: `MatchBets.sol` (football bets via UMA), `BetEscrow.sol` (custom bets), `TestDollar.sol` (play money with a daily faucet), deploy script, tests |
| `keeper/` | Result bot: lists matches from football-data.org, reports results to UMA, pays out bets (GitHub Action, checks every 5 min while matches are due) |
| `web/` | Next.js 16 app (de/en), wagmi + viem, Base Account / browser wallet / WalletConnect |
| `brand-inbox/` | Handoffs from the marketing chat (not committed) |

## Football bets (`MatchBets`)

- The curator (the result bot) lists matches from football-data.org. It cannot decide them.
- Creator picks 1 / X / 2, a stake and a decimal quote (1.01–10.00); the taker picks one of the two other outcomes and stakes `stake × (quote − 1)`. Winner takes both stakes; the third outcome refunds both. Joining closes at kickoff.
- After kickoff + 2 h the bot asserts the result after regular time to UMA with a bond. Undisputed for 2 h → it stands; disputes go to UMA's vote, a rejected assertion can be redone.
- Then anyone (normally the bot) settles: winner takes the pot. Third outcome, match void, or no confirmed result within 14 days → refunds.

## Easter egg: Löwensprung (`CrashGame`)

Double-click the lion. A play-money crash game against the house with non-stop rounds: stake during
the 6 s betting window, jump off by click (or auto) before the crash. Players sign in by signing a
message, deposit tUSD once to the house wallet, play on a game account (no transactions) and
withdraw at the end. The server (`web/src/lib/den`, Upstash Redis) runs the rounds from the clock;
each round shows sha256(seed) up front and the seed after the crash, so the crash point
(about 1 % bust at 1.00x, otherwise P(crash ≥ x) ≈ 0.99 / x) can be checked. The on-chain
`CrashGame` is an earlier single-player version and only kept as tUSD minter.
Testnet only – with real money this would be a licensed casino game with custodial balances.

## Custom bets (`BetEscrow`)

- Both sides report the same result → settled. Reporting that the other side won settles at once.
- Conflicting reports → the arbiter decides within 7 days; without an arbiter, or if it stays silent, both are refunded.
- After the deadline, a single report counts; no report refunds both. Nobody joined → creator refunded.
- Fee 0 %, capped at 2 %, changed only through the 2-day timelock and never for running bets. The owner cannot move stakes.

## Develop

```bash
cd contracts && forge test
```

Local end-to-end (needs anvil):

```bash
anvil
bash contracts/script/local.sh
cd web && npm run sync-contracts && NEXT_PUBLIC_NETWORK=local npm run dev
```

Testnet deployment: `contracts/script/deploy-sepolia.ps1` (Foundry keystore, `$env:ADMIN`, `$env:DEPLOYER`),
then `npm run sync-contracts` in `web/`.
