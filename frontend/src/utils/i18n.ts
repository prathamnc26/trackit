const messages = {
  en: {
    appName: 'TrackIt',
    tagline: 'Personal Finance OS',
    nav: {
      dashboard: 'Dashboard',
      transactions: 'Transactions',
      budgets: 'Budgets',
      analytics: 'Analytics',
      categories: 'Categories',
      settings: 'Settings',
    },
  },
} as const;

export type SupportedLanguage = keyof typeof messages;

export function t(lang: SupportedLanguage = 'en') {
  return messages[lang] || messages.en;
}
