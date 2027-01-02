import { CalendarDays, Heart, Moon, Shield, Utensils, Droplet, Baby } from "lucide-react";

export type Answers = Record<string, string>;
export type Question = {
  id: string;
  title: string;
  choices?: string[];
  multiple?: boolean;
  hint?: string;
  input?: "date" | "number";
  range?: [number, number];
  adult?: boolean;
  show?: (answers: Answers) => boolean;
  exclusive?: string[];
};

const yesNo = ["Yes", "No"];
const unsure = [...yesNo, "Not sure"];
const select = (id: string, title: string, choices: string[], hint?: string): Question => ({ id, title, choices, hint });
const multi = (id: string, title: string, choices: string[], exclusive: string[] = []): Question =>
  ({ id, title, choices, multiple: true, exclusive });
const number = (id: string, title: string, range: [number, number]): Question =>
  ({ id, title, range, input: "number" });

const interests = ["Understand desire across my cycle", "Learn about masturbation", "Learn about PCOS and endometriosis", "Understand discharge", "Manage symptoms and moods", "Learn about orgasm"];
const period = [
  select("feelings", "How do you feel about your period?", ["Mixed feelings", "Embarrassed", "Frustrated", "I want to understand it better", "Comfortable with it"]),
  select("knowledge", "How much do you know about periods?", ["A lot", "Some, with more to learn", "Very little", "I’m new to periods"]),
  select("regularity", "Are your periods regular?", unsure, "Think about the time between the starts of your periods."),
  { id: "start", title: "When did your last period begin?", input: "date", hint: "Skip if you don’t remember. You can add a date later." } as Question,
  number("duration", "How many days did it last?", [1, 20]),
  number("length", "How many days are usually between periods?", [15, 120]),
  select("flow", "How heavy was the flow?", ["Light", "Medium", "Heavy", "Spotting"]),
];
const birthControl = select("method", "Which birth control do you use?", [
  "None", "Pill, patch or ring", "Progestin-only pill", "Implant or injection", "Hormonal IUD",
  "Copper IUD", "Condoms", "Withdrawal", "Tracking ovulation", "Other or prefer not to say",
]);
const conditions = multi("conditions", "Which conditions have you experienced?", [
  "Yeast infections", "UTIs", "Bacterial vaginosis", "PCOS", "Endometriosis", "Fibroids", "Not sure", "None",
], ["Not sure", "None"]);
const today = multi("today", "How are you feeling today?", ["Cramps", "Fatigue", "Bloating", "Tender breasts", "Backache", "None"], ["None"]);
const symptomCards = ["Fatigue", "Bloating", "Tender breasts", "Backache"].map(symptom =>
  select("today" + symptom, "Have you noticed " + symptom.toLowerCase() + " today?", yesNo));
const discharge = select("discharge", "Did you know discharge can change during your cycle?", yesNo);
const symptoms = multi("symptoms", "Which symptoms recur around your period?", [
  "Cramps", "Spotting", "Bloating", "Mood swings", "Headaches", "Fatigue", "Tender breasts", "Backache", "None",
], ["None"]);
const impacts = ["sleep", "skin", "energy or activity", "appetite or diet"].map(topic =>
  select("impact " + topic, "Does your cycle affect your " + topic + "?", unsure));
