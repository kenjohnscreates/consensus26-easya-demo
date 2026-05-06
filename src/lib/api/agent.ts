import type { AgentDecision, AgentSnapshot, Mission } from "@/types";
import { nextDecisionId, store, upsertDecision, upsertMission } from "@/data/store";
import { delay } from "@/lib/utils";

/**
 * Agent API service.
 *
 * In production the AWS EventBridge cron triggers a Lambda that performs the
 * scan. The frontend just displays the snapshot and exposes a manual demo
 * trigger (`runAgentScan`).
 */

// TODO Backend: replace with `GET /api/agent/snapshot`.
export async function getAgentSnapshot(): Promise<AgentSnapshot> {
  await delay(150);
  return {
    ...store.agent,
    decisions: [...store.agent.decisions],
  };
}

function pickTrigger(reward: number, x402: number, ev: number): AgentDecision["trigger"] {
  if (ev <= 0) return "Negative Spread";
  if (x402 === 0) return "Zero Cost Opportunity";
  if (reward >= 100) return "High Reward Tier";
  if (reward / Math.max(x402, 1) < 1) return "High Risk/Cost ratio";
  return "Low Complexity Opt";
}

/**
 * Demo-only manual trigger.
 *
 * TODO Backend: replace with `POST /api/agent/scan`. In production this
 * endpoint is invoked by the AWS EventBridge cron rule, not from the UI; the
 * button on the dashboard exists purely so the demo can show the agent
 * picking up a freshly created mission on stage.
 */
export async function runAgentScan(): Promise<{
  snapshot: AgentSnapshot;
  claimedMission: Mission | null;
}> {
  await delay(1500);

  const open = store.missions.filter((m) => m.status === "open");
  const ranked = open
    .map((m) => ({
      mission: m,
      ev: m.rewardUsd - m.x402ClaimPriceUsd - 0,
    }))
    .sort((a, b) => b.ev - a.ev);
  const top = ranked[0];

  store.agent.lastScanSecondsAgo = 0;
  store.agent.missionsScanned += 1;

  if (!top || top.ev <= 0) {
    const skipped = top?.mission;
    if (skipped) {
      const decision: AgentDecision = {
        id: nextDecisionId(),
        missionId: skipped.id,
        missionTitle: skipped.title,
        reward: skipped.rewardUsd,
        x402Cost: skipped.x402ClaimPriceUsd,
        expectedValue: top?.ev ?? 0,
        trigger: pickTrigger(skipped.rewardUsd, skipped.x402ClaimPriceUsd, top?.ev ?? 0),
        claimStatus: "IGNORED",
      };
      upsertDecision(decision);
    }
    return {
      snapshot: { ...store.agent, decisions: [...store.agent.decisions] },
      claimedMission: null,
    };
  }

  const m = top.mission;
  m.status = "claimed";
  m.claimedBy = "Agent_X_002";
  m.claimedAt = new Date().toISOString();
  m.x402TxHash = `0x402${Math.random().toString(16).slice(2, 10)}...${Math.random()
    .toString(16)
    .slice(2, 7)}`;
  upsertMission(m);

  const decision: AgentDecision = {
    id: nextDecisionId(),
    missionId: m.id,
    missionTitle: m.title,
    reward: m.rewardUsd,
    x402Cost: m.x402ClaimPriceUsd,
    expectedValue: top.ev,
    trigger: pickTrigger(m.rewardUsd, m.x402ClaimPriceUsd, top.ev),
    claimStatus: "CLAIMED",
  };
  upsertDecision(decision);

  store.agent.missionsClaimed += 1;
  store.agent.expectedValueUsd += top.ev;

  return {
    snapshot: { ...store.agent, decisions: [...store.agent.decisions] },
    claimedMission: { ...m },
  };
}
