import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  GeneratedContentItemSchema,
  JobStatusSchema,
  NormalizedCarSchema,
  NormalizedImageSchema,
  type ApiWarning,
  type GeneratedContentItem,
  type JobStatus,
  type NormalizedCar,
  type NormalizedImage,
  type RenderResult,
  type ResolveInputResponse
} from "@cars24/shared";

type DbRow = Record<string, unknown>;

export class DemoContentStore {
  private readonly db: DatabaseSync;

  constructor(dbPath: string) {
    if (dbPath !== ":memory:") mkdirSync(dirname(dbPath), { recursive: true });
    this.db = new DatabaseSync(dbPath);
    this.initialize();
  }

  close() {
    this.db.close();
  }

  upsertCar(input: {
    car: NormalizedCar;
    images: NormalizedImage[];
    rejectedImages: NormalizedImage[];
  }): ResolveInputResponse {
    const now = new Date().toISOString();
    const carId = cleanCarId(input.car.id);
    const car = NormalizedCarSchema.parse({ ...input.car, id: carId });
    const images = input.images.map(toPortableImage);
    const rejectedImages = input.rejectedImages.map(toPortableImage);
    this.db
      .prepare(
        `insert into cars (car_id, car_json, images_json, rejected_images_json, created_at, updated_at)
         values (?, ?, ?, ?, ?, ?)
         on conflict(car_id) do update set
           car_json = excluded.car_json,
           images_json = excluded.images_json,
           rejected_images_json = excluded.rejected_images_json,
           updated_at = excluded.updated_at`
      )
      .run(carId, toJson(car), toJson(images), toJson(rejectedImages), now, now);
    return { car, images, rejectedImages, warnings: [] };
  }

  getCar(carId: string): ResolveInputResponse | undefined {
    const row = this.db.prepare("select * from cars where car_id = ?").get(cleanCarId(carId)) as DbRow | undefined;
    if (!row) return undefined;
    return {
      car: NormalizedCarSchema.parse(fromJson(row.car_json)),
      images: parseImages(row.images_json),
      rejectedImages: parseImages(row.rejected_images_json),
      warnings: []
    };
  }