const mental = multi("mental", "What changes do you notice in your mental wellbeing?", [
  "Mood swings", "Anxiety", "Fatigue", "Irritability", "Low mood", "Diagnosed PMDD", "Nothing", "Not sure",
], ["Nothing", "Not sure"]);
const intimacy: Question[] = [
  { ...select("includeIntimacy", "Would you like to answer sexual health questions?", yesNo), adult: true },
  { ...multi("intimacyGoals", "What would you like to explore?", [
    "Orgasm", "Desire", "Intimacy", "Sex positions", "Comfort during sex", "Nothing", "Not currently sexually active",
  ], ["Nothing", "Not currently sexually active"]), adult: true, show: a => a.includeIntimacy === "Yes" },
  { ...multi("intimacyToday", "What would you like to record from the past 24 hours?", [
    "Protected sex", "Unprotected sex", "Masturbation", "High desire", "Orgasm", "No sex",
  ]), adult: true, show: a => a.includeIntimacy === "Yes" && !a.intimacyGoals?.includes("Not currently sexually active") },
];
const measurements = [number("height", "How tall are you? (cm)", [50, 300]), number("weight", "What is your weight? (kg)", [10, 500])];
const goal = (choices: string[]) => multi("focus", "What would you like help with?", choices);
const lifestyle = [
  select("wearable", "Do you wear a smartwatch or fitness tracker?", yesNo),
  ...measurements,
  multi("sleepGoals", "What would you like to improve about sleep?", ["Fall asleep faster", "Stay asleep", "Wake more rested", "Sleep quality", "Bedtime routine", "Nothing"], ["Nothing"]),
  select("sleepHours", "How much sleep do you usually get?", ["Under 6 hours", "6–7 hours", "7–9 hours", "9–10 hours", "Over 10 hours"]),
];
const conception: Question[] = [
  select("feeling", "How do you feel about trying to conceive?", ["Excited", "Unsure or unprepared", "Worried or stressed", "A mix of feelings"]),
  select("timing", "When are you hoping to start?", ["Already trying", "Soon", "Just exploring for now"]),
  { ...select("durationTrying", "How long have you been trying?", ["Just started", "Under 3 months", "3–6 months", "6–12 months", "Over a year"]), show: a => a.timing === "Already trying" },
  select("fertileDays", "Do you plan around estimated fertile days?", ["Yes", "No", "I’m unsure how to estimate them"]),
  period[2],
  select("historyPermission", "Would you like to discuss previous pregnancies?", yesNo, "The next question mentions pregnancy loss and termination. Choose No to skip it."),
  { ...select("history", "Is this your first time trying to conceive?", ["Yes", "No, I already have children", "No, I’ve experienced pregnancy loss or termination", "Prefer not to answer"]), show: a => a.historyPermission === "Yes" },
  ...period.slice(3),
  select("recentMethod", "Have you used contraception in the last six months?", ["No", "Still using it", "Pill", "IUD", "Condoms or another non-hormonal method", "Something else"]),
  multi("conditions", "Which reproductive health conditions apply?", ["Endometriosis", "PCOS", "Fibroids", "Not sure", "Other", "None"], ["None", "Not sure"]),
  select("bodySigns", "Would you like to learn about discharge and fertility?", yesNo),
  select("referral", "Did a healthcare professional recommend a tracking app?", yesNo),
  ...measurements,
  select("supplements", "Do you take prenatal supplements?", ["Folic acid", "Prenatal multivitamin", "Other", "None"]),
  select("checkup", "Have you had a pre-pregnancy check-up?", ["Yes", "Not yet", "Waiting for an appointment", "I didn’t think it was necessary"]),
  select("partner", "Has your partner made changes to prepare?", ["Yes", "I didn’t know about this", "Not involved in conception", "No partner", "No"]),
  select("diet", "How do you feel about your diet?", ["I’ve made changes", "I’d like to improve it", "I’m not sure where to start"]),
  { ...multi("conceptionTopics", "What would you like to know about sex and conception?", ["Sex positions", "Orgasm", "Using the bathroom or showering afterwards", "Lubricants", "Not having sex for conception", "No questions"], ["No questions", "Not having sex for conception"]), adult: true },
  multi("sleepGoals", "What would you like to improve about sleep?", ["Fall asleep faster", "Wake up easier", "Sleep through the night", "Nothing"], ["Nothing"]),
];
const pregnancy: Question[] = [
  select("datingMethod", "How would you like to set your pregnancy timeline?", [
    "I know my estimated due date", "I know when my last period began", "I know my pregnancy week", "I’ll add this later",
  ], "This creates an estimated timeline for your journal. You can change it later."),
  { id: "due", input: "date", title: "What is your estimated due date?", hint: "Use the date shared by your care team if you have one.", show: a => a.datingMethod === "I know my estimated due date" } as Question,
  { id: "start", input: "date", title: "When did your last period begin?", hint: "Used only to estimate a due date. Skip if you do not know.", show: a => a.datingMethod === "I know when my last period began" } as Question,
  { id: "pregnancyWeek", input: "number", range: [1, 41], title: "How many full weeks of pregnancy have you completed?", hint: "Use the week your care team gave you, if available.", show: a => a.datingMethod === "I know my pregnancy week" } as Question,
  { id: "pregnancyWeekDay", input: "number", range: [0, 6], title: "How many days into that week?", hint: "If skipped, the estimate uses zero additional days.", show: a => a.datingMethod === "I know my pregnancy week" && !!a.pregnancyWeek } as Question,
  goal(["Follow my timeline", "Record symptoms", "Keep appointment notes", "Learn about each stage", "Support sleep and wellbeing"]),
  select("careTeam", "Are you receiving pregnancy care?", ["Yes, I have a care team", "I’m arranging care", "Not currently", "Prefer not to say"]),
  { ...select("careSource", "Where did your estimated date come from?", ["A healthcare professional", "Ultrasound", "My own estimate", "I’m not sure"], "Optional context for your own records."), show: a => Boolean(a.due || a.start || a.pregnancyWeek) } as Question,
  multi("pregnancyTopics", "What would you like Sakhi to help you keep track of?", [
    "Symptoms and how I feel", "Appointments and questions", "Sleep and energy", "Nutrition and hydration", "Movement", "Medication or supplements", "Baby’s development", "Nothing for now",
  ], ["Nothing for now"]),
  multi("pregnancyToday", "What would you like to note today?", [
    "Nausea", "Fatigue", "Sleep", "Mood", "Appetite", "Movement", "Appointment", "Nothing today",
  ], ["Nothing today"]),
  select("pregnancySupport", "Would reminders or a weekly check-in be useful?", ["A gentle weekly check-in", "Reminders I can choose", "Neither right now"]),
  ...measurements,
];

