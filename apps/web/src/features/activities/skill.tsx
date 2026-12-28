"use client";

import { useMemo, useState, type ComponentType } from "react";
import { ItemArt } from "@/components/ItemArt";
import type { SkillGame } from "@/content/skillGames";
import { STORIES } from "@/content/stories";
import { PlayContext, usePlay, type PlayCtx } from "@/features/play/context";
import { Target, type SelectInfo } from "@/features/play/Target";
import { makeRounds, type SettingsOf, type SkillKind } from "@/lib/games";
import { sortFits, type MissingSkillRound, type SceneObject } from "@/lib/games/existing";
import { lookOf, numId, wordOf } from "@/lib/games/pools";
import { hasVoice } from "@/lib/audio";
import { tokenize } from "@/lib/keys";
import type { ActivityStep } from "@/lib/types";
import { PuzzleBoard, SortBoard } from "./board";
import { ChoiceEngine, Heard, PromptCard, type ChoiceSpec } from "./choice";
import { MazeRound } from "./draw";
import { TypeRound } from "./keyboard";
import { ActionButton, answer, Frame, useActT, useClock, useHint, WatchAgain } from "./kit";
import { SequenceRound, shelfFit, SoftStar, ThingShelf, useSequence } from "./memory";
import { Filled, useRoom } from "./room";
import { OddOneOutPlayer, TrackFishPlayer, WhichWayPlayer } from "./skillAttention";
import { FindCloudyPlayer, GrowCloudyPlayer } from "./skillCloudy";
import { OppositePlayer, SecretRulePlayer, SwitchSortPlayer } from "./skillFlex";
import { Series, skillBasket, type PlayerProps } from "./skillKit";
import { CardPairsPlayer, NBackPlayer, PairsRecallPlayer, ShoppingListPlayer } from "./skillMemory";
import { BalancePlayer, LogicHousesPlayer, NextPatternPlayer, PipesPlayer, ShadowMatchPlayer } from "./skillReason";
import { BazaarPlayer, MissingNumberPlayer, MoreLessPlayer, NumberLinePlayer } from "./skillMath";
import { DoWhatISayPlayer, RhymePlayer, WordBuilderPlayer } from "./skillLang";
import { FastSortPlayer, QuickSnapPlayer, TapStarPlayer } from "./skillSpeed";
import { Bush, Landscape, SceneArt, Shelf, StoryBook, Things } from "./things";
import { GROUP_DOT_COLOURS, ringStyle } from "@/content/taskColors";

// Skill games (games spec 8 Nov 2026, §2.3, §5, §6): the 12 kinds of the theme worlds and the new skill-only kinds, 12
// steps each. The rounds come from the kind's generator (lib/games) with the day's seed; the players below show them with the engines' own
// parts (ChoiceEngine, the sequence, maze and typing rounds), so hints, input modes and telemetry stay the same.

/** Plays one step of a skill game. Every event carries the step, so the try counts at that step's difficulty. */
export function SkillPlay({ game, step, seed, count, onDone }: { game: SkillGame; step: ActivityStep; seed: string; /** Rounds, when not the kind's usual number (the starting test asks one at a time). */ count?: number; onDone: () => void }) {
  const ctx = usePlay();
  const kind = game.kind;
  const [rounds] = useState(() => makeRounds(kind, step.settings as unknown as SettingsOf<typeof kind>, seed, ctx.learnLang, count));
  const inner: PlayCtx = useMemo(() => ({ ...ctx, activityId: game.id, emit: (e) => ctx.emit({ ...e, tier: step.tier, step: step.step }) }), [ctx, game.id, step.tier, step.step]);
  const Player = PLAYERS[kind] as ComponentType<PlayerProps<SkillKind>>;
  return (
    <PlayContext.Provider value={inner}>
      <Player rounds={rounds} onDone={onDone} at={{ tier: step.tier, step: step.step }} />
    </PlayContext.Provider>
  );
}

// ---------------------------------------------------------------- choice kinds
function FindSamePlayer({ rounds, onDone }: PlayerProps<"find_same">) {
  const t = useActT();
  const [specs] = useState(() =>
    rounds.map((r): ChoiceSpec => ({ answer: r.options.find((o) => lookOf(o) === lookOf(r.target))!, options: r.options, prompt: t("act.find_same"), stage: <PromptCard id={r.target} />, share: r.options.length > 8 ? 0.28 : 0.36 })),
  );
  return <ChoiceEngine rounds={specs} onDone={onDone} />;
}

