import type { Page } from 'puppeteer-core';

export async function placeDetails(tab: Page, name: string, count: number) {
  await tab.waitForFunction(
    (name, count) =>
      [...document.querySelectorAll('.place-search-name')].filter((el) => el.textContent === name)
        .length === count,
    { timeout: 5000 },
    name,
    count,
  );
  return tab.$$eval(
    '.place-search-option',
    (options, name) =>
      options
        .filter((el) => el.querySelector('.place-search-name')?.textContent === name)
        .map((el) => el.querySelector('.place-search-detail')?.textContent),
    name,
  );
}

export async function stepToPlace(
  tab: Page,
  index: number,
  key: 'ArrowDown' | 'ArrowUp' = 'ArrowDown',
): Promise<void> {
  await tab.keyboard.press(key);
  const id = 'place-search-results-' + String(index);
  await tab.waitForFunction(
    (target) => {
      const box = document.getElementById('place-search-results');
      const option = document.getElementById(target);
      if (!box || !option) return false;
      const rect = option.getBoundingClientRect();
      const bounds = box.getBoundingClientRect();
      return (
        document.activeElement?.getAttribute('aria-activedescendant') === target &&
        option.getAttribute('aria-selected') === 'true' &&
        rect.top >= Math.max(0, bounds.top) - 1 &&
        rect.bottom <= Math.min(innerHeight, bounds.bottom) + 1
      );
    },
    { timeout: 5000 },
    id,
  );
}
