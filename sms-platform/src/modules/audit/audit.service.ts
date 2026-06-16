import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLog } from '../../database/entities';

/** Append-only audit writer used across modules for compliance traceability. */
@Injectable()
export class AuditService {
  constructor(
    @InjectRepository(AuditLog)
    private readonly repo: Repository<AuditLog>,
  ) {}

  async record(params: {
    action: string;
    entityType?: string;
    entityId?: string | null;
    actorId?: string | null;
    payload?: Record<string, unknown>;
  }): Promise<void> {
    await this.repo.save(
      this.repo.create({
        action: params.action,
        entityType: params.entityType ?? null,
        entityId: params.entityId ?? null,
        actorId: params.actorId ?? null,
        payload: params.payload ?? {},
      }),
    );
  }
}
