import { afterEach, describe, expect, it, vi } from 'vitest';

import { createBrowserAudioCue } from './audio-cue.js';

describe('the optional new-signal chime', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('retries a rejected resume on the next opted-in gesture without queuing a chime', async () => {
    const gestures = new EventTarget();
    vi.stubGlobal('window', {
      addEventListener: (type: string, handler: EventListener, capture: boolean) =>
        gestures.addEventListener(type, handler, { capture }),
      removeEventListener: (type: string, handler: EventListener, capture: boolean) =>
        gestures.removeEventListener(type, handler, { capture }),
    });
    const resume = vi
      .fn()
      .mockRejectedValueOnce(new Error('Blocked'))
      .mockResolvedValueOnce(undefined);
    const oscillator = vi.fn(() => {
      throw new Error('No audio device');
    });
    let state = 'suspended';
    vi.stubGlobal(
      'AudioContext',
      class {
        get state() {
          return state;
        }
        resume = resume;
        createOscillator = oscillator;
      },
    );
    let enabled = true;
    const wanted = vi.fn(() => enabled);
    const cue = createBrowserAudioCue(wanted);
    gestures.dispatchEvent(new Event('pointerdown'));
    await Promise.resolve();
    cue.play();
    expect(oscillator).not.toHaveBeenCalled();
    enabled = false;
    gestures.dispatchEvent(new Event('keydown'));
    expect(resume).toHaveBeenCalledTimes(1);
    enabled = true;
    gestures.dispatchEvent(new Event('keydown'));
    expect(resume).toHaveBeenCalledTimes(2);
    state = 'running';
    await Promise.resolve();
    expect(oscillator).not.toHaveBeenCalled();
    wanted.mockClear();
    gestures.dispatchEvent(new Event('pointerdown'));
    gestures.dispatchEvent(new Event('keydown'));
    expect(wanted).not.toHaveBeenCalled();
    cue.play();
    expect(oscillator).toHaveBeenCalledTimes(1);
  });
});
