# Agent Watchtower for Avalanche

Read-only C-Chain monitor for agent operators: AVAX gas headroom, native USDC/USDt balances and oversized spender approvals. No custody, no signing.

## What it does

A local dashboard flags:

- insufficient AVAX for gas headroom;
- low native USDC/USDt balances; and
- unusually large approvals to a specified spender.

A reviewer can investigate these flags without connecting a wallet.

## Status

- Standalone browser page and Node reader prototype, built with AI assistance.
- 13 local tests pass.
- Public reads of both token contracts were checked at C-Chain block 103434877.
- Simulations are labelled as simulations.
- No production usage, users, or revenue is claimed.

## Milestones

Summary of the $5,000 Team1 Mini proposal:

1. Watchlist
2. Incident history
3. Operator release
