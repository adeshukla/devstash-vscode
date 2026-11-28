export interface PublicApi {
  templateIds(): string[];
}

import { TEMPLATES } from "./lib/templates";

export function createApi(): PublicApi {
  return { templateIds: () => TEMPLATES.map((t) => t.id) };
}
