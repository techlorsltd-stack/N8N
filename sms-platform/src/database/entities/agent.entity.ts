import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from './base.entity';

/** An inbox operator. Assignment + agent-performance metrics reference this. */
@Entity('agents')
export class Agent extends BaseEntity {
  @Index({ unique: true })
  @Column({ type: 'varchar' })
  email!: string;

  @Column({ type: 'varchar' })
  name!: string;

  @Column({ type: 'boolean', default: true })
  active!: boolean;

  /** Skills used by skill-based routing, e.g. ['spanish', 'enterprise']. */
  @Column({ type: 'jsonb', default: [] })
  skills!: string[];

  @Column({ name: 'team_id', type: 'uuid', nullable: true })
  teamId!: string | null;
}
