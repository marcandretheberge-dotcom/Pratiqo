export function loadCharacter(character:string, signal:AbortSignal){
  return fetch(`/yo/mandarin-strokes/${character.codePointAt(0)!.toString(16)}.json`,{signal});
}
