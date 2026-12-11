# Codex Probe QA access

The existing non-admin QA login is `codexqa1129`; its saved robot is **Codex Probe**. Use this account for ordinary player testing. Do not create another QA player, reset its progress, or grant it admin access.

The owner authorized storing the **Windows DPAPI encrypted** password file at `qa/qa-account-password.dpapi` in this private repository. The checked-in helper `scripts/qa-api.ps1` reads it under the same Windows user account, signs in to the ChatGPT hosted Site, and makes an authenticated API request without printing the password or session cookie. DPAPI access does not transfer to a different Windows user or host. The file is excluded from Docker build context and the public Site deployment.

From the repository worktree, run:

```powershell
pwsh -File scripts/qa-api.ps1
pwsh -File scripts/qa-api.ps1 -Endpoint '/api/account'
```

The first command reads the Seasonal saved builds. GET is the default. For a legitimate gameplay POST, write only the gameplay JSON to a temporary file outside the repository, then pass `-Method POST -Endpoint '/api/...' -BodyFile <path>`. The helper always signs in before the request and never sends credentials to another host. Set `IRONCLAD_QA_PASSWORD_FILE` or pass `-PasswordFile` if the encrypted file is at another local path.

An API request supplements the required browser player journey in `MASTER-CHECKLIST.md`; it does not replace it. Browser login can use the same QA account through authorized local secret access. Keep any plaintext password, cookie, temporary request file containing private data, and network trace out of commits, build archives, logs, and chat. A clone under the same Windows user profile can decrypt the committed file. A different Windows account or host needs a separately provisioned private secret from the account owner. Do not publish this encrypted file or copy it into the public website build.
