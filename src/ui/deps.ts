/** Picks the real 3D scene and audio, or flat stand-ins with ?fake=1 (used by the UI walk-through). */
import type { GameAudio } from '../audio';
import type { Pose, SceneAPI, Target, View } from '../types';

export const FAKE = new URLSearchParams(location.search).get('fake') === '1';

// glob rather than a literal import, so ?fake=1 still runs in a tree where a module is missing
const real = import.meta.glob(['../scene/index.ts', '../audio/index.ts']);

export interface Deps { scene: SceneAPI; audio: GameAudio; bestView: (t: Target, p: Pose) => View }

export async function loadDeps(canvas: HTMLCanvasElement): Promise<Deps> {
  if (FAKE) {
    const [s, a] = await Promise.all([import('./fakes/scene'), import('./fakes/audio')]);
    return { scene: s.createScene(canvas), audio: a.createAudio(), bestView: s.bestView };
  }
  const [s, a] = (await Promise.all([real['../scene/index.ts'](), real['../audio/index.ts']()])) as [
    { createScene: (c: HTMLCanvasElement) => SceneAPI; bestView: Deps['bestView'] },
    { createAudio: () => GameAudio },
  ];
  return { scene: s.createScene(canvas), audio: a.createAudio(), bestView: s.bestView };
}
