import type { CameraHotspot3D } from "@/types/stay";

type View = Pick<CameraHotspot3D, "position" | "target">;
export const palaceViews: Record<"estate" | "suite", View> = {
  estate: { position: [52, 61, 73], target: [20, 1.4, -17] },
  suite: { position: [46, 1.65, 3.4], target: [46, 1.57, -4] },
};

export type PalaceArrival = { label: string; x: number; y?: number; z: number; yaw: number; pitch: number; zoom: number };

export const palaceStops = {
  jetty: { label: "Arrival jetty", x: 26.69, z: 24.23, yaw: 0, pitch: 0.006, zoom: 5.07 },
  gallery: { label: "Dining gallery", x: 25.57, z: 12.84, yaw: 1.73, pitch: 0.084, zoom: 3.76 },
  courtyard: { label: "Lily courtyard", x: 27.11, z: 5.03, yaw: 0.063, pitch: 0.159, zoom: 4.19 },
  pool: { label: "Pool terrace", x: -2.45, z: 5.3, yaw: 0.015, pitch: 0.103, zoom: 4.28 },
  roof: { label: "Rooftop chhatri", x: 33.09, z: -11.66, y: 3.6, yaw: 0.23, pitch: 0.067, zoom: 3.89 },
  terrace: { label: "Sunset terrace", x: 45.27, z: 3.01, y: 4.35, yaw: Math.PI, pitch: 0.102, zoom: 4.17 },
  suite: { label: "Chandra Prakash Suite", x: 45.14, z: 0.96, yaw: 0.002, pitch: 0.062, zoom: 3.95 },
  salon: { label: "Sitting salon", x: 46.51, z: 10.12, yaw: -3.05, pitch: 0.083, zoom: 3.63 },
  bath: { label: "Marble bath", x: 45.12, z: -12.24, yaw: -1.59, pitch: 0.117, zoom: 3.72 },
  balcony: { label: "Lake jharokha", x: 54.73, z: 0.38, yaw: -1.41, pitch: 0.049, zoom: 4.62 },
} satisfies Record<string, PalaceArrival>;
export type PalaceStop = string;

function oldCourt(x: number, z: number, y: number): PalaceStop {
  if (x < 16) return "pool";
  if (x >= 39 && y > 3.5) return "terrace";
  if (x >= 39) return x > 52.6 ? "balcony" : z < -7.8 ? "bath" : z > 7.8 ? "salon" : "suite";
  if (z > 14.8) return "jetty";
  if (z > 8.95) return "gallery";
  return z < -7.4 && y > 1.7 ? "roof" : "courtyard";
}

export const palaceViewsByRoom: CameraHotspot3D[] = [
  {
    id: "jetty",
    label: "Waterfront",
    caption: "The boat landing and the palace’s twin galleries.",
    mode: "estate",
    position: [32, 4.5, 42],
    target: [26, 2, 11],
    referenceImageIndex: 0,
  },
  {
    id: "courtyard",
    label: "Lily courtyard",
    caption: "A tiered fountain in the palm court.",
    mode: "estate",
    position: [31, 9, 8],
    target: [27.5, 0.8, 0],
    referenceImageIndex: 0,
  },
  {
    id: "pool",
    label: "Pool terrace",
    caption: "Bougainvillea trails over the poolside arches.",
    mode: "estate",
    position: [-5, 5.3, 8.5],
    target: [0, 1, 0],
    referenceImageIndex: 1,
  },
  {
    id: "roof",
    label: "Chhatri",
    caption: "A marble pavilion above the garden stairs.",
    mode: "estate",
    position: [24, 8.5, -20],
    target: [33, 5, -11],
    referenceImageIndex: 0,
  },
  {
    id: "garden",
    label: "Guest wings",
    caption: "Two guest galleries frame the palm garden.",
    mode: "estate",
    position: [14, 10, -20],
    target: [23, 2, -34],
    referenceImageIndex: 0,
  },
  {
    id: "promenade",
    label: "Lake view",
    caption: "Looking out across Lake Pichola.",
    mode: "estate",
    position: [54.47, 5.13, -35.8],
    target: [77, 4, -32.5],
    referenceImageIndex: 0,
  },
  {
    id: "suite",
    label: "Four-poster",
    caption: "A carved screen frames the bed.",
    mode: "suite",
    ...palaceViews.suite,
    referenceImageIndex: 2,
  },
  {
    id: "salon",
    label: "Salon",
    caption: "A private sitting room off the bedchamber.",
    mode: "suite",
    position: [46, 1.7, 8.5],
    target: [46, 1, 12.9],
    referenceImageIndex: 2,
  },
  {
    id: "bath",
    label: "Bath",
    caption: "A freestanding tub beside the lake.",
    mode: "suite",
    position: [42, 1.55, -10.8],
    target: [47.7, 1, -11.6],
    referenceImageIndex: 2,
  },
  {
    id: "balcony",
    label: "Jharokha",
    caption: "A loggia looking out across Lake Pichola.",
    mode: "suite",
    position: [51, 1.53, 2.4],
    target: [55, 1.45, 0],
    referenceImageIndex: 2,
  },
];

