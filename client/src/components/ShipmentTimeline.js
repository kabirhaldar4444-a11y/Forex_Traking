import React from 'react';
import {
  Clock,
  Package,
  Factory,
  ArrowLeftRight,
  Anchor,
  AlertTriangle,
  FileText,
  CheckCircle2,
  IndianRupee,
  Truck,
  Bike,
  XCircle,
} from 'lucide-react';
import { STATUS_BADGE_CLASSES, getStatusLabel } from '../constants/tracking';

const STATUS_ICONS = {
  pickup_scheduled: Clock,
  origin_scan: Package,
  processed_at_hub: Factory,
  transshipment: ArrowLeftRight,
  discharged_at_port: Anchor,
  gate_in_out: ArrowLeftRight,
  blank_sailing: AlertTriangle,
  held_in_customs: AlertTriangle,
  under_assessment: FileText,
  boe_filed: FileText,
  customs_cleared: CheckCircle2,
  awaiting_duties_payment: IndianRupee,
  in_transit: Truck,
  arrived_destination_hub: Factory,
  out_for_delivery: Bike,
  delivery_attempted: XCircle,
};

const ShipmentTimeline = ({ history, state }) => {
  return (
    <div className="relative">
      {history.map((entry, idx) => {
        const IconComponent = STATUS_ICONS[entry.status] || Clock;
        const isLast = idx === history.length - 1;

        return (
          <div key={idx} className="flex gap-4 pb-8 last:pb-0 relative">
            {!isLast && <div className="absolute left-5 top-10 bottom-0 w-0.5 bg-border" />}
            <div
              className={`flex-shrink-0 w-10 h-10 rounded-full border-2 border-border bg-white flex items-center justify-center z-10 ${
                STATUS_BADGE_CLASSES[entry.status] || ''
              }`}
            >
              <IconComponent className="w-5 h-5" />
            </div>
            <div className="flex-1 pt-1">
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="font-heading font-bold uppercase tracking-tight text-sm">
                    {getStatusLabel(entry.status)}
                  </h4>
                  {entry.note && entry.status === 'reached_your_state' ? (
                    <p className="text-sm text-muted-foreground mt-1 uppercase">
                      Reached Your State {state}
                    </p>
                  ) : (
                    <p className="text-sm text-muted-foreground mt-1 uppercase">{entry.note}</p>
                  )}
                </div>
                <span className="text-xs text-muted-foreground whitespace-nowrap ml-4">
                  {new Date(entry.timestamp).toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default ShipmentTimeline;
