import type { ReactNode } from 'react';

type MapAnchorProps = {
  href: string | undefined;
  children: ReactNode;
  className?: string;
  ariaLabel?: string;
  newTabLabel?: string;
};

// Hand off in the current tab on touch devices. Opening a tab before the app
// takes over can leave an empty page behind. CSS also works before hydration.
export function MapAnchor({ href, children, className, ariaLabel, newTabLabel }: MapAnchorProps) {
  const extra = className ? ' ' + className : '';
  return (
    <>
      <a className={'v2-touch-only' + extra} href={href} rel="noopener noreferrer" aria-label={ariaLabel}>
        {children}
      </a>
      <a className={'v2-pointer-only' + extra} href={href} target="_blank" rel="noopener noreferrer"
        aria-label={ariaLabel && newTabLabel ? ariaLabel + ' ' + newTabLabel : ariaLabel}>
        {children}
        {!ariaLabel && newTabLabel && <span className="v2-sr"> {newTabLabel}</span>}
      </a>
    </>
  );
}
