import { getModelProviderMode } from "@/server/providers";

export function GET(): Response {
  return Response.json({
    reachable: getModelProviderMode() === "mock",
  });
}
