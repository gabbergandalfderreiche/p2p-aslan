// Result bot for MatchBets: lists upcoming matches, reports final results to UMA, settles bets.
//
// Each run:
//   1. list   – upcoming matches of the chosen competitions (football-data.org) that are not onchain yet
//   2. report – for listed matches past kickoff + 2h without a result: fetch the final score and
//               assert it to UMA (with the bond); cancelled/postponed matches are reported as VOID
//   3. watch  – anyone may report a result, so every pending report is compared with the API; a false
//               one is disputed (same bond, returned with the reporter's half once UMA rejects it)
//   4. settle – close assertions whose liveness is over, pay out every bet that can be settled and
//               refund bets nobody took before kickoff (the stake always goes back to the creator)
//
// Reports we cannot confirm ourselves are never settled by us; the log then says CHECK BY HAND.
//
// Nothing here can decide a result on its own: every report is an UMA assertion that anyone can
// dispute during the liveness period, and a wrong one costs the bot its bond.
//
// Environment:
//   RPC_URL              required
//   KEEPER_PRIVATE_KEY   required unless DRY_RUN=1 (must be the MatchBets curator to list matches)
//   DEPLOYMENT           path to deployments/<chainId>.json (default: contracts/deployments/84532.json)
//   FOOTBALL_DATA_TOKEN  API key from football-data.org (free plan works); without it steps 1–2 are skipped
//   COMPETITIONS         football-data.org codes (default: BL1,PL,PD,SA,FL1,CL)
//   DAYS_AHEAD           how far ahead to list matches (default 7, max 10)
//   RESULT_OVERRIDE      local testing only: "matchId:HOME|DRAW|AWAY|VOID,..." instead of the API
//   DRY_RUN=1            check and log only, never send
//   LOOP_MINUTES         keep checking for this long while matches are due (default 0: one round).
//                        GitHub starts scheduled runs hours late, so one run covers a whole match day.
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, createWalletClient, defineChain, formatUnits, http, parseAbi } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { baseSepolia } from "viem/chains";

const matchBetsAbi = parseAbi([
  "function curator() view returns (address)",
  "function oracle() view returns (address)",
  "function bondCurrency() view returns (address)",
  "function bond() view returns (uint256)",
  "function liveness() view returns (uint64)",
  "function RESULT_DELAY() view returns (uint256)",
  "function RESULT_TIMEOUT() view returns (uint256)",
  "function matchCount() view returns (uint256)",
  "function matchIds(uint256 start, uint256 count) view returns (uint64[])",
  "function getMatch(uint64 matchId) view returns ((uint40 kickoff, uint8 result, uint8 asserted, uint40 assertedAt, bytes32 assertionId, string home, string away, string competition))",
  "function addMatch(uint64 matchId, uint40 kickoff, string home, string away, string competition)",
  "function assertResult(uint64 matchId, uint8 result) returns (bytes32)",
  "function settleResult(uint64 matchId)",
  "function betCount() view returns (uint256)",
  "function getBet(uint256 id) view returns ((address creator, uint96 creatorStake, address taker, uint96 takerStake, uint64 matchId, uint8 creatorPick, uint8 takerPick, uint8 status, uint8 payout, uint16 feeBps))",
  "function payoutOf(uint256 id) view returns (uint8)",
  "function settle(uint256 id)",
  "function cancel(uint256 id)",
]);

const bondAbi = parseAbi([
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allocateTo(address to, uint256 amount)", // UMA TestnetERC20 / local mock: free test tokens
]);

const oracleAbi = parseAbi([
  "struct Settings { bool arbitrateViaEscalationManager; bool discardOracle; bool validateDisputers; address assertingCaller; address escalationManager; }",
  "struct Assertion { Settings settings; address asserter; uint64 assertionTime; bool settled; address currency; uint64 expirationTime; bool settlementResolution; bytes32 domainId; bytes32 identifier; uint256 bond; address callbackRecipient; address disputer; }",
  "function getAssertion(bytes32 assertionId) view returns (Assertion)",
  "function disputeAssertion(bytes32 assertionId, address disputer)",
]);

