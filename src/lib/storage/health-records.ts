import type {
  FieldConfidence,
  FoodTiming,
  SafetyWarning,
  VotedMedicine,
} from "@/server/extraction/types";

export type ReviewField =
  | "brand_name"
  | "salt"
  | "strength"
  | "quantity"
  | "frequency"
  | "food_timing"
  | "duration_days";

export type PrescriptionStatus = "draft" | "confirmed";

export interface PrescriptionRecord {
  prescription_id: string;
  user_id: "local-user";
  captured_at: string;
  confirmed_at: string | null;
  doctor_name: string | null;
  image_blob: ArrayBuffer | null;
  status: PrescriptionStatus;
  has_low_conf_fields: boolean;
  safety_status: "checked" | "not_checked";
  safety_notice_acknowledged: boolean;
  safety_notice_spoken: boolean;
  demonstration: boolean;
}

export interface PrescriptionItemRecord {
  item_id: string;
  prescription_id: string;
  medicine_id: string | null;
  medicine_name: string | null;
  salt: string | null;
  strength: string | null;
  quantity: string | null;
  frequency: string | null;
  food_timing: FoodTiming;
  duration_days: number | null;
  confidence: FieldConfidence;
  field_confidence: Record<ReviewField, FieldConfidence>;
  verified_fields: ReviewField[];
  user_verified: boolean;
  box_image_blob: ArrayBuffer | null;
}

export interface SafetyWarningRecord extends SafetyWarning {
  warning_id: string;
  prescription_id: string;
}

export interface PrescriptionAggregate {
  prescription: PrescriptionRecord;
  items: PrescriptionItemRecord[];
  warnings: SafetyWarningRecord[];
}

export interface AlarmRecord {
  alarm_id: string;
  prescription_id: string;
  item_id: string;
  box_id: string | null;
  alarm_time: string;
  dose_slot?: "morning" | "noon" | "evening" | "night" | null;
  repeat_days: "daily";
  voice_text_ur: string;
  is_confirmed: true;
  is_active: boolean;
  start_date: string;
  end_date: string;
  timezone: "Asia/Karachi";
  next_fire_at: string | null;
  next_fire_reason: "dose" | "snooze" | "response_timeout";
  repeat_count: number;
  last_triggered_at: string | null;
  box_image_blob: ArrayBuffer | null;
}

export interface AlarmLogRecord {
  log_id: string;
  alarm_id: string;
  triggered_at: string;
  user_action: "taken" | "snoozed" | "missed";
}

export interface MedicineBoxRecord {
  box_id: string;
  prescription_id: string;
  item_id: string | null;
  brand_name: string | null;
  strength: string | null;
  expiry_date: string | null;
  match_status:
    "match" | "strength_mismatch" | "not_in_prescription" | "unreadable";
  expiry_status: "valid" | "expiring_soon" | "expired" | "unreadable";
  image_blob: ArrayBuffer;
  checked_at: string;
}

export interface ChatMessageRecord {
  message_id: string;
  role: "user" | "assistant";
  text: string;
  used_item_ids: string[];
  created_at: string;
}

export function toPrescriptionItem(
  prescriptionId: string,
  medicine: VotedMedicine,
): PrescriptionItemRecord {
  return {
    item_id: crypto.randomUUID(),
    prescription_id: prescriptionId,
    medicine_id: null,
    medicine_name: medicine.brand_name,
    salt: medicine.salt,
    strength: medicine.strength,
    quantity: medicine.quantity,
    frequency: medicine.frequency,
    food_timing: medicine.food_timing,
    duration_days: medicine.duration_days,
    confidence: medicine.confidence,
    field_confidence: { ...medicine.field_confidence },
    verified_fields: [],
    user_verified: false,
    box_image_blob: null,
  };
}
