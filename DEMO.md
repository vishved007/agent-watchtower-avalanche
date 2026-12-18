# C-Chain · demo script and replay

[Walkthrough.mp4](Walkthrough.mp4) runs 49 seconds. Silent, captioned sequence of actual UI snapshots and recorded CLI output. First five scenes use synthetic examples. The closing scenes use public reference contracts. No claim of ownership or customer activity.

| Time | Show | Optional voiceover |
|---|---|---|
| 0–7s | Initial risk sample | Check AVAX, USDC and one spender without a wallet connection. |
| 7–14s | Choose USDt and rerun risk | Switch to USDt. A maximum allowance remains risky even at a low balance. |
| 14–21s | USDt · allowance over cap | An allowance of 50.000001 exceeds the cap by one base unit. |
| 21–28s | Within limits example | With the sample reserves restored and no allowance, all three checks pass. |
| 28–35s | Outage example | An unavailable provider clears the amounts. Unknown is not a zero balance. |
| 35–42s | usdc-read.json | Recorded USDC read at block 103434877. The test address is the token contract. |
| 42–49s | usdt-read.json | Recorded USDt read at block 103434877. The test address is the token contract. |

## Reproduce

Open [the built page](project/web/index.html) locally. Change sample then click **Run simulation**. Editing resets the prior observation. For a network check select public mode, copy the displayed public token contract into both address fields and click **Read public RPC**. Optional two-minute watching stops on edits, hiding the tab or errors. The endpoint sees addresses and request metadata. Never use private customer information. If the browser blocks access use Node instead. Keep browser protections enabled.

Run from project/ with Node 24.24.0. No npm packages. The error case intentionally exits 2. The last two commands read public state, so expect newer blocks. Omit --use-env-proxy on a direct connection.

~~~sh
node --test ports.test.mjs
node build.mjs
node probe.mjs risk usdc
node probe.mjs over usdc
node probe.mjs clear usdc
node probe.mjs error usdc
node --use-env-proxy probe.mjs public usdc
node --use-env-proxy probe.mjs public usdt
~~~

For an authorized public example append all five arguments in this order to a public command — owner, spender, native buffer, token reserve and allowance cap. Use nonzero 0x public addresses and unsigned decimal amounts in whole units. No wallet connection. Use offline samples for recording to protect privacy.

## What the evidence demonstrates

[USDC](usdc-read.json) and [USDt](usdt-read.json) at C-Chain mainnet block 103434877 each returned zero AVAX, zero self-held token units and zero self-allowance for their respective contract addresses. Separate alerts cover the gas and token shortfalls. These were reads of the token contract itself, used as both owner and spender. A self-allowance of zero says nothing about third-party spenders.

[Tests](checks.txt) cover local behavior. The reader verifies network, block identity before and after reads, freshness and decimal precision. It checks one spender for one token per observation. It cannot enumerate approvals or verify provider honesty, and a fresh block may reorganize. No background service, revocation, signing, transfers or trading. “Within limits” describes only the displayed checks. Never rely on it as spending clearance.
