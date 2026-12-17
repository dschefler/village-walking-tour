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
 * Order a walk's stops: start at the stop nearest the walker (or the first
 * listed when their location is unknown), then visit the rest in the order
 * with the shortest total walk, so stops in a row are taken in a row rather
 * than zigzagging between whichever is closest next.
 */
export function orderStops<S extends Point>(sites: S[], userLocation?: Point | null): S[] {
  if (sites.length <= 2 && !userLocation) return sites;
  const remaining = [...sites];
  let firstIdx = 0;
  if (userLocation) {
    let best = Infinity;
    remaining.forEach((s, i) => { const dist = d(userLocation, s); if (dist < best) { best = dist; firstIdx = i; } });
  }
  const first = remaining.splice(firstIdx, 1)[0];

  let rest: S[];
  if (remaining.length <= 7) {
    // Few stops: try every order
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
    // Many stops: nearest-next, then untangle with 2-opt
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
