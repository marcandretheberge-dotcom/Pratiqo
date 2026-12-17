import {isSpanishCourse, spanishCourseSkus, type SpanishCourseSku} from "../../lib/yo/passPilot/wallet";

const priceVariables = {
  "uy-spanish": "YO_PASS_TEST_PRICE_URUGUAY",
  "dr-spanish-a1": "YO_PASS_TEST_PRICE_DOMINICAN",
} as const;

type CourseRun = {course: SpanishCourseSku; priceId: string} | {course: SpanishCourseSku; error: string};

export function spanishRehearsalPlan(args: string[], env: NodeJS.ProcessEnv): CourseRun[] {
  const [requested] = args;
  if (args.length > 1 || (requested !== undefined && !isSpanishCourse(requested))) {
    throw Error("Use verify-spanish.ts [uy-spanish|dr-spanish-a1].");
  }
  const courses = requested === undefined ? spanishCourseSkus : [requested] as const;
  return courses.map(course => {
    const variable = priceVariables[course];
    const priceId = env[variable]?.trim();
    if (!priceId || !/^price_[a-zA-Z0-9]+$/.test(priceId)) {
      return {course, error: `Missing or invalid test Price ID in ${variable}.`};
    }
    const other = course === "uy-spanish" ? "dr-spanish-a1" : "uy-spanish";
    if (env[priceVariables[other]]?.trim() === priceId) {
      return {course, error: "The two destinations share a Price ID. Check the course mapping."};
    }
    return {course, priceId};
  });
}
