# ADR-083: Delete an Account Whose Address Is Never Verified

## Status

Accepted (2026-12-30)

## Context

Signing up with an email address and a password makes the account at once, and the address must be verified before it
can sign in. An account whose address is never verified was kept until someone asked for it to be deleted. Nobody can
use it, and it holds a username and an address that nobody else can then register. The address may be a stranger's,
typed by mistake, who has the site's record of them and no account to manage it from. The site can't tell that case
from a visitor who lost the email.

The verification link works for 3 days. Signing in with the password offers a new one at any time.

### Alternatives considered

**How long it is kept:**

- **7 days.** Short for someone who signs up and goes away for a week.
- **30 days.** A stranger's address and a wanted username are held for longer, for few who would come back so late.
- **14 days (chosen).**

**How its owner is told:**

- **A reminder by email before it goes.** It would write to a stranger a second time, about an account they never made.
- **On screen, in the verification email, and in the policy and terms (chosen).** Someone who made the account sees it as
  they sign up and each time they try to sign in.

**Accounts made before this:**

- **An email to each.** They too may be strangers' addresses, and the site has few such accounts and hasn't launched.
- **The same 14 days, from the day the policy says so (chosen).**

**What the email says:**

- **"14 days."** An email sent again on the 13th day would be wrong by 13.
- **The day itself (chosen).**

## Decision

**The nightly job deletes an account 14 days after it was made if its address was never verified.** It goes in the
job's first run at or after that moment, straight after the demos. An account made before the policy said so has 14
days from that day, `FIRST_SAID`.

**It goes only if nothing shows that it is in use.** It has an address on record and none verified. It has no linked
Google or GitHub account, since those sign in without a verified address. No film is saved in it, it isn't staff's,
and it isn't a demo, which has an end of its own
([ADR-080](adr-080-let-visitors-try-the-site-in-an-account-that-is-deleted.md)). An account with no address on record
was made by hand, and stays.

**It is checked again once it is locked.** Its addresses are locked with it, so one being verified at that moment keeps
its account, and none can be verified while the account goes.

**The email gives the day of that run.** One function finds it for the email and one rule picks the accounts for both, so
an account that would stay is told nothing. When the job is late or has failed, an account that is already due is given
the day the email is sent, and never a later one, since the job can still run that day.

**A failed deletion is handled as a demo's is.** The others still go, the job fails and alerts, and its output has the
number left and the errors' types, and names no account.

## Consequences

### Positive

- A username or an address that was never put to use is free again after two weeks.
- The site stops holding a stranger's address for good.
- Demos and these accounts are deleted by the same code.

### Negative

- Someone who comes back after 14 days has to sign up again, perhaps under another username.
- The 14 days are written in the code, on the sign-up and sign-in pages, in the policy and in the terms, and all have to
  change together.
- A night when a demo can't be deleted also skips these accounts, and a night when one of these can't be deleted leaves
  the film cards unrefreshed.
- Restoring a backup makes an address verified since then unverified again, so a restore has a step that marks it
  verified before the job runs.
