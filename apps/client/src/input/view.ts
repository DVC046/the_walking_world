// What the input needs of the screen: how a screen direction lies on the map, which ground point is under
// a pointer, and where the Wayfarer is drawn. The session (M0.C3) gives one from its camera
// (`cameraView`); the input pad, a flat top-down one (`planeView`). Map axes: x east, z north.

export interface MapPoint {
  x: number;
  z: number;
}

export interface InputView {
  /** A screen direction (x right, y down) as a map direction of the same length. */
  screenToMap(dx: number, dy: number): MapPoint;
  /** The ground point under a client position, or null (off the ground, nothing drawn yet). */
  pick(clientX: number, clientY: number): MapPoint | null;
  /** The Wayfarer's map position, as drawn. */
  wayfarer(): MapPoint;
  /** The Hollow nearest (x, z) within `within` m, as drawn, or null; absent: the view knows none (auto-aim strong). */
  nearestHollow?(x: number, z: number, within: number): MapPoint | null;
}

/**
 * Screen directions under a camera turned `yaw` about the vertical, looking down: screen up is the camera's
 * forward on the ground (−sin yaw, −cos yaw), screen right its right (cos yaw, −sin yaw). The follow camera's
 * yaw is `YAW` (rendering/camera/framing.ts).
 */
export function yawScreenToMap(yaw: number, dx: number, dy: number): MapPoint {
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  return { x: dx * c + dy * s, z: -dx * s + dy * c };
}

/** A flat top-down view of an element: its centre is the map's origin, north up, `scale` px per metre. */
export function planeView(element: HTMLElement, scale: number, wayfarer: () => MapPoint): InputView {
  return {
    screenToMap: (dx, dy) => ({ x: dx, z: -dy }),
    pick(clientX, clientY) {
      const r = element.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return null;
      return { x: (clientX - r.left - r.width / 2) / scale, z: -(clientY - r.top - r.height / 2) / scale };
    },
    wayfarer,
  };
}

/** The camera's part of a view: what `cameraView` reads of a three.js camera, kept as a shape here. */
export interface GroundCamera {
  /** The camera's yaw about the vertical (framing.ts `YAW` for the follow camera). */
  yaw: number;
  /** A ray through a client position, in world space (three's `Raycaster.setFromCamera`), or null. */
  ray(
    clientX: number,
    clientY: number,
  ): { origin: MapPoint & { y: number }; dir: MapPoint & { y: number } } | null;
}

/** A view from the game's camera: pointer rays meet the ground plane (y 0). */
export function cameraView(
  camera: GroundCamera,
  wayfarer: () => MapPoint,
  nearestHollow?: InputView['nearestHollow'],
): InputView {
  return {
    ...(nearestHollow ? { nearestHollow } : {}),
    screenToMap: (dx, dy) => yawScreenToMap(camera.yaw, dx, dy),
    pick(clientX, clientY) {
      const ray = camera.ray(clientX, clientY);
      if (!ray || !(ray.dir.y < -1e-6)) return null;
      const t = -ray.origin.y / ray.dir.y;
      return { x: ray.origin.x + ray.dir.x * t, z: ray.origin.z + ray.dir.z * t };
    },
    wayfarer,
  };
}
