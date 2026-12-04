import { forwardJsonToMl } from "@/lib/ml/server-proxy";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return forwardJsonToMl("/api/ml/cluster-behavior", "POST", body, 8000);
}