function ScenePlayer({ rounds, onDone }: PlayerProps<"scene">) {
  const t = useActT();
  const [specs] = useState(() =>
    rounds.map((r): ChoiceSpec => ({ answer: r.answer, options: r.options, prompt: t("act.skill.scene"), labels: true, stage: <SkillScene objects={r.objects} />, share: r.objects.length > 8 ? 0.65 : 0.58, least: 150 })),
  );
  return <ChoiceEngine rounds={specs} onDone={onDone} />;
}

/** A meadow with many things on it; a half-hidden thing sits behind a round bush. */
function SkillScene({ objects }: { objects: SceneObject[] }) {
  const { w, h } = useRoom();
  const wide = Math.round(Math.min(w, h * 2.1, 860));
  const high = Math.round(Math.min(h, (wide * 9) / 16));
  return (
    <Landscape w={wide} h={high} horizon={0.2}>
      {objects.map((o) => {
        const s = (o.s / 100) * high;
        // Whole, never cut off by the edge of the picture.
        const at = (v: number, side: number) => Math.max(s * 0.74, Math.min(side - s * 0.74, (v / 100) * side));
        return (
          <span key={o.id} className="absolute -translate-x-1/2 -translate-y-1/2 leading-none" style={{ left: at(o.x, wide), top: at(o.y, high), fontSize: s }}>
            <span className="absolute inset-x-[14%] -bottom-[4%] h-[14%] rounded-full" style={{ background: "rgba(var(--shadow), .16)" }} />
            <span className="relative">{lookOf(o.id)}</span>
            {o.hidden && (
              <span className="absolute -inset-x-[14%] -bottom-[8%] h-[62%]">
                <Bush />
              </span>
            )}
          </span>
        );
      })}
    </Landscape>
  );
}

function ListenPickPlayer({ rounds, onDone }: PlayerProps<"listen_pick">) {
  const ctx = usePlay();
  const t = useActT();
  const [specs] = useState(() =>
    rounds.map((r): ChoiceSpec => {
      const word = wordOf(r.target, ctx.learnLang) ?? "";
      // B153: a device with no voice for the language (most have no Uzbek one) cannot say the word: then it is shown.
      const mute = hasVoice(ctx.learnLang) === false;
      return {
        answer: r.target,
        options: r.options,
        prompt: t("act.listen_pick"),
        speak: [[t("act.listen_pick"), "ui"], [word, "learn"]],
        // Pre-readers rely on audio; the word is shown only as extra help, and never at the steps without it.
        stage: <Heard word={word} only={mute} show={mute || (!r.noWord && ctx.profile.hintLevel >= 2)} />,
        share: 0.3,
        least: 76,
      };
    }),
  );
  return <ChoiceEngine rounds={specs} onDone={onDone} />;
}

function CountPlayer({ rounds, onDone }: PlayerProps<"count">) {
  const t = useActT();
  const [specs] = useState(() =>
    rounds.map((r): ChoiceSpec => ({ answer: numId(r.groups.reduce((a, b) => a + b, 0)), options: r.options.map(numId), prompt: t("act.count"), stage: <CountStage groups={r.groups} by={r.by} item={r.item} />, share: 0.52 })),
  );
  return <ChoiceEngine rounds={specs} onDone={onDone} />;
}

