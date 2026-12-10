import { STATUS_LABELS, type WaybillStatus } from "@/lib/domain/status";

const tone: Partial<Record<WaybillStatus, string>> = {
  REQUESTED: "bg-navy/10 text-navy",
  AWAITING_PAYMENT: "bg-orange/30 text-navy",
  ISSUE_REPORTED: "bg-red-100 text-red-800",
  CANCELLED: "bg-gray-200 text-gray-700",
  DELIVERED: "bg-mint text-navy",
  PICKED_UP: "bg-mint text-navy",
  STORED_READY_FOR_PICKUP: "bg-mint text-navy",
};

export function StatusBadge({ status }: { status: WaybillStatus }) {
  return (
    <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${tone[status] ?? "bg-navy/10 text-navy"}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}
