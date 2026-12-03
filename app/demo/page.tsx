import HomePage from "@/components/HomePage";

export const metadata = { title: "Plotosaurus demo", openGraph: { type: "website", siteName: "Plotosaurus", title: "Try the Plotosaurus demo", description: "Plan a pretend date in San Diego and see what Plotosaurus makes. Free, no sign-up.", url: "/demo", images: [{ url: "/og.png", width: 1200, height: 627 }] } };

export default function Demo() {
  return <HomePage demo />;
}
