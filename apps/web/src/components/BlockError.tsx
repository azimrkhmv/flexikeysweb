"use client";

import { Component, type ReactNode } from "react";
import { RotateCcw } from "lucide-react";
import { useT } from "@/lib/i18n";
import { Button } from "./ui";

/** B127: one block that failed — a short line and "Try again"; the rest of the page keeps working. */
export function BlockError({ onRetry }: { onRetry: () => void }) {
  const t = useT();
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-sun-soft px-4 py-3">
      <p className="text-sm font-semibold text-ink">{t("block.error")}</p>
      <Button size="sm" variant="outline" onClick={onRetry}>
        <RotateCcw className="size-4" aria-hidden /> {t("block.retry")}
      </Button>
    </div>
  );
}

/** A block whose drawing throws shows BlockError instead of taking the whole page down. `resetKey` starts it again. */
export class BlockBoundary extends Component<{ children: ReactNode; onRetry?: () => void }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  componentDidCatch(e: unknown) {
    console.warn("[block]", e); // a warning: the page itself still works
  }
  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <BlockError
        onRetry={() => {
          this.props.onRetry?.();
          this.setState({ broken: false });
        }}
      />
    );
  }
}
