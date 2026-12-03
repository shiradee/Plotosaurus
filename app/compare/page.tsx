import { Wordmark } from "@/components/Brand";
import ModelCompare from "@/components/ModelCompare";

export const metadata = { title: "Compare models · Plotosaurus", robots: { index: false } };

export default function ComparePage() {
  return (
    <main className="shell" style={{ maxWidth: 1200 }}>
      <header className="topbar"><Wordmark /></header>
      <ModelCompare />
    </main>
  );
}
