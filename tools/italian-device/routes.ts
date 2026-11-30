import Home from "../../app/yo/langues/italien/parcours/page";
import Unit from "../../app/yo/langues/italien/parcours/[unitId]/page";
import Assessment from "../../app/yo/langues/italien/parcours/bilans/[assessmentId]/page";
import Words from "../../app/yo/langues/italien/parcours/[unitId]/vocabulaire/page";
import Report from "../../app/yo/langues/italien/parcours/[unitId]/bilan/page";
export {ITALIAN_COURSE_PATH as base} from "../../lib/yo/italian/course/courseLinks";
export const routeKey="offline.italian.route";
export const accepts=(tail:string)=>/^($|\/u(?:0[1-9]|1[0-2])(?:\/(?:vocabulaire|bilan))?|\/bilans\/[\w-]+)$/.test(tail);
export function renderCourse(tail:string,searchParams:Promise<Record<string,string>>){
  const [,id,sub]=tail.split("/");
  const params=Promise.resolve({unitId:id,assessmentId:sub});
  return !id?Home({searchParams}):id==="bilans"?Assessment({params,searchParams}):
    sub==="vocabulaire"?Words({params,searchParams}):sub==="bilan"?Report({params,searchParams}):Unit({params,searchParams});
}
