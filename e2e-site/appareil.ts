import type { Locator, TestInfo } from "@playwright/test";

/**
 * A phone: a project with touch, whatever the browser (Edge's Pixel 7, WebKit's iPhone, Firefox with a phone-sized window
 * and touch). The tests that depend on it ask the project, never its name.
 */
export const telephone = (info: TestInfo): boolean => info.project.use.hasTouch === true;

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
