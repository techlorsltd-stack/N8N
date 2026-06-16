import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Conversation,
  Message,
  MessageDirection,
  MessageStatus,
} from '../../database/entities';

/** Read-only reporting over the messages/conversations source of truth. */
@Injectable()
export class AnalyticsService {
  constructor(
    @InjectRepository(Message)
    private readonly messages: Repository<Message>,
    @InjectRepository(Conversation)
    private readonly conversations: Repository<Conversation>,
  ) {}

  /** Sent / delivered / failed + delivery & response rates for a campaign. */
  async campaignPerformance(campaignId: string) {
    const rows = await this.messages
      .createQueryBuilder('m')
      .select('m.status', 'status')
      .addSelect('count(*)', 'count')
      .where('m.campaign_id = :campaignId', { campaignId })
      .andWhere('m.direction = :dir', { dir: MessageDirection.Outbound })
      .groupBy('m.status')
      .getRawMany<{ status: MessageStatus; count: string }>();

    const counts = Object.fromEntries(rows.map((r) => [r.status, parseInt(r.count, 10)]));
    const sent = (counts[MessageStatus.Sent] ?? 0) + (counts[MessageStatus.Delivered] ?? 0);
    const delivered = counts[MessageStatus.Delivered] ?? 0;
    const failed = counts[MessageStatus.Failed] ?? 0;
    const total = sent + failed + (counts[MessageStatus.Queued] ?? 0);

    // Inbound replies attributed to contacts in this campaign.
    const replies = await this.messages
      .createQueryBuilder('m')
      .where('m.direction = :dir', { dir: MessageDirection.Inbound })
      .andWhere(
        'm.contact_id IN (SELECT DISTINCT contact_id FROM messages WHERE campaign_id = :campaignId)',
        { campaignId },
      )
      .getCount();

    return {
      campaignId,
      total,
      sent,
      delivered,
      failed,
      replies,
      deliveryRate: sent ? +(delivered / sent).toFixed(4) : 0,
      responseRate: delivered ? +(replies / delivered).toFixed(4) : 0,
      failureRate: total ? +(failed / total).toFixed(4) : 0,
    };
  }

  /** Inbox health: open/pending/resolved counts + avg first-response minutes. */
  async inboxMetrics() {
    const byStatus = await this.conversations
      .createQueryBuilder('c')
      .select('c.status', 'status')
      .addSelect('count(*)', 'count')
      .groupBy('c.status')
      .getRawMany<{ status: string; count: string }>();

    const avgRow = await this.conversations
      .createQueryBuilder('c')
      .select('avg(extract(epoch from (c.first_response_at - c.last_inbound_at)) / 60)', 'avg_minutes')
      .where('c.first_response_at IS NOT NULL')
      .andWhere('c.last_inbound_at IS NOT NULL')
      .getRawOne<{ avg_minutes: string | null }>();

    return {
      conversationsByStatus: Object.fromEntries(byStatus.map((r) => [r.status, parseInt(r.count, 10)])),
      avgFirstResponseMinutes: avgRow?.avg_minutes ? +parseFloat(avgRow.avg_minutes).toFixed(2) : null,
    };
  }

  /** Per-contact engagement history. */
  async contactEngagement(contactId: string) {
    const sent = await this.messages.count({
      where: { contactId, direction: MessageDirection.Outbound },
    });
    const received = await this.messages.count({
      where: { contactId, direction: MessageDirection.Inbound },
    });
    return { contactId, outbound: sent, inbound: received, replyFrequency: sent ? +(received / sent).toFixed(4) : 0 };
  }
}
