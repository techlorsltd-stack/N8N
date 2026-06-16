import { Column, Entity, Index, ManyToMany } from 'typeorm';
import { BaseEntity } from './base.entity';
import { Contact } from './contact.entity';

@Entity('tags')
export class Tag extends BaseEntity {
  @Index({ unique: true })
  @Column({ type: 'varchar' })
  name!: string;

  @Column({ type: 'varchar', length: 16, nullable: true })
  color!: string | null;

  @ManyToMany(() => Contact, (c) => c.tags)
  contacts!: Contact[];
}
