// A few short, constant-bitrate MP3s report zero duration in WebKit when
// starting at reduced speed. These files add a seek index (Info frame) to
// the original encoded frames. Keep the reviewed source and its hash intact.
const indexed = new Map<string, string>([
  ["/audio/yo/de/german-course-foundations/v1/german-standard/sentence/wie-hei-t-du-2753e4860651.mp3", "/audio/yo/indexed/47cc0d2a410d9373.mp3"],
  ["/audio/yo/de/german-course-foundations/v1/german-standard/sentence/freut-mich-8bbd4b3c19db.mp3", "/audio/yo/indexed/a7e3690f1fa216c6.mp3"],
  ["/audio/yo/de/german-course-foundations/v1/german-standard/sentence/woher-kommst-du-3f22e95182a8.mp3", "/audio/yo/indexed/d087c1a0eb7fae43.mp3"],
  ["/audio/yo/de/german-course-foundations/v1/german-standard/sentence/ich-komme-aus-kanada-f8a574ecd384.mp3", "/audio/yo/indexed/2e81a9f6a7bf8fba.mp3"],
  ["/audio/yo/pt-br/portuguese-course-foundations/v1/brazilian-portuguese/sentence/como-voce-se-chama-a9d695e5c63d.mp3", "/audio/yo/indexed/66df7dbaf08a9fb7.mp3"],
  ["/audio/yo/pt-br/portuguese-course-foundations/v1/brazilian-portuguese/sentence/prazer-48d31ed59d87.mp3", "/audio/yo/indexed/3a265d94c6ee4790.mp3"],
  ["/audio/yo/pt-br/portuguese-course-foundations/v1/brazilian-portuguese/sentence/de-onde-voce-e-4d07ccaad352.mp3", "/audio/yo/indexed/c0dc9a5fb71a7dbc.mp3"],
  ["/audio/yo/pt-br/portuguese-course-foundations/v1/brazilian-portuguese/sentence/sou-do-canada-be2afba25d7f.mp3", "/audio/yo/indexed/5fb575864cccc926.mp3"],
  ["/audio/yo/pt-br/portuguese-course-foundations/v1/brazilian-portuguese/sentence/obrigada-b32bb372214b.mp3", "/audio/yo/indexed/9ce8c87e4ba72989.mp3"],
  ["/audio/yo/zh/mandarin-foundations/v2/mandarin-standard/sentence/ecde115cdca96a1a.mp3", "/audio/yo/indexed/8933d007d478f4fe.mp3"],
  ["/audio/yo/zh/mandarin-foundations/v2/mandarin-standard/sentence/c90a1cdb561d0269.mp3", "/audio/yo/indexed/063a4d13c8be566d.mp3"],
]);

/** Exact paths only. Unknown and remote recordings keep their original URL. */
export function indexedPlaybackPath(path: string): string {
  return indexed.get(path) ?? path;
}
