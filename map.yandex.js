(() => {
  const TIMEOUT_MS = 12000;
  const FOLLOW_ENTER_M = 100;
  const FOLLOW_EXIT_M = 150;
  const DEFAULT_COLOR = '#962e2a';
  const VIEW_STORAGE_KEY = (document.documentElement.dataset.storagePrefix || '') + 'gm_map_view_v1';
  const PIN_SHAPE = { type: 'Rectangle', coordinates: [[-24, -58], [24, 0]] };
  const DOT_SHAPE = { type: 'Rectangle', coordinates: [[-22, -22], [22, 22]] };
  const WALKED_STROKES = [
    { strokeColor: '#fff7e7', strokeWidth: 9, zIndex: 4 },
    { strokeColor: '#346550', strokeWidth: 6, zIndex: 5 },
    { strokeColor: '#90bd94', strokeWidth: 3, zIndex: 6 },
  ];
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

  function createYandexRouteMap({ container, context, sheet, feedback, dataCredit, onPointSelect, onRetryRoute, loadMapConfig, onObjectFocus, onReady }) {
    let api;
    let map;
    let userMark, accuracyCircle;
    let activePointId;
    let route;
    let renderedRoute;
    let routeLayer;
    const walkedLines = [];
    let routeRequest;
    let currentStopId;
    let pointStatuses = new Map();
    const markers = [];
    let visible = false;
    let mapLoading = false;
    let mapFailed = false;
    let focusPending = false;
    let layoutFrame = null;
    let viewChange = 0;
    let camera = 'overview';
    let routeBounds;
    let overviewPending = false;
    let userCentered = false;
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
      objectMarker = new api.Placemark(p.coord,{},{
        iconLayout:api.templateLayoutFactory.createClass('<span class="map-object-emblem" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9 12 4l9 5M5 10h14M6 11v7m4-7v7m4-7v7m4-7v7M4 19h16"/></svg></span>'),
        iconShape:{type:'Circle',coordinates:[0,0],radius:12},zIndex:145,interactiveZIndex:false,openHintOnHover:false,openBalloonOnClick:false
      });
      objectMarker.events.add('click',focusObject);
      map.geoObjects.add(objectMarker);
    }

    function focusObject() {
      const point = selectedPin()?.point;
      if (!visible || !map || objectDistance(point) === null) return;
      if (!objectLink) {
        objectLink = new api.Polyline([point.walkCoord, point.coord], {}, {
          strokeColor: '#75644e', strokeWidth: 2, strokeOpacity: .72, strokeStyle: 'dot',
          zIndex: 100, interactiveZIndex: false, openHintOnHover: false, openBalloonOnClick: false
        });
        map.geoObjects.add(objectLink);
      }
      hideHint();
      onObjectFocus?.();
      takeCameraControl();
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
      const upper = Math.round(top * scale), lower = Math.round(bottom * scale);
      map.margin.setDefaultMargin([upper, 0, lower, 0]);
      return { width: viewport.width, height: viewport.height - upper - lower, offset: (upper - lower) / 2 };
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
      if (!map || userCentered) return;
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
      if (!renderedRoute) return;
      const color = /^#[\da-f]{6}$/i.test(renderedRoute.color) ? renderedRoute.color : DEFAULT_COLOR;
      const colorClass = /^c[1-4]$/.test(renderedRoute.colorClass) ? renderedRoute.colorClass : '';
      for (const pin of markers) {
        const id = pin.point.id;
        const active = id === activePointId;
        const state = pointStatuses.get(id);
        const here = id === currentStopId;
        const status = state === 'passed' || state === 'viewed' ? state : 'unvisited';
        if (pin.active === active && pin.status === status && pin.here === here) continue;
        pin.here = here;
        pin.active = active;
        pin.status = status;
        const number = String(pin.index + 1).padStart(2, '0');
        const layout = api.templateLayoutFactory.createClass(
          `<div class="route-pin-layout ${colorClass} ${status} ${here ? 'at-stop' : ''} ${active ? 'active' : ''}" style="--route-color:${color};opacity:1;filter:none"><span class="pulse-ring ring-a"></span><span class="pulse-ring ring-b"></span><div class="pin-badge" style="background:${color};color:${color};opacity:1;filter:none"><span class="num">${number}</span></div>${status === 'passed' ? '<span class="route-complete-check" aria-hidden="true">✓</span>' : ''}</div>`,
        );
        pin.marker.options.set('iconLayout', layout);
        pin.marker.options.set('iconShape', active ? PIN_SHAPE : DOT_SHAPE);
        pin.marker.options.set('zIndex', here ? 145 : active ? 140 : 110);
      }
      updateObject();
    }

    function removeRouteLayer() {
      walkedLines.length = 0;
      routeRequest?.abort();
      routeRequest = null;
      if (routeLayer) {
        map.geoObjects.remove(routeLayer);
        routeLayer = null;
      }
      if (dataCredit) dataCredit.hidden = true;
    }

    async function retryWalkingRoute() {
      if (!visible || !map || !route || renderedRoute !== route || routeRequest) return;
      const request = new AbortController();
      routeRequest = request;
      const startView = viewChange;
      const fitOnArrival = !focusPending;
      const timeout = setTimeout(() => request.abort(), TIMEOUT_MS);
      showFeedback('Загружаем маршрут…');

      try {
        const updated = await onRetryRoute(request.signal);
        if (routeRequest !== request || !visible) return;
        if (!updated || request.signal.aborted) throw new Error('Route unavailable');
        route = updated;
        renderRoute(fitOnArrival && startView === viewChange);
      } catch {
        if (routeRequest === request) showFeedback('Не удалось обновить маршрут.', retryWalkingRoute);
      } finally {
        clearTimeout(timeout);
        if (routeRequest === request) routeRequest = null;
      }
    }

    function updateWalkProgress() {
      if (!routeLayer || !route.progress) return;
      route.progress.ranges.forEach((ranges, part) => {
        const lines = walkedLines[part] ??= [];
        while (lines.length > ranges.length) lines.pop().strokes.forEach(line => routeLayer.remove(line));
        ranges.forEach((range, index) => {
          const existing = lines[index];
          if (existing?.range === range) return;
          const path = walkIntervalPath(route.walkGeometry.parts[part], range);
          if (existing) {
            existing.strokes.forEach(line => line.geometry.setCoordinates(path));
            existing.range = range;
          } else {
            const strokes = WALKED_STROKES.map(style => new api.Polyline(path, {}, {
              ...LOCATION_OPTIONS, ...style,
            }));
            strokes.forEach(line => routeLayer.add(line));
            lines.push({ range, strokes });
          }
        });
      });
    }

    function renderWalkingRoute() {
      if (!route.walkGeometry) {
        showFeedback(route.walkUnavailable ? 'Пешеходный маршрут недоступен.' : 'Пешеходная линия ещё не опубликована.', retryWalkingRoute);
        return null;
      }
      try {
        const { parts, usesOpenStreetMap } = route.walkGeometry;
        const layer = new api.GeoObjectCollection();
        for (const { path } of parts) layer.add(new api.Polyline(path, {}, {
          ...LOCATION_OPTIONS, zIndex: 0, strokeColor:'#f8eddd',strokeWidth:8,strokeOpacity:.80
        }));
        for (const { path } of parts) layer.add(new api.Polyline(path, {}, {
          ...LOCATION_OPTIONS, zIndex: 1, strokeColor:route.color,strokeWidth:4,strokeOpacity:.88,strokeStyle:'shortdash'
        }));
        routeLayer = layer;
        map.geoObjects.add(layer);
        updateWalkProgress();
        if (dataCredit) dataCredit.hidden = !usesOpenStreetMap;
        showFeedback('');
        return layer.getBounds();
      } catch {
        removeRouteLayer();
        showFeedback('Пешеходный маршрут недоступен.', retryWalkingRoute);
        return null;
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

    function renderRoute(fit = true) {
      const pointBounds = renderMarkers();
      const lineBounds = renderWalkingRoute();
      routeBounds = lineBounds || pointBounds;
      overviewPending = fit && camera === 'overview';
      scheduleLayout();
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
        const viewport = updateViewport();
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
        if (!focusPending) {
          updateCamera(viewport);
          return;
        }
        focusPending = false;
        const pin = selectedPin();
        if (pin) map.setCenter(stopCoord(pin.point), undefined, { useMapMargin: true, duration: 180 });
      });
    }

    function setRoute(nextRoute) {
      if (nextRoute === route) return;
      route = nextRoute;
      renderedRoute = null;
      focusObjectPending = false;
      clearObject();
      hideHint();
      removeRouteLayer();
      scheduleLayout();
    }

    function show(nextRoute) {
      const reopening = !visible;
      if (reopening || route !== nextRoute) {
        camera = 'overview';
        overviewPending = true;
      }
      visible = true;
      mapFailed = false;
      setRoute(nextRoute);
      if (reopening && map && route === renderedRoute) updateObject();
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

    function setSelection(id, statuses, hereId) {
      currentStopId = hereId;
      if (activePointId !== id) { hideHint(); focusObjectPending = false; }
      activePointId = id;
      pointStatuses = statuses;
      updateMarkers();
    }

    function focusSelectedPoint() {
      if (!visible) return;
      takeCameraControl();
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
      scheduleLayout();
    }

    function clearUserPosition() {
      if (userMark) map.geoObjects.remove(userMark);
      if (accuracyCircle) map.geoObjects.remove(accuracyCircle);
      userMark = accuracyCircle = null;
      container.classList.remove('approximate-location');
    }

    function takeCameraControl() {
      camera = 'manual';
      userCentered = false;
      overviewPending = false;
      viewChange += 1;
      hideHint();
    }

    function updateCamera(viewport) {
      if (camera === 'manual') return;
      if (userMark && !accuracyCircle) {
        const coord = userMark.geometry.getCoordinates();
        const meters = route.walkGeometry
          ? distanceToWalk(coord, route.walkGeometry)
          : Math.min(...route.points.map(point => distance(coord, stopCoord(point))));
        const following = camera === 'follow';
        if (meters <= (following ? FOLLOW_EXIT_M : FOLLOW_ENTER_M)) {
          camera = 'follow';
          overviewPending = false;
          if (following) {
            const pixel = map.options.get('projection').toGlobalPixels(coord, map.getZoom());
            const center = map.getGlobalPixelCenter();
            if (Math.abs(pixel[0] - center[0]) < viewport.width * .28 &&
                Math.abs(pixel[1] - center[1] - viewport.offset) < viewport.height * .28) return;
          }
          userCentered = true;
          map.setCenter(coord, following ? undefined : Math.max(16, map.getZoom()), { useMapMargin: true });
          return;
        }
        if (following) {
          camera = 'overview';
          overviewPending = true;
        }
      }
      if (overviewPending) {
        overviewPending = false;
        userCentered = false;
        fitRoute(routeBounds);
      }
    }

    function focusUserPosition() {
      if (!visible || !userMark) return;
      viewChange += 1;
      camera = 'overview';
      overviewPending = false;
      userCentered = true;
      focusPending = false;
      focusObjectPending = false;
      updateViewport();
      map.setCenter(userMark.geometry.getCoordinates(), Math.max(16, map.getZoom()), { useMapMargin: true });
      scheduleLayout();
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
    container.addEventListener('pointermove', event => {
      if (event.buttons && camera !== 'manual') takeCameraControl();
    }, { passive: true, capture: true });
    container.addEventListener('touchmove', takeCameraControl, { passive: true, capture: true });
    container.addEventListener('wheel', takeCameraControl, { passive: true });
    window.addEventListener('pagehide', saveMapView);
    return { show, hide, setRoute, setSelection, focusSelectedPoint, showUserPosition, clearUserPosition, focusUserPosition, updateWalkProgress };
  }

  window.createYandexRouteMap = createYandexRouteMap;
})();
