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

    return normalizeRoutes(routes);
  }

  async function normalizeRoutes(routes) {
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

  function paragraphs(value) {
    return text(value).split(/\n\s*\n/).map(x => x.trim()).filter(Boolean);
  }
  function readContext(point) {
    if (['contextBefore','contextAccent','contextAfter'].every(k => typeof point[k] === 'string')) {
      const before = paragraphs(point.contextBefore), accent = text(point.contextAccent), after = paragraphs(point.contextAfter);
      return {context: [...before, ...(accent ? [accent] : []), ...after], contextAccentIndex: accent ? before.length : -1};
    }
    const context = paragraphs(point.context);
    return {context, contextAccentIndex: context.length > 1 ? 1 : -1};
  }
  function imageUrl(media, urls) {
    const key = media?.key;
    if (typeof key !== 'string' || !Object.prototype.hasOwnProperty.call(urls, key)) return '';
    const value = urls[key];
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && url.hostname === 'storage.yandexcloud.net' &&
        !url.username && !url.password ? url.href : '';
    } catch { return ''; }
  }
  function readImages(photos, urls, name) {
    return (Array.isArray(photos) ? photos : []).flatMap(photo => {
      const src = imageUrl(photo, urls);
      if (!src) return [];
      const caption = text(photo.caption), credit = text(photo.credit);
      return [{src, alt: text(photo.alt) || caption || name, text: [caption,credit].filter(Boolean).join(' · ')}];
    });
  }
  function readCast(cast, urls) {
    return (Array.isArray(cast) ? cast : []).filter(c => text(c?.name)).map(c => ({
      name: text(c.name), text: text(c.text), voiceActor: text(c.voiceActor),
      shortName: text(c.shortName), lifeDates: text(c.lifeDates), ageAtEvents: text(c.ageAtEvents), caption: text(c.caption), avatar: imageUrl(c.avatarMedia, urls), photo: imageUrl(c.photoMedia, urls)
    }));
  }

  function audioRef(media, routeId, owner) {
    const key = media?.key;
    return /^[\w-]{1,100}$/.test(routeId) && /^[\w-]{1,100}$/.test(owner) &&
      typeof key === 'string' && key.startsWith('routes/' + routeId + '/audio/' + owner + '/') &&
      /^[0-9a-f-]{36}\.(mp3|m4a|ogg)$/i.test(key.split('/').at(-1)) && key.split('/').length === 5;
  }
  function readAudio(doc, urls, routeId, owner) {
    const media = doc?.audioMedia;
    if (!audioRef(media, routeId, owner)) return {audio:'',audioKey:'',audioTitle:''};
    const src = imageUrl(media, urls);
    const audio = src && new URL(src).pathname.endsWith('/' + media.key) ? src : '';
    return {audio,audioKey:media.key,audioTitle:text(doc.audioTitle)};
  }
  function audioRefs(doc) {
    if (!doc) return [];
    return [[doc,'route'], ...(Array.isArray(doc.points)?doc.points.filter(p=>p?.id && p.id!=='route').map(p=>[p,p.id]):[])]
      .filter(([owner,id])=>audioRef(owner.audioMedia,doc.id,id));
  }
  function readPoints(points, hasWalkLine, urls, routeId) {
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
        summary: text(point.summary),
        story: {lead: paragraphs(point.lead), history: paragraphs(point.history),
          accent: paragraphs(point.accent), quote: text(point.quote), credit: text(point.quoteCredit),
          fact: paragraphs(point.fact), ...readContext(point)},
        images: readImages(point.photos, urls, name),
        ...(id==='route'?{}:readAudio(point, urls, routeId, id)),
      };
    });
  }

  function readPublishedRoute(row) {
    const document = readPublishedDocument(row);
    const id = String(document?.id ?? unwrap(row?.route_id) ?? '');
    const name = text(document?.name) || text(document?.title);
    if (!/^[\w-]{1,100}$/.test(id) || !name) return null;

    const urls = row?.media_urls && typeof row.media_urls === 'object' ? row.media_urls : {};
    const route = {
      id,
      name,
      summary: text(document.shortDescription),
      slogan: text(document.slogan),
      intro: text(document.intro),
      context: text(document.context),
      cast: readCast(document.cast, urls),
      ...readAudio(document, urls, id, 'route'),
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
      return { ...route, points: readPoints(document.points, Boolean(route.walkGeometry), urls, id), pointsUnavailable: false };
    } catch {
      return { ...route, points: null, pointsUnavailable: true };
    }
  }

  // Only public material, scoped to this installation/API. Never store editor tokens.
  const MEDIA_CACHE = 'gm-public-images-v1';
  const AUDIO_CACHE = 'gm-public-audio-v1';
  const DB_NAME = 'gm-public-content-v1';
  let dbPromise, memorySnapshot = null, loaded = false, syncPromise, prefetchPromise, queuedMedia;
  const snapshotKey = () => window.location.pathname.replace(/index\.html$/, '') + '|' + apiBase();
  function openDb() {
    if (!dbPromise) dbPromise = new Promise((resolve, reject) => {
      if (!window.indexedDB) { reject(new Error('IndexedDB unavailable')); return; }
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore('snapshots');
      req.onsuccess = () => { req.result.onversionchange = () => { req.result.close(); dbPromise = null; }; resolve(req.result); };
      req.onerror = req.onblocked = () => reject(new Error('IndexedDB unavailable'));
    }).catch(error => { dbPromise = null; throw error; });
    return dbPromise;
  }
  async function readSnapshot() {
    if (loaded) return memorySnapshot;
    try {
      const db = await openDb();
      memorySnapshot = await new Promise((resolve, reject) => {
        const req = db.transaction('snapshots').objectStore('snapshots').get(snapshotKey());
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch {}
    loaded = true;
    return memorySnapshot;
  }
  async function writeSnapshot(snapshot) {
    memorySnapshot = snapshot;
    loaded = true;
    try {
      const db = await openDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction('snapshots', 'readwrite');
        tx.oncomplete = resolve; tx.onerror = tx.onabort = () => reject(tx.error);
        tx.objectStore('snapshots').put(snapshot, snapshotKey());
      });
      return true;
    } catch { return false; }
  }
  function publicImageKey(src) {
    try {
      const u = new URL(src);
      if (u.protocol !== 'https:' || u.hostname !== 'storage.yandexcloud.net' ||
          !/^\/[^/]+\/(?:routes\/[\w-]+\/images\/[\w-]+\/|media\/images\/)[0-9a-f-]{36}\.(?:jpg|png|webp)$/i.test(u.pathname)) return null;
      u.search = ''; u.hash = ''; return u.href;
    } catch { return null; }
  }
  function mediaSources(items) {
    const urls = new Map();
    const add = src => { const key = publicImageKey(src); if (key) urls.set(key, src); };
    for (const r of items) {
      for (const c of r.cast) { add(c.avatar); add(c.photo); }
      for (const p of r.points || []) for (const image of p.images) add(image.src);
    }
    return urls;
  }
  async function missingMedia(items) {
    const all = [...mediaSources(items)];
    try {
      const cache = await caches.open(MEDIA_CACHE);
      const checks = await Promise.all(all.map(async entry => await cache.match(entry[0]) ? null : entry));
      return checks.filter(Boolean);
    } catch { return all; }
  }
  function prefetchMedia(items) {
    if (prefetchPromise) { queuedMedia=items; return prefetchPromise; }
    prefetchPromise = (async () => {
      const missing = await missingMedia(items);
      if (!missing.length) return;
      const cache = await caches.open(MEDIA_CACHE);
      // Do not download opaque/unverified responses (storage quota and failed signatures).
      let i = 0;
      await Promise.all(Array.from({length: Math.min(3, missing.length)}, async () => {
        while (i < missing.length) {
          const [key, src] = missing[i++];
          const aborter = new AbortController();
          const timer = setTimeout(() => aborter.abort(), 25000);
          try {
            const response = await fetch(src, {mode:'cors', credentials:'omit', signal:aborter.signal});
            if (response.ok && response.headers.get('content-type')?.startsWith('image/')) await cache.put(key, response);
          } catch {} finally { clearTimeout(timer); }
        }
      }));
    })().catch(() => {}).finally(() => { prefetchPromise = null; if(queuedMedia){const next=queuedMedia;queuedMedia=null;void prefetchMedia(next);} });
    return prefetchPromise;
  }
  function publicAudioKey(src) {
    try {
      const u = new URL(src);
      if (u.protocol !== 'https:' || u.hostname !== 'storage.yandexcloud.net' ||
          !/^\/[^/]+\/routes\/[\w-]+\/audio\/[\w-]+\/[0-9a-f-]{36}\.(mp3|m4a|ogg)$/i.test(u.pathname)) return null;
      u.search = ''; u.hash = ''; return u.href;
    } catch { return null; }
  }
  function audioSources(items) {
    const urls = new Map();
    for (const r of items) for (const owner of [r,...(r.points||[])]) {
      const key = publicAudioKey(owner.audio);
      if (key) urls.set(key,owner.audio);
    }
    return [...urls];
  }
  let audioPrefetch, queuedAudio;
  async function missingAudio(items) {
    const all = audioSources(items);
    try {
      const cache = await caches.open(AUDIO_CACHE);
      const checks = await Promise.all(all.map(async entry => await cache.match(entry[0]) ? null : entry));
      return checks.filter(Boolean);
    } catch { return all; }
  }
  function prefetchAudio(items) {
    if (audioPrefetch) {queuedAudio=items;return audioPrefetch;}
    audioPrefetch = (async()=>{
      const missing = await missingAudio(items);
      if (!missing.length) return;
      const cache = await caches.open(AUDIO_CACHE);
      for (const [key,src] of missing) {
        const aborter = new AbortController();
        const timer = setTimeout(()=>aborter.abort(),300000);
        try {
          if (await cache.match(key)) continue;
          const response = await fetch(src,{mode:'cors',credentials:'omit',signal:aborter.signal});
          if (response.status===200 && /^(audio\/|application\/ogg)/i.test(response.headers.get('content-type')||'')) await cache.put(key,response);
        } catch {} finally {clearTimeout(timer);}
      }
    })().catch(()=>{}).finally(()=>{
      audioPrefetch=null;
      if(queuedAudio){const next=queuedAudio;queuedAudio=null;void prefetchAudio(next);}
    });
    return audioPrefetch;
  }
  async function audioCached(src) {
    const key=publicAudioKey(src);
    try {return !!key && !!await (await caches.open(AUDIO_CACHE)).match(key);} catch {return false;}
  }
  function missingSignatures(rows) {
    // A transient signing failure must be retried even if content has not changed.
    for (const row of rows) {
      const doc = readPublishedDocument(row);
      if (!doc) continue;
      const media = [...(Array.isArray(doc.cast) ? doc.cast : []).flatMap(c => [c.avatarMedia,c.photoMedia]),
        ...(Array.isArray(doc.points) ? doc.points : []).flatMap(p => Array.isArray(p.photos) ? p.photos : [])];
      const allowed = key => typeof key === 'string' &&
        (key.startsWith('routes/' + doc.id + '/images/') || key.startsWith('media/images/')) &&
        /\/[0-9a-f-]{36}\.(?:jpg|png|webp)$/i.test(key);
      if (media.some(m => allowed(m?.key) && !imageUrl(m,row.media_urls || {}))) return true;
      if (audioRefs(doc).some(([owner,id])=>!readAudio(owner,row.media_urls||{},doc.id,id).audio)) return true;
    }
    return false;
  }
  async function synchronize(signal) {
    const previous = await readSnapshot();
    // Refresh signed URLs when a file is missing, but never re-download cached files.
    const missing = previous ? await missingMedia(previous.items) : [];
    const audioMissing = previous && !audioPrefetch ? await missingAudio(previous.items) : [];
    const needSignatures = !previous || previous.format!==2 || previous.missingSignatures || (missing.length && !prefetchPromise) || audioMissing.length;
    const known = previous?.version && !needSignatures ? '?knownVersion=' + encodeURIComponent(previous.version) : '';
    const response = await fetch(apiBase() + '/v1/routes' + known, {cache:'no-store', credentials:'omit', signal});
    if (!response.ok) throw new Error('Public API unavailable');
    const body = await response.json();
    if (body.unchanged === true && known && body.version === previous.version) return previous;
    if (!Array.isArray(body.routes)) throw new Error('Invalid public routes response');
    const items = await normalizeRoutes(body.routes);
    if (items.length !== body.routes.length) throw new Error('Incomplete public routes response');
    const signatureError = missingSignatures(body.routes);
    // Keep formerly valid signed URLs for the SAME immutable key if a new signing operation fails.
    if (signatureError && previous?.rows) {
      const old = Object.assign(Object.create(null), ...previous.rows.map(r => r.media_urls || {}));
      for (const row of body.routes) {
        const doc = readPublishedDocument(row);
        const media = [...(Array.isArray(doc?.cast) ? doc.cast : []).flatMap(c=>[c.avatarMedia,c.photoMedia]),
          ...(Array.isArray(doc?.points) ? doc.points : []).flatMap(p=>Array.isArray(p.photos)?p.photos:[])];
        row.media_urls ||= {};
        for (const m of media) if (m?.key && !imageUrl(m,row.media_urls) && imageUrl(m,old)) row.media_urls[m.key] = old[m.key];
        for (const [owner,id] of audioRefs(doc)) {
          const key=owner.audioMedia.key;
          if (!readAudio(owner,row.media_urls,doc.id,id).audio && readAudio(owner,old,doc.id,id).audio) row.media_urls[key]=old[key];
        }
      }
    }
    const normalized = signatureError ? await normalizeRoutes(body.routes) : items;
    // v1.6 compatibility (no version) avoids data loss during staggered deployment.
    const version = typeof body.version === 'string' ? body.version : null;
    const identity = version || JSON.stringify(body.routes.map(r => [r.route_id, readPublishedDocument(r)]));
    const snapshot = {format:2, version, identity, items:normalized, rows:body.routes, missingSignatures:signatureError};
    await writeSnapshot(snapshot);
    void prefetchMedia(normalized);
    void prefetchAudio(normalized);
    return snapshot;
  }
  window.readMuseumSnapshot = readSnapshot;
  window.syncMuseumSnapshot = signal => {
    if (!syncPromise) syncPromise = synchronize(signal).finally(() => {syncPromise = null;});
    return syncPromise;
  };
  window.prefetchMuseumMedia = prefetchMedia;
  window.prefetchMuseumAudio = prefetchAudio;
  window.museumAudioCached = audioCached;

  window.loadMuseumRoutes = loadMuseumRoutes;
  window.loadMuseumMapConfig = loadMuseumMapConfig;
})();
