import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from './base.entity';

/**
 * Global STOP / universal suppression list. Any phone present here is blocked
 * from ALL outbound sends regardless of campaign — the hard compliance gate.
 */
@Entity('suppressions')
export class Suppression extends BaseEntity {
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 20 })
  phone!: string;

  @Column({ type: 'varchar', default: 'stop_keyword' })
  reason!: string; // stop_keyword | manual | complaint | carrier

  @Column({ type: 'varchar', length: 2, nullable: true })
  country!: string | null;

  @Column({ type: 'text', nullable: true })
  source!: string | null; // e.g. message id / agent id that triggered it
}
