import mongoose from 'mongoose';

const NEW_TRACKING_PREFIX = 'FRXS-6306B9';
const NEW_TRACKING_START = 1;
const NEW_TRACKING_STEP = 10;
const NEW_TRACKING_REGEX = /^FRXS-6306B9(\d+)$/i;

const formatTrackingId = (num) =>
  `${NEW_TRACKING_PREFIX}${String(num).padStart(4, '0')}`;

const orderSchema = new mongoose.Schema(
  {
    trackingId: {
      type: String,
      unique: true,
      index: true,
    },
    customerName: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true
    },
    phone: {
      type: String,
      required: true,
      trim: true
    },
    deliveryAddress: {
      type: String,
      required: true,
      trim: true
    },
    state: {
      type: String,
      required: true,
      trim: true
    },
    customState: {
      type: String,
      trim: true,
      default: null
    },
    productName: {
      type: String,
      required: true,
      enum: [
        'iPhone 17',
        'iPhone 17 Pro',
        'iPhone 17 Pro Max',
        'iPhone Air',
        'Apple Watch Series 11',
        'Apple Watch Ultra 3',
        'Apple Watch SE (3rd generation)',
        'AirPods Pro 3',
        'AirPods 4 (ANC)',
        'AirPods 4',
        'AirPods Max (2nd generation)',
        'HomePod mini',
        'MacBook Pro (M5)',
        'MacBook Air (M3 / M4)',
        'Mac mini (M4)',
        'Mac Studio',
        'iMac',
        'iPad Pro 11-inch',
        'iPad Pro 13-inch',
        'iPad Air',
        'iPad mini',
        'iPad (standard)',
        'Apple TV 4K',
        'Apple Vision Pro',
        'MagSafe Charger',
        'Magic Keyboard',
        'EarPods',
        'Apple Pencil'
      ]
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      default: 1
    },
    companyName: {
      type: String,
      required: true,
      default: 'PMIUSA'
    },
    shippingFromAddress: {
      type: String,
      required: true,
      default: 'Miami, FL 80095 SW 87th Avenue, Suite 777 Miami, Florida 33176'
    },
    status: {
      type: String,
      enum: [
        // machine values
        'pending',
        'pickup_scheduled',
        'origin_scan',
        'processed_at_hub',
        'transshipment',
        'discharged_at_port',
        'gate_in_out',
        'blank_sailing',
        'held_in_customs',
        'under_assessment',
        'boe_filed',
        'customs_cleared',
        'awaiting_duties_payment',
        'in_transit',
        'arrived_destination_hub',
        'out_for_delivery',
        'delivery_attempted',
        'delivered',
        'cancelled',
        // legacy/display values (keep for compatibility)
        'Pending',
        'Pickup Scheduled / Pending Pickup',
        'Origin Scan / Arrived at Facility',
        'Processed at Hub',
        'Transshipment',
        'Discharged at Port',
        'Gate-In / Gate-Out',
        'Blank Sailing',
        'Held in Customs / Pending Customs',
        'Under Assessment',
        'Bill of Entry (BOE) Filed',
        'Customs Cleared / International Shipment Release',
        'Awaiting Payment of Duties',
        'In Transit',
        'Arrived at Destination Hub',
        'Out for Delivery',
        'Delivery Attempted',
        'Delivered',
        'Cancelled'
      ],
      default: 'pending'
    },
    createdAt: {
      type: Date,
      default: Date.now
    },
    updatedAt: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: true }
);

// Ensure new orders receive sequential FRXS-6306B90001 (+10) IDs while keeping old IDs intact
orderSchema.pre('validate', async function (next) {
  if (this.isNew && !this.trackingId) {
    const existing = await mongoose
      .model('Order')
      .find({ trackingId: /^FRXS-6306B9\d+$/i })
      .select('trackingId')
      .lean();

    let maxNumber = null;
    for (const doc of existing) {
      const match = NEW_TRACKING_REGEX.exec((doc.trackingId || '').trim());
      if (match) {
        const parsed = parseInt(match[1], 10);
        if (!Number.isNaN(parsed) && (maxNumber === null || parsed > maxNumber)) {
          maxNumber = parsed;
        }
      }
    }

    let nextNum = maxNumber === null ? NEW_TRACKING_START : maxNumber + NEW_TRACKING_STEP;
    while (true) {
      const candidate = formatTrackingId(nextNum);
      const exists = await mongoose.model('Order').exists({ trackingId: candidate });
      if (!exists) {
        this.trackingId = candidate;
        break;
      }
      nextNum += NEW_TRACKING_STEP;
    }
  }
  next();
});

export default mongoose.model('Order', orderSchema);
