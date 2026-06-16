import { Column, Entity } from 'typeorm';
import { BaseEntity } from './base.entity';

/**
 * Reusable message body with `{{variable}}` placeholders resolved against a
 * contact's fields at render time (see PersonalizationService).
 */
@Entity('message_templates')
export class MessageTemplate extends BaseEntity {
  @Column({ type: 'varchar' })
  name!: string;

  @Column({ type: 'text' })
  body!: string;

  /** Detected variable names, e.g. ['firstName', 'company']. */
  @Column({ type: 'jsonb', default: [] })
  variables!: string[];
}
