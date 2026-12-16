/** English editorial scope for the existing number-selector page.
 * Implementation evidence: lib/horoscope/content.ts#numerologyContent and
 * lib/horoscope/constants.ts#numerology-monthly. This is not a new method.
 */
export const numerologyMonthlyGuide = {
  heading: "How to use the monthly number reading",
  intro: "Start with the scope of the reading before interpreting a number. The monthly page and the birth-date or name calculators answer different questions.",
  sections: {
    scope: {
      question: "Is this a Personal Month calculation?",
      answer: "No. This page lets you select a number from 1 to 9 and read general reflection prompts associated with it. It does not use your name, birth date or the calendar month to calculate a personal result. The displayed theme is symbolic guidance, not an individual forecast."
    },
    number: {
      question: "How do I choose a number for this reading?",
      answer: "You can explore any of the nine number themes. If you want to check a number derived from your recorded birth date, use the separate Life Path and Destiny Number calculator and read its calculation steps. The Name Number calculator uses the spelling you enter under its stated letter-value method. Keep those methods distinct when comparing results; choosing a number here does not establish a prediction."
    }
  },
  links: [
    { href: "/free-calculators/destiny-number-calculator", label: "Check a birth-date number and its method" },
    { href: "/free-calculators/name-number-calculator", label: "Check a name number and its method" }
  ]
} as const;
