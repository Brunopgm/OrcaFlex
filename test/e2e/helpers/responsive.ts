import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'

/** Minimum touch target size (px) from docs/business/spec.md. */
export const MIN_TARGET = 44

/**
 * Checks the visible screen: the page must not scroll sideways, every visible control must be at
 * least 44 × 44 px (a control inside a <label> counts the label's size, the label being the target),
 * and no control may stick out of the viewport unless it sits in a box that scrolls sideways on
 * purpose (the items table). Dialogs are fixed, so the page width alone would not catch them.
 */
export async function expectResponsive(page: Page) {
  // Dialogs open with a zoom animation; measure only once it has finished.
  await page.waitForFunction(() => document.getAnimations().every(animation => animation.playState !== 'running'))

  const report = await page.evaluate((min) => {
    const root = document.documentElement
    const selector = 'a[href], button, input:not([type="hidden"]), select, textarea, [role="tab"], [role="option"], [role="combobox"]'
    const small: string[] = []
    const offScreen: string[] = []
    // Only tables scroll sideways on purpose. (Any box that scrolls vertically also reports
    // overflow-x: auto, so computed styles can't tell the intended side scrollers apart.)
    const inSideScroller = (element: Element) => element.closest('table') !== null

    for (const element of document.querySelectorAll<HTMLElement>(selector)) {
      const target = element.closest('label') ?? element
      const box = target.getBoundingClientRect()
      const style = getComputedStyle(element)
      const hidden = box.width === 0 || box.height === 0 || style.visibility === 'hidden'
        || element.closest('[aria-hidden="true"], [inert]') !== null || element.classList.contains('sr-only')
      if (hidden) continue
      const name = `${element.tagName.toLowerCase()} "${element.getAttribute('aria-label') ?? element.textContent?.trim().slice(0, 40) ?? ''}"`
      if (box.width < min - 0.5 || box.height < min - 0.5) {
        small.push(`${name} ${Math.round(box.width)}×${Math.round(box.height)}`)
      }
      if ((box.left < -0.5 || box.right > root.clientWidth + 0.5) && !inSideScroller(target)) {
        offScreen.push(`${name} ${Math.round(box.left)}→${Math.round(box.right)}`)
      }
    }

    return { overflows: root.scrollWidth > root.clientWidth, small, offScreen }
  }, MIN_TARGET)

  expect(report.overflows, 'page scrolls horizontally').toBe(false)
  expect(report.small, `touch targets under ${MIN_TARGET} px`).toEqual([])
  expect(report.offScreen, 'controls outside the viewport').toEqual([])
}
