/** Public GitHub metadata only. The scheduler uploads ciphertext after its isolated restore. */
const repo = "0sarvagya9-pixel/naksharix";
const api = `https://api.github.com/repos/${repo}/actions`;
const workflow = "free-encrypted-db-backup.yml";
const freshnessMs = 36 * 60 * 60 * 1000;

type Run = {
  id: number; path: string; head_branch: string; head_sha: string; status: string; conclusion: string;
  event: string; updated_at: string; run_attempt: number; head_repository?: { full_name: string };
};
type Artifact = {
  id: number; name: string; expired: boolean; digest: string; size_in_bytes: number;
  created_at: string; expires_at: string; workflow_run?: { id: number; head_sha: string; head_branch: string };
};
type Job = {
  name: string; conclusion: string; head_sha: string; started_at: string; completed_at: string;
  steps?: { name: string; conclusion: string }[];
};
async function metadata<T>(path: string, fetcher: typeof fetch): Promise<T> {
  const response = await fetcher(api + path, {
    redirect: "error", next: { revalidate: 600 }, signal: AbortSignal.timeout(4500),
    headers: { Accept: "application/vnd.github+json", "User-Agent": "NAKSHARIX-recovery-status" }
  });
  if (!response.ok) throw new Error("GitHub metadata unavailable");
  return response.json();
}
function fresh(value: string, now: number) {
  const age = now - Date.parse(value);
  return age >= 0 && age < freshnessMs;
}
export async function githubRecoveryHealth(fetcher: typeof fetch = fetch, now = Date.now()) {
  try {
    const result = await metadata<{workflow_runs: Run[]}>(`/workflows/${workflow}/runs?branch=main&status=success&per_page=12`, fetcher);
    const runs = result.workflow_runs.filter(run => Number.isSafeInteger(run.id) && Number.isSafeInteger(run.run_attempt) && run.run_attempt > 0 &&
      run.head_repository?.full_name === repo && run.path === `.github/workflows/${workflow}` && run.head_branch === "main" &&
      /^[0-9a-f]{40}$/.test(run.head_sha) && ["schedule", "workflow_dispatch"].includes(run.event) &&
      run.status === "completed" && run.conclusion === "success" && fresh(run.updated_at, now));
    for (const run of runs.slice(0, 2)) {
      const [artifacts, jobs] = await Promise.all([
        metadata<{artifacts: Artifact[]}>(`/runs/${run.id}/artifacts`, fetcher),
        metadata<{jobs: Job[]}>(`/runs/${run.id}/attempts/${run.run_attempt}/jobs`, fetcher)
      ]);
      const job = jobs.jobs.find(j => j.name === "encrypted-backup-and-restore" && j.conclusion === "success" &&
        j.head_sha === run.head_sha && fresh(j.completed_at, now) &&
        ["Restore encrypted archive into disposable isolated PostgreSQL 17", "Upload only verified ciphertext to GitHub artifact storage"].every(name =>
          j.steps?.some(step => step.name === name && step.conclusion === "success")));
      const archive = artifacts.artifacts.find(a => a.name === `naksharix-encrypted-postgres-${run.id}` &&
        a.workflow_run?.id === run.id && a.workflow_run.head_sha === run.head_sha && a.workflow_run.head_branch === "main" &&
        a.expired === false && a.size_in_bytes > 1024 && /^sha256:[0-9a-f]{64}$/.test(a.digest) &&
        fresh(a.created_at, now) && job && Date.parse(a.created_at) >= Date.parse(job.started_at) &&
        Date.parse(a.created_at) <= Date.parse(job.completed_at) && Date.parse(a.expires_at) > now &&
        Date.parse(a.expires_at) - Date.parse(a.created_at) >= 7 * 86400000 - 60000);
      if (job && archive) return {
        configured: true, operational: true as const, encrypted: true, restoreVerified: true,
        lastSuccessfulAt: job.completed_at, artifactExpiresAt: archive.expires_at, runId: run.id,
        artifactId: archive.id, artifactDigest: archive.digest, retentionDays: 7, evidence: "workflow_restore_and_retained_ciphertext"
      };
    }
    return { operational: false as const, reason: "fresh_verified_receipt_missing" };
  } catch {
    return { operational: false as const, reason: "github_metadata_unavailable" };
  }
}

type GithubRecovery = Awaited<ReturnType<typeof githubRecoveryHealth>>;
let cached: { until: number; value: GithubRecovery } | undefined;
let pending: Promise<GithubRecovery> | undefined;

/** Coalesce concurrent status requests and keep the public provider's request budget bounded. */
export function publicGithubRecoveryHealth(): Promise<GithubRecovery> {
  const now = Date.now();
  if (cached && now < cached.until) return Promise.resolve(cached.value);
  if (pending) return pending;
  pending = githubRecoveryHealth().then(value => {
    const until = value.operational
      ? Math.min(now + 600000, Date.parse(value.lastSuccessfulAt) + freshnessMs, Date.parse(value.artifactExpiresAt))
      : now + 300000;
    cached = { until, value };
    return value;
  }).finally(() => { pending = undefined; });
  return pending;
}
