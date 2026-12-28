// Shared by the browser, listening server and recording tools.
export const LANGUAGES = {
  en: { label: 'English', code: 'en-IN', listening: 'hi-IN', font: 'Latin' },
  hi: { label: 'हिन्दी', code: 'hi-IN', listening: 'hi-IN', font: 'Devanagari' },
  mr: { label: 'मराठी', code: 'mr-IN', listening: 'mr-IN', font: 'Devanagari' },
  bn: { label: 'বাংলা', code: 'bn-IN', listening: 'bn-IN', font: 'Bangla' },
  te: { label: 'తెలుగు', code: 'te-IN', listening: 'te-IN', font: 'Telugu' },
  gu: { label: 'ગુજરાતી', code: 'gu-IN', listening: 'gu-IN', font: 'Gujarati' },
};
export const LANGUAGE_CODES = Object.keys(LANGUAGES);
