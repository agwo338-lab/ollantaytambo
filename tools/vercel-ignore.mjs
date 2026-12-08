// Vercel's "Ignored Build Step" (vercel.json ignoreCommand): decides whether
// a pushed commit gets built. Every build runs the lighting bake, which takes
// tens of minutes on Vercel's build machine, and builds queue one at a time,
// so only these are built:
//   - production (the main branch);
//   - any other commit whose message contains "[preview]".
// Exit 0 skips the build, exit 1 lets it proceed (Vercel's convention).
// Runs before `npm ci`, so it uses nothing but Node itself.

const env = process.env.VERCEL_ENV;
const message = process.env.VERCEL_GIT_COMMIT_MESSAGE ?? '';
const ref = process.env.VERCEL_GIT_COMMIT_REF ?? '';

if (env === 'production') {
  console.log('Production build: building.');
  process.exit(1);
}
if (message.includes('[preview]')) {
  console.log(`Preview of ${ref} requested with [preview]: building.`);
  process.exit(1);
}
console.log(`Preview of ${ref} skipped: add [preview] to the commit message to build it.`);
process.exit(0);
