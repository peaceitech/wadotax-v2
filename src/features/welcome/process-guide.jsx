import { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, Layers, Minus } from "lucide-react";
import { cn } from "cn";
import { LayerStack } from "@/components/motion/layer-stack";
import { Button } from "@/components/ui/button";
import styles from "./welcome.module.css";

const HOVER_DELAY = 175;
const isMouse = (event) => event.pointerType === "mouse";
const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/*
 * The illustration and its five filing steps.
 *
 * mode: "closed", "hover" (a preview that closes when the mouse leaves) or
 * "pinned" (opened by click, tap or keyboard, and stays until closed).
 * The page owns the mode so that the header can open the guide too.
 */
export function ProcessGuide({ text, mode, step, onModeChange, onStepChange }) {
  const open = mode !== "closed";
  const root = useRef(null);
  const firstStep = useRef(null);
  const toggleButton = useRef(null);
  const timer = useRef(null);
  const previousMode = useRef(mode);

  useEffect(() => () => clearTimeout(timer.current), []);

  // Opening by click, tap or keyboard moves to the first step.
  useEffect(() => {
    const previous = previousMode.current;
    previousMode.current = mode;
    if (mode !== "pinned" || previous !== "closed") return;
    firstStep.current?.focus({ preventScroll: true });
    if (window.matchMedia("(max-width: 900px)").matches)
      root.current?.scrollIntoView({
        block: "center",
        behavior: prefersReducedMotion() ? "instant" : "smooth",
      });
  }, [mode]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (root.current?.contains(document.activeElement))
        toggleButton.current?.focus({ preventScroll: true });
      onModeChange("closed");
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onModeChange]);

  function pin() {
    clearTimeout(timer.current);
    onStepChange(0);
    onModeChange("pinned");
  }

  function toggle() {
    if (!open) return pin();
    clearTimeout(timer.current);
    onModeChange("closed");
  }

  function selectStep(index) {
    onModeChange("pinned");
    onStepChange(index);
  }

  function previewOnHover(event) {
    if (!isMouse(event) || prefersReducedMotion()) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      onStepChange(0);
      onModeChange("hover");
    }, HOVER_DELAY);
  }

  function leave() {
    clearTimeout(timer.current);
    if (mode === "hover") onModeChange("closed");
  }

  function tilt(event) {
    if (!isMouse(event) || open) return;
    const scene = event.currentTarget;
    const box = scene.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    scene.style.setProperty("--angle", `${x * 7}deg`);
    scene.style.setProperty("--pitch", `${y * -5}deg`);
  }

  function resetTilt(event) {
    event.currentTarget.style.removeProperty("--angle");
    event.currentTarget.style.removeProperty("--pitch");
  }

  return (
    <div
      ref={root}
      role="group"
      aria-label={text.how}
      data-open={open}
      className={styles.visual}
      onPointerLeave={leave}
    >
      <div
        className={styles.scene}
        onPointerMove={tilt}
        onPointerLeave={resetTilt}
      >
        <LayerStack open={open} step={step} className={styles.art} />
        {open ? (
          text.steps.map(({ title }, index) => (
            <button
              key={index}
              type="button"
              ref={index === 0 ? firstStep : null}
              aria-pressed={step === index}
              className={cn(
                styles.stage,
                index % 2 ? "right-0" : "left-0",
                "outline-none focus-visible:ring-3 focus-visible:ring-ring/60",
              )}
              style={{ top: `${(128 + index * 156) / 8.5}%` }}
              onPointerEnter={(event) => isMouse(event) && onStepChange(index)}
              onClick={() => selectStep(index)}
            >
              <b>0{index + 1}</b>
              {title}
            </button>
          ))
        ) : (
          // A large mouse and touch target. Keyboard and screen reader users
          // have the labelled button below, so this one is not repeated.
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            data-testid="stack-target"
            className={styles.core}
            onPointerEnter={previewOnHover}
            onPointerLeave={() => clearTimeout(timer.current)}
            onClick={pin}
          />
        )}
      </div>

      {open && (
        <div className={styles.detail} data-testid="step-detail">
          <div className="flex items-center justify-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              aria-label={text.back}
              disabled={step === 0}
              onClick={() => selectStep(step - 1)}
            >
              <ChevronLeft className="size-[18px]" />
            </Button>
            <strong aria-live="polite">
              {step + 1} / {text.steps.length} &nbsp; {text.steps[step].title}
            </strong>
            <Button
              variant="ghost"
              size="icon"
              aria-label={text.next}
              disabled={step === text.steps.length - 1}
              onClick={() => selectStep(step + 1)}
            >
              <ChevronRight className="size-[18px]" />
            </Button>
          </div>
          <p aria-live="polite">{text.steps[step].text}</p>
        </div>
      )}

      <div className={styles.controls}>
        <Button
          ref={toggleButton}
          variant="outline"
          aria-expanded={open}
          className={styles.guide}
          onClick={toggle}
        >
          {open ? (
            <Minus className="size-[18px]" />
          ) : (
            <Layers className="size-[18px]" />
          )}
          {open ? text.close : text.guide}
        </Button>
      </div>
    </div>
  );
}
