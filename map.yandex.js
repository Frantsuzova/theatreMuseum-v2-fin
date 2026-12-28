(() => {
  const TIMEOUT_MS = 12000;
  const DEFAULT_COLOR = '#962e2a';
  const VIEW_STORAGE_KEY = new URLSearchParams(location.search).get('mapPilot') === '1' ? 'gm_map_view_pilot_v1' : 'gm_map_view_v1';
  const PIN_SHAPE = { type: 'Rectangle', coordinates: [[-24, -58], [24, 0]] };
  const DOT_SHAPE = { type: 'Rectangle', coordinates: [[-22, -22], [22, 22]] };
  const LOCATION_OPTIONS = {
    interactivityModel: 'default#silent', interactiveZIndex: false,
    openHintOnHover: false, openBalloonOnClick: false,
  };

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
      // Imported constructor markers are metadata, not walking geometry.
      if (geometry?.type === 'Point' || geometry?.type === 'MultiPoint') return [];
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

    if (!paths.length) throw new Error('No walking path lines');
    const usesOpenStreetMap = [geoJson, ...features].some(feature =>
      typeof feature?.properties?.attribution === 'string' && /\bOpenStreetMap\b/i.test(feature.properties.attribution));
    return { paths, usesOpenStreetMap };
  }

  function createYandexRouteMap({ container, context, sheet, feedback, dataCredit, onPointSelect, onRoutePoints, loadRouteData, loadMapConfig, onObjectFocus, onReady }) {
    let api;
    let map;
    let userMark, accuracyCircle;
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
    let objectMarker, objectLink, objectKey = '', focusObjectPending = false;
    let pointerType = '';
    const area = container.parentElement || container;
    const hint = document.createElement('div');
    hint.className = 'map-stop-hover';
    hint.hidden = true;
    hint.setAttribute('role','tooltip');
    const hintTitle = document.createElement('strong');
    const hintAddress = document.createElement('span');
    const hintState = document.createElement('small');
    hint.append(hintTitle, hintAddress, hintState);
    area.append(hint);
    const objectButton = document.createElement('button');
    objectButton.type = 'button';
    objectButton.className = 'map-object-button';
    objectButton.hidden = true;
    context.querySelector('#contextAddress')?.after(objectButton);
    objectButton.addEventListener('click', focusObject);

    function stopCoord(point) { return point.walkCoord || point.coord; }

    function distance(a,b) {
      const rad = n => n * Math.PI / 180;
      const h = Math.sin(rad(b[0]-a[0])/2)**2 + Math.cos(rad(a[0]))*Math.cos(rad(b[0]))*Math.sin(rad(b[1]-a[1])/2)**2;
      return 2*6371000*Math.asin(Math.sqrt(Math.min(1,h)));
    }

    function objectDistance(point) {
      if (!point?.walkCoord || !point.coord) return null;
      const meters = distance(point.walkCoord, point.coord);
      return meters > 10 && meters < 500 ? Math.round(meters) : null;
    }

    function selectedPin() { return markers.find(item => item.point.id === activePointId); }
    function hideHint() { hint.hidden = true; }
    function showHint(pin,event) {
      if (!visible || (pointerType && pointerType !== 'mouse') ||
          (!pointerType && !window.matchMedia?.('(hover: hover) and (pointer: fine)').matches)) return;
      const cp = event.get('clientPixels');
      if (!Array.isArray(cp) || !cp.every(Number.isFinite)) return;
      hintTitle.textContent = pin.point.name;
      hintAddress.textContent = String(pin.point.address || '').replace(/,\s*Санкт-Петербург\s*$/i,'');
      hintState.hidden = pointStatuses.get(pin.point.id) !== 'passed';
      hintState.textContent = '✓ Пройдено';
      hint.hidden = false;
      const box = area.getBoundingClientRect(), w = hint.offsetWidth, h = hint.offsetHeight;
      const px = cp[0]-box.left, py = cp[1]-box.top;
      hint.style.left = Math.max(8,Math.min(px+14+w>box.width-10?px-w-14:px+14,box.width-w-8))+'px';
      hint.style.top = Math.max(8,Math.min(py+18+h>box.height-10?py-h-14:py+18,box.height-h-8))+'px';
    }

    function clearObject() {
      if (map && objectMarker) map.geoObjects.remove(objectMarker);
      if (map && objectLink) map.geoObjects.remove(objectLink);
      objectMarker = objectLink = null;
      objectKey = '';
      objectButton.hidden = true;
    }

    function updateObject() {
      const p = selectedPin()?.point, meters = objectDistance(p);
      if (!visible || !map || meters === null) { clearObject(); return; }
      const key = JSON.stringify([p.id,p.walkCoord,p.coord]);
      if (key === objectKey) return;
      clearObject();
      objectKey = key;
      objectButton.textContent = 'Здание · '+meters+' м по прямой ↗';
      objectButton.setAttribute('aria-label','Показать здание, '+meters+' метров от остановки по прямой');
      objectButton.hidden = false;
      objectLink = new api.Polyline([p.walkCoord,p.coord],{},{
        strokeColor:'#75644e',strokeWidth:2,strokeOpacity:.92,strokeStyle:'solid',
        zIndex:100,interactiveZIndex:false,openHintOnHover:false,openBalloonOnClick:false
      });
      map.geoObjects.add(objectLink);
      objectMarker = new api.Placemark(p.coord,{},{
        iconLayout:api.templateLayoutFactory.createClass('<span class="map-object-emblem" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9 12 4l9 5M5 10h14M6 11v7m4-7v7m4-7v7m4-7v7M4 19h16"/></svg></span>'),
        iconShape:{type:'Circle',coordinates:[0,0],radius:12},zIndex:145,interactiveZIndex:false,openHintOnHover:false,openBalloonOnClick:false
      });
      objectMarker.events.add('click',focusObject);
      map.geoObjects.add(objectMarker);
    }

    function focusObject() {
      if (!visible || !map || objectDistance(selectedPin()?.point) === null) return;
      hideHint();
      onObjectFocus?.();
      viewChange += 1;
      focusPending = false;
      focusObjectPending = true;
      scheduleLayout();
    }

    async function readMapKey() {
      const fallback = document.querySelector('meta[name="yandex-maps-api-key"]')?.content?.trim()
        || String(window.YANDEX_MAPS_API_KEY || '').trim();
      if (!loadMapConfig) return fallback || null;
      const controller = new AbortController();
      const timeout = setTimeout(()=>controller.abort(), TIMEOUT_MS);
      try {
        return await loadMapConfig(controller.signal);
      } catch {
        // Old Pages deployment key remains a compatibility fallback on transport failure.
        if (fallback) return fallback;
        throw new Error('Cloud map configuration unavailable');
      } finally { clearTimeout(timeout); }
    }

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
      mapLoading = true;
      showFeedback('Загрузка карты…');
      try {
        if (!api) {
          const key = await readMapKey();
          if (!key) {
            mapFailed = true;
            showFeedback('Карта не подключена. Адреса есть в списке точек.',retryMap);
            return;
          }
          api = await loadSdk(key);
        }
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
        onReady?.();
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
          `<div class="route-pin-layout ${renderedRoute.colorClass} ${status} ${active ? 'active' : ''}" style="--route-color:${renderedRoute.color};opacity:1;filter:none"><span class="pulse-ring ring-a"></span><span class="pulse-ring ring-b"></span><div class="pin-badge" style="background:${renderedRoute.color};color:${renderedRoute.color};opacity:1;filter:none"><span class="num">${number}</span></div>${status === 'passed' ? '<span class="route-complete-check" aria-hidden="true">✓</span>' : ''}</div>`,
        );
        pin.marker.options.set('iconLayout', layout);
        pin.marker.options.set('iconShape', active ? PIN_SHAPE : DOT_SHAPE);
        pin.marker.options.set('zIndex', active ? 140 : 110);
      }
      updateObject();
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
          showFeedback('Пешеходная линия ещё не опубликована.', requestWalkingRoute);
          return;
        }

        const { paths, usesOpenStreetMap } = readWalkGeoJson(data.walkGeoJson);
        const layer = new api.GeoObjectCollection();
        for (const path of paths) layer.add(new api.Polyline(path, {}, {
          strokeColor:'#f8eddd',strokeWidth:8,strokeOpacity:.80,openHintOnHover:false,openBalloonOnClick:false
        }));
        for (const path of paths) layer.add(new api.Polyline(path, {}, {
          strokeColor:route.color,strokeWidth:4,strokeOpacity:.88,strokeStyle:'shortdash',openHintOnHover:false,openBalloonOnClick:false
        }));
        routeLayer = layer;
        map.geoObjects.add(layer);
        if (dataCredit) dataCredit.hidden = !usesOpenStreetMap;
        const pointMessage = data.pointsUnavailable ? 'Точки из API недоступны.' : 'Точки ещё не опубликованы.';
        showFeedback(data.pilot ? 'Тестовый маршрут' : data.points ? '' : pointMessage, data.points ? undefined : requestWalkingRoute);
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
      clearObject();
      hideHint();
      for (const pin of markers) map.geoObjects.remove(pin.marker);
      markers.length = 0;
      renderedRoute = route;
      const bounds = [[Infinity, Infinity], [-Infinity, -Infinity]];
      for (const [index, point] of route.points.entries()) {
        if (!point.coord) continue;
        const coord = stopCoord(point);
        const marker = new api.Placemark(coord, {}, {openHintOnHover:false,openBalloonOnClick:false});
        const pin = { marker, point, index };
        marker.events.add('click', () => { hideHint(); onPointSelect(point.id); });
        marker.events.add('mouseenter', event => showHint(pin,event));
        marker.events.add('mouseleave', hideHint);
        markers.push(pin);
        map.geoObjects.add(marker);
        bounds[0][0] = Math.min(bounds[0][0], coord[0]);
        bounds[0][1] = Math.min(bounds[0][1], coord[1]);
        bounds[1][0] = Math.max(bounds[1][0], coord[0]);
        bounds[1][1] = Math.max(bounds[1][1], coord[1]);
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
        if (focusObjectPending) {
          focusObjectPending = false;
          const point = selectedPin()?.point;
          if (objectDistance(point) !== null) {
            const a = point.walkCoord, b = point.coord;
            fitRoute([[Math.min(a[0],b[0]),Math.min(a[1],b[1])],[Math.max(a[0],b[0]),Math.max(a[1],b[1])]]);
          }
          return;
        }
        if (!focusPending) return;
        focusPending = false;
        const pin = selectedPin();
        if (pin) map.setCenter(stopCoord(pin.point), undefined, { useMapMargin: true, duration: 180 });
      });
    }

    function mapRoute(nextRoute) {
      const points = nextRoute.points.map(point => ({
        id: point.id,
        coord: isCoordinate(point.coord) ? [...point.coord] : null,
        walkCoord: isCoordinate(point.walkCoord) ? [...point.walkCoord] : null,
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
      focusObjectPending = false;
      clearObject();
      hideHint();
      removeRouteLayer();
      scheduleLayout();
    }

    function show(nextRoute) {
      const reopening = !visible;
      visible = true;
      mapFailed = false;
      setRoute(nextRoute);
      if (reopening && map && route === renderedRoute) { updateObject(); void requestWalkingRoute(); }
      scheduleLayout();
    }

    function hide() {
      visible = false;
      focusPending = false;
      focusObjectPending = false;
      hideHint();
      clearUserPosition();
      clearObject();
      if (routeRequest) {
        removeRouteLayer();
        renderedRoute = null;
      }
    }

    function setSelection(id, statuses) {
      if (activePointId !== id) { hideHint(); focusObjectPending = false; }
      activePointId = id;
      pointStatuses = statuses;
      updateMarkers();
    }

    function focusSelectedPoint() {
      if (!visible) return;
      viewChange += 1;
      focusObjectPending = false;
      focusPending = true;
      scheduleLayout();
    }

    function showUserPosition(coord, radius) {
      if (!visible || !map || !isCoordinate(coord)) return;
      if (userMark) {
        userMark.geometry.setCoordinates(coord);
      } else {
        userMark = new api.Placemark(coord, {}, {
          ...LOCATION_OPTIONS, zIndex: 150,
          iconLayout: api.templateLayoutFactory.createClass('<span class="map-user-position" aria-hidden="true"></span>'),
        });
        map.geoObjects.add(userMark);
      }

      container.classList.toggle('approximate-location', radius > 0);
      if (radius > 0) {
        if (!accuracyCircle) {
          accuracyCircle = new api.Circle([coord, radius], {}, {
            ...LOCATION_OPTIONS, zIndex: 1,
            fillColor: '#352c2917', strokeColor: '#352c2966', strokeWidth: 1,
          });
          map.geoObjects.add(accuracyCircle);
        } else {
          accuracyCircle.geometry.setCoordinates(coord);
          accuracyCircle.geometry.setRadius(radius);
        }
      } else if (accuracyCircle) {
        map.geoObjects.remove(accuracyCircle);
        accuracyCircle = null;
      }
    }

    function clearUserPosition() {
      if (userMark) map.geoObjects.remove(userMark);
      if (accuracyCircle) map.geoObjects.remove(accuracyCircle);
      userMark = accuracyCircle = null;
      container.classList.remove('approximate-location');
    }

    function focusUserPosition() {
      if (!visible || !userMark) return;
      viewChange += 1;
      focusPending = false;
      focusObjectPending = false;
      updateViewport();
      map.setCenter(userMark.geometry.getCoordinates(), 15, { useMapMargin: true, duration: 300 });
    }

    const observer = new ResizeObserver(scheduleLayout);
    for (const element of [container, context, sheet]) observer.observe(element);
    sheet.addEventListener('transitionend', (event) => {
      if (event.target === sheet && event.propertyName === 'transform') scheduleLayout();
    });
    const notePointer = event => {
      pointerType = event.pointerType || '';
      if (pointerType && pointerType !== 'mouse') hideHint();
    };
    container.addEventListener('pointermove',notePointer,{passive:true,capture:true});
    container.addEventListener('pointerdown',notePointer,{passive:true,capture:true});
    container.addEventListener('pointerleave',hideHint);
    container.addEventListener('pointercancel',hideHint);
    const onUserMove = () => { viewChange += 1; hideHint(); };
    container.addEventListener('pointerdown', onUserMove, { passive: true });
    container.addEventListener('wheel', onUserMove, { passive: true });
    window.addEventListener('pagehide', saveMapView);
    return { show, hide, setRoute, setSelection, focusSelectedPoint, showUserPosition, clearUserPosition, focusUserPosition };
  }

  window.createYandexRouteMap = createYandexRouteMap;
})();
