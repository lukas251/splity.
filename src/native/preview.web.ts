type DialogButton = { text: string; onPress?: () => void; style?: string };
export type Sample = { name: string; label: string; duration: number; size: number };

/** Sample videos of the clickable preview. Sizes are what an iPhone would produce. */
export const SAMPLES: Sample[] = [
  { name: 'plage', label: 'Plage', duration: 402, size: 1_240_000_000 },
  { name: 'ville', label: 'Ville', duration: 738, size: 2_310_000_000 },
  { name: 'rando', label: 'Rando', duration: 95, size: 296_000_000 },
];

const time = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function overlay(kind: string, onDismiss: () => void) {
  const before = document.activeElement as HTMLElement | null;
  const layer = el('div', `layer ${kind}`);
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-modal', 'true');
  const close = () => {
    layer.remove();
    before?.focus?.();
  };
  layer.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { close(); onDismiss(); }
  });
  layer.addEventListener('click', (e) => {
    if (e.target === layer && kind === 'sheet') { close(); onDismiss(); }
  });
  (document.getElementById('phone') ?? document.body).append(layer);
  return { layer, close };
}

/** Browsers block alert() in embedded pages, so the preview draws its own. */
export function previewDialog(title: string, body: string | undefined, buttons: DialogButton[]) {
  const { layer, close } = overlay('alert', () => {});
  const box = el('div', 'box');
  box.append(el('strong', '', title));
  if (body) box.append(el('p', '', body));
  const row = el('div', 'actions');
  for (const b of buttons) {
    const button = el('button', b.style ?? '', b.text);
    button.onclick = () => { close(); b.onPress?.(); };
    row.append(button);
  }
  box.append(row);
  layer.append(box);
  row.querySelector('button')?.focus();
}

/** Stands in for the iOS photo picker. */
export function pickSample(): Promise<Sample | File | null> {
  return new Promise((resolve) => {
    const { layer, close } = overlay('sheet', () => resolve(null));
    const finish = (value: Sample | File | null) => { close(); resolve(value); };
    const box = el('div', 'box');
    const head = el('div', 'head');
    const cancel = el('button', '', 'Annuler');
    cancel.onclick = () => finish(null);
    head.append(cancel, el('strong', '', 'Vidéos'), el('span', ''));
    const grid = el('div', 'grid');
    for (const sample of SAMPLES) {
      const tile = el('button', 'tile');
      tile.setAttribute('aria-label', `${sample.label}, ${time(sample.duration)}`);
      tile.style.backgroundImage = `url(demo/${sample.name}.jpg)`;
      tile.append(el('span', '', time(sample.duration)));
      tile.onclick = () => finish(sample);
      grid.append(tile);
    }
    const input = el('input', '');
    input.type = 'file';
    input.accept = 'video/*';
    input.hidden = true;
    input.onchange = () => input.files?.[0] && finish(input.files[0]);
    const own = el('button', 'own', 'Prendre une vidéo de cet appareil');
    own.onclick = () => input.click();
    box.append(head, grid, own, input, el('p', '', 'Maquette : ces vidéos sont des exemples. Rien n’est envoyé ni enregistré.'));
    layer.append(box);
    cancel.focus();
  });
}
