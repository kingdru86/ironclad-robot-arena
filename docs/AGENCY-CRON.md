# ChatGPT Site agency cron

The ChatGPT-hosted game retains its GitHub Actions OIDC schedule. A private
host cron job can also call the same endpoint when GitHub schedules are late.
Both callers use the database's per-world minute lease, so an overlapping
request cannot award a second turn for the same minute.

The host script is `scripts/agency-site-cron.py`. It requires Python 3,
outbound HTTPS, and a private file containing 64 random hexadecimal
characters. Set the same value as the Site's secret production environment
variable `IRONCLAD_AGENCY_CRON_SECRET`. Keep the file outside the website root,
owned by the cron user, with mode 600. The script refuses more permissive
file modes. Never put the secret in the repository, a URL, a cron command
line, or a log.

Example crontab entry, after a successful manual run:

```cron
*/5 * * * * /usr/bin/python3 /opt/webhosting/websites/ironclad/cron/agency-site-cron.py --secret-file /opt/webhosting/websites/ironclad/cron/agency-site.secret >> /opt/webhosting/websites/ironclad/cron/agency-site.log 2>&1
```

The script signs the method, endpoint path, and current Unix millisecond
timestamp with HMAC-SHA256. The Site accepts only a correctly signed POST
within 90 seconds of server time. Synchronize the host clock. A response
reports the number of genuine agency turns and active worlds. A zero-action
result can be normal when another scheduler has already claimed the lease.

After installation, verify separate five-minute runs advance the saved
agency tick timestamp and real character state on each world, even with no
human game traffic. A successful one-time call is not proof of sustained
autonomous play. Monitor failures and pause the cron job if the Site is
unavailable. Revoke host access by removing the Site secret and redeploying;
rotate the secret on both sides if it is exposed.
