"use client";

import { useState } from "react";
import { STEPS } from "@/components/antics";
import { CLOUDY_FACES, CLOUDY_FORMS, Cloudy, CloudShape, type CloudyFace, type CloudyForm } from "@/components/Cloudy";
import { CLOUDY_ACTS } from "@/components/CloudyActs";
import { Mascot } from "@/components/Mascot";
import { Vista } from "@/components/Scenery";
import { STYLES } from "@/lib/appearance";
import { SETS } from "@/lib/theme";

// Test page for Cloudy and the scenery (B101, B107, B109): every form and the scenery in all 11 colour sets (six
// schemes, light and dark) and both styles (Soft, Sharp), the four faces, everything he does (B240), and a change of form with its sparkles. Labels are English on purpose: it is a page for checking the drawing, like
// /dev/design.

const NEXT = (f: CloudyForm) => CLOUDY_FORMS[(CLOUDY_FORMS.indexOf(f) + 1) % CLOUDY_FORMS.length];

export default function CloudyTest() {
  const [form, setForm] = useState<CloudyForm>("cloud");
  const [face, setFace] = useState<CloudyFace>("happy");
  const [again, setAgain] = useState(0);
  return (
    <main className="mx-auto max-w-5xl space-y-8 p-6">
      <h1 className="text-3xl font-semibold text-ink">Cloudy and the scenery: all 11 colour sets, Soft and Sharp</h1>
      <nav className="flex gap-3 text-sm font-bold text-primary">
        {STYLES.map((st) => (
          <a key={st} href={`#${st}`} className="underline">
            {st}
          </a>
        ))}
      </nav>
      <section className="fk-card bg-bg p-5" data-moves>
        <div className="mb-16 flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-semibold text-ink">Everything he does</h2>
          <button type="button" className="fk-btn h-11 rounded-full px-5 font-bold" onClick={() => setAgain(again + 1)}>
            Again
          </button>
          <button type="button" className="fk-btn-2 h-11 rounded-full px-5 font-bold" onClick={() => setForm(NEXT(form))}>
            Change form (now: {form})
          </button>
        </div>
        <ul key={again} className="grid grid-cols-2 gap-x-20 gap-y-20 px-12 pb-6 sm:grid-cols-4">
          {CLOUDY_ACTS.map((act) => (
            <li key={act} className="text-center text-sm font-bold text-ink">
              <Mascot act={act} face={STEPS[act].face} form={form} size={140} float={false} label={`Cloudy: ${act}`} />
              <span className="mt-3 block">{act}</span>
            </li>
          ))}
        </ul>
      </section>
      {STYLES.flatMap((st) => SETS.map(([s, m]) => [st, s, m] as const)).map(([st, s, m], i) => (
        <section key={`${st}-${s}-${m}`} id={i % SETS.length === 0 ? st : undefined} data-scheme={s} data-mode={m} data-style={st} className="fk-card space-y-4 bg-bg p-5 text-ink">
          <h2 className="text-xl font-semibold capitalize">
            {st}: {s}, {m}
          </h2>
          <Vista />
          <ul className="flex flex-wrap items-end gap-6">
            {CLOUDY_FORMS.map((f) => (
              <li key={f} className="text-center text-sm font-bold">
                <Cloudy size={112} form={f} label={`Cloudy as a ${f}, ${s} ${m}`} />
                <span className="mt-3 block">{f}</span>
              </li>
            ))}
            <li className="w-28 text-center text-sm font-bold">
              <CloudShape />
              <span className="mt-3 block">page cloud</span>
            </li>
            <li className="w-28 text-center text-sm font-bold">
              <CloudShape game />
              <span className="mt-3 block">game cloud</span>
            </li>
          </ul>
        </section>
      ))}
      <section className="fk-card p-5">
        <h2 className="mb-3 text-xl font-semibold text-ink">Faces</h2>
        <ul className="flex flex-wrap gap-6">
          {CLOUDY_FACES.map((f) => (
            <li key={f} className="text-center text-sm font-bold text-ink">
              <Cloudy size={112} face={f} label={`Cloudy, ${f} face`} />
              <span className="mt-3 block">{f}</span>
            </li>
          ))}
        </ul>
      </section>
      <section className="fk-card flex flex-wrap items-center gap-6 p-5">
        <Cloudy size={168} form={form} face={face} label={`Cloudy as a ${form}`} />
        <div className="flex flex-wrap gap-3">
          <button type="button" className="fk-btn h-11 rounded-full px-5 font-bold" onClick={() => setForm(NEXT(form))}>
            Change form (now: {form})
          </button>
          <button type="button" className="fk-btn-2 h-11 rounded-full px-5 font-bold" onClick={() => setFace(CLOUDY_FACES[(CLOUDY_FACES.indexOf(face) + 1) % CLOUDY_FACES.length])}>
            Change face (now: {face})
          </button>
        </div>
      </section>
    </main>
  );
}
