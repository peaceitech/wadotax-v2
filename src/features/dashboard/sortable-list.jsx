"use client";

import { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  GripVertical,
} from "lucide-react";
import { cn } from "cn";
import { moveItem } from "@/lib/preferences";
import styles from "./customize.module.css";

/*
 * Items that can be put in another order by dragging a handle (mouse, pen or
 * touch), with the arrow buttons, or with Alt and an arrow key on a handle.
 * Only the handle starts a drag, so the page still scrolls by touch.
 */
export function SortableList({
  items,
  getLabel,
  renderItem,
  onChange,
  vertical = false,
}) {
  const list = useRef(null);
  const drag = useRef(null);
  const [lifted, setLifted] = useState(null);
  const [target, setTarget] = useState(null);
  const [message, setMessage] = useState("");

  function move(from, to) {
    if (to === from || to < 0 || to >= items.length) return;
    const elements = [...list.current.children];
    const before = elements.map((element) => element.getBoundingClientRect());
    onChange(moveItem(items, from, to));
    setMessage(
      `${getLabel(items[from])} moved to position ${to + 1} of ${items.length}`,
    );
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    requestAnimationFrame(() =>
      elements.forEach((element, index) => {
        const { x, y } = element.getBoundingClientRect();
        element.animate(
          [
            {
              transform: `translate(${before[index].x - x}px, ${before[index].y - y}px)`,
            },
            { transform: "none" },
          ],
          { duration: 255, easing: "ease-out" },
        );
      }),
    );
  }

  function start(event, index) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      x: event.clientX,
      y: event.clientY,
      from: index,
      to: index,
    };
  }

  function follow(event) {
    const held = drag.current;
    if (!held) return;
    const cells = [...list.current.children];
    const distances = cells.map((cell) => {
      const { x, y, width, height } = cell.getBoundingClientRect();
      return Math.hypot(
        event.clientX - (x + width / 2),
        event.clientY - (y + height / 2),
      );
    });
    held.to = distances.indexOf(Math.min(...distances));
    cells[held.from].firstElementChild.style.transform =
      `translate(${event.clientX - held.x}px, ${event.clientY - held.y}px) rotate(-1deg)`;
    setLifted(held.from);
    setTarget(held.to);
  }

  function finish(keep) {
    const held = drag.current;
    if (!held) return;
    drag.current = null;
    list.current.children[held.from].firstElementChild.style.transform = "";
    setLifted(null);
    setTarget(null);
    if (keep) move(held.from, held.to);
  }

  function onKeyDown(event, index) {
    if (event.key === "Escape" && drag.current) {
      event.stopPropagation();
      finish(false);
    }
    if (!event.altKey || !event.key.startsWith("Arrow")) return;
    event.preventDefault();
    const columns = vertical
      ? 1
      : getComputedStyle(list.current).gridTemplateColumns.split(" ").length;
    const steps = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -columns,
      ArrowDown: columns,
    };
    move(index, index + steps[event.key]);
  }

  const Earlier = vertical ? ArrowUp : ArrowLeft;
  const Later = vertical ? ArrowDown : ArrowRight;
  return (
    <>
      <ul ref={list} className={vertical ? styles.rows : styles.cards}>
        {items.map((item, index) => {
          const label = getLabel(item);
          return (
            <li
              key={item}
              className={cn(
                lifted === index && styles.lifted,
                target === index && lifted !== index && styles.target,
              )}
            >
              <div className={styles.item}>
                <button
                  type="button"
                  aria-label={`Move ${label}`}
                  aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight Alt+ArrowUp Alt+ArrowDown"
                  className={styles.handle}
                  onPointerDown={(event) => start(event, index)}
                  onPointerMove={follow}
                  onPointerUp={() => finish(true)}
                  onPointerCancel={() => finish(false)}
                  onLostPointerCapture={() => finish(false)}
                  onKeyDown={(event) => onKeyDown(event, index)}
                >
                  <GripVertical />
                </button>
                <span className={styles.name}>{renderItem(item)}</span>
                <div className={styles.movers}>
                  <button
                    type="button"
                    aria-label={`Move ${label} earlier`}
                    disabled={index === 0}
                    onClick={() => move(index, index - 1)}
                  >
                    <Earlier />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${label} later`}
                    disabled={index === items.length - 1}
                    onClick={() => move(index, index + 1)}
                  >
                    <Later />
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <p role="status" className="sr-only">
        {message}
      </p>
    </>
  );
}
