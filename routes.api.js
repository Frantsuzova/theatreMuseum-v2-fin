(() => {
  function normalizeRouteName(name) {
    return String(name ?? '').normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('ru-RU');
  }

  const publishedRouteNames = new Map([
    [normalizeRouteName('Римский-Корсаков — Шаляпин'), normalizeRouteName('Прогулка с Римским-Корсаковым и Шаляпиным')],
  ]);

  function readPublishedDocument(row) {
    const stored = row?.content_json;
    const document = stored?.textValue ?? stored?.stringValue ?? stored?.value ?? stored ?? row;
    if (typeof document !== 'string') return document;
    try {
      return JSON.parse(document);
    } catch {
      return null;
    }
  }

  async function loadPublishedRoute(name, signal) {
    const base = window.MUSEUM_CMS_CONFIG?.apiBaseUrl?.trim().replace(/\/+$/, '');
    if (!base) throw new Error('Public API address is missing');

    const response = await fetch(`${base}/v1/routes`, { cache: 'no-store', credentials: 'omit', signal });
    if (!response.ok) throw new Error(`Public routes returned HTTP ${response.status}`);
    const { routes } = await response.json();
    if (!Array.isArray(routes)) throw new Error('Invalid public routes response');

    const title = normalizeRouteName(name);
    if (!title) return null;
    const documents = routes.map(readPublishedDocument);
    const routesNamed = candidate => documents.filter(route => normalizeRouteName(route?.name ?? route?.title) === candidate);
    const publishedTitle = publishedRouteNames.get(title);
    const preferredMatches = publishedTitle ? routesNamed(publishedTitle) : [];
    const matches = preferredMatches.length ? preferredMatches : routesNamed(title);
    if (matches.length > 1) throw new Error('More than one published route has this name');
    return matches[0] ?? null;
  }

  function readPoints(points) {
    if (points == null || (Array.isArray(points) && points.length === 0)) return null;
    if (!Array.isArray(points)) throw new Error('Invalid public points list');

    const ids = new Set();
    return points.map(point => {
      const id = String(point?.id ?? '');
      const name = typeof point?.name === 'string' ? point.name.trim() : '';
      const address = typeof point?.address === 'string' ? point.address.trim() : '';
      const [lat, lon] = [point?.latitude, point?.longitude].map(value =>
        typeof value === 'number' || (typeof value === 'string' && value.trim()) ? Number(value) : NaN);
      if (!/^[\w-]{1,100}$/.test(id) || ids.has(id) || !name || !address ||
          !Number.isFinite(lat) || Math.abs(lat) > 90 || !Number.isFinite(lon) || Math.abs(lon) > 180) {
        throw new Error('Invalid public route point');
      }
      ids.add(id);
      return {
        id,
        name,
        address,
        coord: [lat, lon],
        currentName: typeof point.modernName === 'string' ? point.modernName.trim() : '',
        summary: typeof point.summary === 'string' ? point.summary.trim() : '',
      };
    });
  }

  async function loadMuseumMapRoute({ name }, signal) {
    const published = await loadPublishedRoute(name, signal);
    const walkGeoJson = published?.walkGeoJson ?? null;
    try {
      return { points: readPoints(published?.points), pointsUnavailable: false, walkGeoJson };
    } catch {
      return { points: null, pointsUnavailable: true, walkGeoJson };
    }
  }

  window.loadMuseumMapRoute = loadMuseumMapRoute;
})();
