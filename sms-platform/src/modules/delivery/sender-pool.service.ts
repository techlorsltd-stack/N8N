import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SenderNumber } from '../../database/entities';

/**
 * Number pooling / sender-ID management. Picks the sending number for a message,
 * supporting multi-number rotation per campaign (least-recently-used) with a
 * configured default as the fallback.
 */
@Injectable()
export class SenderPoolService {
  constructor(
    private readonly config: ConfigService,
    @InjectRepository(SenderNumber)
    private readonly numbers: Repository<SenderNumber>,
  ) {}

  /**
   * Choose a from-number for a message. Rotates across the active pool filtered
   * by messaging profile (when given), falling back to TELNYX_DEFAULT_FROM.
   */
  async pickFrom(messagingProfileId?: string | null): Promise<{ from: string; profileId?: string }> {
    const qb = this.numbers
      .createQueryBuilder('n')
      .where('n.active = true')
      .orderBy('n.last_used_at', 'ASC', 'NULLS FIRST')
      .limit(1);
    if (messagingProfileId) {
      qb.andWhere('n.messaging_profile_id = :pid', { pid: messagingProfileId });
    }
    const number = await qb.getOne();

    if (number) {
      await this.numbers.update(number.id, { lastUsedAt: new Date() });
      return { from: number.phoneNumber, profileId: number.messagingProfileId ?? undefined };
    }

    return {
      from: this.config.get<string>('telnyx.defaultFrom') ?? '',
      profileId:
        messagingProfileId ?? this.config.get<string>('telnyx.messagingProfileId') ?? undefined,
    };
  }
}