  createGenerationJob(job: JobStatus & { requestId: string; carId?: string }) {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `insert into generation_jobs
          (job_id, request_id, car_id, status, progress, step, videos_json, warnings_json, error, created_at, updated_at)
         values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         on conflict(job_id) do update set
           request_id = excluded.request_id,
           car_id = excluded.car_id,
           status = excluded.status,
           progress = excluded.progress,
           step = excluded.step,
           videos_json = excluded.videos_json,
           warnings_json = excluded.warnings_json,
           error = excluded.error,
           updated_at = excluded.updated_at`
      )
      .run(
        job.jobId,
        job.requestId,
        job.carId ? cleanCarId(job.carId) : null,
        job.status,
        job.progress,
        job.step ?? null,
        toJson(job.videos ?? []),
        toJson(job.warnings ?? []),
        job.error ?? null,
        now,
        now
      );
  }

  updateGenerationJob(jobId: string, patch: Partial<JobStatus> & { carId?: string }) {
    const current = this.getGenerationJob(jobId);
    if (!current) return;
    const next = JobStatusSchema.parse({ ...current, ...patch });
    const now = new Date().toISOString();
    this.db
      .prepare(
        `update generation_jobs
         set status = ?, progress = ?, step = ?, videos_json = ?, warnings_json = ?, error = ?, car_id = coalesce(?, car_id), updated_at = ?
         where job_id = ?`
      )
      .run(
        next.status,
        next.progress,
        next.step ?? null,
        toJson(next.videos ?? []),
        toJson(next.warnings ?? []),
        next.error ?? null,
        patch.carId ? cleanCarId(patch.carId) : null,
        now,
        jobId
      );
  }

  getGenerationJob(jobId: string): JobStatus | undefined {
    const row = this.db.prepare("select * from generation_jobs where job_id = ?").get(jobId) as DbRow | undefined;
    if (!row) return undefined;
    return JobStatusSchema.parse({
      jobId: row.job_id,
      requestId: row.request_id,
      status: row.status,
      progress: row.progress,
      step: row.step ?? undefined,
      videos: fromJson(row.videos_json),
      warnings: fromJson(row.warnings_json),
      error: row.error ?? undefined
    });
  }

  saveGeneratedContent(input: {
    carId: string;
    jobId: string;
    requestId: string;
    video: RenderResult;
    warnings: ApiWarning[];
  }) {
    const now = new Date().toISOString();
    const carId = cleanCarId(input.carId);
    const id = `${input.jobId}-${input.requestId}`;
    this.db
      .prepare(
        `insert into generated_content
          (id, car_id, request_id, job_id, reel_mode, duration_sec, video_url, local_path, plan_json, warnings_json, created_at)
         values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         on conflict(id) do update set
           reel_mode = excluded.reel_mode,
           duration_sec = excluded.duration_sec,
           video_url = excluded.video_url,
           local_path = excluded.local_path,
           plan_json = excluded.plan_json,
           warnings_json = excluded.warnings_json,
           created_at = excluded.created_at`
      )
      .run(
        id,
        carId,
        input.requestId,
        input.jobId,
        input.video.plan.reelMode,
        input.video.durationSec,
        input.video.url,
        input.video.localPath,
        toJson(input.video.plan),
        toJson(input.warnings),
        now
      );
  }

  listGeneratedContent(carId: string, includePlan = false): { car?: NormalizedCar; items: GeneratedContentItem[] } {
    const cleanId = cleanCarId(carId);
    const car = this.getCar(cleanId)?.car;
    const rows = this.db
      .prepare("select * from generated_content where car_id = ? order by created_at desc")
      .all(cleanId) as DbRow[];
    const items = rows.map((row) =>
      GeneratedContentItemSchema.parse({
        id: row.id,
        carId: row.car_id,
        requestId: row.request_id,
        jobId: row.job_id,
        reelMode: row.reel_mode,
        durationSec: row.duration_sec,
        videoUrl: row.video_url,
        localPath: row.local_path,
        createdAt: row.created_at,
        warnings: fromJson(row.warnings_json),
        plan: includePlan ? fromJson(row.plan_json) : undefined
      })
    );
    return { car, items };
  }

  private initialize() {
    this.db.exec(`
      create table if not exists cars (
        car_id text primary key,
        car_json text not null,
        images_json text not null,
        rejected_images_json text not null,
        created_at text not null,
        updated_at text not null
      );

      create table if not exists generation_jobs (
        job_id text primary key,
        request_id text not null,
        car_id text,
        status text not null,
        progress real not null,
        step text,
        videos_json text not null,
        warnings_json text not null,
        error text,
        created_at text not null,
        updated_at text not null
      );

      create table if not exists generated_content (
        id text primary key,
        car_id text not null,
        request_id text not null,
        job_id text not null,
        reel_mode text not null,
        duration_sec real not null,
        video_url text not null,
        local_path text not null,
        plan_json text not null,
        warnings_json text not null,
        created_at text not null
      );

      create index if not exists generated_content_car_id_created_at_idx
        on generated_content (car_id, created_at desc);
    `);
  }
}

export function cleanCarId(carId: string) {
  return carId.trim().replace(/^@/, "");
}

function toJson(value: unknown) {
  return JSON.stringify(value);
}

function fromJson(value: unknown) {
  return JSON.parse(String(value));
}

function parseImages(value: unknown) {
  return NormalizedImageSchema.array().parse(fromJson(value)).map(toPortableImage);
}

function toPortableImage(image: NormalizedImage) {
  const parsed = NormalizedImageSchema.parse(image);
  const { localPath: _localPath, ...portable } = parsed;
  return portable;
}
