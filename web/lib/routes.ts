import { isHistoricalRoute } from './v2/map-links';
import routesData from '../data/routes.json';
import type { FixedRoute, OnDemandService } from './types/route';

const fixedRoutes = routesData.fixedRoutes as FixedRoute[];
const onDemandServices = routesData.onDemandServices as OnDemandService[];

const FEATURED_IDS = [
  'cheonggye-a01',
  'cheongwadae-a01',
  'sangam-a21',
  'simya-a21',
];

export function getVerifiedRoutes(): FixedRoute[] {
  return fixedRoutes.filter(
    (r) =>
      r.verificationLevel === 'kakao_seoul_verified' ||
      r.verificationLevel === 'official_confirmed',
  );
}

export function getFeaturedRoutes(): FixedRoute[] {
  return FEATURED_IDS.filter(id => !isHistoricalRoute(id)).map((id) => fixedRoutes.find((r) => r.id === id)).filter(
    Boolean,
  ) as FixedRoute[];
}

export function getRouteById(id: string): FixedRoute | undefined {
  return fixedRoutes.find((r) => r.id === id);
}

export function getOnDemandServices(): OnDemandService[] {
  return onDemandServices;
}

export function getEarlyMorningRoutes(): FixedRoute[] {
  return getVerifiedRoutes().filter((r) => {
    const hour = parseInt(r.firstBus.split(':')[0], 10);
    return hour < 5;
  });
}

export function getLateNightRoutes(): FixedRoute[] {
  return getVerifiedRoutes().filter((r) => {
    if (isHistoricalRoute(r.id)) return false;
    const firstHour = parseInt(r.firstBus.split(':')[0], 10);
    const lastHour = parseInt(r.lastBus.split(':')[0], 10);
    return firstHour >= 22 || lastHour >= 22;
  });
}

export function getCheonggyeNotice() {
  const route = getRouteById('cheonggye-a01');
  if (route?.verifiedBy !== 'seoul_city_notice' || route.verificationLevel !== 'official_confirmed') return null;
  const url = route.sourceUrls[0];
  return url ? { url, date: route.lastChecked } : null;
}

export function getLatestVerifiedDate(level?: FixedRoute['verificationLevel']): string {
  const routes = getVerifiedRoutes().filter(route => !level || route.verificationLevel === level);
  if (routes.length === 0) return '';
  return routes.reduce((latest, r) =>
    r.lastChecked > latest ? r.lastChecked : latest,
    routes[0].lastChecked,
  );
}
