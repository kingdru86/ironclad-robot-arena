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

## Continue from Codex Cloud on another device

The committed DPAPI file cannot be opened in a Cloud task or under another Windows account. Use your Codex **Personal vault** for a portable value associated with your account:

1. On the original Windows profile, run `pwsh -File scripts/qa-copy-password.ps1`. It copies the QA password to the clipboard without printing it.
2. In Codex, open **Settings → Codex Cloud → Personal vault → Add**. Add an **Environment variable** named `IRONCLAD_QA_PASSWORD`, paste the clipboard value, and scope it to your Ironclad Cloud environment. Save it, then run `pwsh -File scripts/qa-copy-password.ps1 -Clear` on the original computer.
3. In **Work in → Cloud**, use an environment connected to `kingdru86/ironclad-robot-arena`. Configure that environment to request `IRONCLAD_QA_PASSWORD` as a personal value; only requested values reach Cloud tasks. Allow HTTPS access to `ironclad-robot-arena.drewpeters1986.chatgpt.site`. Publish the environment if it is still a draft. Start a Cloud task with that environment; you can reopen that Cloud chat on another device.
4. In the Cloud task, run `node scripts/qa-api-cloud.mjs /api/account`. The helper signs in without printing the password or cookie. The default command reads the Seasonal saved robot. To make a gameplay POST, pass a relative `/api/` path and a local JSON body file as the second and third arguments.

The Personal vault value is passed directly to programs in the selected Cloud environment, so its agent can use it. Restrict the environment to trusted work and do not echo the variable, include it in logs, or commit it. A local desktop task and its files do not automatically become a Cloud task; GitHub carries source history, while the Personal vault carries this credential. The Codex Cloud chat is the portable conversation to continue across devices.