const NO_ASSERTION = `0x${"0".repeat(64)}`;
const NOBODY = `0x${"0".repeat(40)}`;
const Result = { HOME: 1, DRAW: 2, AWAY: 3, VOID: 4 };
const OPEN = 1; // MatchBets.Status.Open
const ACTIVE = 2; // MatchBets.Status.Active
const LIST_MARGIN = 30 * 60; // do not list matches kicking off within 30 minutes
const SUSPENDED_GRACE = 24 * 3600; // a suspended match may resume the same day

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const env = process.env;
const DRY_RUN = env.DRY_RUN === "1";
const LOOP_SEC = Number(env.LOOP_MINUTES ?? 0) * 60;
const ROUND_SEC = 5 * 60; // pause between two rounds
const LOOK_AHEAD = 8 * 3600; // stay awake if something is due before the next scheduled run may start

function log(...args) {
  console.log(new Date().toISOString(), ...args);
}

function loadDeployment() {
  const path = resolve(root, env.DEPLOYMENT ?? "contracts/deployments/84532.json");
  if (!existsSync(path)) {
    log(`No deployment at ${path} yet – nothing to do.`);
    process.exit(0);
  }
  return JSON.parse(readFileSync(path, "utf8"));
}

// ---------------------------------------------------------------- football-data.org

const API = "https://api.football-data.org/v4";

async function api(path) {
  const res = await fetch(`${API}${path}`, { headers: { "X-Auth-Token": env.FOOTBALL_DATA_TOKEN } });
  if (!res.ok) throw new Error(`football-data.org ${path}: HTTP ${res.status} ${await res.text()}`);
  return res.json();
}

const isoDay = (sec) => new Date(sec * 1000).toISOString().slice(0, 10);

/** Result after regular time; extra time and penalties do not count (see the claim in MatchBets). */
function resultOf(m, now) {
  if (m.status === "FINISHED") {
    const score = m.score?.regularTime ?? m.score?.fullTime;
    if (score?.home == null || score?.away == null) return null;
    return score.home > score.away ? Result.HOME : score.home < score.away ? Result.AWAY : Result.DRAW;
  }
  if (m.status === "CANCELLED" || m.status === "POSTPONED") return Result.VOID;
  if (m.status === "SUSPENDED" && now > Date.parse(m.utcDate) / 1000 + SUSPENDED_GRACE) return Result.VOID;
  return null; // still running, awarded (needs a human) or unknown
}

function overrides() {
  const map = new Map();
  for (const part of (env.RESULT_OVERRIDE ?? "").split(",").filter(Boolean)) {
    const [id, label] = part.split(":");
    if (!Result[label]) throw new Error(`RESULT_OVERRIDE: unknown result ${label}`);
    map.set(BigInt(id), Result[label]);
  }
  return map;
}

// ---------------------------------------------------------------- main

