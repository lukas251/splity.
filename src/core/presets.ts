export type PresetId = 'instagram' | 'whatsapp' | 'snapchat' | 'tiktok' | 'custom';
export const PRESETS: { id: Exclude<PresetId, 'custom'>; seconds: number }[] = [
  { id: 'instagram', seconds: 60 },
  { id: 'whatsapp', seconds: 60 },
  { id: 'snapchat', seconds: 60 },
  { id: 'tiktok', seconds: 180 },
];
