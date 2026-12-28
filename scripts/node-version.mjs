/** Imported first by everything that people start by hand: an old Node.js would only show an error that nobody understands. */
if (Number(process.versions.node.split('.')[0]) < 24) {
  console.error(`Agent Studio needs Node.js 24 or newer, and this is ${process.versions.node}.\nGet the current one from https://nodejs.org and start again.`);
  process.exit(1);
}
