// Application identifier from the signed provisioning profile for ca.pratiqo.app.
export const dynamic = "force-static";

export function GET() {
  return Response.json({
    applinks: {
      details: [{
        appIDs: ["868VR6WN68.ca.pratiqo.app"],
        components: ["/yo", "/yo/langues/*", "/trouver-un-prof", "/professeurs/*"].map(path => ({ "/": path })),
      }],
    },
  });
}
