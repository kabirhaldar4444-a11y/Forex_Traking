export const BACKEND_URL =
  process.env.REACT_APP_BACKEND_URL || 'https://forexshippng-backend.onrender.com';

export const API_URL = `${BACKEND_URL}/api`;

export const TRACKING_STATUSES = [
  { value: 'pickup_scheduled', label: 'Pickup Scheduled / Pending Pickup' },
  { value: 'origin_scan', label: 'Origin Scan / Arrived at Facility' },
  { value: 'processed_at_hub', label: 'Processed at Hub' },
  { value: 'transshipment', label: 'Transshipment' },
  { value: 'discharged_at_port', label: 'Discharged at Port' },
  { value: 'gate_in_out', label: 'Gate-In / Gate-Out' },
  { value: 'blank_sailing', label: 'Blank Sailing' },
  { value: 'held_in_customs', label: 'Held in Customs / Pending Customs' },
  { value: 'under_assessment', label: 'Under Assessment' },
  { value: 'boe_filed', label: 'Bill of Entry (BOE) Filed' },
  { value: 'customs_cleared', label: 'Customs Cleared / International Shipment Release' },
  { value: 'awaiting_duties_payment', label: 'Awaiting Payment of Duties' },
  { value: 'in_transit', label: 'In Transit' },
  { value: 'arrived_destination_hub', label: 'Arrived at Destination Hub' },
  { value: 'out_for_delivery', label: 'Out for Delivery' },
  { value: 'delivery_attempted', label: 'Delivery Attempted' },
];

export const STATUS_BADGE_CLASSES = {
  pickup_scheduled: 'bg-gray-100 text-gray-800',
  origin_scan: 'bg-blue-100 text-blue-800',
  processed_at_hub: 'bg-indigo-100 text-indigo-800',
  transshipment: 'bg-purple-100 text-purple-800',
  discharged_at_port: 'bg-orange-100 text-orange-800',
  gate_in_out: 'bg-amber-100 text-amber-800',
  blank_sailing: 'bg-red-100 text-red-800',
  held_in_customs: 'bg-rose-100 text-rose-800',
  under_assessment: 'bg-fuchsia-100 text-fuchsia-800',
  boe_filed: 'bg-sky-100 text-sky-800',
  customs_cleared: 'bg-green-100 text-green-800',
  awaiting_duties_payment: 'bg-yellow-100 text-yellow-800',
  in_transit: 'bg-purple-100 text-purple-800',
  arrived_destination_hub: 'bg-orange-100 text-orange-800',
  out_for_delivery: 'bg-cyan-100 text-cyan-800',
  delivery_attempted: 'bg-red-100 text-red-800',
};

export const getStatusLabel = (status) => {
  const match = TRACKING_STATUSES.find((item) => item.value === status);
  return match ? match.label : 'Unknown';
};

export const AUTO_TIMELINE_NOTES = {
  pickup_scheduled: 'Order created and pickup scheduled',
  origin_scan: 'Shipment received and scanned at origin facility',
  processed_at_hub: 'Shipment sorted and processed at logistics hub',
  transshipment: 'Cargo transferred at transshipment facility',
  discharged_at_port: 'Shipment discharged at destination port',
  gate_in_out: 'Container cleared port gate-in / gate-out checkpoint',
  blank_sailing: 'Vessel schedule adjusted due to blank sailing notice',
  held_in_customs: 'Shipment held at customs for routine inspection',
  under_assessment: 'Customs documentation under assessment',
  boe_filed: 'Bill of Entry (BOE) filed with customs authority',
  customs_cleared: 'Customs clearance completed and shipment released',
  awaiting_duties_payment: 'Awaiting customs duties and clearance settlement',
  in_transit: 'Shipment is in transit to destination hub',
  arrived_destination_hub: 'Arrived at destination regional hub',
  out_for_delivery: 'Shipment is out for final delivery',
  delivery_attempted: 'Delivery attempted at recipient address',
};

export const ORDER_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
];

export const ORDER_PRODUCTS = [
  'Macbook M4 Air',
  'Iphone 16 Pro Max',
  'Ipad Air 11 M3',
  'Apple Watch Series 11',
  'Meta Quest 3',
  'Apple Airpods Max Wireless',
  'Sony Bravia Theatre System (HT-S60)',
];

export const DEFAULT_SHIPPING_COMPANY = {
  company_name: 'PMIUSA',
  company_address: 'Miami, FL 9095 SW 87th Avenue, Suite 777 Miami, Florida 33176',
};

export const NEW_TRACKING_PREFIX = 'FRXS-6306B9';
export const NEW_TRACKING_START = 1;
export const NEW_TRACKING_STEP = 10;
export const NEW_TRACKING_REGEX = /^FRXS-6306B9(\d+)$/i;

export const formatSequentialTrackingId = (num) =>
  `${NEW_TRACKING_PREFIX}${String(num).padStart(4, '0')}`;

export const computeNextTrackingNumber = (trackingIds = []) => {
  let maxNumber = null;
  for (const id of trackingIds) {
    const match = NEW_TRACKING_REGEX.exec((id || '').trim());
    if (match) {
      const parsed = parseInt(match[1], 10);
      if (!Number.isNaN(parsed) && (maxNumber === null || parsed > maxNumber)) {
        maxNumber = parsed;
      }
    }
  }
  return maxNumber === null ? NEW_TRACKING_START : maxNumber + NEW_TRACKING_STEP;
};
