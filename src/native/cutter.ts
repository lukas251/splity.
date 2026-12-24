import { File, Paths, Directory } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { requireNativeModule, type NativeModule } from 'expo';
import { Linking } from 'react-native';
import type { Clip } from '../core/history';
import type { Segment } from '../core/plan';
import type { Video, SplitProgress } from './types';

type Events = {
  onSplitProgress: (e: SplitProgress) => void;
  onSaveProgress: (e: { done: number }) => void;
};

declare class SplityCutter extends NativeModule<Events> {
  clipsUrl: string;
  inspect(uri: string): Promise<{ duration: number; size: number; thumb: string | null }>;
  keyframeBefore(uri: string, seconds: number): Promise<number>;
  split(uri: string, id: string, starts: number[], ends: number[]): Promise<Clip[]>;
  cancel(): void;
  deleteSplit(id: string): Promise<void>;
  saveToPhotos(files: string[]): Promise<void>;
}

const native = requireNativeModule<SplityCutter>('SplityCutter');

export const isPreview = false;
export const clipUri = (file: string) => native.clipsUrl.replace(/\/?$/, '/') + file;
export const openAppSettings = () => Linking.openSettings();

/** Opens the system picker and imports the original file, never a converted copy. */
export async function pickVideo(onImport: () => void): Promise<Video | null> {
  onImport();
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['videos'],
    videoExportPreset: ImagePicker.VideoExportPreset.Passthrough,
    preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Current,
    shouldDownloadFromNetwork: true,
  });
  if (result.canceled) return null;
  const { uri } = result.assets[0];
  return { uri, ...(await native.inspect(uri)) };
}

export const keyframeBefore = (video: Video) => (seconds: number) => native.keyframeBefore(video.uri, seconds);

export async function splitVideo(video: Video, id: string, segments: Segment[], onProgress: (p: SplitProgress) => void) {
  const sub = native.addListener('onSplitProgress', onProgress);
  try {
    return await native.split(video.uri, id, segments.map((s) => s.start), segments.map((s) => s.end));
  } finally {
    sub.remove();
  }
}

export const cancelSplit = () => native.cancel();
export const deleteSplit = (id: string) => native.deleteSplit(id);

export async function saveToPhotos(clips: Clip[], onProgress: (done: number) => void) {
  const sub = native.addListener('onSaveProgress', (e) => onProgress(e.done));
  try {
    await native.saveToPhotos(clips.map((c) => c.file));
  } finally {
    sub.remove();
  }
}

/** The picker leaves a copy of the source in the cache, and it can weigh several GB. */
export function deleteImports(keep?: string) {
  const folder = new Directory(Paths.cache, 'ImagePicker');
  if (!folder.exists) return;
  for (const item of folder.list()) {
    if (item instanceof File && item.uri !== keep) item.delete();
  }
}