export type Room = { x: number; y: number; z: number; yaw: number; id: string; label: string; canopy: boolean };
const { PI, sin, cos } = Math;

// Local +Z faces the gallery. Use the same frames for construction, wayfinding and arrivals.
// Numbers identify the model's rooms, not hotel door numbers.
export function roomPoint(r: Room, u: number, v: number) {
  return { x: r.x + u * cos(r.yaw) + v * sin(r.yaw), z: r.z - u * sin(r.yaw) + v * cos(r.yaw) };
}

function plan(mahe: boolean) {
  const rooms: Room[] = [];
  for (let floor = 0; floor < (mahe ? 3 : 2); floor++) {
    let door = 0;
    function row(x: number, z: number, yaw: number, n: number, aspect: string) {
      for (let i = 0; i < n; i++) {
        const u = 4.8 * (i - (n - 1) / 2);
        const number = 100 * (floor + 1) + ++door;
        const category = mahe
          ? ["Mahé Chambre", "Deluxe", "Terrace room"][floor]
          : floor === 1 && (door <= 15 || door === 20 || door === 30)
            ? "Suite"
            : "Room";
        rooms.push({
          x: x + cos(yaw) * u,
          z: z - sin(yaw) * u,
          y: 3.6 * floor,
          yaw,
          id: mahe && number === 202 ? "suite" : "room-" + number,
          canopy: mahe ? floor > 0 : category === "Suite",
          label: category + " " + number + (aspect ? " · " + aspect : ""),
        });
      }
    }
    if (mahe) {
      row(-11.3, 0, PI / 2, 3, "");
      row(11.3, 0, -PI / 2, 3, "");
    } else {
      row(20, -74.4, 0, 15, "Lake");
      row(-10.5, -43, PI / 2, 10, "West");
      row(50.5, -43, -PI / 2, 10, "East");
      row(20, -43, 0, 6, "Garden");
    }
  }
  return rooms;
}

