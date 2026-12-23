import { deflationPlan, type GameAudio } from '../../audio';

/** Silent, but it keeps a list of what would have been heard (window.__heard) for the playtest bot. */
export function createAudio(): GameAudio {
  let muted = false;
  const heard: string[] = [];
  Object.assign(window, { __heard: heard });
  const note = (name: string) => () => { heard.push(name); };
  const nothing = () => {};
  return {
    unlock: nothing, sfx: nothing, startMonitor: nothing, stopMonitor: nothing, flatline: note('flatline'),
    auscultate: note('auscultate'), stopAuscultate: nothing, percuss: note('percuss'), setFlow: nothing,
    hammer: note('hammer'), fork: note('fork'), forkStop: nothing, velcro: note('velcro'), pump: note('pump'),
    deflate: (s, d) => { heard.push('deflate'); return deflationPlan(s, d); }, stopDeflate: nothing,
    purr: note('purr'), stopPurr: nothing,
    setMuted: (b) => { muted = b; },
    get muted() { return muted; },
  };
}
