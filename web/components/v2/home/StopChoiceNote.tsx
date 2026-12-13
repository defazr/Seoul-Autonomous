import { useLocale, useTranslations } from 'next-intl';
import { platformDirections, type Model, type Suggestion } from '../../../lib/night-bus/client-model';
import { onColor, routeDisplayColor } from '../../../lib/v2/route-color';
import styles from './StopChoiceNote.module.css';

// For two same-name stops served by the same line in the same direction,
// show adjacent stops only if the selected platform has one unambiguous visit.
function adjacent(model: Model, choice: Suggestion, no: string) {
  const own = model.platforms.get(choice.platform ?? '')?.filter(v => v.routeNo === no);
  const route = model.nb.routeByNo.get(no);
  if (!route || own?.length !== 1) return null;
  const i = own[0].idx;
  const [before, here, after] = [route.stops[i - 1], route.stops[i], route.stops[i + 1]];
  if (!before || !here || !after || before.virtual || after.virtual || here.virtual ||
      here.nodeId !== choice.nodeId || i === route.turnaround.index) return null;
  const sameDirection = route.stops.some((s, j) => !s.virtual && s.nameKo === here.nameKo &&
    s.nodeId !== here.nodeId && (j < route.turnaround.index) === (i < route.turnaround.index));
  return sameDirection ? [before.nameKo, after.nameKo] : null;
}

export function StopChoiceNote({model, choice}: {model: Model | null; choice: Suggestion}) {
  const ko = useLocale() === 'ko';
  const t = useTranslations('nightHome.ask');
  if (!model || !choice.platform) return null;
  return <>
    {choice.formerName && <span className={styles.former}>{t('former', {name: choice.formerName})}</span>}
    <span className={styles.directions}>
      {platformDirections(model, choice).map(({route,toward}) => {
        const background = routeDisplayColor(route);
        const pair = toward && adjacent(model, choice, route);
        return <span key={route + toward} className={pair ? styles.sameName : undefined}>
          <b style={{background,color:onColor(background)}}>{route}</b>
          {toward ? t('direction', {toward}) : t('confirmDirection')}
          {pair && <span className={styles.neighbours}>{ko ? '이전 ' : 'Previous '}<span lang="ko">{pair[0]}</span> · {ko ? '다음 ' : 'Next '}<span lang="ko">{pair[1]}</span></span>}
        </span>;
      })}
    </span>
  </>;
}
