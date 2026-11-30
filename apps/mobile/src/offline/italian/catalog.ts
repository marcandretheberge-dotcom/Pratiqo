export type CourseFile={name:string;sha:string;bytes:number;chunk?:number;offset?:number;path?:string};
export type CoursePack={revision:string;pin:string;units:number;lessons:number;files:CourseFile[];chunks:number[]};
// The private review build substitutes the verified local pack at bundling time.
// The regular app and the existing standalone missions do not depend on it.
const pack:CoursePack|null=null;
export default pack;
