(() => {
  const TIMEOUT_MS = 12000;
  const DEFAULT_COLOR = '#962e2a';
  const VIEW_STORAGE_KEY = 'gm_map_view_v1';
  const PIN_SHAPE = { type: 'Rectangle', coordinates: [[-24, -58], [24, 0]] };
  const DOT_SHAPE = { type: 'Rectangle', coordinates: [[-22, -22], [22, 22]] };

  function isCoordinate(coord) {
    return Array.isArray(coord) && coord.length === 2
      && Number.isFinite(coord[0]) && Number.isFinite(coord[1])
      && Math.abs(coord[0]) <= 90 && Math.abs(coord[1]) <= 180;
  }

  function loadSdk(key) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const url = new URL('https://api-maps.yandex.ru/2.1/');
      url.searchParams.set('lang', 'ru_RU');
      url.searchParams.set('apikey', key);
      script.src = url.href;
      script.async = true;
      script.dataset.yandexApi = 'true';

      let settled = false;
      const timeout = setTimeout(fail, TIMEOUT_MS);
      function finish(api) {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        script.onload = null;
        script.onerror = null;
        if (api) {
          resolve(api);
        } else {
          script.remove();
          reject(new Error('Yandex Maps API is unavailable'));
        }
      }

      function fail() {
        finish(null);
      }

      script.onerror = fail;
      script.onload = () => {
        const api = window.ymaps;
        if (!api?.ready) {
          fail();
          return;
        }
        try {
          api.ready(() => finish(api), fail);
        } catch {
          fail();
        }
      };
      document.head.appendChild(script);
    });
  }

  function readMapView() {
    try {
      return JSON.parse(localStorage.getItem(VIEW_STORAGE_KEY) || 'null');
    } catch {
      return null;
    }
  }

  function readWalkGeoJson(geoJson) {
    const features = geoJson.type === 'FeatureCollection' ? geoJson.features : [geoJson];
    if (!Array.isArray(features) || !features.length) throw new Error('Empty walking path');

    const paths = features.flatMap(feature => {
      const geometry = feature?.type === 'Feature' ? feature.geometry : feature;
      if (geometry?.type === 'LineString') return [geometry.coordinates];
      if (geometry?.type === 'MultiLineString' && Array.isArray(geometry.coordinates) && geometry.coordinates.length) {
        return geometry.coordinates;
      }
      throw new Error('Invalid walking path geometry');
    }).map(line => {
      if (!Array.isArray(line) || line.length < 2) throw new Error('Invalid walking path line');
      return line.map(position => {
        if (!Array.isArray(position) || position.length < 2 || position.length > 3 || !position.every(Number.isFinite)) {
          throw new Error('Invalid walking path position');
        }
        const coord = [position[1], position[0]];
        if (!isCoordinate(coord)) throw new Error('Invalid walking path position');
        return coord;
      });
    });

    const usesOpenStreetMap = [geoJson, ...features].some(feature =>
      typeof feature?.properties?.attribution === 'string' && /\bOpenStreetMap\b/i.test(feature.properties.attribution));
    return { paths, usesOpenStreetMap };
  }

  function createYandexRouteMap({ container, context, sheet, feedback, dataCredit, onPointSelect, onRoutePoints, loadRouteData }) {
    let api;
    let map;
    let userMark;
    let activePointId;
    let route;
    let renderedRoute;
    let routeLayer;
    let routeRequest;
    let pointStatuses = new Map();
    const markers = [];
    let visible = false;
    let mapLoading = false;
    let mapFailed = false;
    let focusPending = false;
    let layoutFrame = null;
    let viewChange = 0;
    let saveViewTimer;

    function showFeedback(message, onRetry) {
      feedback.textContent = message;
      feedback.hidden = !message;
      if (!onRetry) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'map-retry';
      button.textContent = 'Повторить';
      button.addEventListener('click', onRetry, { once: true });
      feedback.append(button);
    }

    function updateViewport() {
      map.container.fitToViewport();
      const viewport = container.getBoundingClientRect();
      const top = Math.max(0, context.getBoundingClientRect().bottom - viewport.top);
      const sheetTop = !sheet.classList.contains('closed') && sheet.offsetParent
        ? sheet.offsetParent.getBoundingClientRect().top + sheet.offsetTop
        : sheet.getBoundingClientRect().top;
      const bottom = Math.max(0, viewport.bottom - sheetTop);
      const available = Math.max(0, viewport.height - 48);
      const scale = top + bottom > available ? available / (top + bottom) : 1;
      map.margin.setDefaultMargin([Math.round(top * scale), 0, Math.round(bottom * scale), 0]);
    }

    function fitRoute(bounds) {
      if (!visible || !bounds) return;
      updateViewport();
      if (bounds[0][0] === bounds[1][0] && bounds[0][1] === bounds[1][1]) {
        map.setCenter(bounds[0], 15, { useMapMargin: true });
        return;
      }
      map.setBounds(bounds, { useMapMargin: true, zoomMargin: [24, 30, 16, 30] });
    }

    function saveMapView() {
      if (!map) return;
      try {
        localStorage.setItem(VIEW_STORAGE_KEY, JSON.stringify({
          center: map.getCenter(),
          zoom: map.getZoom(),
          updatedAt: Date.now(),
        }));
      } catch {}
    }

    function retryMap() {
      mapFailed = false;
      scheduleLayout();
    }

    async function initMap() {
      if (mapLoading || mapFailed || container.clientWidth < 20 || container.clientHeight < 20) return;
      if (location.protocol === 'file:') {
        mapFailed = true;
        showFeedback('Откройте приложение через локальный сервер, чтобы увидеть карту.');
        return;
      }
      const key = document.querySelector('meta[name="yandex-maps-api-key"]')?.content?.trim()
        || String(window.YANDEX_MAPS_API_KEY || '').trim();
      if (!api && !key) {
        mapFailed = true;
        showFeedback('Ключ Яндекс Карт не настроен. Адреса есть в списке точек.', retryMap);
        return;
      }
      mapLoading = true;
      showFeedback('Загрузка карты…');
      try {
        api ||= await loadSdk(key);
        if (!visible || container.clientWidth < 20 || container.clientHeight < 20) return;
        const saved = readMapView();
        map = new api.Map(container, {
          center: isCoordinate(saved?.center) ? saved.center : [59.931, 30.3405],
          zoom: Number.isFinite(saved?.zoom) ? saved.zoom : 14,
          controls: ['zoomControl'],
        }, { suppressMapOpenBlock: true, yandexMapDisablePoiInteractivity: true });
        map.controls.get('zoomControl')?.options.set({ size: 'small', position: { left: 12, top: 112 } });
        map.events.add('boundschange', () => {
          clearTimeout(saveViewTimer);
          saveViewTimer = setTimeout(saveMapView, 400);
        });
        showFeedback('');
        scheduleLayout();
      } catch {
        map?.destroy();
        map = null;
        mapFailed = true;
        showFeedback('Карта недоступна. Адреса есть в списке точек.', retryMap);
      } finally {
        mapLoading = false;
      }
    }

    function updateMarkers() {
      for (const pin of markers) {
        const id = pin.point.id;
        const active = id === activePointId;
        const state = pointStatuses.get(id);
        const status = state === 'passed' || state === 'viewed' ? state : 'unvisited';
        if (pin.active === active && pin.status === status) continue;
        pin.active = active;
        pin.status = status;
        const number = String(pin.index + 1).padStart(2, '0');
        const layout = api.templateLayoutFactory.createClass(
          `<div class="route-pin-layout ${renderedRoute.colorClass} ${status} ${active ? 'active' : ''}" style="--route-color:${renderedRoute.color};opacity:1;filter:none"><span class="pulse-ring ring-a"></span><span class="pulse-ring ring-b"></span><div class="pin-badge" style="background:${renderedRoute.color};color:${renderedRoute.color};opacity:1;filter:none"><span class="num">${number}</span></div></div>`,
        );
        pin.marker.options.set('iconLayout', layout);
        pin.marker.options.set('iconShape', active ? PIN_SHAPE : DOT_SHAPE);
        pin.marker.options.set('zIndex', active ? 140 : 110);
      }
    }

    function removeRouteLayer() {
      routeRequest?.abort();
      routeRequest = null;
      if (routeLayer) {
        map.geoObjects.remove(routeLayer);
        routeLayer = null;
      }
      if (dataCredit) dataCredit.hidden = true;
    }

    async function requestWalkingRoute() {
      if (!visible || !map || !route || renderedRoute !== route) return;
      removeRouteLayer();
      const request = new AbortController();
      routeRequest = request;
      const startView = viewChange;
      const fitOnArrival = !focusPending;
      const timeout = setTimeout(() => request.abort(), TIMEOUT_MS);
      showFeedback('Загружаем маршрут…');

      try {
        const data = await loadRouteData(route, request.signal);
        if (routeRequest !== request || !visible) return;
        if (request.signal.aborted) throw new Error('Walking path request timed out');

        let pointBounds;
        if (data.points) {
          const nextRoute = onRoutePoints(route.id, data.points);
          if (nextRoute) {
            const updated = mapRoute(nextRoute);
            if (updated.key !== route.key) {
              route = updated;
              pointBounds = renderMarkers();
            }
          }
        }

        const canFit = fitOnArrival && startView === viewChange;
        if (data.walkGeoJson == null) {
          if (canFit && pointBounds) fitRoute(pointBounds);
          showFeedback(data.pathUnavailable ? 'Пешеходная линия недоступна.' : 'Пешеходная линия ещё не опубликована.', requestWalkingRoute);
          return;
        }

        const { paths, usesOpenStreetMap } = readWalkGeoJson(data.walkGeoJson);
        const layer = new api.GeoObjectCollection();
        for (const path of paths) {
          layer.add(new api.Polyline(path, {}, {
            strokeColor: route.color,
            strokeWidth: 3,
            strokeStyle: 'shortdash',
            openBalloonOnClick: false,
          }));
        }
        routeLayer = layer;
        map.geoObjects.add(layer);
        if (dataCredit) dataCredit.hidden = !usesOpenStreetMap;
        const pointMessage = data.pointsUnavailable ? 'Точки из API недоступны.' : 'Точки ещё не опубликованы.';
        showFeedback(data.points ? '' : pointMessage, data.points ? undefined : requestWalkingRoute);
        if (canFit) fitRoute(layer.getBounds());
      } catch {
        if (routeRequest !== request) return;
        removeRouteLayer();
        showFeedback('Пешеходный маршрут недоступен.', requestWalkingRoute);
      } finally {
        clearTimeout(timeout);
        if (routeRequest === request) routeRequest = null;
      }
    }

    function renderMarkers() {
      for (const pin of markers) map.geoObjects.remove(pin.marker);
      markers.length = 0;
      renderedRoute = route;
      const bounds = [[Infinity, Infinity], [-Infinity, -Infinity]];
      for (const [index, point] of route.points.entries()) {
        if (!point.coord) continue;
        const label = document.createElement('span');
        label.textContent = [point.name, point.address].filter(Boolean).join(' — ');
        const marker = new api.Placemark(point.coord, { hintContent: label.innerHTML });
        marker.events.add('click', () => onPointSelect(point.id));
        markers.push({ marker, point, index });
        map.geoObjects.add(marker);
        bounds[0][0] = Math.min(bounds[0][0], point.coord[0]);
        bounds[0][1] = Math.min(bounds[0][1], point.coord[1]);
        bounds[1][0] = Math.max(bounds[1][0], point.coord[0]);
        bounds[1][1] = Math.max(bounds[1][1], point.coord[1]);
      }
      updateMarkers();
      return markers.length ? bounds : null;
    }

    function renderRoute() {
      const bounds = renderMarkers();
      void requestWalkingRoute();
      if (bounds && !focusPending) fitRoute(bounds);
    }

    function scheduleLayout() {
      if (!visible || layoutFrame !== null) return;
      layoutFrame = requestAnimationFrame(() => {
        layoutFrame = null;
        if (!visible) return;
        if (!map) {
          void initMap();
          return;
        }
        updateViewport();
        if (route !== renderedRoute) renderRoute();
        if (!focusPending) return;
        focusPending = false;
        const pin = markers.find(item => item.point.id === activePointId);
        if (pin) map.setCenter(pin.point.coord, undefined, { useMapMargin: true, duration: 180 });
      });
    }

    function mapRoute(nextRoute) {
      const points = nextRoute.points.map(point => ({
        id: point.id,
        coord: isCoordinate(point.coord) ? [...point.coord] : null,
        name: point.name,
        address: point.address,
      }));
      const color = /^#[\da-f]{6}$/i.test(nextRoute.color) ? nextRoute.color : DEFAULT_COLOR;
      const colorClass = /^c[1-4]$/.test(nextRoute.colorClass) ? nextRoute.colorClass : '';
      const { id, name } = nextRoute;
      const key = JSON.stringify([id, name, color, colorClass, points]);
      return { key, id, name, color, colorClass, points };
    }

    function setRoute(nextRoute) {
      const next = mapRoute(nextRoute);
      if (next.key === route?.key) return;
      route = next;
      removeRouteLayer();
      scheduleLayout();
    }

    function show(nextRoute) {
      const reopening = !visible;
      visible = true;
      mapFailed = false;
      setRoute(nextRoute);
      if (reopening && map && route === renderedRoute) void requestWalkingRoute();
      scheduleLayout();
    }

    function hide() {
      visible = false;
      focusPending = false;
      if (routeRequest) {
        removeRouteLayer();
        renderedRoute = null;
      }
    }

    function setSelection(id, statuses) {
      activePointId = id;
      pointStatuses = statuses;
      updateMarkers();
    }

    function focusSelectedPoint() {
      if (!visible) return;
      viewChange += 1;
      focusPending = true;
      scheduleLayout();
    }

    function showUserPosition(coord) {
      if (!map || !isCoordinate(coord)) return;
      if (userMark) map.geoObjects.remove(userMark);
      userMark = new api.Placemark(coord, { hintContent: 'Вы здесь' }, {
        iconLayout: api.templateLayoutFactory.createClass('<div class="route-pin-layout user-layout active"><div class="pin-badge"><span class="num">◎</span></div></div>'),
        iconShape: PIN_SHAPE,
        zIndex: 140,
      });
      map.geoObjects.add(userMark);
      if (!visible) return;
      viewChange += 1;
      focusPending = false;
      updateViewport();
      map.setCenter(coord, 15, { useMapMargin: true, duration: 300 });
    }

    const observer = new ResizeObserver(scheduleLayout);
    for (const element of [container, context, sheet]) observer.observe(element);
    sheet.addEventListener('transitionend', (event) => {
      if (event.target === sheet && event.propertyName === 'transform') scheduleLayout();
    });
    const onUserMove = () => { viewChange += 1; };
    container.addEventListener('pointerdown', onUserMove, { passive: true });
    container.addEventListener('wheel', onUserMove, { passive: true });
    window.addEventListener('pagehide', saveMapView);
    return { show, hide, setRoute, setSelection, focusSelectedPoint, showUserPosition, isReady: () => Boolean(map) };
  }

  window.createYandexRouteMap = createYandexRouteMap;
})();