/** One round of list, report and settle. Returns whether anything is due soon. */
async function round() {
  const d = loadDeployment();
  if (!d.matchBets) {
    log("Deployment has no MatchBets contract – nothing to do.");
    return false;
  }
  const chain =
    d.chainId === baseSepolia.id
      ? baseSepolia
      : defineChain({
          id: d.chainId,
          name: "local",
          nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
          rpcUrls: { default: { http: [env.RPC_URL] } },
        });
  // Public RPCs rate-limit bursts: bundle reads into multicalls and retry short outages.
  const transport = http(env.RPC_URL, { retryCount: 5, retryDelay: 1_000 });
  const client = createPublicClient({ chain, transport, batch: { multicall: chain.contracts?.multicall3 ? true : false } });
  const account = env.KEEPER_PRIVATE_KEY ? privateKeyToAccount(env.KEEPER_PRIVATE_KEY) : null;
  if (!account && !DRY_RUN) throw new Error("KEEPER_PRIVATE_KEY missing (or set DRY_RUN=1)");
  const wallet = account ? createWalletClient({ account, chain, transport }) : null;
  const mb = { address: d.matchBets, abi: matchBetsAbi };

  async function send(label, request) {
    if (DRY_RUN) return log(`[dry run] would ${label}`);
    const { request: req } = await client.simulateContract({ ...request, account });
    const hash = await wallet.writeContract(req);
    const receipt = await client.waitForTransactionReceipt({ hash });
    if (receipt.status !== "success") throw new Error(`${label} reverted (${hash})`);
    log(`${label} ✓ ${hash}`);
  }

  // One failing match or an API outage must not hold up the other matches and the payouts.
  const errors = [];
  async function attempt(label, fn) {
    try {
      await fn();
    } catch (e) {
      errors.push(label);
      log(`${label} failed: ${e.shortMessage ?? e.message}`);
    }
  }

  const block = await client.getBlock();
  const now = Number(block.timestamp);
  const [curator, resultDelay, resultTimeout, liveness, count] = await Promise.all([
    client.readContract({ ...mb, functionName: "curator" }),
    client.readContract({ ...mb, functionName: "RESULT_DELAY" }),
    client.readContract({ ...mb, functionName: "RESULT_TIMEOUT" }),
    client.readContract({ ...mb, functionName: "liveness" }),
    client.readContract({ ...mb, functionName: "matchCount" }),
  ]);
  const ids = count > 0n ? await client.readContract({ ...mb, functionName: "matchIds", args: [0n, count] }) : [];
  const matches = new Map(
    await Promise.all(ids.map(async (id) => [id, await client.readContract({ ...mb, functionName: "getMatch", args: [id] })])),
  );
  log(`MatchBets ${d.matchBets} on chain ${d.chainId}: ${ids.length} matches listed`);
  const haveApi = Boolean(env.FOOTBALL_DATA_TOKEN);

  // 1. list upcoming matches
  if (haveApi && account && account.address.toLowerCase() !== curator.toLowerCase()) {
    log(`Skipping listing: bot ${account.address} is not the curator ${curator}`);
  } else if (haveApi) {
    await attempt("listing", async () => {
      const days = Math.min(Number(env.DAYS_AHEAD ?? 7), 10);
      const comps = env.COMPETITIONS ?? "BL1,PL,PD,SA,FL1,CL";
      const { matches: upcoming } = await api(
        `/matches?competitions=${comps}&dateFrom=${isoDay(now)}&dateTo=${isoDay(now + days * 86400)}`,
      );
      for (const m of upcoming) {
        const kickoff = Math.floor(Date.parse(m.utcDate) / 1000);
        if (matches.has(BigInt(m.id)) || kickoff < now + LIST_MARGIN) continue;
        if (m.status !== "SCHEDULED" && m.status !== "TIMED") continue;
        const home = m.homeTeam?.shortName || m.homeTeam?.name;
        const away = m.awayTeam?.shortName || m.awayTeam?.name;
        if (!home || !away) continue; // teams not known yet (e.g. cup draws)
        await attempt(`list ${m.id}`, () => send(`list ${m.id} ${home} – ${away}`, {
          ...mb,
          functionName: "addMatch",
          args: [BigInt(m.id), kickoff, home, away, m.competition?.name ?? ""],
        }));
      }
    });
  }

  // 2. report results
  const manual = overrides();
  const due = ids.filter((id) => {
    const m = matches.get(id);
    return (
      m.result === 0 &&
      m.assertionId === NO_ASSERTION &&
      now >= m.kickoff + Number(resultDelay) &&
      now <= m.kickoff + Number(resultTimeout)
    );
  });
  const pending = ids.filter((id) => matches.get(id).assertionId !== NO_ASSERTION);
  const known = new Map(); // the true result of every due or already reported match we could look up
  for (const id of [...due, ...pending]) if (manual.has(id)) known.set(id, manual.get(id));
  const fromApi = [...due, ...pending].filter((id) => !known.has(id));
  if (fromApi.length && haveApi) {
    // The API accepts many ids per call, which keeps us far below the free plan's 10 calls/minute.
    await attempt("fetching results", async () => {
      for (let i = 0; i < fromApi.length; i += 50) {
        const { matches: found } = await api(`/matches?ids=${fromApi.slice(i, i + 50).join(",")}`);
        for (const m of found) {
          const r = resultOf(m, now);
          if (r) known.set(BigInt(m.id), r);
          else log(`match ${m.id}: status ${m.status}, no result yet`);
        }
      }
    });
  } else if (fromApi.length) {
    log(`${fromApi.length} matches wait for a result, but FOOTBALL_DATA_TOKEN is not set`);
  }

  const results = new Map(due.filter((id) => known.has(id)).map((id) => [id, known.get(id)]));

  /** Makes sure the bot holds `needed` bond tokens and `spender` may pull them. */
  async function fundBond(spender, needed) {
    const bondCurrency = await client.readContract({ ...mb, functionName: "bondCurrency" });
    const token = { address: bondCurrency, abi: bondAbi };
    const balance = await client.readContract({ ...token, functionName: "balanceOf", args: [account.address] });
    // Testnets only: the bond currency is a free test token. On mainnet the bot must be funded.
    if (balance < needed) {
      await send(`mint ${formatUnits(needed - balance, 18)} test bond tokens`, {
        ...token,
        functionName: "allocateTo",
        args: [account.address, needed - balance],
      });
    }
    const allowance = await client.readContract({ ...token, functionName: "allowance", args: [account.address, spender] });
    if (allowance < needed) {
      await send("approve bond", { ...token, functionName: "approve", args: [spender, needed] });
    }
  }

  // 3. watch pending reports. This comes before our own reports: it is the step with a deadline.
  const label = Object.fromEntries(Object.entries(Result).map(([k, v]) => [v, k]));
  const oracle = { address: await client.readContract({ ...mb, functionName: "oracle" }), abi: oracleAbi };
  const disputed = new Set();
  for (const id of pending) {
    await attempt(`check ${id}`, async () => {
      const m = matches.get(id);
      const a = await client.readContract({ ...oracle, functionName: "getAssertion", args: [m.assertionId] });
      if (a.disputer !== NOBODY) {
        disputed.add(id);
        return;
      }
      const truth = known.get(id);
      if (truth === m.asserted) return;
      if (!truth) return log(`match ${id}: reported as ${label[m.asserted]} by ${a.asserter}, we have no result to compare yet`);
      const what = `match ${id}: reported as ${label[m.asserted]} by ${a.asserter}, but it is ${label[truth]}`;
      if (now >= Number(a.expirationTime)) throw new Error(`${what}. Too late to dispute, CHECK BY HAND`);
      log(what);
      if (account) await fundBond(oracle.address, a.bond);
      await send(`dispute the report of ${id}`, {
        ...oracle,
        functionName: "disputeAssertion",
        args: [m.assertionId, account?.address ?? NOBODY],
      });
      disputed.add(id);
    });
  }

  if (results.size && account) {
    const bond = await client.readContract({ ...mb, functionName: "bond" });
    await fundBond(d.matchBets, bond * BigInt(results.size));
  }
  for (const [id, r] of results) {
    const m = matches.get(id);
    await attempt(`report ${id}`, () =>
      send(`report ${id} ${m.home} – ${m.away}: ${label[r]}`, { ...mb, functionName: "assertResult", args: [id, r] }),
    );
  }

  // 4. settle assertions and bets
  for (const id of pending) {
    const m = matches.get(id);
    if (now < m.assertedAt + Number(liveness)) continue;
    if (disputed.has(id)) {
      // Works only once UMA has voted; until then the oracle refuses, which is not an error.
      const voted = await client
        .simulateContract({ ...mb, functionName: "settleResult", args: [id], account: account ?? undefined })
        .then(() => true, () => false);
      if (!voted) {
        log(`match ${id}: disputed, waiting for UMA`);
        continue;
      }
    } else if (known.get(id) !== m.asserted) {
      log(`match ${id}: report not confirmed by us, CHECK BY HAND`);
      continue;
    }
    await attempt(`confirm ${id}`, () => send(`confirm result of ${id}`, { ...mb, functionName: "settleResult", args: [id] }));
  }
  const betCount = await client.readContract({ ...mb, functionName: "betCount" });
  for (let id = 1n; id <= betCount; id++) {
    await attempt(`bet ${id}`, async () => {
      const bet = await client.readContract({ ...mb, functionName: "getBet", args: [id] });
      if (bet.status === OPEN) {
        const kickoff = matches.get(bet.matchId)?.kickoff ?? Infinity;
        if (now >= kickoff) await send(`refund untaken bet ${id}`, { ...mb, functionName: "cancel", args: [id] });
        return;
      }
      if (bet.status !== ACTIVE) return;
      const payout = await client.readContract({ ...mb, functionName: "payoutOf", args: [id] });
      if (payout !== 0) await send(`pay out bet ${id}`, { ...mb, functionName: "settle", args: [id] });
    });
  }

  if (errors.length) throw new Error(`${errors.length} step(s) failed: ${errors.join(", ")}`);
  log("Done.");
  return [...matches.values()].some(
    (m) =>
      m.result === 0 &&
      now + LOOK_AHEAD >= m.kickoff + Number(resultDelay) &&
      now <= m.kickoff + Number(resultTimeout) + Number(liveness),
  );
}

async function main() {
  const end = Date.now() + LOOP_SEC * 1000;
  for (;;) {
    let due = true;
    let failure = null;
    try {
      due = await round();
    } catch (e) {
      failure = e;
      log(e.message);
    }
    const last = Date.now() + ROUND_SEC * 1000 >= end;
    // Only the last round decides: an outage in between is retried five minutes later.
    if (last && failure) throw failure;
    if (last) return;
    if (!due) return log("Nothing due soon, going back to sleep.");
    await new Promise((r) => setTimeout(r, ROUND_SEC * 1000));
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
