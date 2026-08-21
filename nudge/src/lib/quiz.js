/* ---------------------------------------------------------------
   Six questions. Every one is framed ABSTRACTLY — percentages,
   hypotheticals, no time pressure, no rupee figures moving on a
   screen. That's deliberate, and it's the whole thesis:

   people forecast their own reaction to loss badly, so a calm
   questionnaire and a live drawdown measure two different things.

   Say this out loud in the pitch. It is a real behavioural finding,
   not a rigged quiz — and saying it first stops a judge accusing
   you of rigging it.

   score: 0 (most risk-averse) .. 100 (most risk-seeking)
   weight: questions about behaviour under loss count double, because
           those are the ones the Drawdown Room directly tests.
   --------------------------------------------------------------- */

export const QUESTIONS = [
  {
    id: "q1",
    weight: 2,
    prompt: "Your ₹10,00,000 portfolio falls to ₹7,00,000 in a single month. What do you do?",
    note: "Assume nothing else in your life has changed.",
    options: [
      { label: "Sell everything and move to FD", score: 0 },
      { label: "Sell part of it and wait", score: 30 },
      { label: "Hold and stop checking", score: 70 },
      { label: "Invest more at lower prices", score: 100 },
    ],
  },
  {
    id: "q2",
    weight: 2,
    prompt: "How far can your portfolio fall before you'd lose sleep over it?",
    options: [
      { label: "5%", score: 5 },
      { label: "15%", score: 35 },
      { label: "30%", score: 70 },
      { label: "50% or more", score: 100 },
    ],
  },
  {
    id: "q3",
    weight: 1,
    prompt: "Pick the portfolio you'd rather hold for ten years.",
    options: [
      { label: "6–8% a year, almost never falls", score: 10 },
      { label: "9–11% a year, falls 10% some years", score: 40 },
      { label: "12–14% a year, falls 25% some years", score: 75 },
      { label: "15%+ a year, can halve in a bad year", score: 100 },
    ],
  },
  {
    id: "q4",
    weight: 1,
    prompt: "When do you need this money?",
    options: [
      { label: "Within 2 years", score: 5 },
      { label: "3–5 years", score: 35 },
      { label: "6–10 years", score: 75 },
      { label: "Over 10 years", score: 100 },
    ],
  },
  {
    id: "q5",
    weight: 2,
    prompt: "The headline reads: \"Markets crash 8% in a day — worst since 2008.\" Your first move?",
    options: [
      { label: "Open the app and start selling", score: 0 },
      { label: "Check the damage, then decide over the week", score: 35 },
      { label: "Read it and carry on with the day", score: 75 },
      { label: "Check whether my SIP can be increased", score: 100 },
    ],
  },
  {
    id: "q6",
    weight: 1,
    prompt: "How much of your own money have you had invested in equity markets?",
    options: [
      { label: "None yet", score: 20 },
      { label: "A small amount, under a year", score: 40 },
      { label: "A meaningful amount, 1–3 years", score: 65 },
      { label: "Through at least one real crash", score: 90 },
    ],
  },
];
