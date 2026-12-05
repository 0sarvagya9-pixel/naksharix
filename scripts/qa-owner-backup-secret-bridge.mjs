import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const script=readFileSync("scripts/ops/setup-readonly-github-backup.ps1","utf8");
const backup=readFileSync(".github/workflows/free-encrypted-db-backup.yml","utf8");
assert.ok(script.includes("$role = 'naksharix_github_backup_ro'"));
assert.ok(script.includes("$branch = 'production'"));
assert.ok(script.includes("$project = 'delicate-star-51216895'"));
assert.ok(script.includes("$database = 'neondb'"));
assert.ok(script.includes("$expectedHost = 'ep-royal-glitter-aqy6jkqz.c-8.us-east-1.aws.neon.tech'"));
assert.ok(script.includes("gh") && script.includes("auth login") &&
  script.includes("Invoke-NeonAuthInChrome -NeonCli $neon"));
assert.ok(script.includes("Get-ChromeExecutable") && script.includes("Start-Process -FilePath $chrome") &&
  script.includes("oauth2.neon.tech") && script.includes("Start-ThreadJob") &&
  script.includes("Get-SafeNeonOAuthUrl"),
  "Neon login must route the live OAuth callback explicitly to Chrome.");
assert.ok(!script.includes("& $neon auth"),
  "Do not invoke old default-browser-only Neon authentication step.");
assert.ok(script.includes("Resolve-NeonCmd") && script.includes("Get-Command -Name neon.cmd"),
  "Windows must use npm-created neon.cmd, not neon.ps1.");
assert.ok(script.includes("npm install --global neon@latest --no-audit --no-fund | Out-Null"),
  "npm installation output must not contaminate the function's return value.");
assert.ok(script.includes("winget install -e --id GitHub.cli --accept-package-agreements --accept-source-agreements | Out-Null"),
  "winget output must not contaminate the GitHub CLI path.");
assert.ok(script.includes("connection-string $branch --project-id $project --role-name $role"));
assert.ok(script.includes("RedirectStandardInput = $true"));
assert.ok(script.includes("Ensure-BackupGithubOwner -Github $gh -TargetRepository $Repository") &&
  script.includes("auth switch --hostname github.com --user $requiredOwner") &&
  script.includes("auth login --hostname github.com --git-protocol https --scopes repo --web") &&
  script.includes("GH_REPO_ADMIN=PASS;OWNER_SELECTED=YES"),
  "Wrong Windows GitHub account must auto-switch to NAKSHARIX owner, with Chrome OAuth fallback.");
assert.ok(script.includes("GH_ENV_TOKEN_OVERRIDE=TEMPORARILY_SUPPRESSED") &&
  script.includes("if ($hadGhToken) { $env:GH_TOKEN = $priorGhToken }") &&
  script.includes("if ($hadGitHubToken) { $env:GITHUB_TOKEN = $priorGitHubToken }"),
  "Override tokens must never silently mask stored admin credentials or be changed permanently.");
assert.ok(script.indexOf("Ensure-BackupGithubOwner -Github $gh -TargetRepository $Repository") <
  script.indexOf("Invoke-NeonAuthInChrome -NeonCli $neon"),
  "Select admin account and verify GitHub permissions BEFORE reading any Neon database credentials.");
assert.ok(script.includes("GH_ACTIONS_SECRETS_PUBLIC_KEY=DENIED") &&
  script.includes("GH_ACTIONS_SECRETS_PERMISSION=PASS") &&
  script.includes('repos/$Repository/actions/secrets/public-key') &&
  script.indexOf('GH_ACTIONS_SECRETS_PERMISSION=PASS') < script.indexOf('Invoke-NeonAuthInChrome -NeonCli $neon'),
  "Secret writing permission must be checked before any Neon database credential is fetched.");
assert.ok(script.includes("GH_ACTIONS_SECRET_WRITE=FAIL;ERROR_CLASS=") &&
  script.includes("$stderrTask = $proc.StandardError.ReadToEndAsync()") &&
  script.includes("GH_ACTIONS_SECRET_WRITE=PASS") &&
  script.includes("Do not print stdout or stderr"),
  "Protect credential output while revealing bounded write-error categories.");
assert.ok(!script.includes("'--app','actions'"),"GitHub Actions is the default secret store.");

assert.ok(script.includes("$proc.StandardInput.Write($connection)"));
assert.ok(script.includes("BACKUP_DATABASE_URL','--repo'"));
assert.ok(script.includes("Never paste Neon credentials"));
assert.ok(!script.includes("AGE-SECRET-KEY-"));
assert.ok(!/postgres(?:ql)?:\/\/[^"'\n]{4,}@/.test(script), "Never embed a production connection");
assert.ok(!script.includes("--body $connection"), "Never place database secret in process arguments");
assert.ok(!script.includes("Write-Host $connection"), "Never print database URL");
assert.ok(backup.includes("secrets.BACKUP_DATABASE_URL"));
// Rotation now consumes a public repository variable; database credentials remain secrets.
assert.ok(backup.includes("BACKUP_AGE_RECIPIENT: ${{ vars.BACKUP_AGE_RECIPIENT }}"));
assert.ok(backup.includes("BACKUP_OFFLINE_RECIPIENT=INVALID_OR_RETIRED"));
assert.doesNotMatch(backup,/BACKUP_AGE_RECIPIENT: age1[0-9a-z]+/);
assert.ok(script.includes("$uri.Host -ne $expectedHost") && script.includes("$uri.UserInfo"));
assert.ok(script.includes("workflow run $workflow --repo $Repository --ref main"));
console.log("NAKSHARIX_OWNER_LOCAL_SECRET_BRIDGE_CONTRACT=PASS;NO_EMBEDDED_DATABASE_SECRET=YES");
