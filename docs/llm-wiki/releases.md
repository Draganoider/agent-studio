# Releases and the pictures on GitHub

Written 2026-12-27.

## Making a release

1. In `CHANGELOG.md`, move what is under `[Unreleased]` below the new version, and add its link at the bottom. Put the same
   version into `package.json` and, twice at the top, into `package-lock.json`.
2. Run `npm run typecheck`, `npm test` and `npm run test:page`. Commit and push.
3. `npm run package` makes `.scratch/release/agent-studio.zip` from that commit, with the finished page in it. Unpack it
   somewhere else and start it once, with `AGENT_STUDIO_PORT` and `AGENT_STUDIO_HOME` set, so that it does not meet a studio
   that is running.
4. Tag the commit, push the tag, and make the release with the zip attached. The file must be called `agent-studio.zip`: the
   download button of the README points to `releases/latest/download/agent-studio.zip`, whatever the newest version is.

The server needs nothing from npm, only the page has to be built. That is why the zip starts without an install: `dist/`
is in it, and `scripts/page.mjs` takes it as it is when there are no build tools. In a clone it gets them by itself and
builds the page whenever a source is newer.

## The pictures of the README

They come from the release `readme-pictures`, which is no version and marked as a pre-release, so it never becomes the
latest one. The originals are in `docs/images/`. After changing one, upload it again:

```
gh release upload readme-pictures docs/images/map.jpg --clobber
```

The reason is GitHub's usual server for pictures in a repository, raw.githubusercontent.com. Measured on 2026-12-27 from
California, several times over some hours: 8, 10 and 12 of 22 pictures arrived at the first try, and the rest got the answer
"503 Backend.max_conn reached". It was the same for public repositories of others, and GitHub reported no trouble. Files of
releases come from another server: 40 of 40 arrived, and a browser showed 12 of 12 in a page of github.com.
