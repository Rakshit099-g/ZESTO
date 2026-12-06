import { useState } from "react";
import toast from "react-hot-toast";
import { BiLoaderAlt } from "react-icons/bi";
import { restaurantApi } from "../services/api";
import type { IOrder } from "../types";

type OrderStatus = IOrder["status"];
type NextStatus = "accepted" | "preparing" | "ready_for_rider";

interface OrderCardProps {
  order: IOrder;
  onStatusUpdate: () => void; // parent refetches orders after a successful update
}

const STATUS_BADGE: Record<OrderStatus, { label: string; className: string }> = {
  placed: { label: "New", className: "bg-amber-50 text-amber-700 ring-amber-200" },
  accepted: { label: "Accepted", className: "bg-sky-50 text-sky-700 ring-sky-200" },
  preparing: { label: "Preparing", className: "bg-violet-50 text-violet-700 ring-violet-200" },
  ready_for_rider: { label: "Ready for rider", className: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  rider_assigned: { label: "Rider assigned", className: "bg-teal-50 text-teal-700 ring-teal-200" },
  picked_up: { label: "Picked up", className: "bg-slate-100 text-slate-700 ring-slate-200" },
  delivered: { label: "Delivered", className: "bg-slate-100 text-slate-600 ring-slate-200" },
  cancelled: { label: "Cancelled", className: "bg-red-50 text-red-700 ring-red-200" },
};

// Each click moves the order one step forward. Only these 3 are allowed by the backend.
const NEXT_STEP: Partial<Record<OrderStatus, { status: NextStatus; label: string }>> = {
  placed: { status: "accepted", label: "Accept order" },
  accepted: { status: "preparing", label: "Start preparing" },
  preparing: { status: "ready_for_rider", label: "Mark ready for rider" },
};

const OrderCard = ({ order, onStatusUpdate }: OrderCardProps) => {
  const [updating, setUpdating] = useState(false);

  const badge = STATUS_BADGE[order.status];
  const next = NEXT_STEP[order.status];
  const quantity = order.items.reduce((sum, item) => sum + item.quantity, 0);

  const handleNextStatus = async () => {
    if (!next || updating) return;
    setUpdating(true);
    try {
      await restaurantApi.put(`/api/order/${order._id}`, { status: next.status });
      toast.success(`Order marked as ${STATUS_BADGE[next.status].label.toLowerCase()}`);
      onStatusUpdate();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Could not update the order");
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-shadow hover:shadow">
      <div className="flex items-start justify-between gap-3">
        <h4 className="text-sm text-slate-500">
          Order <span className="text-base font-semibold tracking-wide text-slate-900">#{order._id.slice(-6)}</span>
        </h4>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${badge.className}`}>
          {badge.label}
        </span>
      </div>

      <div className="mt-4 flex items-end justify-between">
        <div>
          <p className="text-xs text-slate-500">Price</p>
          <p className="text-lg font-semibold text-slate-900">₹{order.subTotal.toLocaleString("en-IN")}</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate-500">Quantity</p>
          <p className="text-lg font-semibold text-slate-900">
            {quantity} {quantity === 1 ? "item" : "items"}
          </p>
        </div>
      </div>

      {next ? (
        <button
          onClick={handleNextStatus}
          disabled={updating}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-red-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {updating && <BiLoaderAlt className="animate-spin" size={16} />}
          {updating ? "Updating..." : next.label}
        </button>
      ) : (
        <p className="mt-4 rounded-lg bg-slate-50 px-4 py-2.5 text-center text-sm text-slate-500">
          {order.status === "ready_for_rider" ? "Waiting for a rider to pick up" : "No action needed"}
        </p>
      )}
    </div>
  );
};

export default OrderCard;