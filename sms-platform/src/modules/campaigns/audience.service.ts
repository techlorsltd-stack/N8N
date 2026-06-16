import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConsentStatus, Contact, Segment } from '../../database/entities';

/**
 * Resolves a segment's live membership. The segment `filter` is a small JSON
 * predicate: { tags?: string[], country?: string, consent?: string }. Opted-out
 * contacts are always excluded (defence in depth on top of the suppression gate).
 */
@Injectable()
export class AudienceService {
  constructor(
    @InjectRepository(Contact)
    private readonly contacts: Repository<Contact>,
    @InjectRepository(Segment)
    private readonly segments: Repository<Segment>,
  ) {}

  async resolve(segmentId: string | null): Promise<Contact[]> {
    const filter = segmentId
      ? (await this.segments.findOne({ where: { id: segmentId } }))?.filter ?? {}
      : {};

    const qb = this.contacts
      .createQueryBuilder('c')
      .where('c.consent_status != :out', { out: ConsentStatus.OptedOut });

    const f = filter as { tags?: string[]; country?: string; consent?: string };
    if (f.country) {
      qb.andWhere('c.country = :country', { country: f.country });
    }
    if (f.consent) {
      qb.andWhere('c.consent_status = :consent', { consent: f.consent });
    }
    if (f.tags?.length) {
      qb.innerJoin('contact_tags', 'ct', 'ct."contactsId" = c.id')
        .innerJoin('tags', 't', 't.id = ct."tagsId"')
        .andWhere('t.name IN (:...tags)', { tags: f.tags });
    }
    return qb.getMany();
  }
}
