/** Браузер держит мало WebGL-контекстов, поэтому глубину включаем у самых заметных карточек. */
const MAX_DEPTH_SLOTS = 12;

type Client = {
  root: HTMLElement;
  visible: boolean;
  live: boolean;
  setLive: (live: boolean) => void;
};

const clients = new Set<Client>();
let frame = 0;
let listening = false;

function visibleArea(root: HTMLElement) {
  const rect = root.getBoundingClientRect();
  const width = Math.max(0, Math.min(rect.right, window.innerWidth) - Math.max(rect.left, 0));
  const height = Math.max(0, Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0));
  return width * height;
}

function reconcile() {
  frame = 0;
  const ranked = [...clients].sort((a, b) => visibleArea(b.root) - visibleArea(a.root));
  let used = 0;
  for (const client of ranked) {
    const area = client.visible ? visibleArea(client.root) : 0;
    const live = area > 2400 && used < MAX_DEPTH_SLOTS;
    if (live) used += 1;
    if (client.live === live) continue;
    client.live = live;
    client.setLive(live);
  }
}

function schedule() {
  if (frame) return;
  frame = requestAnimationFrame(reconcile);
}

function ensureListen() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  window.addEventListener("scroll", schedule, { passive: true, capture: true });
  window.addEventListener("resize", schedule);
}

export function watchDepthSlot(root: HTMLElement, setLive: (live: boolean) => void) {
  ensureListen();
  const client: Client = { root, visible: false, live: false, setLive };
  clients.add(client);
  const observer = new IntersectionObserver(
    (entries) => {
      const entry = entries[0];
      client.visible = Boolean(entry?.isIntersecting);
      schedule();
    },
    { rootMargin: "80px", threshold: 0.05 },
  );
  observer.observe(root);
  schedule();
  return () => {
    observer.disconnect();
    clients.delete(client);
    if (client.live) setLive(false);
    schedule();
  };
}
