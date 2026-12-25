export const MIN_XZ = -30_000_000;
export const MAX_XZ = 30_000_000;
export const MIN_Y = -64;
export const MAX_Y = 320;
export const NETHER_RATIO = 8;
export const NETHER_MIN_Y = 0;
export const NETHER_ROOF_Y = 128;
export const NETHER_SAFE_MIN_Y = 10;
export const NETHER_SAFE_MAX_Y = 120;
export const OVERWORLD_SEARCH_RADIUS = 128;
export const NETHER_SEARCH_RADIUS = 16;

export type Dimension = 'overworld' | 'nether';
export type Edition = 'java' | 'bedrock';
export type Direction = 'overworld-to-nether' | 'nether-to-overworld';

export type Coords = {
  x: number;
  y: number;
  z: number;
};

export type ValidationError =
  | 'invalidNumber'
  | 'xzOutOfBounds'
  | 'yOutOfBounds'
  | 'overworldOutOfBounds';

export type YStatus = 'safe' | 'lowBedrock' | 'belowNether' | 'nearRoof' | 'aboveRoof';

export type PortalConversion = {
  direction: Direction;
  input: Coords;
  output: Coords;
  overworld: Coords;
  nether: Coords;
  recommendedNetherY: number;
  yStatus: YStatus;
  tpCommand: string;
  tpOverworldCommand: string;
  tpNetherCommand: string;
};

export type PortalResult =
  | { ok: true; value: PortalConversion }
  | { ok: false; error: ValidationError };

export type DistanceCheck = {
  dimension: Dimension;
  horizontalDistance: number;
  distance3d: number;
  netherDirectDistance: number;
  netherManhattanDistance: number;
  overworldEquivalentDistance: number;
  blocksSaved: number;
  searchRadius: number;
  conflict: boolean;
  overworldConflict: boolean;
  netherConflict: boolean;
};

export type DistanceCheckResult =
  | { ok: true; value: DistanceCheck }
  | { ok: false; error: ValidationError };

export type Waypoint = {
  id: number;
  name: string;
  overworld: Coords;
  nether: Coords;
  yStatus: YStatus;
  tpOverworldCommand: string;
  tpNetherCommand: string;
};

export type WaypointResult =
  | { ok: true; value: Waypoint }
  | { ok: false; error: ValidationError };

export const DEFAULT_OVERWORLD_COORDS: Coords = { x: 800, y: 64, z: -400 };
export const DEFAULT_NETHER_COORDS: Coords = { x: 100, y: 64, z: -50 };
export const DEFAULT_COMPARE_COORDS: Coords = { x: 920, y: 64, z: -380 };

export function validateCoords(
  coords: Coords,
): { ok: true; value: Coords } | { ok: false; error: ValidationError } {
  const { x, y, z } = coords;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
    return { ok: false, error: 'invalidNumber' };
  }
  if (x < MIN_XZ || x > MAX_XZ || z < MIN_XZ || z > MAX_XZ) {
    return { ok: false, error: 'xzOutOfBounds' };
  }
  if (y < MIN_Y || y > MAX_Y) {
    return { ok: false, error: 'yOutOfBounds' };
  }
  return { ok: true, value: { x, y, z } };
}

/** The coordinate fields responsible for a validation error. */
export function invalidAxes(coords: Coords, error: ValidationError): (keyof Coords)[] {
  const isInvalid = (axis: keyof Coords): boolean => {
    const value = coords[axis];
    switch (error) {
      case 'invalidNumber':
        return !Number.isFinite(value);
      case 'xzOutOfBounds':
        return axis !== 'y' && (value < MIN_XZ || value > MAX_XZ);
      case 'yOutOfBounds':
        return axis === 'y' && (value < MIN_Y || value > MAX_Y);
      case 'overworldOutOfBounds': {
        const scaled = Math.floor(value) * NETHER_RATIO;
        return axis !== 'y' && (scaled < MIN_XZ || scaled > MAX_XZ);
      }
    }
  };
  return (['x', 'y', 'z'] as const).filter(isInvalid);
}

export function getNetherYStatus(y: number): YStatus {
  if (y < NETHER_MIN_Y) return 'belowNether';
  if (y < NETHER_SAFE_MIN_Y) return 'lowBedrock';
  if (y > NETHER_ROOF_Y) return 'aboveRoof';
  if (y > NETHER_SAFE_MAX_Y) return 'nearRoof';
  return 'safe';
}

export function getRecommendedNetherY(y: number): number {
  const rounded = Math.floor(y);
  if (rounded < NETHER_SAFE_MIN_Y) return NETHER_SAFE_MIN_Y;
  if (rounded > NETHER_SAFE_MAX_Y) return NETHER_SAFE_MAX_Y;
  return rounded;
}

