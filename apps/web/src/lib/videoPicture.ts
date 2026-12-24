/**
 * A picture for a video's card, taken in the browser from the file an admin uploads: a fifth of the way in, where the
 * exercise has begun. null when the browser cannot read the file: then the card shows the plain play button.
 */
export async function videoPicture(file: Blob): Promise<Blob | null> {
  const url = URL.createObjectURL(file);
  const v = document.createElement("video");
  const event = (name: string) =>
    new Promise<void>((done, fail) => {
      v.addEventListener(name, () => done(), { once: true });
      v.addEventListener("error", () => fail(new Error("video")), { once: true });
      setTimeout(() => fail(new Error("slow")), 15_000);
    });
  try {
    v.muted = true;
    v.preload = "auto";
    const ready = event("loadeddata");
    v.src = url;
    await ready;
    const there = event("seeked");
    v.currentTime = Number.isFinite(v.duration) ? v.duration / 5 : 0;
    await there;
    const c = document.createElement("canvas");
    c.width = Math.min(800, v.videoWidth);
    c.height = Math.round((c.width * v.videoHeight) / v.videoWidth);
    c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
    return await new Promise((done) => c.toBlob(done, "image/jpeg", 0.82));
  } catch {
    return null;
  } finally {
    v.removeAttribute("src");
    URL.revokeObjectURL(url);
  }
}
