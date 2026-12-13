// Public SDK identifiers only. These are supplied at run time, never collected from visitors.
export const dynamic = 'force-dynamic';

export function GET(request: Request) {
  const response = { headers: { 'Cache-Control': 'private, no-store', 'Cross-Origin-Resource-Policy': 'same-origin' } };
  const host = request.headers.get('host')?.toLowerCase();
  const allowed = process.env.BOARDING_MAP_HOST?.toLowerCase();
  const publicId = process.env.BOARDING_MAP_PUBLIC_ID;
  const light = process.env.BOARDING_MAP_LIGHT;
  const dark = process.env.BOARDING_MAP_DARK;
  if (!allowed || host !== allowed || !publicId || !light || !dark
    || !/^[a-zA-Z0-9_-]{6,18}$/.test(publicId)
    || ![light,dark].every(id => /^[\w.-]{3,120}$/.test(id)) || light === dark) {
    return Response.json({}, response);
  }
  return Response.json({publicId, light, dark}, response);
}
