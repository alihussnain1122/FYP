import { ScanClient } from "./scan-client";
import { isDemonstrationMode } from "@/server/extraction/run-extraction";

export default function ScanPage() {
  return <ScanClient demonstration={isDemonstrationMode()} />;
}
