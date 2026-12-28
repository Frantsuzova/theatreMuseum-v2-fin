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

function distanceToWalk(position, geometry) {
  const scale = 111320 * Math.cos(position[0] * Math.PI / 180);
  let nearest = Infinity;
  for (const part of geometry.parts) {
    for (const { a, b } of part.segments) {
      const dx = (b[1] - a[1]) * scale;
      const dy = (b[0] - a[0]) * 111195;
      const x = (position[1] - a[1]) * scale;
      const y = (position[0] - a[0]) * 111195;
      const t = Math.max(0, Math.min(1, (x * dx + y * dy) / (dx * dx + dy * dy)));
      nearest = Math.min(nearest, Math.hypot(x - t * dx, y - t * dy));
    }
  }
  return nearest;
}

function nearbyStop(points, position, accuracy) {
  const radius = 35;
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
  return first <= radius && second - first > accuracy ? closest : null;
}
