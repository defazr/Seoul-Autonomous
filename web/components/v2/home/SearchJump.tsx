'use client';

import { useTranslations } from 'next-intl';
import { HomeIcon } from './HomeIcon';
import styles from './home.module.css';

/** A native fragment fallback keeps the finder reachable before hydration. */
export function SearchJump() {
  const t = useTranslations('nightHome.ask');
  return <a className={styles.searchJump} href="#ask" onClick={(event) => {
    const form = document.getElementById('ask');
    const input = document.getElementById('nb-from');
    if (!form || !(input instanceof HTMLInputElement)) return;
    event.preventDefault();
    input.focus({ preventScroll: true });
    // A skip action should be immediate, including with reduced motion enabled.
    form.scrollIntoView({ behavior: 'instant', block: 'start' });
  }}><HomeIcon name="search" size={18}/>{t('jump')}</a>;
}
