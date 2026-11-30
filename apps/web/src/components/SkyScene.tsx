/**
 * The sky scene (B138, Update 5 spec 3.1): behind every parent page and the landing page, fixed to the window, under
 * all content. A sky gradient (`skyTop` → `skyBottom` at 70 %), a soft sun glow at the top right, three blurred white
 * clouds that drift 60 px and back over 16 s (transform only), and a floor: a bed of white clouds in Clear sky — soft,
 * three rolling hills with two round trees in Green valley — soft.
 *
 * Shown only in the two soft schemes (light); the older schemes keep their own scenery (globals.css hides this one).
 * Never on child play screens: only the parent layout and the landing page draw it. Reduced motion stops the drift.
 */
export function SkyScene() {
  return (
    <div className="fk-scene print:hidden" aria-hidden data-fk-scene>
      <i className="fk-scene-sun" />
      <i className="fk-scene-cloud" style={{ left: "6%", top: "12%", width: 280, height: 90, animationDelay: "0s" }} />
      <i className="fk-scene-cloud" style={{ left: "46%", top: "6%", width: 230, height: 74, animationDelay: "-6s" }} />
      <i className="fk-scene-cloud" style={{ right: "4%", top: "34%", width: 300, height: 100, animationDelay: "-11s" }} />
      {/* Clear sky — soft: five big soft clouds half below the bottom edge, two smaller, blurrier ones in front. */}
      <div className="fk-scene-bed">
        {[-6, 16, 38, 60, 82].map((l) => (
          <i key={l} style={{ left: `${l}%` }} />
        ))}
        <i className="front" style={{ left: "8%" }} />
        <i className="front" style={{ left: "64%" }} />
      </div>
      {/* Green valley — soft: three rolling hills, back to front, and two small round trees. */}
      <div className="fk-scene-valley">
        <svg viewBox="0 0 1000 240" preserveAspectRatio="none">
          <path className="far" d="M0 120 C180 60 330 70 500 110 S820 70 1000 96 V240 H0Z" />
          <path className="mid" d="M0 160 C220 110 420 120 600 150 S880 120 1000 140 V240 H0Z" />
          <path className="near" d="M0 200 C200 165 380 175 560 196 S860 172 1000 186 V240 H0Z" />
        </svg>
        <i className="fk-scene-tree" style={{ left: "18%", bottom: 118 }} />
        <i className="fk-scene-tree small" style={{ right: "22%", bottom: 92 }} />
      </div>
    </div>
  );
}
