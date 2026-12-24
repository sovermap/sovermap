import { expect, type Locator, type Page, type TestInfo } from "@playwright/test";

/**
 * A phone: a project with touch, whatever the browser (Edge's Pixel 7, WebKit's iPhone, Firefox with a phone-sized window
 * and touch). The tests that depend on it ask the project, never its name.
 */
export const telephone = (info: TestInfo): boolean => info.project.use.hasTouch === true;

/**
 * Two common screens whose pixels do not fall on the page's own, where a line or a box may jump by a part of a pixel: one
 * of 2560 px at Windows' 150 %, and a phone of 1080 px at 2.5.
 */
export const ECRAN_A_150 = { viewport: { width: 1707, height: 800 }, deviceScaleFactor: 1.5 };
export const TELEPHONE_DE_432 = { viewport: { width: 432, height: 800 }, deviceScaleFactor: 2.5 };

/**
 * The page once its code has run: the header's menu says so (components/coque/MenuTelephone.tsx). It runs after the load
 * event, up to a second later on a slow machine, and React then writes the page again if a test has changed it by hand.
 */
export async function codeLance(page: Page): Promise<void> {
  await expect(page.locator("details.navigation-compacte")).toHaveAttribute("data-pret", "oui");
}

/**
 * Types a text as a person does, key by key, after emptying the field. Playwright's `fill` leaves a field that React
 * controls unchanged in Firefox (the value is set without the input event React hears): a person who types is heard.
 */
export async function saisir(champ: Locator, texte: string): Promise<void> {
  await champ.click();
  await champ.press("ControlOrMeta+a");
  await champ.press("Backspace");
  await champ.pressSequentially(texte);
}
