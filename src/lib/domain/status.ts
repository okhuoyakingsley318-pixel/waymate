export const WAYBILL_STATUSES = [
  "REQUESTED",
  "AWAITING_PAYMENT",
  "PAID",
  "ASSIGNED",
  "COLLECTING",
  "COLLECTED",
  "STORED_READY_FOR_PICKUP",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "PICKED_UP",
  "CANCELLED",
  "ISSUE_REPORTED",
] as const;

export type WaybillStatus = (typeof WAYBILL_STATUSES)[number];
export type FulfillmentType = "hostel_delivery" | "collection_point";
export type Actor = "student" | "admin" | "agent" | "system";

export const STATUS_LABELS: Record<WaybillStatus, string> = {
  REQUESTED: "Request received",
  AWAITING_PAYMENT: "Awaiting payment",
  PAID: "Payment confirmed",
  ASSIGNED: "Agent assigned",
  COLLECTING: "Collection in progress",
  COLLECTED: "Package collected",
  STORED_READY_FOR_PICKUP: "Ready for pickup",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  PICKED_UP: "Picked up",
  CANCELLED: "Cancelled",
  ISSUE_REPORTED: "Issue reported",
};

export const TERMINAL_STATUSES: WaybillStatus[] = ["DELIVERED", "PICKED_UP", "CANCELLED"];

interface Transition {
  from: WaybillStatus;
  to: WaybillStatus;
  actors: Actor[];
  /** Restrict to one fulfillment type when relevant. */
  fulfillment?: FulfillmentType;
}

// Single source of truth for allowed status moves and who may make them.
const TRANSITIONS: Transition[] = [
  { from: "REQUESTED", to: "AWAITING_PAYMENT", actors: ["admin"] }, // fee quoted
  { from: "AWAITING_PAYMENT", to: "PAID", actors: ["system"] }, // verified webhook / controlled manual verification
  { from: "PAID", to: "ASSIGNED", actors: ["admin"] },
  { from: "ASSIGNED", to: "COLLECTING", actors: ["agent", "admin"] },
  { from: "COLLECTING", to: "COLLECTED", actors: ["agent", "admin"] },
  { from: "COLLECTED", to: "STORED_READY_FOR_PICKUP", actors: ["agent", "admin"], fulfillment: "collection_point" },
  { from: "COLLECTED", to: "OUT_FOR_DELIVERY", actors: ["agent", "admin"], fulfillment: "hostel_delivery" },
  { from: "OUT_FOR_DELIVERY", to: "DELIVERED", actors: ["agent", "admin"], fulfillment: "hostel_delivery" },
  { from: "STORED_READY_FOR_PICKUP", to: "PICKED_UP", actors: ["agent", "admin"], fulfillment: "collection_point" },
];

const CANCELLABLE: WaybillStatus[] = ["REQUESTED", "AWAITING_PAYMENT", "PAID", "ASSIGNED"];
const ISSUE_ALLOWED: WaybillStatus[] = [
  "ASSIGNED",
  "COLLECTING",
  "COLLECTED",
  "STORED_READY_FOR_PICKUP",
  "OUT_FOR_DELIVERY",
];

export interface TransitionCheck {
  ok: boolean;
  reason?: string;
}

export function canTransition(
  from: WaybillStatus,
  to: WaybillStatus,
  actor: Actor,
  fulfillment: FulfillmentType,
): TransitionCheck {
  if (TERMINAL_STATUSES.includes(from)) return { ok: false, reason: "Request is already closed." };

  if (to === "CANCELLED") {
    if (!CANCELLABLE.includes(from)) return { ok: false, reason: "Too late to cancel; report an issue instead." };
    if (actor === "agent") return { ok: false, reason: "Agents cannot cancel requests." };
    return { ok: true };
  }

  if (to === "ISSUE_REPORTED") {
    if (!ISSUE_ALLOWED.includes(from)) return { ok: false, reason: "Cannot report an issue from this status." };
    if (actor === "student") return { ok: false, reason: "Use the support form." };
    return { ok: true };
  }

  // An issue is resolved by an admin returning the job to a working state.
  if (from === "ISSUE_REPORTED") {
    if (actor !== "admin") return { ok: false, reason: "Only an admin can resolve an issue." };
    if (["COLLECTING", "COLLECTED", "ASSIGNED"].includes(to)) return { ok: true };
    return { ok: false, reason: "Invalid resolution target." };
  }

  const t = TRANSITIONS.find((x) => x.from === from && x.to === to);
  if (!t) return { ok: false, reason: `Cannot move from ${from} to ${to}.` };
  if (!t.actors.includes(actor)) return { ok: false, reason: `${actor} may not perform this change.` };
  if (t.fulfillment && t.fulfillment !== fulfillment)
    return { ok: false, reason: "This step does not apply to the chosen fulfillment option." };
  return { ok: true };
}

/** Statuses an agent can move a job to next, given the job's current state. */
export function nextAgentActions(from: WaybillStatus, fulfillment: FulfillmentType): WaybillStatus[] {
  return WAYBILL_STATUSES.filter(
    (to) => to !== "CANCELLED" && to !== "ISSUE_REPORTED" && canTransition(from, to, "agent", fulfillment).ok,
  );
}
