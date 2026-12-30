function prepareWalkGeometry(geoJson) {
  const features = geoJson.type === 'FeatureCollection' ? geoJson.features : [geoJson];
  if (!Array.isArray(features) || !features.length) throw new Error('Empty walking path');

  const parts = [];
  function addPart(line) {
    if (!Array.isArray(line) || line.length < 2) throw new Error('Invalid walking path line');
    const path = [];
    const segments = [];
    let length = 0;
    for (const position of line) {
      if (!Array.isArray(position) || position.length < 2 || position.length > 3 ||
          !position.every(Number.isFinite) || Math.abs(position[0]) > 180 || Math.abs(position[1]) > 90) {
        throw new Error('Invalid walking path position');
      }

      const a = path.at(-1);
      const b = [position[1], position[0]];
      if (a) {
        const latitude = (a[0] + b[0]) * Math.PI / 360;
        const dx = (b[1] - a[1]) * 111320 * Math.cos(latitude);
        const dy = (b[0] - a[0]) * 111195;
        const meters = Math.hypot(dx, dy);
        if (meters <= 0.01) continue;
        segments.push({ a, b, start: length, meters });
        length += meters;
      }
      path.push(b);
    }
    if (segments.length) parts.push({ path, segments, length });
  }

  for (const feature of features) {
    const geometry = feature?.type === 'Feature' ? feature.geometry : feature;
    if (geometry?.type === 'Point' || geometry?.type === 'MultiPoint') continue;
    if (geometry?.type === 'LineString') {
      addPart(geometry.coordinates);
    } else if (geometry?.type === 'MultiLineString' && Array.isArray(geometry.coordinates) && geometry.coordinates.length) {
      for (const line of geometry.coordinates) addPart(line);
    } else {
      throw new Error('Invalid walking path geometry');
    }
  }
  if (!parts.length) throw new Error('No walking path lines');
  const usesOpenStreetMap = [geoJson, ...features].some(feature =>
    typeof feature?.properties?.attribution === 'string' && /\bOpenStreetMap\b/i.test(feature.properties.attribution));
  return { parts, usesOpenStreetMap };
}

async function walkGeometryVersion(geometry) {
  if (!globalThis.crypto?.subtle) return null;
  const paths = JSON.stringify(geometry.parts.map(part => part.path));
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(paths));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

function restoreWalkProgress(geometry, saved) {
  if (!geometry) return null;
  const progress = { ranges: geometry.parts.map(() => []), meters: 0 };
  if (!geometry.version || saved?.version !== geometry.version || !Array.isArray(saved.ranges)) return progress;
  geometry.parts.forEach((part, index) => {
    const ranges = saved.ranges[index];
    if (!Array.isArray(ranges)) return;
    for (const range of ranges) {
      if (!Number.isFinite(range?.start) || !Number.isFinite(range.end) ||
          range.start < 0 || range.end > part.length || range.start >= range.end) continue;
      coverWalkInterval(progress, index, range.start, range.end);
    }
  });
  return progress;
}

function* walkProjections(position, geometry) {
  const scale = 111320 * Math.cos(position[0] * Math.PI / 180);
  for (const [part, line] of geometry.parts.entries()) {
    for (const { a, b, start, meters } of line.segments) {
      const dx = (b[1] - a[1]) * scale;
      const dy = (b[0] - a[0]) * 111195;
      const x = (position[1] - a[1]) * scale;
      const y = (position[0] - a[0]) * 111195;
      const t = Math.max(0, Math.min(1, (x * dx + y * dy) / (dx * dx + dy * dy)));
      yield { part, along: start + meters * t, distance: Math.hypot(x - t * dx, y - t * dy) };
    }
  }
}

function distanceToWalk(position, geometry) {
  let nearest = Infinity;
  for (const match of walkProjections(position, geometry)) nearest = Math.min(nearest, match.distance);
  return nearest;
}

function matchWalk(position, geometry, previous, limit, accuracy) {
  const candidates = [];
  for (const match of walkProjections(position, geometry)) {
    if (match.distance <= 25) candidates.push(match);
  }
  candidates.sort((a, b) => a.distance - b.distance);
  if (!candidates.length) return null;
  const tolerance = Math.min(accuracy, 5);
  const near = candidates.filter(p => p.distance <= candidates[0].distance + tolerance);
  const options = previous ? near.filter(p =>
    p.part === previous.part && Math.abs(p.along - previous.along) <= limit) : near;
  if (!options.length) return null;
  const best = options[0];
  const rivals = options.filter(p => p.part !== best.part || Math.abs(p.along - best.along) > 10);
  if (!rivals.length) return best;
  if (!previous?.direction) return null;
  const forward = [best, ...rivals].filter(p => Math.sign(p.along - previous.along) === previous.direction);
  return forward.length === 1 ? forward[0] : null;
}

function coverWalkInterval(progress, part, from, to) {
  const ranges = progress.ranges[part];
  let start = Math.min(from, to), end = Math.max(from, to);
  let index = 0;
  while (index < ranges.length && ranges[index].end < start) index++;
  let count = 0, replaced = 0;
  while (index + count < ranges.length && ranges[index + count].start <= end) {
    const range = ranges[index + count++];
    if (range.start <= start && range.end >= end) return false;
    start = Math.min(start, range.start);
    end = Math.max(end, range.end);
    replaced += range.end - range.start;
  }
  ranges.splice(index, count, { start, end });
  progress.meters += end - start - replaced;
  return true;
}

function advanceWalk(progress, geometry, track, coords, timestamp, accuracy) {
  const elapsed = (timestamp - track.timestamp) / 1000;
  const previous = elapsed > 0 && elapsed <= 20 ? track.last : null;
  const match = matchWalk(coords, geometry, previous, 3 * elapsed + 10, accuracy);
  if (match) match.accuracy = accuracy;
  track.timestamp = timestamp;
  track.last = match;
  if (!previous || !match) {
    track.anchor = match;
    return false;
  }
  const delta = match.along - track.anchor.along;
  const threshold = Math.max(5, accuracy, track.anchor.accuracy);
  match.direction = previous.direction;
  if (Math.abs(delta) < threshold) return false;
  match.direction = Math.sign(delta);
  const changed = coverWalkInterval(progress, match.part, track.anchor.along, match.along);
  track.anchor = match;
  return changed;
}

function walkIntervalPath(part, range) {
  const path = [];
  for (const { a, b, start, meters } of part.segments) {
    if (start >= range.end) break;
    if (start + meters <= range.start) continue;
    const at = offset => {
      const t = (offset - start) / meters;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    };
    if (!path.length) path.push(range.start <= start ? a : at(range.start));
    path.push(range.end >= start + meters ? b : at(range.end));
  }
  return path;
}

const STOP_RADIUS_M = 35;

function nearbyStop(points, position, accuracy) {
  const scale = 111320 * Math.cos(position[0] * Math.PI / 180);
  let closest = null;
  let first = Infinity, second = Infinity;
  for (const point of points) {
    const coord = point.walkCoord || point.coord;
    const meters = Math.hypot((coord[0] - position[0]) * 111195, (coord[1] - position[1]) * scale);
    if (meters < first) {
      second = first;
      first = meters;
      closest = point;
    } else if (meters < second) {
      second = meters;
    }
  }
  return first <= STOP_RADIUS_M && second - first > accuracy ? closest : null;
}
