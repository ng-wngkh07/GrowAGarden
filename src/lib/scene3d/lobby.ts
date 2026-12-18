import type { AnimationClip } from "three";

// Never substitute a motion, attack, fall, or bind pose for a resting loop.
export function lobbyClipName(name: string) {
  const parts = name.toLowerCase().split(/[\/|]/);
  return (
    parts.some((part) =>
      /^(idle(show)?|bankaiidle|standing|waiting(animation)?|breath(ing)?|survey|\d*aidle|stand_?idle|.*defaultwait\d*_loop|.*battlewait\d*_loop|.*defaultidle\d*)$/.test(
        part.trim()
      )
    ) && !/fall|attack|jump|dizzy|run|walk|hit|strike|fight|slash|damage|crouch|guard|roll|turn|down|sleep/i.test(name)
  );
}

export function pickLobbyClip(clips: AnimationClip[]) {
  const candidates = clips.filter(clip =>
    lobbyClipName(clip.name) && clip.duration > 0 &&
    clip.tracks.some(track => {
      if (track.times.length < 3) return false;
      const stride = track.getValueSize();
      return track.values.some((value, i) => Math.abs(value - track.values[i % stride]) > 1e-5);
    })
  );
  return candidates.find(c => /^idle$/i.test(c.name)) ?? candidates[0] ?? null;
}

// Advance an absolute deadline so fractional refresh intervals are retained.
export function nextLobbyFrame(now: number, deadline: number) {
  const interval = 1000 / 60;
  if (now + .5 < deadline) return null;
  return (now - deadline >= interval ? now : deadline) + interval;
}
