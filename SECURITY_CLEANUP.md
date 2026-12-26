# Required Git secret cleanup

The supplied source archive's Git history contained `backend/.env` in an earlier commit, even though the file was deleted in later commits. Treat all credentials that were ever stored there as exposed.

## Rotate first

1. Change the MongoDB database user's password in MongoDB Atlas and update the backend service's `MONGODB_URI` environment variable in Vercel.
2. Replace `JWT_SECRET` in Vercel with a cryptographically random value of at least 32 characters. This invalidates existing login tokens, so users will need to sign in again.
3. Rotate any other credential that may have been placed in that file or any previously shared screenshot.
4. Redeploy the backend and confirm `/api/health` returns HTTP 200.

Do not paste secrets into chat, commit them, or put them in the updated ZIP.

## Purge the old file from Git history

Coordinate with all collaborators first. A history rewrite changes commit IDs and requires everyone to re-clone or reset their local branches. Make a private backup before proceeding. From a fresh clone of the repository, install `git-filter-repo` and run:

```bash
git filter-repo --path backend/.env --invert-paths --force
```

`git-filter-repo` may remove the `origin` remote as a safety measure. Re-add the repository remote, then force-push every intended branch and tag only after confirming the collaborator branches and pull requests are ready:

```bash
git remote add origin https://github.com/Aashi-hue/Agri-grid-intelligence.git
git push --force --all origin
git push --force --tags origin
```

After the rewrite, check GitHub's repository history and secret-scanning alerts. Ask collaborators to re-clone. GitHub may retain cached references temporarily; follow GitHub's documented sensitive-data removal process if a secret remains accessible through cached views or forks.

The updated AgriGrid source ZIP does not contain `.git`, `backend/.env`, or installed dependencies.
