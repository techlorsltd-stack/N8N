import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from './base.entity';

/**
 * A Telnyx-provisioned sending number in a pool. Number rotation per campaign
 * and per-number throttling draw from this table.
 */
@Entity('sender_numbers')
export class SenderNumber extends BaseEntity {
  @Index({ unique: true })
  @Column({ name: 'phone_number', type: 'varchar', length: 20 })
  phoneNumber!: string;

  @Column({ name: 'messaging_profile_id', type: 'varchar', nullable: true })
  messagingProfileId!: string | null;

  @Column({ type: 'varchar', length: 2, nullable: true })
  country!: string | null;

  @Column({ type: 'boolean', default: true })
  active!: boolean;

  /** Per-number messages-per-second cap; overrides the global default. */
  @Column({ name: 'rate_limit_per_second', type: 'numeric', precision: 6, scale: 2, nullable: true })
  rateLimitPerSecond!: string | null;

  /** Round-robin cursor support: last time this number was used to send. */
  @Column({ name: 'last_used_at', type: 'timestamptz', nullable: true })
  lastUsedAt!: Date | null;
}
