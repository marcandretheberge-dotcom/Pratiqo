/**
 * The finished lessons shared with a teacher: what each one works on, then its phrases,
 * grammar, words or goals. The learner reads this same list before agreeing, and the
 * teacher receives it as is.
 */
export function SharedLessons({ lessons }: { lessons: readonly string[] }) {
  return (
    <ul className="space-y-3">
      {lessons.map(lesson => {
        const [skill, ...details] = lesson.split("\n");
        return (
          <li key={lesson} className="border-l-2 border-[#1D9E75]/45 pl-3">
            <p className="font-semibold">{skill}</p>
            {details.map(detail => <p key={detail} className="mt-0.5 text-[13px] leading-relaxed">{detail}</p>)}
          </li>
        );
      })}
    </ul>
  );
}
