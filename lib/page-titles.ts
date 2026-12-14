/** Browser tab titles that name what the page is for. */
export const CUSTOM_TITLES: Record<string, string> = {
  build: "Build My Own Website",
  template: "Request a Custom Template",
  website: "Request a Complete Website",
};

export const pageTitle = (name: string) => `${name} | Invitation Sites`;

export function authTitle(action: string, about: string | string[] | undefined) {
  const custom = typeof about === "string" && Object.hasOwn(CUSTOM_TITLES, about) ? CUSTOM_TITLES[about] : "";
  return pageTitle(custom ? `${action}: ${custom}` : action);
}