const maheViews: typeof palaceViews = {
  estate: { position: [3, 20, 12], target: [0, 3, 0] },
  suite: { position: [-8.52, 5.19, -0.67], target: [-11.8, 4.72, 1] },
};
const maheHotspots: CameraHotspot3D[] = [
  {
    id: "pool",
    label: "Pool",
    caption: "White arches around the long swimming pool.",
    mode: "estate",
    position: [2.3, 2.8, 9.3],
    target: [-1, 1.6, -4],
    referenceImageIndex: 0,
  },
  {
    id: "gallery",
    label: "Verandah",
    caption: "A shaded walk along the arcade.",
    mode: "estate",
    position: [6, 1.6, 6.7],
    target: [5.6, 1.4, -3],
    referenceImageIndex: 1,
  },
  {
    id: "dining",
    label: "Rooftop",
    caption: "The pergola at Les Alizés.",
    mode: "estate",
    position: [6.63, 8.89, 8.42],
    target: [-0.6, 8.45, 11.2],
    referenceImageIndex: 0,
  },
  {
    id: "suite",
    label: "Bedroom",
    caption: "Dark timber and pale fabrics.",
    mode: "suite",
    ...maheViews.suite,
    referenceImageIndex: 2,
  },
  {
    id: "window",
    label: "Window",
    caption: "A shuttered window onto White Town.",
    mode: "suite",
    position: [-11.8, 5.22, -1.1],
    target: [-15.4, 5.12, 0],
    referenceImageIndex: 2,
  },
];
const tajLandmarks = {
  ...palaceStops,
  garden: { label: "Palm garden", x: 18.8, z: -24, yaw: 0.08, pitch: 0.11, zoom: 4.3 },
  court: { label: "Fountain court", x: 20, z: -52, yaw: 0, pitch: 0.14, zoom: 4.5 },
  promenade: { label: "Lake gallery", x: 20, z: -68.7, yaw: PI / 2, pitch: 0.07, zoom: 3.9 },
  arcade: { label: "Upper arcade", x: 30.5, z: -17.1, y: 3.6, yaw: PI / 2, pitch: 0.09, zoom: 4.2 },
  dining: { label: "Bhairo terrace", x: 17.8, z: -30.7, y: 3.6, yaw: -PI / 2, pitch: 0.08, zoom: 4.2 },
};
const maheLandmarks = {
  jetty: { label: "Reception", x: 1.22, z: 10.48, yaw: 0.19, pitch: 0.06, zoom: 3.1 },
  pool: { label: "Pool courtyard", x: -1.27, z: 8.37, yaw: -0.152, pitch: 0.077, zoom: 3.92 },
  gallery: { label: "Ochre arcade", x: -5.9, z: 2.8, yaw: 0.04, pitch: 0.08, zoom: 3.7 },
  stairs: { label: "Grand stair", x: -5.43, z: -9.42, yaw: -PI / 2, pitch: -0.04, zoom: 3 },
  arcade: { label: "Upper verandah", x: 5.88, z: 2.5, y: 3.6, yaw: 0, pitch: 0.1, zoom: 3.9 },
  dining: { label: "Les Alizés", x: 1.2, z: 10.7, y: 7.2, yaw: 0.16, pitch: 0.06, zoom: 3.6 },
};

function tour(mahe: boolean) {
  const rooms = plan(mahe);
  const landmarks = mahe ? maheLandmarks : tajLandmarks;
  const stops: Record<string, PalaceArrival> = { ...landmarks };
  for (const room of rooms) {
    stops[room.id] = {
      label: room.label,
      ...roomPoint(room, 0.64, 0.92),
      y: room.y,
      yaw: room.yaw + 0.205,
      pitch: 0.11,
      zoom: 2.55,
    };
  }
  function locate(x: number, z: number, y: number): PalaceStop {
    if (!mahe && z >= -15) return oldCourt(x, z, y);
    for (const r of rooms) {
      if (y < r.y - 0.1 || y >= r.y + 3.4 || Math.abs(r.x - x) > 5.6 || Math.abs(r.z - z) > 5.6) continue;
      const across = r.yaw ? z - r.z : x - r.x;
      const along = r.yaw ? (x - r.x) * Math.sign(r.yaw) : z - r.z;
      if (Math.abs(across) <= 2.4 && along < 3.8 && along >= -5.55) return r.id;
    }
    if (mahe) {
      if (z < -7.25) return "stairs";
      if (z > 9.8) return y >= 7 ? "dining" : "jetty";
      if (y > 2) return "arcade";
      return Math.abs(x) < 4.5 ? "pool" : "gallery";
    }
    if (z < -66.9) return "promenade";
    if (y > 2) return z < -26 && z > -40 && x > 5 && x < 35 ? "dining" : "arcade";
    return z < -46 ? "court" : "garden";
  }
  return {
    landmarks,
    stops,
    rooms,
    locate,
    views: mahe ? maheViews : palaceViews,
    hotspots: mahe ? maheHotspots : palaceViewsByRoom,
  };
}
export const lakeTour = tour(false);
export const maheTour = tour(true);
export const palaceLocation = lakeTour.locate;
