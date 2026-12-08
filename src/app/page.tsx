import { buildAppState } from "@/lib/app-state";
import { CloudGardenApp } from "@/components/CloudGardenApp";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const initialState = buildAppState();
  return <CloudGardenApp initialState={initialState} />;
}
