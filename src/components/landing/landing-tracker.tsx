"use client";

import Link from "next/link";
import { useEffect, type ComponentProps } from "react";
import { trackFunnelEvent } from "@/lib/analytics/events";

export function LandingViewTracker() {
  useEffect(() => {
    trackFunnelEvent("landing_view");
  }, []);

  return null;
}

interface OccasionCardLinkProps
  extends Omit<ComponentProps<typeof Link>, "onClick"> {
  occasionId: string;
}

export function OccasionCardLink({
  occasionId,
  ...props
}: OccasionCardLinkProps) {
  return (
    <Link
      {...props}
      onClick={() => {
        trackFunnelEvent("occasion_selected", { occasion: occasionId });
      }}
    />
  );
}
