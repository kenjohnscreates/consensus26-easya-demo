import type { CreateMissionInput, Mission, SubmitDeliverablePayload } from "@/types";
import { nextMissionId, store, upsertMission } from "@/data/store";
import { delay } from "@/lib/utils";

/**
 * Mission API service.
 *
 * Each function below currently reads/writes the in-memory store in
 * `src/data/store.ts`. The backend developer should replace each implementation
 * with a real `fetch` call against the corresponding HTTP endpoint while
 * keeping the function signature stable so pages keep working.
 */

// TODO Backend: replace with `GET /api/missions`.
export async function getMissions(): Promise<Mission[]> {
  await delay(150);
  return [...store.missions];
}

// TODO Backend: replace with `GET /api/missions/:id`.
export async function getMissionById(id: string): Promise<Mission | null> {
  await delay(120);
  return store.missions.find((m) => m.id === id) ?? null;
}

// TODO Backend: replace with `POST /api/missions` (returns the created Mission).
export async function createMission(input: CreateMissionInput): Promise<Mission> {
  await delay(450);
  const mission: Mission = {
    id: nextMissionId(),
    title: input.title.trim() || "Untitled Mission",
    description: input.description.trim(),
    requirements: input.successCriteria
      .split(/\n|;|\r/)
      .map((s) => s.trim())
      .filter(Boolean),
    rewardUsd: Number(input.rewardUsd) || 0,
    x402ClaimPriceUsd: Number(input.x402ClaimPriceUsd) || 0,
    workerType: input.workerType,
    status: "open",
    deadline: input.deadline,
    createdAt: new Date().toISOString(),
    featured: true,
  };
  upsertMission(mission);
  return mission;
}

// TODO Backend: replace with `POST /api/missions/:id/claim`.
export async function claimMission(
  id: string,
  claimedBy: string = "Agent_X_002",
): Promise<Mission | null> {
  await delay(300);
  const mission = store.missions.find((m) => m.id === id);
  if (!mission) return null;
  mission.status = "claimed";
  mission.claimedBy = claimedBy;
  mission.claimedAt = new Date().toISOString();
  mission.x402TxHash = `0x402${Math.random().toString(16).slice(2, 10)}...${Math.random()
    .toString(16)
    .slice(2, 7)}`;
  upsertMission(mission);
  return { ...mission };
}

// TODO Backend: replace with `POST /api/missions/:id/submit`.
export async function submitDeliverable(
  id: string,
  payload: SubmitDeliverablePayload,
): Promise<Mission | null> {
  await delay(300);
  const mission = store.missions.find((m) => m.id === id);
  if (!mission) return null;
  mission.status = "submitted";
  mission.submittedAt = new Date().toISOString();
  mission.deliverableUrl = payload.deliverableUrl;
  upsertMission(mission);
  return { ...mission };
}
