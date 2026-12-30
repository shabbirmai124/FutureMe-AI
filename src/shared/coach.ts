import type { Snapshot, Intent, Answer } from "./types";
export const Coach = (() => {
  const version = "coach-1.0";
  function context(
    snapshot: Snapshot,
    path: number,
    goal: string,
    locale: string,
    intent: Intent,
  ) {
    return {
      path: ["current", "course", "freelance"][path],
      locale,
      goal,
      intent,
      weeklyMinutes: snapshot.inputs.weekly,
      facts: {
        expected: snapshot.result.expected[path].delta,
        downside: snapshot.result.downside[path].delta,
      },
    };
  }
  // Restrict generated text to curated bilingual phrases. No model output becomes HTML.
  const catalog = {
    reflection: [
      [
        "Keeping my routine gave me time to learn what I actually wanted to change.",
        "আগের রুটিন রেখে কী বদলাতে চাই তা বোঝার সময় পেয়েছিলাম।",
      ],
      [
        "Taking a course gave me a chance to practice. A raise still depended on my employer.",
        "কোর্স করে অনুশীলনের সুযোগ পেয়েছিলাম। বেতন বৃদ্ধি তখনও নিয়োগকর্তার সিদ্ধান্ত ছিল।",
      ],
      [
        "A client’s interest felt promising, but I waited for a payment before counting it as income.",
        "ক্লায়েন্টের আগ্রহ দেখে আশাবাদী হয়েছিলাম। তবে টাকা পাওয়ার পরেই তা আয় হিসেবে ধরেছিলাম।",
      ],
      [
        "I learned more from a small test than from planning a perfect outcome.",
        "নিখুঁত ফলের পরিকল্পনার চেয়ে ছোট পরীক্ষায় বেশি শিখেছি।",
      ],
    ],
    question: [
      [
        "What evidence would change your mind?",
        "কী প্রমাণ পেলে আপনার সিদ্ধান্ত বদলাবে?",
      ],
      [
        "Which cost could you stop if the extra income never arrives?",
        "বাড়তি আয় না এলে কোন খরচ বন্ধ করতে পারবেন?",
      ],
      [
        "What can you test this week without spending more?",
        "বাড়তি খরচ ছাড়া এই সপ্তাহে কী পরীক্ষা করতে পারেন?",
      ],
    ],
    task: [
      [
        "List the tasks that take up your free time.",
        "অবসরে কী কী করেন তার তালিকা করুন।",
      ],
      [
        "Ask which skills qualify you for a pay review.",
        "বেতন পর্যালোচনার জন্য কোন দক্ষতা দরকার জিজ্ঞেস করুন।",
      ],
      [
        "Show a work sample and ask what a customer would pay for.",
        "কাজের নমুনা দেখিয়ে ক্রেতা কী কিনবেন জিজ্ঞেস করুন।",
      ],
      [
        "Write down a clear condition for stopping.",
        "কখন থামবেন তার একটি স্পষ্ট শর্ত লিখুন।",
      ],
    ],
  };
  type Context = ReturnType<typeof context>;
  function fallback(data: Context): Answer {
    const i = ["current", "course", "freelance"].indexOf(data.path);
    return {
      reflection: i,
      question: { risk: 1, start: 2, evidence: 0 }[data.intent],
      factIds: ["expected", "downside"],
      task: data.intent === "risk" ? 3 : i,
      day: 1,
      minutes: Math.min(data.weeklyMinutes, 30),
    };
  }
  function validate(a: Answer, data: Context) {
    if (
      !a ||
      Object.keys(a).sort().join() !==
        "day,factIds,minutes,question,reflection,task"
    )
      throw Error("shape");
    for (const key of Object.keys(catalog) as (keyof typeof catalog)[])
      if (!Number.isInteger(a[key]) || !catalog[key][a[key]])
        throw Error("text");
    if (
      ![3, fallback(data).reflection].includes(a.reflection) ||
      ![3, fallback(data).reflection].includes(a.task)
    )
      throw Error("path");
    if (
      !Array.isArray(a.factIds) ||
      a.factIds.length < 1 ||
      a.factIds.length > 2 ||
      a.factIds.some((f) => !Object.hasOwn(data.facts, f))
    )
      throw Error("fact");
    if (
      !Number.isInteger(a.day) ||
      a.day < 1 ||
      a.day > 90 ||
      !Number.isInteger(a.minutes) ||
      a.minutes < 1 ||
      a.minutes > data.weeklyMinutes
    )
      throw Error("time");
    return a;
  }
  return { context, validate, version, catalog, fallback };
})();
