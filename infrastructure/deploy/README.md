# Deploy CineXplorer

This runbook prepares one Ubuntu 24.04 LTS server and deploys published backend and web images behind Caddy.
The staging address is `https://staging.cinexplorer.andrewcreekmore.dev`. Run commands on the server as `deploy`
except where a local terminal or root session is explicitly named. Builds run in GitHub Actions, not on the server.

After setup, staging supports browsing, email registration/verification, password reset, Google/GitHub sign-in
and watchlists. Password sessions renew while their refresh token remains valid. Complete the first deployment
and its authentication checks before installing live OAuth/mail credentials.

## First-time setup

### Create the server and DNS record

1. Create a DigitalOcean droplet: Basic, Regular CPU (SSD), 2 GB / 1 vCPU / 50 GB, in San Francisco (SFO2), with
   Ubuntu 24.04 LTS and your SSH public key as its only authentication. Leave IPv6 off and the user-data field empty.
2. Save the droplet's public IPv4 address. A droplet created with only an SSH key has no root password; console
   recovery starts with a password reset ([Recover SSH access](#recover-ssh-access-through-digitalocean)).
3. In Cloudflare DNS, create the `A` record `staging.cinexplorer` pointing at that IPv4 address. Select **DNS only**,
   with proxying off. Do not create an `AAAA` record; this deployment uses IPv4 for client-address throttling.
4. Confirm that the public DNS record resolves to the server. Create a DigitalOcean Cloud Firewall for the droplet
   allowing inbound TCP 22, 80 and 443 and UDP 443 only. It filters traffic before it reaches the droplet, so it also
   covers ports Docker publishes, which bypass `ufw`.

If your SSH key is not one SSH offers by default, add a block for the server's address to your local
`~/.ssh/config` so the commands below use it:

```text
Host YOUR_SERVER_IPV4
    IdentityFile ~/.ssh/YOUR_PRIVATE_KEY
    IdentitiesOnly yes
```

From your local checkout, copy the bootstrap and connect as root. Replace the example address and commit with your
server and a full commit whose manual CI run published both images and passed its `ci-ok` job. Choose a published
version containing this runbook and bootstrap script.

```sh
server_ip='YOUR_SERVER_IPV4'
ci_key="$HOME/.ssh/cinexplorer_staging_ci"
test ! -e "$ci_key"
ssh-keygen -t ed25519 -f "$ci_key" -C cinexplorer-staging-ci -N ''
scp infrastructure/deploy/bootstrap.sh "root@$server_ip:/root/bootstrap.sh"
scp "$ci_key.pub" "root@$server_ip:/root/ci-deploy.pub"
ssh "root@$server_ip"
```

Create the CI-only key once; if it already exists, reuse it and skip the generation commands. Keep its private
half locally for the restricted-key checks and in the GitHub environment secret. Verify the server's SSH host-key
fingerprint through DigitalOcean's console before trusting the first SSH connection.

In that root session:

```sh
install -d -m 755 /opt/cinexplorer
install -m 644 /root/ci-deploy.pub /opt/cinexplorer/ci-deploy.pub
bash /root/bootstrap.sh
```

**Keep this session open.** In a second local terminal, prove that your key can sign in as `deploy`:

```sh
server_ip='YOUR_SERVER_IPV4'
ssh "deploy@$server_ip"
sudo -n true
docker info >/dev/null
sudo sshd -T | grep -E '^(passwordauthentication|kbdinteractiveauthentication|permitrootlogin) '
```

The three SSH settings must say `no`. From another local terminal, both commands below must fail, and client failure
alone proves neither setting. The first must show only `publickey` in the server's `Authentications that can
continue` debug lines, with no `password` offered. The second must print `Server accepts key` and then
`Permission denied (publickey)`: root's key from server creation is accepted and the login is still refused. Unlock
the key if prompted; a key that cannot sign fails without testing the root setting:

```sh
server_ip='YOUR_SERVER_IPV4'
ssh -vv -o PubkeyAuthentication=no -o PreferredAuthentications=password -o NumberOfPasswordPrompts=0 "deploy@$server_ip"
ssh -v "root@$server_ip" true 2>&1 | grep -E 'Server accepts key|Permission denied'
```

Only after the `deploy` session and sudo work should you close the original root session. If either fails, keep it
open and inspect `/etc/ssh/sshd_config.d/00-cinexplorer.conf`, `sudo sshd -t` and `sudo ufw status verbose`.

### Give the server read-only repository and registry access

In the `deploy` session, generate a repository-specific key on the server:

```sh
ssh-keygen -t ed25519 -f ~/.ssh/cinexplorer_deploy -C cinexplorer-staging -N ''
cat ~/.ssh/cinexplorer_deploy.pub
```

Add that public key in the repository's GitHub **Settings → Deploy keys**, leaving write access off. Keep the
private key on the server. Configure SSH and confirm GitHub's host fingerprint against its published fingerprints
before accepting the first connection:

```sh
cat >> ~/.ssh/config <<'SSH'
Host github.com
    HostName github.com
    User git
    IdentityFile ~/.ssh/cinexplorer_deploy
    IdentitiesOnly yes
SSH
chmod 600 ~/.ssh/config
ssh -T git@github.com
```

GitHub's successful authentication message says it provides no shell access; exit status 1 is expected for that
check. Clone the repository and select the full published commit you intend to deploy:

```sh
git clone git@github.com:andrewRCr/CineXplorer.git /opt/cinexplorer/repo
cd /opt/cinexplorer/repo
target_commit='FULL_PUBLISHED_COMMIT_SHA'
git fetch origin
git checkout --detach "$target_commit"
```

Create a GitHub classic personal access token with only `read:packages` and an expiry date; the token's account
must have read access to both packages. Sign in interactively so the token stays out of shell history:

```sh
docker login ghcr.io --username andrewRCr
chmod 600 ~/.docker/config.json
```

Paste the token at the password prompt; the registry does not accept your GitHub password, and the prompt shows
nothing as you paste. The registry login belongs to `deploy`, so use Docker without sudo from here onward.

### Prepare deployment and operations settings

Keep all three files outside the checkout and readable only by `deploy`:

```sh
cd /opt/cinexplorer/repo/infrastructure
umask 077
install -m 600 prod.env.example /opt/cinexplorer/prod.env
install -m 600 ../backend/config/.env.example /opt/cinexplorer/backend.env
install -m 600 ops.env.example /opt/cinexplorer/ops.env
```

Edit `/opt/cinexplorer/prod.env`:

- Set `IMAGE_TAG=sha-` followed by the first seven characters of the full published commit checked out above.
- Set `SITE_ADDRESS=staging.cinexplorer.andrewcreekmore.dev`, with no scheme, port or path.
- Keep `BACKEND_ENV_FILE=/opt/cinexplorer/backend.env`.
- Fill in `POSTGRES_DB`, `POSTGRES_USER` and a new strong `POSTGRES_PASSWORD`. Use letters, digits and underscores
  for the database and user names. These credentials reach both database and backend through Compose.
- Set a separate admin basic-auth username and password. Generate its bcrypt hash with the command below and
  put it in `ADMIN_BASIC_AUTH_HASH` in **single quotes**, preserving every dollar sign. Set
  `ADMIN_BASIC_AUTH_USER` to the chosen username. Store the password in your password manager.

```sh
docker run --rm -it caddy:2.11-alpine caddy hash-password
```

Edit the **live assignments** in `/opt/cinexplorer/backend.env`; changing comments in the checklist has no effect:

- Set `ENVIRONMENT=staging` and `DEBUG=False`.
- Replace `DJANGO_SECRET_KEY` with a new random value of at least 50 characters and `TMDB_READ_ACCESS_TOKEN` with your
  TMDB API Read Access Token. A password manager can generate the secret; the command below is another option.
- Add live `GUNICORN_WORKERS=2` and `GUNICORN_THREADS=4` assignments.
- Delete the live `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `BACKEND_URL`, `FRONTEND_URL` and `REDIS_URL`
  assignments. Compose supplies them. No manual allowed-host or origin lists are needed for this single origin.
- Leave `EMAIL_VERIFICATION_EXPIRY_DAYS=3`. Initially leave `ZEPTOMAIL_API_KEY`, `GOOGLE_CLIENT_ID`,
  `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` empty. Set
  `ZEPTOMAIL_SENDER_EMAIL=cinexplorer@andrewcreekmore.dev` when activating email after deployment.
- After the hardened version is serving, fill the complete Google and GitHub pairs and the ZeptoMail key from the
  provider setup below. A partial OAuth pair refuses startup; development uses its database apps instead.
  Deployed providers must have no duplicate database Social Application.

```sh
openssl rand -hex 32
chmod 600 /opt/cinexplorer/prod.env /opt/cinexplorer/backend.env /opt/cinexplorer/ops.env
```

Use single quotes around secret env values containing dollar signs so Compose does not interpolate them. Do not
source `prod.env` or `backend.env` into a shell, commit any env file, or print resolved configuration containing
secrets. Check configuration without displaying it:

```sh
docker compose -f docker-compose.prod.yml --env-file /opt/cinexplorer/prod.env config --quiet
```

### Create storage, monitors and provider apps

Prepare these outside the repository. Store credentials in your password manager and the indicated env/secret
fields. Keep the OAuth/mail values off the running server until the hardened deployment has passed its checks.

- In Cloudflare R2, create a private bucket. Keep public access, `r2.dev` and public custom domains disabled.
  Create an **Object Read & Write** API token limited to this bucket. Record its access key, secret and account S3
  endpoint. Add a bucket lifecycle rule that deletes backup objects 30 days after upload; record the enabled rule
  and its prefix scope in the console. Set the endpoint, access key, secret, bucket and chosen prefix in `ops.env`.
  Keep its supplied S3/Cloudflare/auto-region values and `NO_CHECK_BUCKET=true` for the scoped token.
  See [R2 tokens](https://developers.cloudflare.com/r2/api/tokens/) and
  [object lifecycle rules](https://developers.cloudflare.com/r2/buckets/object-lifecycles/).
- In Healthchecks.io, create separate `backup` and `maintenance` checks, each with a 24-hour period and two-hour
  grace. Send failure and missed-ping alerts to the maintainer's verified email. Put their ping URLs in
  `BACKUP_PING_URL` and `MAINTENANCE_PING_URL` in `ops.env`.
- In UptimeRobot, create an HTTP monitor for
  `https://staging.cinexplorer.andrewcreekmore.dev/api/health-check/`, with a five-minute interval and the
  maintainer's email alerted on failure and recovery.
- In the existing Google Cloud project, create a separate **Web application** OAuth client for deployed hosts.
  Authorize both redirect URIs below. Keep only the basic identity scopes (`email`, `profile`, and optionally
  `openid`). The project can remain in **Testing** while the application homepage, privacy policy and terms pages
  are pending: Google allows this sign-in without adding accounts to the test-user list. Publish the consent screen
  to **In production** once those pages are live. Save the client ID/secret for the backend's `GOOGLE_CLIENT_ID` and
  `GOOGLE_CLIENT_SECRET`. See [Google's audience guidance](https://support.google.com/cloud/answer/15549945?hl=en).
- Create a separate GitHub **OAuth App** with homepage `https://cinexplorer.andrewcreekmore.dev` and both exact
  callback URLs below. GitHub supports multiple callback entries; add both, keeping exact matching. Save its client
  ID/secret for `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`. Keep the providers' default scopes.
  See [GitHub OAuth app setup](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app).
- In ZeptoMail, obtain an agent API token with `cinexplorer@andrewcreekmore.dev` verified as a sender. Keep the token
  for `ZEPTOMAIL_API_KEY`. This setting is the full Authorization value: `Zoho-enczapikey`, one space, then the
  token. Include the prefix once and keep the value in single quotes in the env file. See
  [ZeptoMail authentication](https://www.zoho.com/cpaas/help/api/api-authentication.html).
  Use an address whose inbox you control for activation and record its provider. Confirm Inbox delivery and DKIM
  at that provider, and inspect MIME/plain-text links in ZeptoMail's saved original. Record the recipient provider
  and MIME evidence source separately; do not claim delivery at providers you did not test.

| Provider | Authorized callback URLs |
| --- | --- |
| Google | `https://staging.cinexplorer.andrewcreekmore.dev/accounts/google/login/callback/` and `https://cinexplorer.andrewcreekmore.dev/accounts/google/login/callback/` |
| GitHub | `https://staging.cinexplorer.andrewcreekmore.dev/accounts/github/login/callback/` and `https://cinexplorer.andrewcreekmore.dev/accounts/github/login/callback/` |

The bootstrap installs the timers before the checkout and `ops.env` need exist. An early run fails in the journal
naming its missing input. Finish setup, then start both jobs by hand and confirm their first successful pings.

### Configure GitHub's staging deployment environment

In repository **Settings → Environments**, create `staging`. Its selected deployment branch rule allows only
`main`. Add secrets `DEPLOY_SSH_KEY` and `DEPLOY_KNOWN_HOSTS`, and variable `DEPLOY_HOST`.

From a local terminal with the maintainer's regular SSH key, obtain the host public key through the trusted server
connection. Check its fingerprint against the provider console. The known-host line must name the exact host
string used by `DEPLOY_HOST`; do not populate this secret from an unverified `ssh-keyscan`.

```sh
server_ip='YOUR_SERVER_IPV4'
ci_key="$HOME/.ssh/cinexplorer_staging_ci"
ssh "deploy@$server_ip" 'sudo cat /etc/ssh/ssh_host_ed25519_key.pub' > "$ci_key.host.pub"
ssh-keygen -lf "$ci_key.host.pub"
awk -v host="$server_ip" '{print host " " $0}' "$ci_key.host.pub" > "$ci_key.known_hosts"
gh secret set DEPLOY_SSH_KEY --repo andrewRCr/CineXplorer --env staging < "$ci_key"
gh secret set DEPLOY_KNOWN_HOSTS --repo andrewRCr/CineXplorer --env staging < "$ci_key.known_hosts"
gh variable set DEPLOY_HOST --repo andrewRCr/CineXplorer --env staging --body "$server_ip"
```

The CI key has a different role from the server's read-only GitHub key. Bootstrap appends each public key in
`ci-deploy.pub` on its own line with `restrict,command="/usr/local/bin/cinexplorer-deploy --from-ci"`.
Blank lines and comments are skipped. These keys authorize only full-SHA deployments reachable from `origin/main`,
with stale-target refusal; they provide no shell or forwarding.
The maintainer's regular key retains the server shell.

Inspect the environment configuration without reading secret values:

```sh
gh api repos/andrewRCr/CineXplorer/environments/staging
gh api repos/andrewRCr/CineXplorer/environments/staging/deployment-branch-policies
gh api repos/andrewRCr/CineXplorer/environments/staging/secrets --jq '.secrets[].name'
gh api repos/andrewRCr/CineXplorer/environments/staging/variables/DEPLOY_HOST
```

Confirm custom deployment branch policies are enabled, `main` is the only branch policy, both secret names exist,
and the host variable is correct. Record the provider console settings for both callbacks and Google's actual
audience status. Test Google sign-in with an account absent from the test-user list, then add a movie and confirm
it remains after reloading the watchlist; repeat the sign-in and watchlist check with GitHub. A staging sign-in
alone cannot prove the future production callback.

### Deploy the first version and activate authentication

Use images published by a successful main-push or manual CI run. A pull-request run builds without publishing;
image publication alone does not prove tests passed. Confirm the run's `ci-ok` passed and use its full SHA.

From the server's regular `deploy` shell:

```sh
target_commit='FULL_PUBLISHED_COMMIT_SHA'
cinexplorer-deploy "$target_commit"
cd /opt/cinexplorer/repo/infrastructure
docker compose -f docker-compose.prod.yml --env-file /opt/cinexplorer/prod.env ps
curl --fail --silent --show-error https://staging.cinexplorer.andrewcreekmore.dev/api/health-check/
```

The entry point fetches and runs the target's own deploy script from a temporary copy under the operations lock.
It pulls images, prepares the database without recreating an existing container, takes a fresh backup, migrates,
syncs the tracked movie blacklist, stores the films that demo accounts start with, configures the Site, starts
services and checks public health. Stop on failure.
Caddy obtains its certificate once DNS and ports are ready; inspect web logs to resolve a certificate failure,
then repeat the health check. Acceptance checks use certificate validation.

Before installing OAuth/mail credentials, confirm the running backend image revision is the intended hardened
commit. In a fresh browser session, an unsafe request without Django's CSRF token must return 403, while the
matching-token request passes; unused allauth sign-up remains 404. Then fill the saved ZeptoMail token and both
complete OAuth pairs in `backend.env`, keep mode 600 and redeploy the same commit. Do not add deployed Social
Application rows for those providers. The Site domain is derived from `SITE_ADDRESS` on every deploy.

Prove email registration, inbox verification and sign-in, verification resend and password reset in a browser.
Check the received sender and DKIM, then the verification and reset links in the original's plain-text parts.
ZeptoMail exposes saved originals under the agent's **Emails → Logs → View Details → Content Preview**, including
**View Original** and **Download EML**, when content saving was already enabled. If an inbox provider reconstructs
exports, use this sender-side original for MIME evidence and record that limitation. Keep messages and tokens
private. See [Zoho's original-message instructions](https://www.zoho.com/cpaas/help/processed-emails.html).
Sign in with Google and GitHub. Leave a password session idle beyond six minutes and reload it; it must stay
signed in while refresh remains valid. In two same-profile tabs with Remember Me, leave both idle and confirm both
remain signed in. Review logs for errors without copying credentials, addresses or verification tokens into notes.

For a staff account, use the interactive shell with password input that does not echo:

```sh
docker compose -f docker-compose.prod.yml --env-file /opt/cinexplorer/prod.env run --rm backend python manage.py shell
```

```python
from getpass import getpass
from django.contrib.auth import get_user_model
from django.db import transaction
from allauth.account.models import EmailAddress

username = input("Username: ")
email = input("Email: ")
with transaction.atomic():
    user = get_user_model().objects.create_user(
        username=username, email=email, password=getpass("Password: "),
        is_active=True, is_staff=True,
    )
    EmailAddress.objects.create(user=user, email=email, verified=True, primary=True)
```

Finish the block with a blank line, then `exit()`. Use a new username/email. The account has staff access without
superuser permission. Verify sign-in and watchlist persistence, and that `/admin/` asks for the separate basic-auth
pair before Django login. Check the public boundary from a local terminal:

```sh
server_ip='YOUR_SERVER_IPV4'
curl --head http://staging.cinexplorer.andrewcreekmore.dev/
curl --head https://staging.cinexplorer.andrewcreekmore.dev/admin/
for port in 5432 6379 8000; do nc -vz -w 5 "$server_ip" "$port"; done
```

HTTP redirects to HTTPS, admin returns 401 without basic auth, and all three private-port connections fail.

## Automatic and manual deployments

A `main` push admitted by CI's path filter deploys after every required check passes. Filtered documentation
pushes run the separate documentation workflow and deploy nothing. Pull requests and manual CI runs do not deploy automatically;
a manual run can publish a branch's `sha-` images for the maintainer to deploy. Main push runs retain their ordered
concurrency group; manual runs use their own groups, and the staging deploy job never cancels a running deploy.

For a branch deployment or redeploy, publish its images with a manual CI run, confirm `ci-ok`, then use the full SHA:

```sh
cinexplorer-deploy FULL_PUBLISHED_COMMIT_SHA
```

Over a version with demo accounts, a branch from before them goes by the
[rollback steps](#roll-back-code-and-compare-schema) instead, since its nightly job wouldn't delete the demos.

Every deploy holds `/opt/cinexplorer/ops.lock`, waiting up to 30 minutes. The trusted manual form reuses a lock held
by the operations shell below. CI always takes it. There is no automatic rollback or zero-downtime guarantee;
previous containers serve until startup recreates them, and failed migrations can leave schema changes behind.
Inspect failure output before retrying or rolling back. The pre-migration backup must succeed before any
migration runs. `sync_blacklist` makes the movie blacklist table match the image's tracked
`backend/apps/movie/data/blacklist.csv`, adding, removing and rewording entries. It validates the complete file
before changing the table; a malformed file stops deployment without changing it.

`store_demo_films` then fetches the cards of the 36 films every demo account starts with, for those that have none or
were never filled, and finds where the subject is in the stills of a demo's Next Up. When TMDB fails on a film, the
command names it in the log and the deploy goes on. The next deploy tries it again, and the command can also be run by
hand. Until then new demos go without a film that has no card at all. If it is one of Next Up's, no demo can start, and
visitors are told to try again later. A line about a still with no record stops nothing: that film keeps the standard
crop.

To turn new demos off, add a live `DEMO_LIMIT=0` line to `/opt/cinexplorer/backend.env` and redeploy the running
commit. Restarting backend isn't enough, because a container keeps the settings it was created with. Visitors are then
told that the demo is busy, and demos already started go on until the nightly job deletes them. Any other number is how
many demos the site holds before it starts no more. Without the line, that is 500.

CI receives only the six exact step markers and the final result, exit status and private log path. Full output
lives under `/opt/cinexplorer/deploy-logs/`, readable by `deploy`. If SSH disconnects, CI fails while the detached
worker continues with its lock. Inspect the newest private log and its numeric `.status` sidecar. A successful
deploy also appends `/opt/cinexplorer/deploy-history.log`; failure leaves history unchanged.

Each history line is: UTC ISO timestamp, `ci` or `manual`, previous full SHA, previous tag, new full SHA, new tag.
Fields use single spaces; absent previous fields are `-`. Previous means the last successful deployment, with the
backend container's image tag/revision label as the initial fallback, including a stopped container. A failed deploy
or a checkout made by hand can leave the checkout/tag ahead of the recorded success.

## Update the server bootstrap

When a deployed version changes bootstrap, rerun it from that checkout with `sudo bash`; every step must be
`UNCHANGED` on the next run. A version requiring its new bootstrap before deployment must take it on staging
before merging, because a main push deploys immediately.

For the first upgrade of an existing host, copy its new inputs using the maintainer's regular SSH key, after
creating the CI-only key and provider/monitor settings above:

```sh
server_ip='YOUR_SERVER_IPV4'
ci_key="$HOME/.ssh/cinexplorer_staging_ci"
scp "$ci_key.pub" "deploy@$server_ip:/opt/cinexplorer/ci-deploy.pub"
scp infrastructure/ops.env.example "deploy@$server_ip:/opt/cinexplorer/ops.env.example"
```

On the server, install the template only when the real operations file is absent, then fill its actual values:

```sh
test -e /opt/cinexplorer/ops.env || install -m 600 /opt/cinexplorer/ops.env.example /opt/cinexplorer/ops.env
chmod 600 /opt/cinexplorer/ops.env
```

For later upgrades, preserve those inputs. Open an operations shell as `deploy` and keep the following commands
in it until the operation finishes:

```sh
flock /opt/cinexplorer/ops.lock env CINEXPLORER_OPS_LOCK=held bash
```

Inside it, confirm the checkout is clean and the current container's revision label is present before the first
history entry exists. Check out the published target, bootstrap twice, then deploy. This is the procedure for
upgrading an existing staging host to this automation:

```sh
cd /opt/cinexplorer/repo/infrastructure
backend_id=$(docker compose -f docker-compose.prod.yml --env-file /opt/cinexplorer/prod.env ps --all --quiet backend)
docker inspect --format '{{.Config.Image}} {{index .Config.Labels "org.opencontainers.image.revision"}}' "$backend_id"
cd /opt/cinexplorer/repo
test -z "$(git status --porcelain)"
target_commit='FULL_PUBLISHED_COMMIT_SHA'
git fetch origin
git checkout --detach "$target_commit"
sudo bash infrastructure/deploy/bootstrap.sh
sudo bash infrastructure/deploy/bootstrap.sh
systemctl list-timers cinexplorer-backup.timer cinexplorer-maintenance.timer
cinexplorer-deploy "$target_commit"
exit
```

The first bootstrap reports new items `CHANGED`; the next reports only `UNCHANGED`. Have `ci-deploy.pub` and
`ops.env` in place first. Keep OAuth/mail credentials empty until this version serves and passes its auth checks.
A backup started from another session while the operations shell is held waits for that same lock.

## Deploy a version without the deploy script

The entry point refuses such commits and names these manual steps. From a version with demo accounts, go by the
[rollback steps](#roll-back-code-and-compare-schema) instead. They delete the demos, which a version this old can't
do, and then lead back here. Otherwise open the operations shell above, run one command at a time, and stop on any
failure. For a version lacking the new authentication protections, first remove live OAuth/mail values from
`backend.env`; activate them only with a hardened version.

Take a [fresh backup](#back-up-the-database) in this locked shell before recording the current version or
changing the checkout. Stop if the backup fails.

Record the last successful version before changing the checkout. If history is empty, inspect the backend container
instead; the checkout and configured tag may already be from a failed deployment:

```sh
cd /opt/cinexplorer/repo/infrastructure
previous_commit=-
previous_tag=-
if test -s /opt/cinexplorer/deploy-history.log; then
    read -r _ _ _ _ previous_commit previous_tag < <(tail -n 1 /opt/cinexplorer/deploy-history.log)
else
    backend_id=$(docker compose -f docker-compose.prod.yml --env-file /opt/cinexplorer/prod.env ps --all --quiet backend)
    if test -n "$backend_id"; then
        image=$(docker inspect --format '{{.Config.Image}}' "$backend_id")
        previous_tag=${image##*:}
        previous_commit=$(docker inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$backend_id")
        [[ $previous_commit =~ ^[0-9a-f]{40}$ ]] || previous_commit=-
    fi
fi
test -z "$(git status --porcelain)"
target_commit='FULL_PUBLISHED_COMMIT_SHA'
git fetch origin
git checkout --detach "$target_commit"
target_tag="sha-${target_commit:0:7}"
sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=$target_tag/" /opt/cinexplorer/prod.env
export IMAGE_TAG=$target_tag
chmod 600 /opt/cinexplorer/prod.env
docker compose -f docker-compose.prod.yml --env-file /opt/cinexplorer/prod.env config --quiet
docker compose -f docker-compose.prod.yml --env-file /opt/cinexplorer/prod.env pull
docker compose -f docker-compose.prod.yml --env-file /opt/cinexplorer/prod.env run --rm backend python manage.py migrate --noinput
if git cat-file -e "$target_commit:backend/apps/movie/management/commands/sync_blacklist.py" 2>/dev/null; then
    docker compose -f docker-compose.prod.yml --env-file /opt/cinexplorer/prod.env run --rm backend python manage.py sync_blacklist
fi
docker compose -f docker-compose.prod.yml --env-file /opt/cinexplorer/prod.env up -d --wait
curl --fail --silent --show-error https://staging.cinexplorer.andrewcreekmore.dev/api/health-check/
printf '%s manual %s %s %s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
    "$previous_commit" "$previous_tag" "$target_commit" "$target_tag" >> /opt/cinexplorer/deploy-history.log
exit
```

Append history only after public health succeeds. The legacy version has no `configure_site` command; its existing
Site configuration remains. Keep `/opt/cinexplorer/operations/` and its installed jobs in place throughout the
switch; checking out legacy code does not uninstall them. Confirm browser sign-in and watchlist persistence after
any successful switch.

## Installed operations scripts

The versioned sources are `infrastructure/deploy/backup.sh` and `maintenance.sh`. Both services and the locked-shell
backup use installed copies in `/opt/cinexplorer/operations/`, outside the mutable repository checkout. The directory
and files are owned by `deploy` with mode `700`. Bootstrap creates the directory and units; it does not embed or
replace job bodies. On a fresh host, deploy a version supplying both sources before starting the jobs.

`cinexplorer-deploy` is the only updater. Under the operations lock, before executing the target deploy script, it
extracts and checks both target sources with `bash -n`, prepares both complete installed files, then renames each over
its destination. Jobs cannot overlap these replacements. Missing/invalid sources or installation failure stop the
deploy before checkout or target execution. If the second replacement fails, the first may already be updated; no
partial file is exposed, and a retry reconciles both files before proceeding.

A target supplying neither source retains an existing executable pair; a partial source pair is refused. Without an
installed pair, deploy a version supplying both first. A target without `deploy.sh` still requires the manual legacy
procedure above, which preserves the installed pair. The supported previous published version is
`f49b6837c5a72ad4a823bf7594f2d9cf94fcd46d`: its Compose services, PostgreSQL variables and cleanup commands remain
compatible with backups and cleanup. Its backend has none of `delete_demos`, `delete_unverified_accounts` and
`refresh_movie_cards`, so the retained maintenance job fails at the first of them, `delete_demos`, and sends the
failure heartbeat. This is intentional: that backend cannot keep stored cards fresh. It has no demos to delete,
because the [rollback steps](#roll-back-code-and-compare-schema) delete them first. Accounts that were never verified
wait for a version that deletes them. This does not promise compatibility with arbitrary historical checkouts.
Returning via `cinexplorer-deploy` to a version supplying job sources updates the installed copies through the same
path.

## Back up the database

Every scripted deployment takes a fresh backup after pulling images and before migrations. It prepares `db`
with `up -d --wait --no-recreate db`, preserving an existing container; a fresh installation initializes its
empty database first. Any dump, validation, upload or heartbeat failure stops deployment before migrations.
Configure `ops.env` before the first scripted deployment.

Outside an operations shell, run the same backup through its locking service:

```sh
sudo systemctl start cinexplorer-backup.service
sudo journalctl -u cinexplorer-backup.service -n 30 --no-pager
```

Inside an operations shell that already holds the lock, call the script directly. Starting the locking service
there would wait for your own shell:

```sh
(
    set -a
    . /opt/cinexplorer/ops.env
    set +a
    bash /opt/cinexplorer/operations/backup.sh
)
```

Use `NAME=value` or single-quoted values in `ops.env`, compatible with both systemd's EnvironmentFile and shell
sourcing. Do not put `export` statements or shell commands in it. Keep deployment and backend env files under
Compose's parser.

The script writes a private custom-format `pg_dump -Fc` archive in `/opt/cinexplorer/backups/`, validates it with
`pg_restore --list`, uploads it to R2 and deletes the local archive before its success ping. Failed backups retain their
local archive for diagnosis. R2's lifecycle rule removes uploaded backups after 30 days, usually within a day of expiry.
Before each dump, the script removes local copies in that folder that are 30 days old or more, so with the nightly run
each goes within about a day of turning 30 days old: failed dumps, downloaded archives and restore safety copies, whose
names end in `.dump`, or in `.dump.` and the six characters of a dump's temporary name, and interrupted downloads, which
keep rclone's temporary name (`.dump.`, eight characters and `.partial`). A copy's age is its file's modification time.
rclone gives a downloaded archive its backup's time, so a downloaded archive's age counts from when its data was taken.
An interrupted download usually carries the time of the download, or the backup's time if the cut came just as rclone
was finishing. A failed removal fails the backup like any other step, and its error is what the failure ping reports. A
local recovery copy alone cannot protect against loss of the server.

Use [Restore the database from R2](#restore-the-database-from-r2) for the complete restore and recovery procedure,
and [Capture a recovery copy](#capture-a-recovery-copy) before a destructive schema reversal. The
[nightly jobs](#nightly-jobs-and-monitoring) use this same script and archive format.

## Delete an account on request

Delete the user in Django admin. Its addresses, its Google and GitHub links and everything saved in it go too. Then run
[a backup](#back-up-the-database) at once and confirm that it succeeded. A restore finds deleted accounts by comparing
with a newer copy of the database, and if the live database is lost, the newest backup is the newest copy there is.

## Roll back code and compare schema

Coordinate a deploy pause for this environment before opening the operations shell. Account for queued and running
CI runs that can still reach the deploy job, including runs in earlier checks. Confirm with the operators whether
any manual deploy has already started or is waiting for the lock. Manual workers have no CI log or status file.
A CI job can time out while its detached worker is still waiting. Pause publication of the selected image tags
through the final switch, including manual CI builds that can publish images without deploying.

Open a shell that holds the operations lock.

```sh
flock /opt/cinexplorer/ops.lock env CINEXPLORER_OPS_LOCK=held bash
```

Run the log scan at the prompt of that shell. Use the same block again before leaving it:

```sh
for log in /opt/cinexplorer/deploy-logs/*; do
    case "$log" in *.status|*.status.tmp) continue ;; esac
    if [ -f "$log" ] && [ ! -f "$log.status" ]; then
        printf '%s\n' "$log"
    fi
done
```

Check any logs printed by the loop before choosing a version. A log without its `.status` file can belong to a
waiting or running worker. Keep the shell open while the deploy owner checks that worker. A waiter can block for
up to 30 minutes and start as soon as the lock is released. Wait for its status while holding the lock, or have
the deploy owner confirm the worker is gone and cannot resume if its status is missing. Recheck the deployment
outcome and history before continuing. Even if the loop prints nothing, keep the lock until already-started
manual workers and CI runs have finished or can no longer deploy. Keep the deploy pause in place through verification.

Read the backend revision and tag, including a stopped container if one exists, and the latest history lines:

```sh
cd /opt/cinexplorer/repo/infrastructure
backend_id=$(docker compose -f docker-compose.prod.yml --env-file /opt/cinexplorer/prod.env ps --all --quiet backend)
if [ -n "$backend_id" ]; then
    docker inspect --format '{{.Config.Image}} {{index .Config.Labels "org.opencontainers.image.revision"}}' "$backend_id"
fi
tail -n 10 /opt/cinexplorer/deploy-history.log
```

Identify the release you are recovering from and how that attempt ended. Match a CI attempt to its private log
and numeric `.status` file. For a manual attempt, use its terminal output and the matching history entry if it
completed. History advances after health succeeds. A worker that times out before it enters the deploy script or
a rollback retry that fails leaves the original incident and chosen target in place.

- **The deploy you are recovering from failed.** Use the newest history line's new revision and tag if it is
  still known good, even if that version is still running. A pull, backup or migration failure can leave its
  container in place. A startup or health failure can leave a newer or stopped container. If the newest recorded
  release is itself the one you need to remove, select a known-good earlier release.
- **The current version completed deployment and needs to be rolled back.** Confirm its revision matches the
  newest history line's new revision. Scan back to the newest line for that revision whose previous revision
  differs, passing over same-version redeploys. Verify that the previous revision and tag are known good. The
  first history line may record an unverified container as its previous revision, so require separate evidence
  that it passed deployment or choose a verified target. After a successful rollback, explicitly pick the
  intended earlier successful revision.
- **The outcome or target is uncertain.** Stop if you cannot establish the incident and a known-good target.
  A `-` previous field offers no target. Record the chosen commit and tag before attempting a switch, and
  preserve them if the switch fails.

The blacklist table retains the newer version's contents until it is synced again. A target with `sync_blacklist`
reloads its tracked file during deployment. For a manual rollback to an image with that command, run it immediately
after `migrate`; older images have no sync command and retain the current table.

Before launching either comparison image, check its required deployment settings. For an unhardened legacy
target, apply the [manual deployment's environment prerequisites](#deploy-a-version-without-the-deploy-script)
before any container uses those settings. For example, some older images require `TMDB_API_KEY` while newer
images use `TMDB_READ_ACCESS_TOKEN`. Use the credential each image supports, without printing its value.

Before any reversal, take and verify the [locked-shell backup](#back-up-the-database). It must upload to R2
and report a successful backup heartbeat. Also take this backup before a code-only switch through a manual
path or a target script without its own backup step. Stop if the required backup fails. The current deploy
script still takes its own backup of the state it receives before migrating or switching containers.

A rollback switches code; schema reversal is a separate operation that can discard data. Take and validate a live
custom-format recovery copy using only the [recovery-copy block](#capture-a-recovery-copy) inside this already
locked shell before a destructive reversal. Keep that copy until rollback's browser checks pass. If a required
migration is irreversible, stop and roll forward with a correction. Never use `--fake` to bypass a failed migration.

Keep the newer checkout while comparing schema. Use the private CI logs and manual terminal output to identify
the images that ran migrations since the last known-compatible schema. The checkout and `IMAGE_TAG` are set before
migrations and identify only the attempted version. A later retry with an older image can leave migrations that
its graph does not contain. If a migration started and failed, check its operations and the resulting schema.
A non-atomic migration can leave changes without an applied migration record. Stop on unexplained schema changes.

Choose a migration image whose graph accounts for the full applied inventory, including third-party apps and
squashed or replaced migrations. Use the live database's complete `django_migrations` list to check that graph.
The deploy procedure derives the rollback tag from the saved commit. Compare that tag with the recorded one
before proceeding. Stop on a mismatch, an unverified image revision, or uncertainty that the tags will stay
fixed. Record the printed image IDs for the target backend and web images.
Require both images to pull and both listings to succeed. Run the collection function as a standalone command.
Proceed only when it prints `Migration collection succeeded.` A stop message means the files are unusable until
the problem is fixed and collection succeeds again.

```sh
rollback_commit='TARGET_FULL_PUBLISHED_COMMIT_SHA'
recorded_rollback_tag='TARGET_IMAGE_TAG_FROM_HISTORY'
rollback_tag="sha-${rollback_commit:0:7}"
migration_tag='IMAGE_TAG_WITH_THE_APPLIED_MIGRATION_GRAPH'
collect_rollback_migrations() (
    set -e
    trap 'if [ "$?" -ne 0 ]; then printf "%s\n" "STOP: migration collection failed. Do not use these files." >&2; fi' EXIT
    umask 077
    compose() { docker compose -f docker-compose.prod.yml --env-file /opt/cinexplorer/prod.env "$@"; }
    [[ $rollback_commit =~ ^[0-9a-f]{40}$ && "$rollback_tag" == "$recorded_rollback_tag" ]]
    IMAGE_TAG="$rollback_tag" compose pull backend web
    IMAGE_TAG="$migration_tag" compose pull backend
    for service in backend web; do
        image="ghcr.io/andrewrcr/cinexplorer-$service:$rollback_tag"
        revision=$(docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$image")
        [ "$revision" = "$rollback_commit" ]
        docker image inspect --format '{{.Id}}' "$image"
    done
    IMAGE_TAG="$migration_tag" compose exec -T db sh -c \
        'exec psql -X --username="$POSTGRES_USER" --dbname="$POSTGRES_DB" --set=ON_ERROR_STOP=1 --no-align --tuples-only --command="SELECT app, name FROM django_migrations ORDER BY app, name;"' \
        > /opt/cinexplorer/migrations-applied.txt
    IMAGE_TAG="$migration_tag" compose run --rm backend python manage.py showmigrations --no-color --verbosity 1 \
        > /opt/cinexplorer/migrations-newer.txt
    IMAGE_TAG="$rollback_tag" compose run --rm backend python manage.py showmigrations --no-color --verbosity 1 \
        > /opt/cinexplorer/migrations-previous.txt
    test -s /opt/cinexplorer/migrations-newer.txt
    test -s /opt/cinexplorer/migrations-previous.txt
    printf '%s\n' 'Migration collection succeeded.'
)
collect_rollback_migrations
```

After collection succeeds, reconcile every recorded app and migration name with the graphs before comparing the
two listings using `diff -u /opt/cinexplorer/migrations-previous.txt /opt/cinexplorer/migrations-newer.txt`.
A `diff` status of 1 means the lists differ. Stop if no available image accounts for the inventory or if
`diff` returns a status above 1. `[X]` means applied and `[ ]` unapplied.

Matching app and migration names can refer to different definitions in divergent or republished versions.
Use the logs and published source to establish which definition actually ran. Compare its operations and
dependencies with the target's, including data operations. If they differ, verify that the affected live
schema and data satisfy the target. Stop if the applied definition or compatibility remains uncertain.

A target from before demo accounts can't delete them, so any that are left would stay for good. If
`migrations-previous.txt` lists `0002_user_is_demo` under `users`, the target has demos: skip this step. Otherwise run
it before any reversal or switch. If the migration was never applied, as after a deploy that failed before it, there are
no demos, and the block says so and changes nothing. If it was applied, the block stops backend, so that no demo is
being started, and deletes every demo whatever its time:

```sh
(
    set -e
    trap 'if [ "$?" -ne 0 ]; then printf "%s\n" "STOP: demos may be left. Do not reverse a migration or switch versions." >&2; fi' EXIT
    compose() { IMAGE_TAG="$migration_tag" docker compose -f docker-compose.prod.yml --env-file /opt/cinexplorer/prod.env "$@"; }
    test -s /opt/cinexplorer/migrations-applied.txt
    # grep exits 0 when it finds the line, 1 when the line isn't there, and higher when it couldn't look
    lookup=0
    grep -qx 'users|0002_user_is_demo' /opt/cinexplorer/migrations-applied.txt || lookup=$?
    case $lookup in
        0)
            compose stop backend
            compose run --rm backend python manage.py delete_demos --all
            printf '%s\n' 'Every demo is deleted. Leave backend stopped until the switch.' ;;
        1) printf '%s\n' 'No demos: the migration that adds them was never applied.' ;;
        *) exit "$lookup" ;;
    esac
)
```

If the deletion fails, it says how many demos are left and the errors' types. Settle the database problem and run the
block again. Restoring a copy taken before this step brings the demos back, and a version with demos then deletes each
one when its own time comes.

For a linear history, use the target app's last migration as the reversal point only if it is a verified
common applied ancestor. Use `zero` only if the target has no migrations for that app and the plan undoes exactly
the intended set. If the graphs diverge, stop before schema changes and get a reviewed plan that identifies a
safe common boundary and any target operations to reapply.

Use the published definitions from the relevant attempts to choose a migration image that matches what
actually ran. In the block below, replace `APP_LABEL` and `REVERSAL_POINT` with the verified values. This block
stops backend writers and prints the preview:

```sh
(
    set -e
    trap 'if [ "$?" -ne 0 ]; then printf "%s\n" "STOP: reversal preview failed. Keep the lock and check the database state." >&2; fi' EXIT
    IMAGE_TAG="$migration_tag" docker compose -f docker-compose.prod.yml --env-file /opt/cinexplorer/prod.env stop backend
    IMAGE_TAG="$migration_tag" docker compose -f docker-compose.prod.yml --env-file /opt/cinexplorer/prod.env \
        run --rm backend python manage.py migrate APP_LABEL REVERSAL_POINT --plan
    printf '%s\n' 'Reversal preview succeeded. Review each operation before proceeding.'
)
```

After the preview succeeds, confirm it reverses exactly the intended migrations, including operations in
dependent apps. Verify the image's definition and dependencies for each of them. Run the reversal as a separate
command with the same values only after this inspection succeeds:

```sh
IMAGE_TAG="$migration_tag" docker compose -f docker-compose.prod.yml --env-file /opt/cinexplorer/prod.env \
    run --rm backend python manage.py migrate APP_LABEL REVERSAL_POINT
```

If reversal fails, keep the lock and re-establish the database state before retrying. Collect the full applied
inventory and listings again after reversal. Stop on unexplained rows, including any sibling migration that the
target does not recognize. If the graphs and live schema already match the target, skip reversals. In either case,
preview the normal deployment migration plan in the rollback target against the verified state before switching:

```sh
(
    set -e
    trap 'if [ "$?" -ne 0 ]; then printf "%s\n" "STOP: the target migration plan failed. Do not switch versions." >&2; fi' EXIT
    IMAGE_TAG="$rollback_tag" docker compose -f docker-compose.prod.yml --env-file /opt/cinexplorer/prod.env \
        run --rm backend python manage.py migrate --plan
    printf '%s\n' 'Target migration plan succeeded. Review the operations before switching.'
)
```

The preview checks dependency consistency even when the listings and live schema match. Proceed only if it
succeeds and every proposed operation is expected for this rollback. Before switching, compare the local target
image IDs with the ones you recorded and confirm publication remains paused. Both deploy paths pull the target
tag again. Keep publication paused through that pull. If either artifact changed, stop and repeat the comparison
and preview with the newly verified images. Make the final switch in this locked shell with
`cinexplorer-deploy "$rollback_commit"`. For a scriptless target, reuse this shell and the backup taken above.
Follow the manual commands that record the current revision, check out the target, and deploy it. Set the manual
block's `target_commit` from the saved `rollback_commit` and leave its final `exit` until verification is done.

Confirm the running backend and web revisions and image IDs match the verified images. Check health, sign-in
and watchlist persistence. Before typing `exit`, recheck CI runs that can still deploy,
rerun the missing-status loop and confirm that no manual deploy is still waiting. Keep the lock held until these
workers have finished or can no longer deploy. Resume deployments after the bad change is reverted, fixed or
confirmed absent on `main`. A rollback never promises automatic schema recovery.

## Restore the database from R2

A restore discards changes made after the dump, including completed account deletions. The
[recovery copy](#capture-a-recovery-copy), taken just before the schema is replaced, shows which accounts were deleted
in between, whether on request, as a demo or because their address was never verified.
[`reapply_account_changes`](#reapply-account-changes-before-restarting) deletes them again before the site reopens. It
also marks verified again any address that was verified in between, which the next maintenance run could otherwise
delete with its account. Delete no account by hand from the time the recovery copy is taken until the restore is
finished. Keep the recovery copy until health, sign-in and the intended watchlist pass.

### Identify the archive's release

Use the dump name's UTC timestamp and this environment's deployment history and private logs, including failed
migrations. Record the dump's full source commit and the full backend revision you will use. Deploy a compatible
release first if the dump is newer than the running release. Verify the backend revision before starting the restore.
Use a compatible release that provides `sync_blacklist`, `store_demo_films`, `configure_site`,
`reapply_account_changes` and the current maintenance commands.

If the server's history is lost, open the deployment jobs for **this environment** in GitHub Actions. On staging,
these are the **Deploy staging** jobs on `main`. Use the run's full commit SHA and the UTC times on the deployment
markers. `6 Record successful deployment` followed by a successful deploy identifies a completed release.

- For a nightly dump, find the release serving at the dump's timestamp, then trace schema changes from the last
  known compatible database state through the dump. A successful retry with older code can leave newer migrations
  applied, so include attempts before that retry.
- A pre-deploy dump is made during `3 Pull images and migrate` before the new release's migrations. If the dump
  timestamp identifies that job's backup unambiguously, use the verified preceding database release.
- Account for manual deploys and missing, failed or timed-out jobs. A detached deploy can continue after GitHub
  reports a timeout. A run that reached migrations may have changed the schema before it reached the success marker.
  Treat unresolved deploys, missing log intervals and timestamps close to phase boundaries as ambiguous. Stop until
  you can confirm the dump's source version from the deployment or schema evidence.

Establish schema compatibility for the downloaded archive and the database you'll capture for recovery. Use the
recorded migration history from a known compatible schema, including manual rollbacks and unsuccessful attempts.
If the history leaves doubt, compare both copies against the selected image in an isolated rehearsal before any
schema replacement. Restore each into a fresh database in turn. Use the
[rollback migration comparison](#roll-back-code-and-compare-schema) to check its applied migration inventory
and reconcile the archive's schema with the selected image's definitions. For each copy, run the same sequence
as the live restore with the selected image. Run `migrate --noinput`, then `sync_blacklist`, then `store_demo_films`,
then `configure_site`. Stop on any failure. Start and verify the isolated service only after all four succeed.
`store_demo_films` also succeeds when it can't reach TMDB, and names the films it couldn't store. A full archive read
establishes readability. Establish schema compatibility from the migration and schema evidence, and stop on
any unexplained difference.

### Lock operations and validate the download

Coordinate a pause for CI and manual deploys, ad hoc backups and maintenance, and image publishing that could
replace the chosen tag. Record the enablement and active state of both timers. Disable and stop both so the
pause survives a reboot. Keep other operators from starting the services or enabling the timers until resumption.

```sh
systemctl show --property=Id,UnitFileState,ActiveState cinexplorer-backup.timer cinexplorer-maintenance.timer
```

Record both entries before changing either timer. Then run the pause and check the service units and queued jobs:

```sh
sudo systemctl disable --now cinexplorer-backup.timer cinexplorer-maintenance.timer &&
    systemctl show --property=Id,UnitFileState,ActiveState cinexplorer-backup.timer cinexplorer-maintenance.timer &&
    systemctl list-units --all cinexplorer-backup.service cinexplorer-maintenance.service &&
    systemctl list-jobs cinexplorer-backup.service cinexplorer-maintenance.service
```

Confirm both timers are disabled and inactive. Investigate any different result before continuing.

Before opening the lock, let an already started job finish or have the operator cancel it and confirm it stopped.
A service in `activating` may be waiting on the lock even with its timer stopped. Before replacing the schema,
confirm both services are inactive or failed with no jobs queued. Review any failed job and account for what it
did. Use the [rollback pending-worker scan](#roll-back-code-and-compare-schema) for CI and manual deploys after
acquiring the lock. Repeat both checks after reconnecting and before releasing the lock. Keep the pause in place
through verification.

If you are outside the operations shell, open it first and wait for its prompt:

```sh
flock /opt/cinexplorer/ops.lock env CINEXPLORER_OPS_LOCK=held bash
```

From that locked shell, load the operations environment before defining the helpers. Keep deployment environment
files under Compose's parser. Stop if the directory change or environment load fails. This uses the backup
job's pinned rclone image and remote.

```sh
cd /opt/cinexplorer/repo/infrastructure
set -a
. /opt/cinexplorer/ops.env
set +a
compose() { docker compose -f docker-compose.prod.yml --env-file /opt/cinexplorer/prod.env "$@"; }
r2() {
    docker run --rm --user "$(id -u):$(id -g)" \
        --env RCLONE_CONFIG_R2_TYPE --env RCLONE_CONFIG_R2_PROVIDER \
        --env RCLONE_CONFIG_R2_ACCESS_KEY_ID --env RCLONE_CONFIG_R2_SECRET_ACCESS_KEY \
        --env RCLONE_CONFIG_R2_ENDPOINT --env RCLONE_CONFIG_R2_REGION \
        --env RCLONE_CONFIG_R2_NO_CHECK_BUCKET \
        --volume /opt/cinexplorer/backups:/data \
        rclone/rclone:1.75.2 --config /dev/null "$@"
}
check_archive() { compose exec -T db pg_restore --file=/dev/null < "$1"; }
r2 lsf "r2:$R2_BUCKET/${R2_PREFIX%/}/"
```

Set `archive` to the exact verified name. Wait for the download and full archive read to succeed before continuing.
[PostgreSQL's `pg_restore` documentation](https://www.postgresql.org/docs/17/app-pgrestore.html) describes script
output. Sending it to `/dev/null` makes PostgreSQL read the archive's data without connecting to a database or
keeping the generated SQL.

```sh
archive='cinexplorer-UTC_TIMESTAMP.dump'
archive_path="/opt/cinexplorer/backups/$archive"
r2 copyto "r2:$R2_BUCKET/${R2_PREFIX%/}/$archive" "/data/$archive" &&
    check_archive "$archive_path"
```

### Verify the deployed release and database

A failed deploy can leave the previous containers in place while Compose selects the attempted release. Record
the restore target from a confirmed deployment: the full commit, both complete image references, the serving
hostname, the Compose project and the intended database name and role. If you need to switch releases, complete
the deployment and verify its outcome before restoring. Use the same recorded target throughout the operation.

The deployment check compares the configured image references, local image revisions, deployed container image
IDs and the hostname from both Compose and the running web container. It requires Python 3 and prints no
Compose configuration. The backend container can be stopped during the restore. Keep the image references fixed
until verification finishes.

```sh
restore_revision='VERIFIED_FULL_COMMIT_SHA'
recorded_backend_image='VERIFIED_COMPLETE_BACKEND_IMAGE_REFERENCE'
recorded_web_image='VERIFIED_COMPLETE_WEB_IMAGE_REFERENCE'
restore_project='VERIFIED_COMPOSE_PROJECT'
restore_site='VERIFIED_BARE_SITE_HOSTNAME'
restore_db_name='INTENDED_DATABASE'
restore_db_role='INTENDED_DATABASE_ROLE'

verify_restore_deployment() (
    set -o pipefail
    [[ ${restore_revision:-} =~ ^[0-9a-f]{40}$ && -n ${restore_project:-} ]] || exit 1
    [[ ${restore_site:-} =~ ^[A-Za-z0-9][A-Za-z0-9.-]*$ ]] || exit 1
    project=$(compose config --no-env-resolution --format json |
        python3 -c 'import json, sys; print(json.load(sys.stdin)["name"])') || exit 1
    [ "$project" = "$restore_project" ] || exit 1
    configured_site=$(compose config --environment | sed -n 's/^SITE_ADDRESS=//p') || exit 1
    [ "$configured_site" = "$restore_site" ] || exit 1
    for service in backend web; do
        case "$service" in
            backend) expected=$recorded_backend_image ;;
            web) expected=$recorded_web_image ;;
        esac
        image=$(compose config --no-env-resolution --format json "$service" |
            python3 -c 'import json, sys; print(json.load(sys.stdin)["services"][sys.argv[1]]["image"])' "$service") || exit 1
        [ -n "$expected" ] && [ "$image" = "$expected" ] || exit 1
        revision=$(docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$image") || exit 1
        [ "$revision" = "$restore_revision" ] || exit 1
        image_id=$(docker image inspect --format '{{.Id}}' "$image") || exit 1
        container=$(compose ps --all --quiet "$service") || exit 1
        [ -n "$container" ] || exit 1
        [ "$(docker inspect --format '{{.Image}}' "$container")" = "$image_id" ] || exit 1
        if [ "$service" = web ]; then
            [ "$(docker inspect --format '{{.State.Running}}' "$container")" = true ] || exit 1
            running_site=$(docker inspect --format '{{range .Config.Env}}{{println .}}{{end}}' "$container" |
                sed -n 's/^SITE_ADDRESS=//p') || exit 1
            [ "$running_site" = "$restore_site" ] || exit 1
        fi
    done
)
restore_db_query() {
    compose exec -T db sh -c \
        'exec psql -X -At --username="$POSTGRES_USER" --dbname="$POSTGRES_DB" --set=ON_ERROR_STOP=1 --command="$1"' \
        sh "$1"
}
```

Before taking the recovery copy, verify the deployment and record the original PostgreSQL cluster identifier.
Record that identifier with the recovery copy's path. After reconnecting, use the value from the record.
Stop if the identifier is missing or different. A restart of the original cluster preserves the identifier.

```sh
verify_restore_deployment &&
    restore_db_query 'SELECT system_identifier::text FROM pg_control_system()'
```

Validate the full Compose configuration and run the selected backend's Django and Gunicorn checks before stopping
backend and before either replacement. The one-off checks use the deployment settings without serving traffic or
running migrations. Then use the selected backend to query PostgreSQL. Compare the database, role, schema and
server identity with the connection used for the copy and replacement. Require the recorded database, role and
cluster identifier, the `public` schema and a writable server. Compare the current server start time between the
two connections. After restart, verify the connection from the running backend that maintenance will use. The
checks need permission to read PostgreSQL's control data. Stop on any verification failure and resolve it before
proceeding.
[PostgreSQL session and control functions](https://www.postgresql.org/docs/17/functions-info.html)

```sh
restore_db_system_id='RECORDED_POSTGRESQL_SYSTEM_IDENTIFIER'

verify_restore_database() (
    [[ ${restore_db_system_id:-} =~ ^[0-9]+$ ]] || exit 1
    case "$1" in
        candidate) backend_command=(run --rm -T --no-deps --pull never) ;;
        running) backend_command=(exec -T) ;;
        *) exit 1 ;;
    esac

    query='SELECT json_build_array(current_database(), current_user, current_schema(), system_identifier::text,
        extract(epoch FROM pg_postmaster_start_time()), pg_is_in_recovery(),
        current_setting($$transaction_read_only$$))::text FROM pg_control_system()'
    db_identity=$(restore_db_query "$query") || exit 1
    app_identity=$(compose "${backend_command[@]}" -e "RESTORE_IDENTITY_QUERY=$query" backend \
        python manage.py shell --no-imports -c '
import os
from django.db import connection
with connection.cursor() as cursor:
    cursor.execute(os.environ["RESTORE_IDENTITY_QUERY"])
    print(cursor.fetchone()[0])
') || exit 1
    [ "$db_identity" = "$app_identity" ] || exit 1
    python3 -c '
import json, sys
identity = json.loads(sys.argv[1])
expected = [sys.argv[2], sys.argv[3], "public", sys.argv[4]]
sys.exit(0 if identity[:4] == expected and identity[5:] == [False, "off"] else 1)
' "$db_identity" "$restore_db_name" "$restore_db_role" "$restore_db_system_id"
)
verify_restore_target() (
    compose config --quiet || exit 1
    verify_restore_deployment || exit 1
    compose run --rm -T --no-deps --pull never backend python manage.py check || exit 1
    compose run --rm -T --no-deps --pull never backend gunicorn --check-config config.wsgi:application || exit 1
    verify_restore_database candidate || exit 1
    printf '%s\n' 'Verified deployed images, backend settings and the PostgreSQL target.'
)
verify_restore_running_target() (
    compose config --quiet &&
        verify_restore_deployment &&
        verify_restore_database running
)
restore_health() (
    verify_restore_running_target || exit 1
    curl --fail --silent --show-error "https://$restore_site/api/health-check/"
)
verify_restore_target
```

### Capture a recovery copy

For a restore, require `verify_restore_target` to succeed before recording the backend container ID and running
state and stopping it. Stop backend, copy the live database and verify the copy before emptying anything. Stop
on failure. The backup service waits for the lock held by this shell, so take the copy in this shell. Keep the
recorded restore target, cluster identifier, archive paths and last completed step available after reconnecting.

If you arrived from the rollback procedure, define these helpers in its locked shell. The shared copy step
uses the running database and does not start a backend image. Keep following the rollback procedure's separate
checks for the images there.

```sh
cd /opt/cinexplorer/repo/infrastructure
compose() { docker compose -f docker-compose.prod.yml --env-file /opt/cinexplorer/prod.env "$@"; }
check_archive() { compose exec -T db pg_restore --file=/dev/null < "$1"; }
```

```sh
compose ps --all backend
compose ps --all --quiet backend
```

After recording the backend identity and state, capture the copy:

```sh
umask 077
compose stop backend &&
    safety_copy=$(mktemp "/opt/cinexplorer/backups/before-restore-$(date -u +%Y%m%dT%H%M%SZ).XXXXXX.dump") &&
    compose exec -T db sh -c \
        'exec pg_dump --format=custom --username="$POSTGRES_USER" --dbname="$POSTGRES_DB"' > "$safety_copy" &&
    check_archive "$safety_copy"
```

For a restore, run `verify_restore_target` again after the full read succeeds. Record this recovery copy's path
with the same cluster identifier before continuing. For a rollback, return to the rollback procedure.

If the live database is lost or can't be read, as on a rebuilt server, the newest backup of that database stands in for
the recovery copy. Never use a backup that the rebuilt server made: its first deploy uploads one of its own empty
database, which is newer than every backup of the lost one. Set `newest` to the last name from before the loss. This
block leaves the archive you are restoring as it is:

```sh
newest='cinexplorer-UTC_TIMESTAMP.dump'
safety_copy="/opt/cinexplorer/backups/$newest"
r2 copyto "r2:$R2_BUCKET/${R2_PREFIX%/}/$newest" "/data/$newest" &&
    check_archive "$safety_copy"
```

If that is the archive you are restoring, set `safety_copy` to its path and skip the download. The newest backup doesn't
show which accounts were deleted after it was made, so a restore brings those back. The maintenance run that ends the
restore deletes the demos and the never-verified accounts among them again. If you deleted one on request since then,
delete it again once the site is back.

### Replace the schema and restore

Confirm that backend is stopped and no other database writer can run. Establish schema compatibility for both
copies as described above. Run these prechecks separately and continue only when all three succeed. If a precheck
fails and the live schema is intact, use [Cancel before replacing the schema](#cancel-before-replacing-the-schema).

```sh
verified_restore_archive=
verify_restore_target &&
    check_archive "$archive_path" &&
    check_archive "$safety_copy" &&
    verified_restore_archive="$archive_path"
```

With the prechecks complete in this locked shell, record that schema replacement is starting before running the
next block. If the shell has changed, rerun the prechecks first. Empty the schema, restore the archive in one
transaction, and use the verified local image to migrate, sync the blacklist, store the demo's films and set the
deployment's Site. If the replacement may have started and fails, establish its outcome before choosing recovery.

```sh
restored_archive=
[ -n "${verified_restore_archive:-}" ] &&
    [ "$verified_restore_archive" = "$archive_path" ] &&
    verified_restore_archive= &&
    verify_restore_target &&
    compose exec -T db sh -c \
    'exec psql --username="$POSTGRES_USER" --dbname="$POSTGRES_DB" --set=ON_ERROR_STOP=1 --command="DROP SCHEMA public CASCADE; CREATE SCHEMA public;"' &&
    compose exec -T db sh -c \
        'exec pg_restore --no-owner --single-transaction --username="$POSTGRES_USER" --dbname="$POSTGRES_DB"' < "$archive_path" &&
    compose run --rm --pull never backend python manage.py migrate --noinput &&
    compose run --rm --pull never backend python manage.py sync_blacklist &&
    compose run --rm --pull never backend python manage.py store_demo_films &&
    compose run --rm --pull never backend python manage.py configure_site &&
    restored_archive="$archive_path"
```

Continue to [reapply account changes before restarting](#reapply-account-changes-before-restarting).

### Cancel before replacing the schema

Use this path for a failed download, copy or precheck when you can confirm that no schema replacement began.
Confirm the original database is still intact and there are no commands or workers in flight. If this procedure
stopped a backend that was serving, confirm it is the recorded container, start that same container with
`compose start backend`, and verify health, sign-in and the watchlist. Leave it stopped if it was already stopped.
If the original state is unclear or a previous stage may have changed the schema, use the reconnect checks before
starting services or resuming jobs.

Record the cancellation. Check for waiting workers, leave the locked shell and
[restore the previous timer states](#restore-the-previous-timer-states).

### Recover from a failed restore

Use this path only if the original schema was replaced or needs recovery. Schema emptying is outside the restore
transaction. If backend may be serving, stop the actual writer before checking the candidate image or settings.
Use `compose stop backend` outside any validation chain if Compose can load. If Compose cannot load, stop the
container directly. Reload the recorded Compose project, identify the backend by project and service labels, then
confirm its identity before stopping it. Account for any one-off processes still using the database.

```sh
docker ps --all --filter "label=com.docker.compose.project=${restore_project:?Reload the recorded Compose project}" \
    --filter 'label=com.docker.compose.service=backend' --format '{{.ID}} {{.Names}} {{.Status}}'
```

After inspection, set the actual serving container's ID and stop it. Proceed only after verifying the service
stopped and no other writer or in-flight operation can change the database.

```sh
recovery_backend_id='CONFIRMED_BACKEND_CONTAINER_ID'
docker stop "$recovery_backend_id" &&
    docker inspect --format '{{.State.Status}}' "$recovery_backend_id"
```

If backend may have served requests after the restore, reconcile writes made during that period while it stays
stopped. No account is deleted in that period unless someone does it by hand or maintenance has run. Maintenance will
delete its own again. If one was deleted by hand, delete it again once the site is back.

Only after confirming quiescence and reconciling those writes, recheck the verified image and the original recovery
copy. Confirm that its schema is compatible with the chosen image. Stop if a precheck fails and keep the original copy.

```sh
verified_restore_archive=
verify_restore_target &&
    check_archive "$safety_copy" &&
    verified_restore_archive="$safety_copy"
```

Record that recovery is starting before running the next block. It restores the recovery copy, migrates, syncs
the blacklist, stores the demo's films and sets the deployment's Site.

```sh
restored_archive=
[ -n "${verified_restore_archive:-}" ] &&
    [ "$verified_restore_archive" = "$safety_copy" ] &&
    verified_restore_archive= &&
    verify_restore_target &&
    compose exec -T db sh -c \
        'exec psql --username="$POSTGRES_USER" --dbname="$POSTGRES_DB" --set=ON_ERROR_STOP=1 --command="DROP SCHEMA public CASCADE; CREATE SCHEMA public;"' &&
    compose exec -T db sh -c \
        'exec pg_restore --no-owner --single-transaction --username="$POSTGRES_USER" --dbname="$POSTGRES_DB"' < "$safety_copy" &&
    compose run --rm --pull never backend python manage.py migrate --noinput &&
    compose run --rm --pull never backend python manage.py sync_blacklist &&
    compose run --rm --pull never backend python manage.py store_demo_films &&
    compose run --rm --pull never backend python manage.py configure_site &&
    restored_archive="$safety_copy"
```

Continue to [reapply account changes before restarting](#reapply-account-changes-before-restarting).

### Reapply account changes before restarting

Follow this step after either archive has been restored and the offline commands have succeeded. Keep backend stopped.

If you restored the recovery copy itself, or the newest backup with no newer copy to compare, go straight to the restart
below. A dump of the database that the recovery copy replaced can't serve as the newer copy. That database came from the
older archive, so accounts made between the two are missing from it and would be taken for deleted ones.

Otherwise compare the database you restored from the archive with the recovery copy, in the same locked shell:

```sh
keep=()
account_changes() {
    {
        compose exec -T db pg_restore --list < "$restored_archive" &&
            compose exec -T db pg_restore --list < "$safety_copy" &&
            compose exec -T db pg_restore --data-only --table=users_user --table=account_emailaddress --file=- < "$safety_copy"
    } | compose run --rm -T --pull never backend python manage.py reapply_account_changes "${keep[@]}" "$@"
}
account_changes
```

It changes nothing yet. It lists each account in the archive that the recovery copy doesn't have, with its ID, when it
was made, whether it is a demo and how many films it holds, and then each address to mark verified. Every one of those
accounts was deleted after the archive was made, or lost some other way. Check that the number is what you expect.

To leave out an account that wasn't deleted on purpose, such as one this restore is meant to bring back or one that an
earlier restore lost, put its ID in `keep` and list the changes again. Record those IDs with the archive paths, since a
new shell starts without them:

```sh
keep=(--keep FIRST_ID --keep SECOND_ID)
account_changes
```

Then make the changes. Every run leaves out the accounts in `keep`:

```sh
account_changes --apply
```

Run `account_changes` once more, and confirm that it lists nothing. The command refuses a copy that isn't newer than the
archive, that didn't arrive whole or that has none of the restored accounts, and says why. It changes everything or
nothing. Stop and keep both archives if it fails or the list isn't one you can explain. The lists hold addresses and
password hashes, so leave them in the pipe and save them nowhere.

Only after that, or if this step doesn't apply, set the confirmation to the exact loaded archive path. Use the same
locked shell.

```sh
verified_deletions_for='EXACT_LOADED_ARCHIVE_PATH'
[ -n "${restored_archive:-}" ] &&
    [ "$verified_deletions_for" = "$restored_archive" ] &&
    verified_deletions_for= &&
    verify_restore_target &&
    compose up -d --wait --pull never backend &&
    restore_health
```

### Reconnect after an interruption

Keep the operations pause in effect. Wait for a new locked shell before continuing. Check the timers, service units,
queued jobs and pending deploy workers again. Confirm the timers are still disabled and inactive. If the server
rebooted or the pause may have been lifted, review the service journals for the gap and account for any jobs that
ran. Treat any dump from a partial restore as unusable. A disconnected terminal may have left a command active,
or a worker may have acquired the lock in the gap.

Reload the recorded Compose project and use the saved steps and command outcomes to establish whether backend
could have started serving. If a restart failed or its outcome is uncertain and backend could be serving, use the
[direct container identification and stop steps](#recover-from-a-failed-restore) now, before inspecting with Compose
or querying the database. Confirm the identified writer is stopped before continuing. Keep the operations pause
in effect if the writer cannot be identified or stopped.

Then reload the Compose helper and check service state and deployment history. Inspect active database sessions
before repeating a database command:

```sh
compose ps --all
compose exec -T db sh -c \
    'exec psql --username="$POSTGRES_USER" --dbname="$POSTGRES_DB" --set=ON_ERROR_STOP=1 --command="SELECT pid, application_name, state FROM pg_stat_activity WHERE datname = current_database() AND pid <> pg_backend_pid();"'
```

Confirm earlier database commands and workers have settled. Establish whether the schema replacement could have
begun and account for any writes. Stop if you cannot establish the schema state. Use the requirements for the
last possible stage below.

- **While downloading or capturing the copy.** Confirm the original schema is untouched. You can cancel using the
  recorded backend state at this stage even if no recovery copy exists. To continue, reload the download or
  capture helpers as needed. Repeat an interrupted download from the verified R2 key and validate it. If capture
  was interrupted, take a fresh, uniquely named copy using the capture steps. Keep the validated original recovery
  copy if one already exists.
- **While emptying or restoring the schema.** Confirm backend stayed stopped and no other worker changed the
  database. Reload the recorded target, cluster identifier and archive paths. Run `verify_restore_target` and
  require the original recovery copy to pass the full read. Then repeat the chosen path's prechecks before a replacement.
  Keep the original pre-restore copy and stop if you cannot establish its identity and readability.
- **While migrating, syncing, storing films, configuring the Site or restarting.** Find out whether the restart
  completed and whether backend served requests. If the restart and all offline steps are confirmed complete, continue
  with verification. For a failed or uncertain restart, confirm that any possible writer was stopped as described above.
  Establish what completed and reconcile intervening writes with backend stopped.
  After confirming quiescence, reload the recorded target and cluster identifier and run `verify_restore_target`.
  If the archive restore is confirmed complete, finish migration, blacklist sync, `store_demo_films` and
  `configure_site` while backend is stopped. Once all four succeed, set `restored_archive` to the verified loaded
  archive's path and repeat
  [the account changes before restarting](#reapply-account-changes-before-restarting).
- **During verification or cleanup.** Let any maintenance invocation still active finish and establish its
  outcome. Reload the recorded target, original cluster identifier, archive paths and verification helpers.
  Require `verify_restore_running_target` before resuming maintenance or relying on a recorded success to
  clean up and restore timer states. On failure, keep the operations pause and review the recorded target before
  proceeding. Verify health, sign-in and the intended watchlist again if completion is uncertain. If maintenance
  is still due, use the block below to reload the operations environment and run it.

### Verify and finish

Verify the intended account and watchlist in the browser.

With the restore verified and `verify_restore_running_target` successful, remove the two recorded local archive paths
once they are no longer needed for recovery. This can happen before maintenance succeeds. Keep the lock and timers
paused until the maintenance run succeeds.

While backup is paused, account for the local copies that the nightly job would expire. Check their original file
timestamps, including the timestamp retained on the downloaded archive. Under the lock, remove unneeded local
copies when they reach 30 days, including those left by an interruption. Escalate before expiry if a copy is
still essential to recovery.

Nightly maintenance deletes demos whose time has passed, accounts never verified in 14 days and still aims more than
four months old, and refreshes the oldest cards. It fails on a failed delete or while a card is more than seven days
old or was never refreshed.

The maintenance block loads the operations environment in a subshell so it also works after reconnecting. Verify
the running target after loading that environment. Stop if either check fails.

```sh
(
    set -a
    . /opt/cinexplorer/ops.env &&
        set +a &&
        verify_restore_running_target &&
        bash /opt/cinexplorer/operations/maintenance.sh
)
```

Record the maintenance outcome. If maintenance fails, keep the operations lock and leave both timers paused. Follow
[Nightly jobs and monitoring](#nightly-jobs-and-monitoring) and retry after fixing a correctable failure. If a
freshness alert persists because a film with user records was removed upstream, preserve those records and bring
the alert and affected film IDs to the operator responsible for the restore.

After a successful maintenance run, require `verify_restore_running_target` and check that no deploy workers or
nightly jobs are waiting. Leave the locked shell before restoring timer states.

### Restore the previous timer states

After successful maintenance or a safe cancellation, restore the recorded enablement and active state of each timer
independently. Re-enable a previously enabled timer with `sudo systemctl enable <timer>`. Start a previously active
timer with `sudo systemctl start <timer>`. Leave previously disabled timers disabled and previously inactive timers
stopped. Check both timers with `systemctl show` as above. Resume deploys in coordination with the operator.

Rehearse the procedure against a separate local production stack and a representative dump before relying on it.
Keep the stack's project, ports, volumes and environment files isolated. Preserve the production memory limits and
check the host memory policy before starting it.

## Nightly jobs and monitoring

`cinexplorer-backup.timer` runs at **10:00 am UTC**, and `cinexplorer-maintenance.timer` at **10:30 am UTC**.
Both are persistent, so a missed run is scheduled after boot. The oneshot services run as `deploy`, read
`/opt/cinexplorer/ops.env` and wait up to 30 minutes for the same operations lock as deploys. The scripts and their
inputs must exist. Keep `ops.env` owned by `deploy` at mode 600.

Run these from an ordinary shell outside the operations lock:

```sh
systemctl list-timers cinexplorer-backup.timer cinexplorer-maintenance.timer
sudo systemctl start cinexplorer-backup.service
sudo systemctl start cinexplorer-maintenance.service
sudo journalctl -u cinexplorer-backup.service -u cinexplorer-maintenance.service --since '2 days ago'
```

Backups are custom archives checked before upload, stored as `<prefix>/cinexplorer-<UTC timestamp>.dump` in the private
bucket. Successful uploads remove the local dump; failures leave it in `/opt/cinexplorer/backups/` for inspection, until
the backup removes it at 30 days. Retention is the bucket's 30-day lifecycle rule. The env-only rclone remote follows
the official [R2 configuration](https://rclone.org/s3/#cloudflare-r2); the Object Read & Write token needs
`no_check_bucket`.

Each job pings its own Healthchecks.io URL after success, or `/fail` with the failed step's last output lines and a
non-zero exit on failure. A missed ping or failed run alerts the maintainer; UptimeRobot reports health failures
and recovery separately. Test a backup against a nonexistent bucket, check its failure email, restore the real
setting and confirm the next success. Record the first night's timer-originated pings for both checks. In an
operations shell, test public health with backend stopped and then with db stopped, recovering the stack after
each; confirm outage and recovery emails. Stop/check/start commands always select the production Compose inputs.

Maintenance cleans expired refresh tokens and sessions, runs `delete_demos`, `delete_unverified_accounts` and
`refresh_movie_cards`, then removes old deployment images and logs before its success ping. A failed step skips those
after it, except that last removal.

`delete_demos` deletes each demo account whose time has passed, with everything in it, and prints how many. A demo is due
at the first 10:30 am UTC at least 24 hours after it started, which is when its visitor was told it ends. That hour is
set twice, in the timer (`bootstrap.sh`) and in `backend/apps/users/demo_end.py`, so change both together. A demo that can't
be deleted doesn't stop the others. The command then fails with the number left and the errors' types, and names no
account, since the failure heartbeat carries its output. Until it succeeds, the alert comes every night and no card is
refreshed:

1. In Django admin, open the user list and filter it by demo. The ones left are those made at least 24 hours before the
   failed run's 10:30 am UTC. The list needs an account that may view users, which the staff account from the
   [setup steps](#deploy-the-first-version-and-activate-authentication) may not. Make a superuser as those steps open
   their shell, with `createsuperuser` in place of `shell`.
2. Settle the database problem and run maintenance again within two months. That is also the limit for the old still
   aims below, whose deletion waits behind this one.

When `delete_demos` has succeeded, `delete_unverified_accounts` runs. It deletes each account whose email address was
never verified, at the first 10:30 am UTC at least 14 days after it was made, and prints how many. The verification email
gave that day. It leaves an account that has a linked Google or GitHub sign-in, a saved film or no address on record, and
staff and superusers. One that can't be deleted is handled and reported as a demo is, and holds back the cards in the same
way. To find the ones left, filter Email addresses in Django admin by Verified: No. Those made less than 14 days ago
aren't due, and those made before `FIRST_SAID` in `backend/apps/users/unverified_accounts.py` aren't due until 14 days
after it.

When both have succeeded, `refresh_movie_cards` runs. The maintenance journal keeps the refresh's whole
output when it succeeds. When it fails, the journal and the failure heartbeat get only its last 20 lines. For stale
cards, those hold the totals of steps 2 and 3 and the films step 4 names. It runs in four steps:

1. **Delete old still aims.** A still aim is where the subject of a film's still is, which places the still on the film
   page and Home. Records more than four months old go first, so the site stays inside TMDB's six-month limit on
   caching. If the delete fails, the run ends there with the database's error and refreshes no cards. Settle the
   database problem and run maintenance again within two months.
2. **Refresh the cards.** It visits never-refreshed cards first, then the oldest, one TMDB details request at a time, for
   up to 20 minutes. Successful rows get new card fields and refresh timestamps; failed rows remain unchanged. Its
   refreshed/failed counts are printed after step 3.
3. **Find missing still aims,** for films on anyone's watchlist, while at least five seconds of the 20 minutes remain. It
   then prints `Listed stills without a record:` and how many are left. A count that stays above zero for several nights
   means that the cards are using all the time or that the images' downloads are failing, which the log shows as `Still
   aim failed`. Those films keep the standard crop meanwhile, and a view of the film's page also fills one in.
   `unavailable` means that the search itself failed: the log names the error's type, and the run goes on.
4. **Report stale cards.** It fails with stale TMDB IDs last when any card has no refresh time or is more than seven days
   old. Recent transient failures can be retried the next night without failing the freshness check.

A movie removed from TMDB keeps its last stored card. Once the card is stale, the freshness check fails and lists its
TMDB ID in the maintenance alert.

1. Confirm that TMDB removed the movie or changed its ID. Check whether other movie lookups are also failing before
   treating it as a removal.
2. In Django admin, find the old Movie row by its TMDB ID and inspect its delete confirmation. Deleting the movie
   deletes every user's record for it, including their marks, list positions, ratings, viewing and review entries,
   and the history of their changes.
3. If the confirmation lists any user records, leave the old movie in place. The admin can add a replacement Movie
   row. Its user-movie records screen only supports viewing and deleting records, and moving them to a replacement
   requires a separate tool that does not exist yet. The old ID will still fail the nightly freshness check. Read
   the maintenance journal each night for new stale IDs, other errors, or a missed run, since the existing failure
   can hide those.
4. If the film is one that demos start with (`backend/apps/demo/sample.py`), put another in its place and deploy that
   first. Otherwise new demos go without it, or can't start if it is one of Next Up's.
5. If the confirmation shows no user records, delete the obsolete Movie row. Run maintenance again and confirm its
   success heartbeat and journal.

Maintenance removes old CineXplorer deployment images and completed deploy logs even when an earlier task fails.
It keeps images referenced by running or stopped containers and the tags of the three most recent distinct
successful deploy versions in `deploy-history.log`. It removes other deployment version tags only in the
CineXplorer web and backend repositories. Image cleanup skips an empty or missing deployment history and reports
a failure if it cannot verify the release history or image references.

It removes a deploy log 30 days after its outcome was recorded, deleting the log before its `.status` file. Logs
without a valid recorded outcome remain available for investigation, and the deployment history is kept. If a
removal fails, maintenance attempts the other removals and reports failure through its heartbeat. If an earlier
task failed too, its error goes to the heartbeat and the cleanup error appears in the journal.

## Logs, restarts and persistent state

Run Compose commands from `/opt/cinexplorer/repo/infrastructure`:

```sh
docker compose -f docker-compose.prod.yml --env-file /opt/cinexplorer/prod.env ps
docker compose -f docker-compose.prod.yml --env-file /opt/cinexplorer/prod.env logs --tail 100 backend web
docker compose -f docker-compose.prod.yml --env-file /opt/cinexplorer/prod.env logs --follow backend
docker compose -f docker-compose.prod.yml --env-file /opt/cinexplorer/prod.env restart backend
docker compose -f docker-compose.prod.yml --env-file /opt/cinexplorer/prod.env logs --tail 100 db
docker volume inspect cinexplorer-prod_db-data cinexplorer-prod_caddy-data cinexplorer-prod_caddy-config
```

Postgres data lives in `cinexplorer-prod_db-data`; Caddy certificates/account state in `cinexplorer-prod_caddy-data`
and its configuration in `cinexplorer-prod_caddy-config`. Redis is disposable cache with persistence disabled.
Docker retains three 10 MB stdout/stderr log files per container. Services restart unless explicitly stopped.
Database backups are stored in R2 by the [backup script](#back-up-the-database); its temporary archives and
manual recovery copies use `/opt/cinexplorer/backups/`.
Keep project/volume names stable. `down -v` deletes database and certificate state and is not a server maintenance
command. Env files stay outside the checkout; deploy's repository and registry credentials stay in its home.

Security updates may reboot the server at **9:00 am UTC**. Inspect `/var/log/unattended-upgrades/`,
`systemctl list-timers apt-daily*` and `swapon --show`. Application images change through deployment. Public CI logs
contain only deploy markers/outcomes; treat the server's full deployment/job logs and env files as private.

## Move to the production hostname

Create the production `A` record for the same IPv4 address, with DNS-only proxying and no IPv6 record. In the
operations shell, set `SITE_ADDRESS=cinexplorer.andrewcreekmore.dev` in `prod.env` and `ENVIRONMENT=production` in
`backend.env`, then redeploy the chosen published commit with `cinexplorer-deploy`. It updates the Site record and
Caddy's certificate configuration. Update UptimeRobot's URL to the production health endpoint. `DEPLOY_HOST` stays
the same on this server; the Google/GitHub apps already accept both callbacks and the mail sender remains valid.
Production sends a one-year Strict-Transport-Security header with `includeSubDomains` and `preload`. Use the
production hostname in the browser and public curl checks after the move.

## Recover SSH access through DigitalOcean

The Recovery Console bypasses the network and SSH but needs a local password. A key-only droplet starts without a
root password, and bootstrap leaves it unchanged. On the droplet's **Settings**, choose **Reset root password**;
DigitalOcean emails a temporary password. Open **Recovery console → Launch Console**, sign in as root and choose a
new password when prompted. Store it in your password manager. Root SSH remains disabled. From the console:

```sh
sshd -t
sshd -T | grep -E '^(passwordauthentication|kbdinteractiveauthentication|permitrootlogin) '
journalctl -u ssh --since '30 minutes ago'
ufw status verbose
ls -ld /home/deploy/.ssh
ls -l /home/deploy/.ssh/authorized_keys
```

Correct keys/permissions there. Check `sshd -t` before reloading SSH and keep the console open until a new
key-authenticated deploy session works.

## References

- [Docker Engine on Ubuntu](https://docs.docker.com/engine/install/ubuntu/)
- [Ubuntu automatic updates](https://ubuntu.com/server/docs/how-to/software/automatic-updates/)
- [Ubuntu OpenSSH configuration](https://manpages.ubuntu.com/manpages/noble/man5/sshd_config.5.html)
- [GitHub registry authentication](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry)
- [GitHub SSH fingerprints](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/githubs-ssh-key-fingerprints)
- [DigitalOcean Recovery Console](https://docs.digitalocean.com/products/droplets/how-to/recovery/recovery-console/)
