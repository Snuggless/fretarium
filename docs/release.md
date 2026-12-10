# Release procedure

1. Confirm `main` contains the intended fast-forward and is clean.
2. Run `npm ci`, format, lint, strict type check, coverage, Pages static build,
   static assertions, and the full Playwright matrix.
3. Confirm no same-origin route or build asset fails and no external runtime
   request is observed.
4. Run Lighthouse against the deployed release candidate and preserve its
   report as release evidence.
5. Verify every v1 route reloads offline after service-worker control.
6. Update `package.json`, `package-lock.json`, and `CHANGELOG.md` to the same
   version and date.
7. Commit and fast-forward `main`; do not force-push.
8. Create an annotated `vX.Y.Z` tag on the exact verified commit.
9. Create a GitHub release with the verified Pages URL and test evidence.
10. Recheck the tag, release, deployed URL, CI, and final offline smoke.

## Rollback

Do not move or delete a published release tag. If release content has a
regression, create a fix release with a higher semantic version and document the
change in the changelog.