export const tracks = {
  wellbeing: { title: "Wellbeing & discharge", icon: Moon, destination: "/health/journal", questions: [
    goal(["Manage symptoms and moods", "Understand discharge", "Learn about PCOS and endometriosis", "Track my energy", "Learn about desire across my cycle", "Learn about orgasm"]),
    ...period, birthControl, conditions, today, discharge, symptoms, ...impacts, mental, ...intimacy, ...lifestyle,
  ] },
  contraception: { title: "Contraception", icon: Shield, destination: "/health/journal", questions: [
    goal(["Compare birth control methods", "Understand my cycle", "Record contraception", "Understand discharge"]),
    ...period, birthControl, conditions, ...symptomCards, discharge, symptoms, ...impacts, mental, ...intimacy, ...lifestyle,
  ] },
  intimacy: { title: "Sexual wellbeing", icon: Heart, destination: "/learn", questions: [
    goal(interests), ...period, birthControl, conditions, today, discharge, symptoms, ...impacts, mental, ...intimacy, ...lifestyle,
  ] },
  cycle: { title: "Period & cycle", icon: CalendarDays, destination: "/health/tracker", questions: [
    goal(["Record periods", "Understand symptoms", "Learn about my cycle", "Track mood and energy"]),
    ...period, birthControl, conditions, today, discharge, symptoms, ...impacts, mental, ...intimacy, ...lifestyle,
  ] },
  conception: { title: "Trying to conceive", icon: Baby, destination: "/tools/ovulation-calculator", questions: conception },
  pregnancy: { title: "Track pregnancy", icon: Baby, destination: "/health/journal", questions: pregnancy },
  nutrition: { title: "Weight & nutrition", icon: Utensils, destination: "/health/nutrition", questions: [
    goal(["Log meals", "Track movement", "Track changes in weight"]), ...lifestyle,
    select("dietType", "What is your diet preference?", ["Vegetarian", "Non-vegetarian", "Vegan", "Vegetarian with eggs", "Other"]),
    select("activity", "How active are you?", ["Mostly sitting", "Light movement", "Moderately active", "Active", "Very active"]),
  ] },
  discharge: { title: "Understand discharge", icon: Droplet, destination: "/health/journal", questions: [
    discharge, ...period, birthControl, conditions, today, symptoms, ...impacts, mental, ...intimacy, ...lifestyle,
  ] },
};

export type Track = keyof typeof tracks;
export const trackKeys = Object.keys(tracks) as Track[];

export function questionsFor(track: Track, answers: Answers, adult: boolean) {
  const questions: Question[] = tracks[track].questions;
  return questions.filter(q => (!q.adult || adult) && (!q.show || q.show(answers))).map(q => {
    if (q.id !== "focus" || adult) return q;
    return { ...q, choices: q.choices?.filter(item => !/orgasm|desire|masturbation/i.test(item)) };
  });
}
