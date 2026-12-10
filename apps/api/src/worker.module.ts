import { Module } from '@nestjs/common';
import { CommonModule } from './common.module';
import { WorkerService } from './worker/worker.service';

/** APP_MODE=worker: background jobs only (same image as the API). */
@Module({ imports: [CommonModule], providers: [WorkerService] })
export class WorkerModule {}
