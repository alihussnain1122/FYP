import type {
  PrescriptionAggregate,
  PrescriptionItemRecord,
  ReviewField,
  SafetyWarningRecord,
} from "@/lib/storage/health-records";
import { HealthRepository } from "@/lib/storage/health-repository";

export interface ScheduleConfirmation {
  prescriptionId: string;
  items: PrescriptionItemRecord[];
  warnings: SafetyWarningRecord[];
  spokenWarningIds: string[];
  acknowledgedWarningIds: string[];
  safetyNoticeShown: boolean;
  safetyNoticeSpoken: boolean;
  safetyNoticeAcknowledged: boolean;
  confirmedAt: string;
}

export interface ScheduleValidationIssue {
  itemId: string;
  field: ReviewField;
  code: "required" | "unresolved" | "invalid_duration";
}

const requiredFields: ReviewField[] = [
  "brand_name",
  "quantity",
  "frequency",
  "duration_days",
];

function isBlank(value: string | number | null): boolean {
  return value === null || (typeof value === "string" && value.trim() === "");
}

function valueForField(
  item: PrescriptionItemRecord,
  field: ReviewField,
): string | number | null {
  switch (field) {
    case "brand_name":
      return item.medicine_name;
    case "salt":
      return item.salt;
    case "strength":
      return item.strength;
    case "quantity":
      return item.quantity;
    case "frequency":
      return item.frequency;
    case "food_timing":
      return item.food_timing;
    case "duration_days":
      return item.duration_days;
  }
}

export function validateScheduleItems(
  items: readonly PrescriptionItemRecord[],
): ScheduleValidationIssue[] {
  const issues: ScheduleValidationIssue[] = [];

  for (const item of items) {
    for (const field of requiredFields) {
      const value = valueForField(item, field);
      if (isBlank(value)) {
        issues.push({ itemId: item.item_id, field, code: "required" });
      }
    }

    for (const [field, confidence] of Object.entries(item.field_confidence) as [
      ReviewField,
      "high" | "low",
    ][]) {
      if (
        confidence === "low" &&
        !item.verified_fields.includes(field) &&
        !issues.some(
          (issue) =>
            issue.itemId === item.item_id &&
            issue.field === field &&
            issue.code === "required",
        )
      ) {
        issues.push({ itemId: item.item_id, field, code: "unresolved" });
      }
    }

    if (
      item.duration_days !== null &&
      (!Number.isInteger(item.duration_days) || item.duration_days < 1)
    ) {
      issues.push({
        itemId: item.item_id,
        field: "duration_days",
        code: "invalid_duration",
      });
    }
  }

  return issues;
}

export class MedicationSchedule {
  constructor(private readonly repository: HealthRepository) {}

  async confirmSchedule(command: ScheduleConfirmation): Promise<void> {
    const aggregate = await this.repository.getPrescription(
      command.prescriptionId,
    );
    if (!aggregate || aggregate.prescription.status !== "draft") {
      throw new Error("Only an existing draft schedule can be confirmed.");
    }

    if (command.items.length === 0) {
      throw new Error("At least one medicine must be reviewed.");
    }
    const storedItemIds = new Set(aggregate.items.map((item) => item.item_id));
    const submittedItemIds = new Set(command.items.map((item) => item.item_id));
    if (
      command.items.length !== storedItemIds.size ||
      submittedItemIds.size !== command.items.length ||
      command.items.some(
        (item) =>
          item.prescription_id !== command.prescriptionId ||
          !storedItemIds.has(item.item_id),
      )
    ) {
      throw new Error("Reviewed medicines do not match the saved draft.");
    }
    const storedWarningIds = new Set(
      aggregate.warnings.map((warning) => warning.warning_id),
    );
    const submittedWarningIds = new Set(
      command.warnings.map((warning) => warning.warning_id),
    );
    if (
      command.warnings.length !== storedWarningIds.size ||
      submittedWarningIds.size !== command.warnings.length ||
      command.warnings.some(
        (warning) =>
          warning.prescription_id !== command.prescriptionId ||
          !storedWarningIds.has(warning.warning_id),
      )
    ) {
      throw new Error("Safety warnings do not match the saved draft.");
    }

    const issues = validateScheduleItems(command.items);
    if (issues.length > 0) {
      throw new ScheduleValidationError(issues);
    }

    if (
      aggregate.prescription.safety_status === "not_checked" &&
      (!command.safetyNoticeShown ||
        !command.safetyNoticeSpoken ||
        !command.safetyNoticeAcknowledged)
    ) {
      throw new Error(
        "The unchecked safety notice must be shown, spoken, and acknowledged.",
      );
    }

    const spoken = new Set(command.spokenWarningIds);
    const acknowledged = new Set(command.acknowledgedWarningIds);
    const warningsSpoken = command.warnings.every((warning) =>
      spoken.has(warning.warning_id),
    );
    const highWarningsAcknowledged = command.warnings
      .filter((warning) => warning.severity === "high")
      .every((warning) => acknowledged.has(warning.warning_id));

    if (!warningsSpoken || !highWarningsAcknowledged) {
      throw new Error(
        "Every warning must be spoken and every high-severity warning acknowledged.",
      );
    }

    const confirmedAggregate: PrescriptionAggregate = {
      prescription: {
        ...aggregate.prescription,
        status: "confirmed",
        confirmed_at: command.confirmedAt,
        has_low_conf_fields: false,
        safety_notice_acknowledged:
          command.safetyNoticeAcknowledged ||
          aggregate.prescription.safety_status !== "not_checked",
        safety_notice_spoken:
          command.safetyNoticeSpoken ||
          aggregate.prescription.safety_status !== "not_checked",
      },
      items: command.items.map((item) => ({
        ...item,
        user_verified: true,
      })),
      warnings: command.warnings.map((warning) => ({
        ...warning,
        user_acknowledged:
          warning.user_acknowledged ||
          (warning.severity === "high" && acknowledged.has(warning.warning_id)),
      })),
    };

    await this.repository.confirmPrescription(confirmedAggregate);
  }
}

export class ScheduleValidationError extends Error {
  constructor(readonly issues: ScheduleValidationIssue[]) {
    super("The schedule has unresolved or invalid fields.");
    this.name = "ScheduleValidationError";
  }
}
