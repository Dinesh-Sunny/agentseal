import { Suspense } from "react";
import { LiveProvider } from "@/components/live/LiveProvider";
import { Shell } from "@/components/live/Shell";

export const metadata = { title: "SealedAgent - live" };

export default function LiveLayout({ children }: LayoutProps<"/live">) {
  return (
    <LiveProvider>
      <Suspense fallback={<div className="min-h-dvh bg-[#efeeea]" />}>
        <Shell>{children}</Shell>
      </Suspense>
    </LiveProvider>
  );
}
