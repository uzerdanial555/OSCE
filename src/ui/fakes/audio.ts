import type { AudioAPI } from '../../types';

export function createAudio(): AudioAPI {
  let muted = false;
  const nothing = () => {};
  return {
    unlock: nothing, sfx: nothing, startMonitor: nothing, stopMonitor: nothing, flatline: nothing,
    auscultate: nothing, stopAuscultate: nothing, percuss: nothing, setFlow: nothing,
    setMuted: (b) => { muted = b; },
    get muted() { return muted; },
  };
}
