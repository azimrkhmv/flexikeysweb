"use client";

import { useChildLook, useParentLook } from "@/lib/appearance";
import type { Child, MascotMood } from "@/lib/types";
import { Island } from "./Island";
import { IslandCloudy } from "./IslandCloudy";
import { Mascot } from "./Mascot";

/** True where a parent's page shows islands (the Cloud Islands colours are chosen). */
export const useIslands = () => useParentLook().scheme === "islands";

/** The same for a child's screens. Not in vision mode: there everything has one colour and nothing extra is drawn. */
export function useChildIslands(child: Child) {
  const look = useChildLook(child.id);
  return look.scheme === "islands" && !child.support?.cvi?.color;
}

/** Beside a parent page's title: a small island. Cloudy rests on it, so he does not also fly over the page. */
export function useTitleIsle(him = true) {
  return useIslands() ? (
    <span className="fk-top-art fk-top-isle" data-buddy-hello>
      {him ? <IslandCloudy days={4} today={2} /> : <Island days={4} today={2} him={false} />}
    </span>
  ) : undefined;
}

/** The child's Cloudy (with the hat and colour from the shop) on an island. A finished game: one more flower grows. */
export function CloudyOnIsle({ child, mood, hat, tint }: { child: Child; mood: MascotMood; hat?: string; tint?: string }) {
  if (!useChildIslands(child)) return <Mascot mood={mood} size={230} hat={hat} tint={tint} />;
  return (
    <div className="relative w-full max-w-[min(400px,58dvh)]">
      <Island days={4} today={mood === "celebrate" ? 3 : 0} him={false} />
      <div className="absolute inset-x-0 top-[15%] grid place-items-center">
        <Mascot mood={mood} size={176} hat={hat} tint={tint} float={false} />
      </div>
    </div>
  );
}
