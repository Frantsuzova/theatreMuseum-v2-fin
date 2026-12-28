(() => {
  const text = value => typeof value === 'string' ? value.trim() : '';
  const unwrap = value => value?.textValue ?? value?.stringValue ?? value?.value ?? value;

  function readPublishedDocument(row) {
    const document = unwrap(row?.content_json) ?? row;
    if (typeof document !== 'string') return document;
    try {
      return JSON.parse(document);
    } catch {
      return null;
    }
  }

  function apiBase() {
    const base = window.MUSEUM_CMS_CONFIG?.apiBaseUrl?.trim().replace(/\/+$/, '');
    if (!base) throw new Error('Public API address is missing');
    return base;
  }

  async function loadMuseumMapConfig(signal) {
    const response = await fetch(`${apiBase()}/v1/config`, { cache: 'no-store', credentials: 'omit', signal });
    if (!response.ok) throw new Error('Public map configuration unavailable');
    const config = await response.json();
    if (config.mapsEnabled === false) return null;
    if (config.mapsEnabled !== true || typeof config.yandexMapsApiKey !== 'string' || !config.yandexMapsApiKey.trim()) {
      throw new Error('Invalid map configuration');
    }
    return config.yandexMapsApiKey.trim();
  }

  async function loadMuseumRoutes(signal) {
    const response = await fetch(`${apiBase()}/v1/routes`, { cache: 'no-store', credentials: 'omit', signal });
    if (!response.ok) throw new Error(`Public routes returned HTTP ${response.status}`);
    const { routes } = await response.json();
    if (!Array.isArray(routes)) throw new Error('Invalid public routes response');

    const published = new Map();
    for (const row of routes) {
      const route = readPublishedRoute(row);
      if (route) published.set(route.id, route);
    }
    const items = [...published.values()];
    await Promise.all(items.map(async ({ walkGeometry }) => {
      if (walkGeometry) walkGeometry.version = await walkGeometryVersion(walkGeometry).catch(() => null);
    }));
    return items;
  }

  function readCoord(point) {
    const [lat, lon] = [point?.latitude, point?.longitude].map(value =>
      typeof value === 'number' || (typeof value === 'string' && value.trim()) ? Number(value) : NaN);
    return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? [lat, lon] : null;
  }

  function readPoints(points, hasWalkLine) {
    if (points == null || (Array.isArray(points) && points.length === 0)) return null;
    if (!Array.isArray(points)) throw new Error('Invalid public points list');

    const ids = new Set();
    return points.map(point => {
      const id = String(point?.id ?? '');
      const name = typeof point?.name === 'string' ? point.name.trim() : '';
      const address = typeof point?.address === 'string' ? point.address.trim() : '';
      const coord = readCoord(point);
      if (!/^[\w-]{1,100}$/.test(id) || ids.has(id) || !name || !address || !coord) {
        throw new Error('Invalid public route point');
      }
      ids.add(id);
      return {
        id,
        name,
        address,
        coord,
        walkCoord: hasWalkLine ? readCoord(point.walkAnchor) : null,
        currentName: typeof point.modernName === 'string' ? point.modernName.trim() : '',
        summary: typeof point.summary === 'string' ? point.summary.trim() : '',
      };
    });
  }

  function readPublishedRoute(row) {
    const document = readPublishedDocument(row);
    const id = String(document?.id ?? unwrap(row?.route_id) ?? '');
    const name = text(document?.name) || text(document?.title);
    if (!/^[\w-]{1,100}$/.test(id) || !name) return null;

    const route = {
      id,
      name,
      summary: text(document.shortDescription),
      intro: text(document.intro),
      context: text(document.context),
      walkGeometry: null,
      walkUnavailable: false,
    };
    if (document.walkGeoJson != null) {
      try {
        route.walkGeometry = prepareWalkGeometry(document.walkGeoJson);
      } catch {
        route.walkUnavailable = true;
      }
    }
    try {
      return { ...route, points: readPoints(document.points, Boolean(route.walkGeometry)), pointsUnavailable: false };
    } catch {
      return { ...route, points: null, pointsUnavailable: true };
    }
  }

  window.loadMuseumRoutes = loadMuseumRoutes;
  window.loadMuseumMapConfig = loadMuseumMapConfig;
})();
