import type { JobStatus } from "@cars24/shared";

const jobs = new Map<string, JobStatus>();

export function createJob(jobId: string): JobStatus {
  const job: JobStatus = {
    jobId,
    status: "queued",
    progress: 0,
    videos: [],
    warnings: []
  };
  jobs.set(jobId, job);
  return job;
}

export function updateJob(jobId: string, patch: Partial<JobStatus>) {
  const current = jobs.get(jobId);
  if (!current) return;
  jobs.set(jobId, { ...current, ...patch });
}

export function getJob(jobId: string) {
  return jobs.get(jobId);
}
