const walkLocation = (() => {
  const panel = document.getElementById('walkDemo');
  const controls = panel.querySelector('nav');
  const play = document.getElementById('demoPlay');
  const turn = document.getElementById('demoTurn');
  const mode = document.getElementById('demoMode');
  const progress = document.getElementById('demoProgress');
  const count = document.getElementById('demoCount');
  const sourceKey = 'gm_location_source';
  const resumeKey = 'gm_switch_route';
  const demo = sessionStorage.getItem(sourceKey) !== 'gps';
  const resumeId = sessionStorage.getItem(resumeKey);
  sessionStorage.removeItem(resumeKey);
  let current, length, offset, storage, listener;
  let running = false, direction = 1;

  function reopen() {
    sessionStorage.setItem(resumeKey, current.id);
    location.reload();
  }

  for (const [id, source] of [['useDemo', 'demo'], ['useGps', 'gps']]) {
    const button = document.getElementById(id);
    const selected = demo === (source === 'demo');
    button.setAttribute('aria-pressed', String(selected));
    button.onclick = () => {
      if (selected) return;
      sessionStorage.setItem(sourceKey, source);
      reopen();
    };
  }

  function updateButtons() {
    play.textContent = running ? 'Пауза' : 'Старт';
    turn.textContent = direction === 1 ? 'Назад' : 'Вперёд';
  }

  function update(routeData, stops) {
    if (current !== routeData) {
      current = routeData;
      length = current.walkGeometry?.parts.reduce((sum, part) => sum + part.length, 0) || 0;
      controls.hidden = !demo || !length;
      progress.hidden = !length;
      if (demo && length) {
        storage = 'gm_demo_offset:' + current.id + ':' + current.walkGeometry.version;
        offset = Math.min(Number(localStorage.getItem(storage)) || 0, length);
        running = false;
        direction = 1;
        mode.value = 'walk';
        updateButtons();
      }
    }
    const meters = current.progress?.meters || 0;
    count.textContent = length ? Math.round(meters) + ' / ' + Math.round(length) + ' м · ' + stops + ' точек' : 'Нет линии маршрута';
    if (length) progress.value = meters / length;
  }

  function send() {
    if (!listener || !length) return;
    let distance = offset;
    for (const part of current.walkGeometry.parts) {
      if (distance > part.length && part !== current.walkGeometry.parts.at(-1)) {
        distance -= part.length;
        continue;
      }
      const segment = part.segments.find(s => s.start + s.meters >= distance) || part.segments.at(-1);
      const t = (distance - segment.start) / segment.meters;
      const [latitude, lon] = segment.a.map((v, i) => v + (segment.b[i] - v) * t);
      const longitude = lon + (mode.value === 'away' ? .0012 : 0);
      listener({ timestamp: Date.now(), coords: { latitude, longitude, accuracy: mode.value === 'weak' ? 85 : 5 } });
      break;
    }
  }

  const simulation = {
    watchPosition(callback) {
      listener = callback;
      queueMicrotask(send);
      const stride = length / Math.max(1, Math.round(length / 7));
      return setInterval(() => {
        if (running && !document.getElementById('geoAction').disabled) {
          offset = Math.max(0, Math.min(length, offset + direction * stride));
          if (offset < .01) offset = 0;
          if (length - offset < .01) offset = length;
          localStorage.setItem(storage, String(offset));
          if (offset === 0 || offset === length) {
            running = false;
            updateButtons();
          }
        }
        send();
      }, 240);
    },
    clearWatch(id) {
      clearInterval(id);
      listener = null;
    }
  };

  play.onclick = () => {
    if (!running && offset === (direction === 1 ? length : 0)) direction *= -1;
    running = !running;
    updateButtons();
  };
  turn.onclick = () => { direction *= -1; updateButtons(); };
  mode.onchange = send;
  document.getElementById('demoReset').onclick = () => {
    if (!demo) return;
    running = false;
    localStorage.removeItem(storage);
    delete savedWalks[current.id];
    for (const point of current.points) passed.delete(pointKey(current.id, point.id));
    selectedPoints[current.id] = current.points[0].id;
    saveState();
    reopen();
  };

  return { demo, resumeId, update, storagePrefix: demo ? 'demo-' : '', provider: demo ? simulation : navigator.geolocation };
})();
