import { Directions } from "./Directions";
import { viewOf } from "./view";

/** /dev/directions?d=b&s=child&m=dark&l=ru&w=phone&motion=off (docs/redesign/README.md). */
export default async function Page({ searchParams }: PageProps<"/dev/directions">) {
  return <Directions first={viewOf(await searchParams)} />;
}
