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

  async function loadPublishedRoute(name, signal) {
    const base = apiBase();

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

  // Local preview, not a publication. The normal route always uses the public API.
  const mapPilot = new URLSearchParams(location.search).get('mapPilot') === '1';
  const pilotData = {"points":[{"id":"1","name":"Санкт-Петербургский государственный музей театрального и музыкального искусства, Музей-квартира Н. А. Римского-Корсакова","address":"Загородный просп., 28Б, Санкт-Петербург","coord":[59.924567,30.340964],"walkCoord":[59.924606114444046,30.340951636796653],"summary":"","currentName":""},{"id":"3","name":"Доходный дом Алферьевых-Завойко","address":"ул. Марата, 52, Санкт-Петербург","coord":[59.923247,30.350771],"walkCoord":[59.923308157427336,30.350371844048496],"summary":"","currentName":""},{"id":"4","name":"Ямские бани","address":"ул. Достоевского, 9, Санкт-Петербург","coord":[59.925814,30.349602],"walkCoord":[59.92580314121182,30.349682798338655],"summary":"","currentName":""},{"id":"5","name":"Доходный дом М.С. Викторовой","address":"Колокольная ул., 2/18, Санкт-Петербург","coord":[59.929087,30.348553],"walkCoord":[59.92909060499907,30.347850449626108],"summary":"","currentName":""},{"id":"6","name":"Библиотека им. В. В. Маяковского","address":"наб. реки Фонтанки, 44, Санкт-Петербург","coord":[59.932201,30.343447],"walkCoord":[59.93221791713755,30.34336118680637],"summary":"","currentName":""},{"id":"2","name":"Санкт-Петербургский государственный музей театрального и музыкального искусства","address":"ул. Зодчего Росси, 2, Санкт-Петербург","coord":[59.931116,30.336649],"walkCoord":[59.931130455552335,30.336658408000524],"summary":"","currentName":""}],"pointsUnavailable":false,"pilot":true,"walkGeoJson":{"type":"FeatureCollection","features":[{"type":"Feature","properties":{},"geometry":{"type":"LineString","coordinates":[[30.340951636796653,59.924606114444046],[30.339986041551292,59.92511237013029],[30.342432216172856,59.92614640021515],[30.344897986827235,59.92508718583982],[30.347887575648016,59.92389694016059],[30.350167904689968,59.92297309744594],[30.350403939083336,59.92336088762054],[30.35100475390267,59.92444883017408],[30.349137936428292,59.92478274595737],[30.349695835903393,59.92582755743351],[30.349793506239337,59.926029076781134],[30.34750289974059,59.92624718913741],[30.347717476461774,59.92779816891051],[30.347848472882006,59.92899366612146],[30.347869930554086,59.930045943269505],[30.344994602490104,59.930670580445216],[30.342621309475124,59.93127368105952],[30.34337232799933,59.932232135597694],[30.343887312130192,59.933115181467734],[30.342449648098203,59.93328748035062],[30.338096072032513,59.93380114765737],[30.336658408000524,59.931130455552335]]}},{"type":"Feature","properties":{"name":"Санкт-Петербургский государственный музей театрального и музыкального искусства, Музей-квартира Н. А. Римского-Корсакова"},"geometry":{"type":"Point","coordinates":[30.340964,59.924567]}},{"type":"Feature","properties":{"name":"Доходный дом Алферьевых-Завойко"},"geometry":{"type":"Point","coordinates":[30.350771,59.923247]}},{"type":"Feature","properties":{"name":"Ямские бани"},"geometry":{"type":"Point","coordinates":[30.349602,59.925814]}},{"type":"Feature","properties":{"name":"Доходный дом М.С. Викторовой"},"geometry":{"type":"Point","coordinates":[30.348553,59.929087]}},{"type":"Feature","properties":{"name":"Библиотека им. В. В. Маяковского"},"geometry":{"type":"Point","coordinates":[30.343447,59.932201]}},{"type":"Feature","properties":{"name":"Санкт-Петербургский государственный музей театрального и музыкального искусства"},"geometry":{"type":"Point","coordinates":[30.336649,59.931116]}}]}};
  async function loadMuseumMapRoute({ id, name }, signal) {
    if (mapPilot && id === 1) return structuredClone(pilotData);
    const published = await loadPublishedRoute(name, signal);
    const walkGeoJson = published?.walkGeoJson ?? null;
    try {
      return { points: readPoints(published?.points, Boolean(walkGeoJson)), pointsUnavailable: false, walkGeoJson };
    } catch {
      return { points: null, pointsUnavailable: true, walkGeoJson };
    }
  }

  window.loadMuseumMapRoute = loadMuseumMapRoute;
  window.loadMuseumMapConfig = loadMuseumMapConfig;
})();
