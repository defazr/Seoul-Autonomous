'use client';

import { useCallback, useLayoutEffect, useRef } from 'react';
import type { HubMapProps } from './HubMap';
import { boardingName } from './boardingNames';
import { place } from './pin-layout.mjs';
import styles from './HubMap.module.css';

type Point = { x: number; y: number };
type Placement = { dx: number; dy: number; compact?: boolean };
type Props = Pick<HubMapProps, 'stops' | 'selected' | 'choose'> & {
  project: (stop: { lat: number; lon: number }) => Point;
  revision: number;
  en: boolean;
};

export function BoardingPins({ stops, selected, choose, project, revision, en }: Props) {
  const layer = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLParagraphElement>(null);

  // Read the provider's live projection after it has changed. Mutate only
  // position and visibility so a focused button survives a pan or resize.
  const draw = useCallback(() => {
    const host = layer.current;
    if (!host || !host.clientWidth || !host.clientHeight) return;
    const points = stops.map(stop => project(stop));
    const current = stops.findIndex(stop => stop.arsId === selected);
    const layout: (Placement | null)[] = place(points, host.clientWidth, host.clientHeight, current);
    let compact = false;
    layout.forEach((placement, index) => {
      const pin = host.children[index] as HTMLElement;
      pin.hidden = !placement;
      if (!placement) return;
      const { x, y } = points[index];
      const { dx, dy } = placement;
      // The dot stays on the stop. Only the number plate and its leader move.
      pin.style.left = x + 'px';
      pin.style.top = y + 'px';
      const stem = pin.querySelector('i')!;
      const button = pin.querySelector('button')!;
      stem.hidden = button.hidden = !!placement.compact;
      if (placement.compact) {
        compact = true;
        return;
      }
      stem.style.width = Math.hypot(dx, dy) + 'px';
      stem.style.transform = 'rotate(' + Math.atan2(dy, dx) + 'rad)';
      button.style.transform = 'translate(' + (dx - 42) + 'px,' + (dy - 22) + 'px)';
    });
    if (hint.current) hint.current.hidden = !compact;
  }, [project, stops, selected]);

  useLayoutEffect(draw, [draw, revision]);
  useLayoutEffect(() => {
    if (!layer.current) return;
    // A compact hint can itself resize an enlarged map. Finish the resize
    // notification before reading the new box and writing the next layout.
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    });
    observer.observe(layer.current);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [draw]);

  return (
    <>
      <div ref={layer} data-pins="" className={styles.marks} role="group" aria-label={en ? 'Boarding stops' : '승차 정류장'}>
        {stops.map(stop => {
          const pressed = selected === stop.arsId;
          const name = (en ? 'Stop ' : '정류장 ') + stop.arsId + ' ' + boardingName(stop.arsId, stop.name, en);
          return (
            <div key={stop.arsId} className={styles.point} data-selected={pressed} hidden>
              <i className={styles.stem} aria-hidden="true" />
              <span data-dot={stop.arsId} className={styles.dot} aria-hidden="true" />
              <button type="button" data-ars={stop.arsId} aria-pressed={pressed} title={name}
                      aria-label={name} onClick={() => choose(stop.arsId)}>
                <span className={styles.pin}>
                  <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="4" y="3" width="16" height="16" rx="3" />
                    <path d="M4 12h16M7 20v1m10-1v1M8 15h.2m7.8 0h.2" />
                  </svg>
                  {stop.arsId}
                </span>
              </button>
            </div>
          );
        })}
      </div>
      <p className={styles.compact} ref={hint} hidden>
        {en ? 'Zoom in to see more stop IDs.' : '점만 보이면 확대해 번호를 확인하세요.'}
      </p>
    </>
  );
}
