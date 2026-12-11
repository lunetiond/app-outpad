import { strings as enStrings } from "./en";
import { strings as idStrings } from "./id";
import type { Language } from "../lib/types";

export const strings: { [K in keyof typeof idStrings]: string } = { ...idStrings };

export function setLanguage(language: Language): void {
  Object.assign(strings, language === "en" ? enStrings : idStrings);
}
