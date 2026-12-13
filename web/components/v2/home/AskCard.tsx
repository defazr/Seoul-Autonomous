'use client';

import { useEffect, useMemo, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { onColor, routeDisplayColor } from '../../../lib/v2/route-color';
import { nearestStop, suggest, type Suggestion } from '../../../lib/night-bus/client-model';
import { useSearch } from './SearchContext';
import { HomeIcon } from './HomeIcon';
import { StopChoiceNote } from './StopChoiceNote';
import styles from './home.module.css';

type Field = 'from' | 'to';

/** 질문 카드 — 출발·도착 입력(추천 목록 · 초성) · 내 위치(탭 시에만 권한 요청 · 기기 내 최근접) · 경로 찾기. */
export function AskCard({ routesCount, examples }: { routesCount: number; examples: [string, string][] }) {
  const t = useTranslations('nightHome.ask');
  const locale = useLocale();
  const s = useSearch();
  const [active, setActive] = useState<Field | null>(null);
  const q = active === 'from' ? s.from : active === 'to' ? s.to : '';
  const sugs = useMemo(() => s.model && q.trim() ? suggest(s.model, q, 8) : [], [s.model, q]);
  const [locationCurrent, setLocationCurrent] = useState<(() => boolean) | null>(null);
  const [hi, setHi] = useState(-1);
  const [locState, setLocState] = useState<'idle' | 'busy' | 'ok' | 'denied' | 'unsupported'>('idle');
  const listId = useId();
  useEffect(() => {
    if (active && hi >= 0) document.getElementById(`${listId}-${active}-${hi}`)?.scrollIntoView({block:'nearest'});
  }, [active,hi,listId]);
  const fromRef = useRef<HTMLInputElement>(null);
  const toRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!s.linkedArs) return;
    const frame = requestAnimationFrame(() => {
      // Do not steal focus if someone has already interacted during a slow data load.
      if (document.activeElement !== document.body) return;
      toRef.current?.focus({ preventScroll: true });
      document.getElementById('ask')?.scrollIntoView({ behavior: 'instant', block: 'center' });
    });
    return () => cancelAnimationFrame(frame);
  }, [s.linkedArs]);
  // React may replay the original focusin after Escape while hydrating the form.
  const dismissed = useRef<Field | null>(null);
  const showSuggestions = (field: Field) => { setActive(field); setHi(-1); void s.ensureModel(); };
  const focusField = (field: Field, input: HTMLInputElement) => {
    if (document.activeElement === input && dismissed.current !== field) showSuggestions(field);
  };
  const editField = (field: Field) => { dismissed.current = null; showSuggestions(field); };
  const dismissField = (field: Field) => { dismissed.current = field; setActive(null); setHi(-1); };
  const choose = (field: Field, choice: Suggestion) => {
    s.select(field, choice); dismissField(field);
    if (field === 'from') toRef.current?.focus();
  };

  const handleKey = (e: KeyboardEvent<HTMLInputElement>, field: Field) => {
    if (e.key === 'Escape') { dismissField(field); return; }
    if (!sugs.length || active !== field) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => (h + 1) % sugs.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => (h <= 0 ? sugs.length - 1 : h - 1)); }
    else if (e.key === 'Enter' && hi >= 0) { e.preventDefault(); choose(field, sugs[hi]); }
  };

  const onBlur = () => { dismissed.current = null; setActive(null); setHi(-1); };

  const locate = () => {
    if (!('geolocation' in navigator)) { setLocState('unsupported'); return; }
    const current = s.beginLocation(); setLocationCurrent(() => current); setLocState('busy');
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const m = await s.ensureModel(); if (!current()) return; if (!m) { setLocState('idle'); return; } // 데이터 실패는 loadError 문구가 맡는다
      const near = nearestStop(m, pos.coords.latitude, pos.coords.longitude);
      if (!near) { setLocState('idle'); return; }
      s.selectLocation(near); setLocState('ok'); toRef.current?.focus();
    }, () => { if (current()) setLocState('denied'); }, { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 });
  };

  const chip = (no: string) => { const bg = routeDisplayColor(no); return <span key={no} style={{ background: bg, color: onColor(bg) }}>{no}</span>; };
  const renderSugs = (field: Field) => active === field && sugs.length > 0 && (
    <ul className={styles.sugs} id={`${listId}-${field}`} role="listbox" aria-label={t('suggestions')}>
      {sugs.map((sg, i) => (
        <li key={sg.platform ?? `${sg.kind}-${sg.name}`} id={`${listId}-${field}-${i}`} role="option" aria-selected={i === hi} className={styles.sug} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(field, sg)}>
          <span className={styles.sugName}>
            <span lang="ko">{sg.name}</span>{sg.arsId && <> · {sg.arsId}</>}{sg.detail && <> · {sg.detail}</>}
            <StopChoiceNote model={s.model} choice={sg}/>
            {sg.nameEn && <span className={styles.note} lang="en"> · {sg.nameEn}</span>}
            {locale === 'en' && !sg.nameEn && 'searchAlias' in sg && typeof sg.searchAlias === 'string' && (
              <small className={styles.aliasHint}>{t('searchAlias', { alias: sg.searchAlias })}</small>
            )}
          </span>
          {sg.kind === 'hub' && <span className={styles.sugKind}>{t('hub')}</span>}
          {!sg.platform && <span className={styles.sugRoutes}>{sg.routes.slice(0, 4).map(chip)}</span>}
        </li>
      ))}
    </ul>
  );

  return (
    <Card as="form" variant="glass" id="ask" className={styles.ask} autoComplete="off" onSubmit={(e: React.FormEvent) => { e.preventDefault(); if (document.activeElement === fromRef.current) dismissField('from'); else if (document.activeElement === toRef.current) dismissField('to'); else setActive(null); s.search(); }}>
      <div className={styles.askTitle}><span className={styles.searchSign}><HomeIcon name="wayfinding" size={26}/></span><h1>{t('title')}</h1></div>
      <p className={styles.askSub}>{t('sub', { routes: routesCount })}</p>

      <div className={styles.field}>
        <label className={styles.label} htmlFor="nb-from">{t('from')}{s.fromArs && <span className={styles.mono}>{s.fromArs}</span>}</label>
        <div className={styles.row}>
          <input ref={fromRef} id="nb-from" className={styles.input} value={s.from} placeholder={t('fromPlaceholder')} role="combobox" aria-expanded={active === 'from' && sugs.length > 0} aria-controls={`${listId}-from`} aria-autocomplete="list" aria-activedescendant={active === 'from' && hi >= 0 ? `${listId}-from-${hi}` : undefined}
            onChange={(e) => { s.setFrom(e.target.value); setLocState('idle'); editField('from'); }} onFocus={(e) => focusField('from', e.currentTarget)} onBlur={onBlur} onKeyDown={(e) => handleKey(e, 'from')} />
          <Button type="button" variant="ghost" onClick={locate} disabled={locState === 'busy' && !!locationCurrent?.()}><HomeIcon name="locate" size={17}/>{locState === 'busy' && !!locationCurrent?.() ? t('locating') : t('useLocation')}</Button>
        </div>
        {renderSugs('from')}
      </div>

      <div className={styles.field}>
        <label className={styles.label} htmlFor="nb-to">{t('to')}{s.toArs && <span className={styles.mono}>{s.toArs}</span>}</label>
        <div className={styles.row}>
          <input ref={toRef} id="nb-to" className={styles.input} value={s.to} placeholder={t('toPlaceholder')} role="combobox" aria-expanded={active === 'to' && sugs.length > 0} aria-controls={`${listId}-to`} aria-autocomplete="list" aria-activedescendant={active === 'to' && hi >= 0 ? `${listId}-to-${hi}` : undefined}
            onChange={(e) => { s.setTo(e.target.value); editField('to'); }} onFocus={(e) => focusField('to', e.currentTarget)} onBlur={onBlur} onKeyDown={(e) => handleKey(e, 'to')} />
        </div>
        {renderSugs('to')}
      </div>

      <Button type="submit" variant="primary" full className={styles.go} disabled={s.modelState === 'loading' && (!s.from || !s.to)}><HomeIcon name="search" size={18}/>{t('go')}</Button>

      {locState === 'ok' && s.originLoc && <p className={`${styles.note} ${styles.noteOk}`} role="status">{t('locFound', { name: `${s.originLoc.name} (${s.originLoc.arsId})`, m: Math.round(s.originLoc.dist) })}</p>}
      {locState === 'denied' && <p className={`${styles.note} ${styles.noteWarn}`} role="status">{t('locDenied')}</p>}
      {locState === 'unsupported' && <p className={`${styles.note} ${styles.noteWarn}`} role="status">{t('locUnsupported')}</p>}
      {s.modelState === 'error' && <p className={`${styles.note} ${styles.noteWarn}`} role="status">{t('loadError')}</p>}
      {s.modelState === 'loading' && <p className={styles.note} role="status">{t('loading')}</p>}

      <div className={styles.examples}>
        <span>{t('examples')}</span>
        {examples.map(([a, b]) => <button key={`${a}-${b}`} type="button" className={styles.exBtn} onClick={() => { setLocState('idle'); s.search(a, b); }}>{a} → {b}</button>)}
      </div>
    </Card>
  );
}
