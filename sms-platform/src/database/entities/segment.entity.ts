import { Column, Entity } from 'typeorm';
import { BaseEntity } from './base.entity';

/**
 * A saved audience definition. `filter` is a JSON predicate tree evaluated by the
 * contacts module to resolve the live member set at campaign launch time.
 */
@Entity('segments')
export class Segment extends BaseEntity {
  @Column({ type: 'varchar' })
  name!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column({ type: 'jsonb', default: {} })
  filter!: Record<string, unknown>;
}
