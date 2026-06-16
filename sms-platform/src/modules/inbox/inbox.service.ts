import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Conversation,
  ConversationNote,
  ConversationStatus,
  Message,
  MessageDirection,
} from '../../database/entities';
import { OutboundService } from '../delivery/outbound.service';

/**
 * Inbox / Unibox engine: maintains one threaded Conversation per contact, tracks
 * status + assignment + SLA timestamps, and lets agents reply. It consumes
 * message events (via InboxListener) and never reaches into the delivery
 * internals beyond the public OutboundService.send used for replies.
 */
@Injectable()
export class InboxService {
  private readonly logger = new Logger(InboxService.name);

  constructor(
    @InjectRepository(Conversation)
    private readonly conversations: Repository<Conversation>,
    @InjectRepository(ConversationNote)
    private readonly notes: Repository<ConversationNote>,
    @InjectRepository(Message)
    private readonly messages: Repository<Message>,
    private readonly outbound: OutboundService,
  ) {}

  /**
   * Find-or-create the conversation for a contact and attach a message to it.
   * Re-opens resolved threads when a new inbound arrives.
   */
  async threadMessage(message: Message, channelNumber: string): Promise<Conversation> {
    if (!message.contactId) {
      throw new Error('Cannot thread a message without a contact');
    }
    let convo = await this.conversations.findOne({ where: { contactId: message.contactId } });
    if (!convo) {
      convo = this.conversations.create({
        contactId: message.contactId,
        channelNumber,
        status: ConversationStatus.Open,
      });
    }

    const now = new Date();
    convo.lastMessageAt = now;
    if (message.direction === MessageDirection.Inbound) {
      convo.lastInboundAt = now;
      // A new reply re-opens a resolved thread so it isn't missed.
      if (convo.status === ConversationStatus.Resolved) {
        convo.status = ConversationStatus.Open;
      }
    } else if (message.direction === MessageDirection.Outbound && !convo.firstResponseAt && convo.lastInboundAt) {
      // First outbound after an inbound = first response (SLA metric).
      convo.firstResponseAt = now;
    }
    convo = await this.conversations.save(convo);

    if (message.conversationId !== convo.id) {
      message.conversationId = convo.id;
      await this.messages.save(message);
    }
    return convo;
  }

  list(status?: ConversationStatus, agentId?: string, limit = 50, offset = 0) {
    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (agentId) where.assignedAgentId = agentId;
    return this.conversations.find({
      where,
      order: { lastMessageAt: 'DESC' },
      take: Math.min(limit, 200),
      skip: offset,
    });
  }

  async thread(conversationId: string) {
    const convo = await this.conversations.findOne({ where: { id: conversationId } });
    if (!convo) throw new NotFoundException('Conversation not found');
    const messages = await this.messages.find({
      where: { conversationId },
      order: { createdAt: 'ASC' },
    });
    const notes = await this.notes.find({
      where: { conversationId },
      order: { createdAt: 'ASC' },
    });
    return { conversation: convo, messages, notes };
  }

  /** Agent reply within a thread (sent through the normal compliance-gated path). */
  async reply(conversationId: string, body: string, agentId?: string): Promise<Message> {
    const convo = await this.conversations.findOne({ where: { id: conversationId } });
    if (!convo) throw new NotFoundException('Conversation not found');
    return this.outbound.send({
      to: await this.contactPhone(convo.contactId),
      body,
      from: convo.channelNumber,
      contactId: convo.contactId,
      conversationId: convo.id,
    });
  }

  async setStatus(conversationId: string, status: ConversationStatus) {
    await this.conversations.update(conversationId, { status });
    return this.conversations.findOne({ where: { id: conversationId } });
  }

  async assign(conversationId: string, agentId: string | null, teamId?: string | null) {
    await this.conversations.update(conversationId, {
      assignedAgentId: agentId,
      assignedTeamId: teamId ?? null,
    });
    return this.conversations.findOne({ where: { id: conversationId } });
  }

  async addLabel(conversationId: string, label: string) {
    const convo = await this.conversations.findOne({ where: { id: conversationId } });
    if (!convo) throw new NotFoundException('Conversation not found');
    if (!convo.labels.includes(label)) convo.labels = [...convo.labels, label];
    return this.conversations.save(convo);
  }

  addNote(conversationId: string, body: string, authorId?: string) {
    return this.notes.save(this.notes.create({ conversationId, body, authorId: authorId ?? null }));
  }

  private async contactPhone(contactId: string): Promise<string> {
    const message = await this.messages.findOne({
      where: { contactId },
      order: { createdAt: 'DESC' },
    });
    if (!message) throw new NotFoundException('No phone on file for contact');
    return message.direction === MessageDirection.Inbound ? message.fromNumber : message.toNumber;
  }
}
