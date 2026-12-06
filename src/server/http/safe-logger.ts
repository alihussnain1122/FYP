import type { SafeLogger } from "../extraction/run-extraction";

export const safeExtractionLogger: SafeLogger = {
  info(event, fields) {
    console.info(`[extraction] ${event}`, fields);
  },
};