export function formatCoords(coords: Coords): string {
  return `${coords.x}, ${coords.y}, ${coords.z}`;
}

export function formatTpCommand(coords: Coords): string {
  return `/tp ${coords.x} ${coords.y} ${coords.z}`;
}

export function convertPortalCoords(coords: Coords, direction: Direction): PortalResult {
  const checked = validateCoords(coords);
  if (!checked.ok) {
    return checked;
  }

  const inputX = Math.floor(checked.value.x);
  const inputY = Math.floor(checked.value.y);
  const inputZ = Math.floor(checked.value.z);
  const input: Coords = { x: inputX, y: inputY, z: inputZ };

  let overworld: Coords;
  let nether: Coords;
  let output: Coords;

  if (direction === 'overworld-to-nether') {
    overworld = input;
    nether = {
      x: Math.floor(checked.value.x / NETHER_RATIO),
      y: inputY,
      z: Math.floor(checked.value.z / NETHER_RATIO),
    };
    output = nether;
  } else {
    const ox = inputX * NETHER_RATIO;
    const oz = inputZ * NETHER_RATIO;
    if (ox < MIN_XZ || ox > MAX_XZ || oz < MIN_XZ || oz > MAX_XZ) {
      return { ok: false, error: 'overworldOutOfBounds' };
    }
    nether = input;
    overworld = { x: ox, y: inputY, z: oz };
    output = overworld;
  }

  const tpOverworldCommand = formatTpCommand(overworld);
  const tpNetherCommand = formatTpCommand(nether);

  return {
    ok: true,
    value: {
      direction,
      input,
      output,
      overworld,
      nether,
      recommendedNetherY: getRecommendedNetherY(inputY),
      yStatus: getNetherYStatus(inputY),
      tpCommand: direction === 'overworld-to-nether' ? tpNetherCommand : tpOverworldCommand,
      tpOverworldCommand,
      tpNetherCommand,
    },
  };
}

export function comparePortalDistance(
  a: Coords,
  b: Coords,
  dimension: Dimension,
): DistanceCheckResult {
  const validA = validateCoords(a);
  if (!validA.ok) return validA;
  const validB = validateCoords(b);
  if (!validB.ok) return validB;

  // Compare whole blocks, as convertPortalCoords does, so both portals use the same rounding.
  const dx = Math.floor(validB.value.x) - Math.floor(validA.value.x);
  const dy = Math.floor(validB.value.y) - Math.floor(validA.value.y);
  const dz = Math.floor(validB.value.z) - Math.floor(validA.value.z);

  const horizontalDistance = Math.hypot(dx, dz);
  const distance3d = Math.hypot(dx, dy, dz);
  const manhattanHorizontal = Math.abs(dx) + Math.abs(dz);

  const netherDirectDistance =
    dimension === 'nether' ? horizontalDistance : horizontalDistance / NETHER_RATIO;
  const netherManhattanDistance =
    dimension === 'nether' ? manhattanHorizontal : manhattanHorizontal / NETHER_RATIO;
  const overworldEquivalentDistance =
    dimension === 'overworld' ? horizontalDistance : horizontalDistance * NETHER_RATIO;

  const overworldConflict = overworldEquivalentDistance <= OVERWORLD_SEARCH_RADIUS;
  const netherConflict = netherDirectDistance <= NETHER_SEARCH_RADIUS;
  const searchRadius = dimension === 'overworld' ? OVERWORLD_SEARCH_RADIUS : NETHER_SEARCH_RADIUS;

  return {
    ok: true,
    value: {
      dimension,
      horizontalDistance,
      distance3d,
      netherDirectDistance,
      netherManhattanDistance,
      overworldEquivalentDistance,
      blocksSaved: Math.max(0, overworldEquivalentDistance - netherDirectDistance),
      searchRadius,
      conflict: dimension === 'overworld' ? overworldConflict : netherConflict,
      overworldConflict,
      netherConflict,
    },
  };
}

export function buildWaypoint(
  id: number,
  name: string,
  coords: Coords,
  direction: Direction,
): WaypointResult {
  const converted = convertPortalCoords(coords, direction);
  if (!converted.ok) {
    return converted;
  }

  return {
    ok: true,
    value: {
      id,
      name: name.trim(),
      overworld: converted.value.overworld,
      nether: converted.value.nether,
      yStatus: converted.value.yStatus,
      tpOverworldCommand: converted.value.tpOverworldCommand,
      tpNetherCommand: converted.value.tpNetherCommand,
    },
  };
}
