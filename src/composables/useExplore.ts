import { reactive, watch } from "vue";
import type { FlatChoice } from "@/lib/btoUi";

export interface ExploreState {
  /** ready: has saved up and wants to apply for a current launch. start: has barely started and wants a plan. */
  mode: "ready" | "start";
  /** Cash saved towards the flat so far, dollars. */
  cash: number;
  /** What is added each month, dollars. */
  monthly: number;
  /** The town being planned for, or null for "anywhere". */
  town: string | null;
  type: FlatChoice;
}

// v2: older saved state was filled from the demo couple's savings pot, so it is left behind.
const KEY = "smilestones-explore-v2";
let state: ExploreState | null = null;

/**
 * The inputs the Explore tab needs from the couple, kept per browser. Everything starts empty:
 * how much they have saved is something they type in, never read from the demo ledger.
 */
export function useExplore(): ExploreState {
  if (state) return state;
  const value = reactive<ExploreState>({ mode: "start", cash: 0, monthly: 0, town: null, type: "4R" });
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) Object.assign(value, JSON.parse(raw));
  } catch {
    /* storage blocked or corrupted: use the defaults */
  }
  watch(
    value,
    (v) => {
      try {
        localStorage.setItem(KEY, JSON.stringify(v));
      } catch {
        /* ignore */
      }
    },
    { deep: true },
  );
  state = value;
  return value;
}
