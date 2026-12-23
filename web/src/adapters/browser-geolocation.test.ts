import { afterEach, describe, expect, it, vi } from 'vitest';

import { createBrowserGeolocator } from './browser-geolocation.js';

describe('browser geolocation', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('resolves unavailable when the browser blocks access to the API', async () => {
    vi.stubGlobal('navigator', {
      get geolocation(): never {
        throw new DOMException('Blocked', 'SecurityError');
      },
    });
    await expect(createBrowserGeolocator().locate()).resolves.toEqual({ kind: 'unavailable' });
  });

  it('allows a retry after the browser throws while starting a request', async () => {
    const locator = createBrowserGeolocator();
    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition: vi
          .fn()
          .mockImplementationOnce(() => {
            throw new Error('Unavailable');
          })
          .mockImplementationOnce((success: PositionCallback) => {
            success({ coords: { longitude: 24, latitude: 42 } } as GeolocationPosition);
          }),
      },
    });
    await expect(locator.locate()).resolves.toEqual({ kind: 'unavailable' });
    await expect(locator.locate()).resolves.toEqual({ kind: 'fix', lon: 24, lat: 42 });
  });
});
