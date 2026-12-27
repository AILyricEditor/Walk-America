import { DOMParser } from '@xmldom/xmldom';

/**
 * Minimal KML -> structured placemarks conversion for Google My Maps exports.
 *
 * Pure JS (via @xmldom/xmldom, since React Native has no DOMParser), so this
 * runs identically on web and Android, and in plain Node for verification.
 *
 * Returns { lines, points, unsupported } where:
 * - lines: [{ name, description, coordinates: [[lon, lat], ...] }]
 * - points: [{ name, description, longitude, latitude }]
 * - unsupported: [{ name, geometryType }] for placemarks we cannot use.
 */

function localName(node) {
  return String(node?.localName ?? node?.tagName ?? '')
    .split(':')
    .pop()
    .toLowerCase();
}

function childElements(node) {
  return Array.from(node?.childNodes ?? []).filter(
    (child) => child.nodeType === 1,
  );
}

function childrenNamed(node, name) {
  return childElements(node).filter((child) => localName(child) === name);
}

function firstChild(node, name) {
  return childrenNamed(node, name)[0] ?? null;
}

function textOf(node) {
  if (!node) {
    return '';
  }
  // textContent covers text and CDATA descendants.
  return String(node.textContent ?? '');
}

const HTML_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  '#39': "'",
};

/** Strips My Maps HTML markup from a description down to plain text. */
export function plainTextFromHtml(value) {
  return String(value ?? '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li)>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#?[\w]+);/g, (match, entity) => HTML_ENTITIES[entity] ?? match)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function parseCoordinates(text) {
  const coordinates = [];
  String(text ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .forEach((tuple) => {
      const parts = tuple.split(',');
      const longitude = Number(parts[0]);
      const latitude = Number(parts[1]);
      if (
        Number.isFinite(longitude) &&
        Number.isFinite(latitude) &&
        Math.abs(longitude) <= 180 &&
        Math.abs(latitude) <= 90
      ) {
        coordinates.push([longitude, latitude]);
      }
    });
  return coordinates;
}

function placemarkGeometries(placemark) {
  const geometries = [];

  const visit = (node) => {
    const ownName = localName(node);
    if (ownName === 'point') {
      geometries.push({ type: 'Point', node });
      return;
    }
    if (ownName === 'linestring') {
      geometries.push({ type: 'LineString', node });
      return;
    }
    childrenNamed(node, 'point').forEach((point) =>
      geometries.push({ type: 'Point', node: point }),
    );
    childrenNamed(node, 'linestring').forEach((line) =>
      geometries.push({ type: 'LineString', node: line }),
    );
    childrenNamed(node, 'multigeometry').forEach((multi) => {
      childElements(multi).forEach(visit);
    });
    // Anything else geometric (Polygon, Track, ...) is reported unsupported.
    childElements(node).forEach((child) => {
      const name = localName(child);
      if (
        ['polygon', 'track', 'multitrack', 'model', 'groundoverlay'].includes(
          name,
        )
      ) {
        geometries.push({ type: name, node: child });
      }
    });
  };

  visit(placemark);
  return geometries;
}

function allPlacemarks(root) {
  const found = [];
  const visit = (node) => {
    if (localName(node) === 'placemark') {
      found.push(node);
      return; // Placemarks do not nest.
    }
    childElements(node).forEach(visit);
  };
  visit(root);
  return found;
}

/**
 * Parses KML text. Throws with a friendly message for empty/invalid input;
 * per-placemark problems are collected instead of failing the whole file.
 */
export function parseKml(text) {
  if (!String(text ?? '').trim()) {
    throw new Error('That file is empty. Choose a KML file exported from Google My Maps.');
  }

  let document;
  try {
    document = new DOMParser({
      errorHandler: () => {},
    }).parseFromString(String(text), 'text/xml');
  } catch {
    throw new Error('That file could not be read as KML. Export it again from Google My Maps as KML.');
  }

  const root = document?.documentElement;
  if (!root || localName(root) !== 'kml') {
    throw new Error('That file is not a KML file. Export it again from Google My Maps as KML.');
  }

  const placemarks = allPlacemarks(root);
  if (!placemarks.length) {
    throw new Error('No placemarks were found in that KML file.');
  }

  const lines = [];
  const points = [];
  const unsupported = [];

  placemarks.forEach((placemark) => {
    const name = textOf(firstChild(placemark, 'name')).trim() || 'Untitled';
    const description = plainTextFromHtml(textOf(firstChild(placemark, 'description')));
    const geometries = placemarkGeometries(placemark);

    if (!geometries.length) {
      unsupported.push({ name, geometryType: 'none' });
      return;
    }

    geometries.forEach(({ type, node }) => {
      if (type === 'LineString') {
        const coordinates = parseCoordinates(
          textOf(firstChild(node, 'coordinates')),
        );
        if (coordinates.length >= 2) {
          lines.push({ name, description, coordinates });
        } else {
          unsupported.push({ name, geometryType: 'LineString (too few points)' });
        }
      } else if (type === 'Point') {
        const coordinates = parseCoordinates(
          textOf(firstChild(node, 'coordinates')),
        );
        if (coordinates.length >= 1) {
          points.push({
            name,
            description,
            longitude: coordinates[0][0],
            latitude: coordinates[0][1],
          });
        } else {
          unsupported.push({ name, geometryType: 'Point (no coordinates)' });
        }
      } else {
        unsupported.push({ name, geometryType: type });
      }
    });
  });

  return { lines, points, unsupported };
}
