import { calculateDistance } from '@/lib/utils';

type Point = { latitude: number; longitude: number };

const d = (a: Point, b: Point) => calculateDistance(a.latitude, a.longitude, b.latitude, b.longitude);

function pathLength(first: Point, rest: Point[]): number {
  let total = 0;
  let prev = first;
  for (const p of rest) { total += d(prev, p); prev = p; }
  return total;
}

/**
 * Order a walk's stops for the shortest total walk. With the walker's location,
 * that counts the walk from where they stand, so the tour starts at a stop
 * beside them and never has to come back for one; without it, the first listed
 * stop starts. Stops in a row are taken in a row.
 */
export function orderStops<S extends Point>(sites: S[], userLocation?: Point | null): S[] {
  if (sites.length <= 1) return sites;
  if (userLocation && sites.length <= 8) {
    // Few stops: try every order, counting the walk from the walker
    let bestLen = Infinity;
    let best = sites;
    const permute = (arr: S[], k: number) => {
      if (k === arr.length) {
        const len = pathLength(userLocation, arr);
        if (len < bestLen) { bestLen = len; best = [...arr]; }
        return;
      }
      for (let i = k; i < arr.length; i++) {
        [arr[k], arr[i]] = [arr[i], arr[k]];
        permute(arr, k + 1);
        [arr[k], arr[i]] = [arr[i], arr[k]];
      }
    };
    permute([...sites], 0);
    return best;
  }

  const remaining = [...sites];
  let firstIdx = 0;
  if (userLocation) {
    let bestD = Infinity;
    remaining.forEach((s, i) => { const dist = d(userLocation, s); if (dist < bestD) { bestD = dist; firstIdx = i; } });
  }
  const first = remaining.splice(firstIdx, 1)[0];

  let rest: S[];
  if (remaining.length <= 7) {
    let bestLen = Infinity;
    let bestOrder = remaining;
    const permute = (arr: S[], k: number) => {
      if (k === arr.length) {
        const len = pathLength(first, arr);
        if (len < bestLen) { bestLen = len; bestOrder = [...arr]; }
        return;
      }
      for (let i = k; i < arr.length; i++) {
        [arr[k], arr[i]] = [arr[i], arr[k]];
        permute(arr, k + 1);
        [arr[k], arr[i]] = [arr[i], arr[k]];
      }
    };
    permute([...remaining], 0);
    rest = bestOrder;
  } else {
    rest = [];
    let prev: Point = first;
    const left = [...remaining];
    while (left.length) {
      let bi = 0;
      let bd = Infinity;
      left.forEach((s, i) => { const dist = d(prev, s); if (dist < bd) { bd = dist; bi = i; } });
      prev = left.splice(bi, 1)[0];
      rest.push(prev as S);
    }
    let improved = true;
    for (let pass = 0; improved && pass < 50; pass++) {
      improved = false;
      for (let i = 0; i < rest.length - 1; i++) {
        for (let j = i + 1; j < rest.length; j++) {
          const candidate = [...rest.slice(0, i), ...rest.slice(i, j + 1).reverse(), ...rest.slice(j + 1)];
          if (pathLength(first, candidate) + 0.01 < pathLength(first, rest)) { rest = candidate; improved = true; }
        }
      }
    }
  }
  return [first, ...rest];
}

/** Walkers this close to the first stop are already there: the route line starts at that stop */
export const ROUTE_FROM_WALKER_MIN_M = 15; // ~50 ft: only when standing at the stop
