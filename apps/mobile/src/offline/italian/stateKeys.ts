import type {CoursePack} from "./catalog";

// Italian keeps its original receipt and progress namespace across app upgrades.
export const courseNamespace=(p:Pick<CoursePack,"id">)=>"pratiqo-offline-device-review-v1:"+(p.id??"italian")+":";
export function safeKey(k:unknown):k is string{
  if(typeof k!=="string"||k.length>192||["__proto__","constructor","prototype"].includes(k))return false;
  return /^[a-zA-Z](?:[a-zA-Z0-9:._-]|%[0-9A-Fa-f]{2})*$/.test(k)
    // One slash separates the encoded item and attempt IDs in a review receipt, not a file path.
    ||/^yo\.review\.v1\.(?:it|en|fr|es|de|pt|ja|zh)\.[A-Za-z0-9](?:[A-Za-z0-9._-]|%3A)*\/[A-Za-z0-9](?:[A-Za-z0-9._-]|%3A)*$/.test(k)
    ||/^yo\.map-view\.v[12]\.\/yo\/langues\/[a-z-]+\/parcours$/.test(k);
}
