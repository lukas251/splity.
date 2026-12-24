import type { Clip } from '../core/history';
import type { Segment } from '../core/plan';
import { pickSample, type Sample } from './preview.web';
import type { SplitProgress, Video } from './types';

/** Browser preview only. It shows the real screens but does not write any clip. */
export const isPreview = true;
export const clipUri = (file: string) => file;
export const openAppSettings = () => {};

function frames(uri: string, times: number[]): Promise<{ duration: number; images: (string | null)[] }> {
  return new Promise((resolve, reject) => {
    const el = document.createElement('video');
    el.muted = true;
    el.playsInline = true;
    el.preload = 'auto';
    el.src = uri;
    el.onerror = () => reject(Object.assign(new Error('unreadable'), { code: 'ERR_UNREADABLE' }));
    el.onloadeddata = async () => {
      const images: (string | null)[] = [];
      const canvas = document.createElement('canvas');
      const scale = 480 / Math.max(el.videoWidth, el.videoHeight);
      canvas.width = el.videoWidth * scale;
      canvas.height = el.videoHeight * scale;
      for (const time of times) {
        await new Promise((done) => {
          el.onseeked = done;
          el.currentTime = Math.min(time + 0.1, el.duration - 0.05);
        });
        canvas.getContext('2d')?.drawImage(el, 0, 0, canvas.width, canvas.height);
        images.push(canvas.toDataURL('image/jpeg', 0.8));
      }
      resolve({ duration: el.duration, images });
    };
  });
}

const samples = new Map<string, Sample>();

/** One small image every 5 seconds of a sample, all in a single file. */
async function sampleFrames(sample: Sample, times: number[]): Promise<string[]> {
  const sheet = new Image();
  sheet.src = `demo/${sample.name}.jpg`;
  await sheet.decode();
  const canvas = document.createElement('canvas');
  canvas.width = 216;
  canvas.height = 384;
  return times.map((time) => {
    const i = Math.min(Math.round(time / 5), Math.floor((sample.duration - 1) / 5));
    canvas.getContext('2d')?.drawImage(sheet, (i % 12) * 108, Math.floor(i / 12) * 192, 108, 192, 0, 0, 216, 384);
    return canvas.toDataURL('image/jpeg', 0.85);
  });
}

export async function pickVideo(onImport: () => void): Promise<Video | null> {
  const picked = await pickSample();
  if (!picked) return null;
  onImport();
  if (picked instanceof File) {
    const uri = URL.createObjectURL(picked);
    const { duration, images } = await frames(uri, [1]);
    return { uri, duration, size: picked.size, thumb: images[0] };
  }
  const [response, [thumb]] = await Promise.all([fetch(`demo/${picked.name}.mp4`), sampleFrames(picked, [0])]);
  if (!response.ok) throw new Error('sample missing');
  const uri = URL.createObjectURL(new Blob([await response.arrayBuffer()], { type: 'video/mp4' }));
  samples.set(uri, picked);
  return { uri, duration: picked.duration, size: picked.size, thumb };
}

export const keyframeBefore = (_video: Video) => async (seconds: number) => Math.floor(seconds + 1e-9);

let cancelled = false;
export const cancelSplit = () => {
  cancelled = true;
};

export async function splitVideo(video: Video, _id: string, segments: Segment[], onProgress: (p: SplitProgress) => void): Promise<Clip[]> {
  cancelled = false;
  const sample = samples.get(video.uri);
  const starts = segments.map((s) => s.start);
  const images = sample ? await sampleFrames(sample, starts) : (await frames(video.uri, starts)).images;
  for (let index = 0; index < segments.length; index++) {
    for (let step = 1; step <= 10; step++) {
      await new Promise((r) => setTimeout(r, Math.min(60, 4000 / segments.length / 10)));
      if (cancelled) throw Object.assign(new Error('cancelled'), { code: 'ERR_CANCELLED' });
      onProgress({ index, progress: step / 10 });
    }
  }
  return segments.map((s, i) => ({
    file: `${video.uri}#t=${s.start},${s.end}`,
    thumb: images[i],
    duration: s.end - s.start,
  }));
}

export const deleteSplit = async (_id: string) => {};
export const deleteImports = (_keep?: string) => {};
/** Shows the progress; nothing is saved. */
export const saveToPhotos = async (clips: Clip[], onProgress: (done: number) => void) => {
  for (let done = 1; done <= clips.length; done++) {
    await new Promise((r) => setTimeout(r, Math.min(220, 3000 / clips.length)));
    onProgress(done);
  }
};