const DOT: Record<number, string> = GROUP_DOT_COLOURS;
/** One by one: the pictures in rows of five. In groups: a card for each group, its dots in rows of five. */
function CountStage({ groups, by, item }: { groups: number[]; by: number | "mixed"; item: string }) {
  const { w, h } = useRoom();
  if (by === 1) return <Things id={item} n={groups[0]} />;
  // The biggest dot with which every group fits: a card is so many dots wide and high, with its gaps and its edge.
  const most = Math.max(...groups);
  const [wide, high] = [Math.min(5, most) * 1.28 + 0.9, Math.ceil(most / 5) * 1.28 + 0.9];
  const fits = groups.map((_, i) => {
    const rows = Math.ceil(groups.length / (i + 1));
    return Math.min(26, (w - i * 10) / (i + 1) / wide, (h - (rows - 1) * 10) / rows / high);
  });
  const dot = Math.max(8, Math.floor(Math.max(...fits)));
  const across = fits.indexOf(Math.max(...fits)) + 1;
  return (
    <div className="flex flex-wrap justify-center gap-2.5" style={{ maxWidth: Math.ceil(across * dot * wide + across * 10) }}>
      {groups.map((g, k) => (
        <span key={k} className="fk-show grid" style={{ borderRadius: dot * 0.9, padding: dot * 0.58, gap: dot * 0.28, gridTemplateColumns: `repeat(${Math.min(5, g)}, ${dot}px)` }} aria-hidden>
          {Array.from({ length: g }, (_, d) => <span key={d} className="fk-task-ring fk-ball rounded-full" style={{ ...ringStyle(`dot-${g in DOT ? g : "other"}`), width: dot, height: dot, backgroundColor: DOT[g] ?? GROUP_DOT_COLOURS.other }} />)}
        </span>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- story
const STORY_BY_ID = Object.fromEntries(STORIES.map((s) => [s.id, s]));
function StoryPlayer({ rounds, onDone }: PlayerProps<"story">) {
  const ctx = usePlay();
  const t = useActT();
  const r = rounds[0];
  const s = STORY_BY_ID[r.story];
  const [page, setPage] = useState(0);
  const total = s.pages.length + r.questions.length;
  if (page >= s.pages.length) {
    const k = page - s.pages.length;
    const q = r.questions[k];
    const isPage = (id: string) => id.startsWith("p:");
    const spec: ChoiceSpec = {
      answer: q.answer,
      options: q.options,
      prompt: q.prompt[ctx.uiLang],
      labels: !q.ask,
      // A page to choose: its own small picture.
      ...(q.ask && {
        max: 260,
        ratio: 0.72,
        art: (id: string, size: number) => (
          <span className="block overflow-hidden rounded-2xl">
            <SceneArt scene={s.pages[Number(id.slice(2))].scene} w={size - 16} h={Math.round(size * 0.72) - 16} />
          </span>
        ),
      }),
      label: q.ask ? (id) => (isPage(id) ? s.pages[Number(id.slice(2))].text[ctx.learnLang] : id) : undefined,
    };
    return <ChoiceEngine key={k} rounds={[spec]} offset={page} total={total} onDone={() => (k + 1 < r.questions.length ? setPage(page + 1) : onDone())} />;
  }
  const p = s.pages[page];
  return (
    <Frame prompt={t("act.story")} speak={[[p.text[ctx.learnLang], "learn"]]} speakKey={`p${page}`} done={page} total={total} action={<ActionButton label={t("act.next")} onSelect={() => setPage(page + 1)} />} fit={[300, 170]}>
      <StoryBook scene={p.scene} text={p.text[ctx.learnLang]} page={page} />
    </Frame>
  );
}

// ---------------------------------------------------------------- memory
function SequencePlayer({ rounds, onDone }: PlayerProps<"sequence">) {
  return (
    <Series
      rounds={rounds}
      onDone={onDone}
      render={(r, i, next, last) => <SequenceRound key={i} seq={r.seq} options={r.options} order={r.order} index={i} total={rounds.length} next={next} last={last} />}
    />
  );
}

function MissingPlayer({ rounds, onDone }: PlayerProps<"missing">) {
  return <Series rounds={rounds} onDone={onDone} render={(r, i, next, last) => <MissingSkillRound key={i} r={r} index={i} total={rounds.length} next={next} last={last} />} />;
}

function MissingSkillRound({ r, index, total, next, last }: { r: MissingSkillRound; index: number; total: number; next: () => void; last: boolean }) {
  const t = useActT();
  const [q, setQ] = useState<number | "look">("look");
  if (q === "look")
    return (
      <Frame prompt={t("act.missing.look")} speakKey={`look${index}`} done={index} total={total} action={<ActionButton label={t("act.ready")} onSelect={() => setQ(0)} />} fit={shelfFit(r.shown.length)}>
        <ThingShelf ids={r.shown} />
      </Frame>
    );
  if (r.change === "swap") return <SwapRound r={r} index={index} total={total} next={next} last={last} />;
  // One question per empty place, left to right; the place asked about has a ring.
  const at = r.gone[q];
  const stage = <ThingShelf ids={r.shown} gone={r.gone.slice(q)} asked={at} />;
  return (
    <ChoiceEngine
      key={q}
      rounds={[{ answer: r.shown[at], options: r.options[q], prompt: t(r.gone.length > 1 ? "act.skill.missing.slot" : "act.missing"), stage, share: 0.44, least: r.shown.length > 4 ? 190 : 110 }]}
      offset={index}
      total={total}
      onDone={() => (q + 1 < r.gone.length ? setQ(q + 1) : next())}
    />
  );
}
/** Two pictures changed places: tap both. A tap on one already found does nothing; any other is a gentle miss. */
function SwapRound({ r, index, total, next, last }: { r: Extract<MissingSkillRound, { change: "swap" }>; index: number; total: number; next: () => void; last: boolean }) {
  const ctx = usePlay();
  const t = useActT();
  const clock = useClock();
  const hint = useHint();
  const [found, setFound] = useState<number[]>([]);
  const solved = found.length === 2;
  const after = [...r.shown];
  [after[r.swap[0]], after[r.swap[1]]] = [after[r.swap[1]], after[r.swap[0]]];
  // Once both are found they swap back.
  const row = solved ? r.shown : after;
  const left = r.swap.filter((k) => !found.includes(k));

  const tap = (k: number, info: SelectInfo) => {
    if (solved || found.includes(k)) return;
    const correct = left.includes(k);
    answer(ctx, { target: `place${left[0]}`, actual: `place${k}`, correct, latencyMs: clock.ms(), info, quiet: correct && left.length > 1 });
    if (!correct) return hint.miss();
    clock.reset();
    hint.reset();
    setFound([...found, k]);
  };

  return (
    <Frame
      prompt={t("act.skill.missing.swap")}
      speakKey={`swap${index}`}
      done={index + (solved ? 1 : 0)}
      total={total}
      action={solved && <ActionButton label={t(last ? "act.done" : "act.next")} onSelect={next} pulse />}
      fit={shelfFit(row.length)}
    >
      <Shelf n={row.length} max={170}>
        {(k, size) => {
          const rest = !solved && hint.fade && !left.includes(k) && !found.includes(k);
          return (
            <Target
              label={`${k + 1}`}
              onSelect={(info) => tap(k, info)}
              selected={found.includes(k)}
              pulse={!solved && hint.show && k === left[0]}
              disabled={solved || rest}
              scanSkip={rest || found.includes(k)}
              className={`fk-opt grid place-items-center transition ${found.includes(k) ? "fk-opt-ok" : ""} ${rest ? "opacity-25" : "disabled:opacity-100"}`}
              style={{ width: size, height: size }}
            >
              <ItemArt id={row[k]} size={Math.round(size * 0.72)} />
            </Target>
          );
        }}
      </Shelf>
    </Frame>
  );
}

function LightPathPlayer({ rounds, onDone }: PlayerProps<"light_path">) {
  return <Series rounds={rounds} onDone={onDone} render={(r, i, next, last) => <GridLightRound key={i} grid={r.grid} seq={r.seq} reverse={r.reverse} index={i} total={rounds.length} next={next} last={last} />} />;
}

/** Stars on an n×n grid light up one after another; tap them in the same order, or from the last to the first. */
function GridLightRound({ grid, seq, reverse, index, total, next, last }: { grid: number; seq: number[]; reverse: boolean; index: number; total: number; next: () => void; last: boolean }) {
  const t = useActT();
  const [solved, setSolved] = useState(false);
  const [ids] = useState(() => seq.map((c) => `c${c}`));
  const [expect] = useState(() => (reverse ? [...ids].reverse() : ids));
  const s = useSequence(ids, () => setSolved(true), expect);
  const watching = s.phase === "watch";
  const done = watching ? [] : expect.slice(0, s.pos);
  return (
    <Frame
      prompt={t(watching ? "act.light_path.watch" : reverse ? "act.skill.light.back" : "act.light_path.repeat")}
      speakKey={`r${index}`}
      done={index + (solved ? 1 : 0)}
      total={total}
      action={solved ? <ActionButton label={t(last ? "act.done" : "act.next")} onSelect={next} pulse /> : <WatchAgain onSelect={s.replay} disabled={watching} />}
      fit={[grid * 60 + 16, grid * 60]}
    >
      {/* The whole room is the sky; its stars stand in rows, each at least 60 px (76 where there is room). */}
      <Filled>
        {({ w, h }) => {
          const high = Math.min(h, w * 1.15);
          const wide = Math.min(w, high * 1.5);
          const star = Math.floor(Math.min((wide - 16) / grid, (high - 16) / grid, 128));
          return (
            <div className="fk-sky grid place-items-center rounded-fk-lg p-2 low:p-0" style={{ width: wide, height: high, gridTemplateColumns: `repeat(${grid}, 1fr)` }}>
              {Array.from({ length: grid * grid }, (_, c) => {
                const id = `c${c}`;
                const on = (watching && ids[s.lit] === id) || done.includes(id);
                const rest = !!s.fadeExcept && s.fadeExcept !== id;
                return (
                  <Target
                    key={id}
                    label={t("act.star", { n: c + 1 })}
                    disabled={watching || solved || rest}
                    scanSkip={rest}
                    onSelect={(info) => s.tap(id, info)}
                    pulse={s.hintId === id}
                    className={`grid place-items-center rounded-full ${rest && !on ? "opacity-25" : "disabled:opacity-100"}`}
                    style={{ width: star, height: star, minWidth: 60, minHeight: 60 }}
                  >
                    <SoftStar on={on} size={on ? "74%" : "46%"} />
                  </Target>
                );
              })}
            </div>
          );
        }}
      </Filled>
    </Frame>
  );
}

// ---------------------------------------------------------------- sort
function SortPlayer({ rounds, onDone }: PlayerProps<"sort">) {
  const t = useActT();
  const r = rounds[0];
  return <SortBoard items={r.items} baskets={r.groups.map((g) => skillBasket(g, t))} basketOf={(item) => r.groups.findIndex((g) => sortFits(g, item))} onDone={onDone} />;
}

// ---------------------------------------------------------------- maze
function MazePlayer({ rounds, onDone }: PlayerProps<"maze">) {
  return (
    <Series
      rounds={rounds}
      onDone={onDone}
      render={(r, i, next, last) => <MazeRound key={i} n={r.n} walls={r.open} keyCell={r.key} door={r.door} index={i} total={rounds.length} next={next} last={last} />}
    />
  );
}

// ---------------------------------------------------------------- puzzle
function PuzzlePlayer({ rounds, onDone }: PlayerProps<"puzzle">) {
  return <PuzzleBoard r={rounds[0]} onDone={onDone} />;
}

// ---------------------------------------------------------------- type
function TypePlayer({ rounds, onDone }: PlayerProps<"type">) {
  const ctx = usePlay();
  const letters = [...new Set(rounds.flatMap((r) => tokenize(r.text, ctx.learnLang)))];
  return (
    <Series
      rounds={rounds}
      onDone={onDone}
      render={(r, i, next, last) => (
        <TypeRound key={i} word={r.text} mode={r.mode} needed={r.mode === "letter" ? letters : tokenize(r.text, ctx.learnLang).filter((k) => k !== " ")} index={i} total={rounds.length} last={last} next={next} />
      )}
    />
  );
}

const PLAYERS: { [K in SkillKind]: ComponentType<PlayerProps<K>> } = {
  find_same: FindSamePlayer,
  scene: ScenePlayer,
  story: StoryPlayer,
  sequence: SequencePlayer,
  missing: MissingPlayer,
  light_path: LightPathPlayer,
  sort: SortPlayer,
  maze: MazePlayer,
  puzzle: PuzzlePlayer,
  listen_pick: ListenPickPlayer,
  type: TypePlayer,
  count: CountPlayer,
  odd_one_out: OddOneOutPlayer,
  track_fish: TrackFishPlayer,
  which_way: WhichWayPlayer,
  find_cloudy: FindCloudyPlayer,
  grow_cloudy: GrowCloudyPlayer,
  card_pairs: CardPairsPlayer,
  shopping_list: ShoppingListPlayer,
  n_back: NBackPlayer,
  pairs_recall: PairsRecallPlayer,
  switch_sort: SwitchSortPlayer,
  opposite: OppositePlayer,
  secret_rule: SecretRulePlayer,
  next_pattern: NextPatternPlayer,
  balance: BalancePlayer,
  pipes: PipesPlayer,
  logic_houses: LogicHousesPlayer,
  shadow_match: ShadowMatchPlayer,
  more_less: MoreLessPlayer,
  number_line: NumberLinePlayer,
  bazaar: BazaarPlayer,
  missing_number: MissingNumberPlayer,
  rhyme: RhymePlayer,
  word_builder: WordBuilderPlayer,
  do_what_i_say: DoWhatISayPlayer,
  quick_snap: QuickSnapPlayer,
  tap_star: TapStarPlayer,
  fast_sort: FastSortPlayer,
};
