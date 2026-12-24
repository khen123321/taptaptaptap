# Staged username setup

The active Supabase login remains unchanged. `/admin/neon-preview` accepts
`ervijude` and `testaccount` using server-only mappings to Neon Auth identities.
The verified session UUID and existing admin profile are still required.

The bootstrap creates ordinary Auth users only, with random non-deliverable
aliases. It does not grant application roles, send verification/reset emails,
or create profiles. Neon must permit email/password signup with verification
disabled and accept `.invalid` aliases. These settings have not been checked live.

From a private interactive PowerShell terminal at the project root, with Node 22+:

```powershell
node db/neon/bootstrap-usernames.mjs --create
```

Or append one username to let each person enter their own password privately.
Use distinct 15–128 character passwords. Do not share them or pass them as arguments.
This command creates accounts in production; run only when ready to authorize it.

After both accounts finish, independently verify the UUIDs and aliases in Neon.
Then import the completed local records (no database connection):

```powershell
node --env-file=.env.local db/neon/import-usernames.mjs
```

The importer preserves existing environment values and refuses conflicting mappings.
Restart the dev server. A separate explicit owner approval and trusted operator
must create the two matching admin profiles before staged login can work.
Do not reuse old Gmail identities. No privilege is granted by importing.

Check local progress with `node db/neon/bootstrap-usernames.mjs --status`.
If a signup outcome is uncertain, do not repeat it. Follow the archive's
`--resume <username>` procedure with the original password only after checking
the account. If session cleanup fails, resolve it before granting access.
