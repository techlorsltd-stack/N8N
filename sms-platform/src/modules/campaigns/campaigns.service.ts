import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import {
  Campaign,
  CampaignStatus,
  CampaignStep,
  MessageTemplate,
} from '../../database/entities';
import { OutboundService } from '../delivery/outbound.service';
import { PersonalizationService } from '../contacts/personalization.service';
import { AudienceService } from './audience.service';
import { CreateCampaignDto } from './dto/campaign.dto';

interface AbVariant {
  key: string;
  templateId?: string;
  body?: string;
  weight?: number;
}

export interface LaunchResult {
  campaignId: string;
  audienceSize: number;
  enqueued: number;
  skippedOptedOut: number;
}

/**
 * Campaign builder + launcher. Supports single, drip and sequence campaigns.
 * On launch it resolves the audience, renders a personalized body per contact
 * (with weighted A/B selection) and enqueues each step with a cumulative,
 * time-offset delay through the delivery queue.
 */
@Injectable()
export class CampaignsService {
  private readonly logger = new Logger(CampaignsService.name);

  constructor(
    @InjectRepository(Campaign)
    private readonly campaigns: Repository<Campaign>,
    @InjectRepository(CampaignStep)
    private readonly steps: Repository<CampaignStep>,
    @InjectRepository(MessageTemplate)
    private readonly templates: Repository<MessageTemplate>,
    private readonly audience: AudienceService,
    private readonly outbound: OutboundService,
    private readonly personalization: PersonalizationService,
  ) {}

  list() {
    return this.campaigns.find({ order: { createdAt: 'DESC' }, relations: { steps: true } });
  }

  async get(id: string) {
    const campaign = await this.campaigns.findOne({ where: { id }, relations: { steps: true } });
    if (!campaign) throw new NotFoundException('Campaign not found');
    return campaign;
  }

  async create(dto: CreateCampaignDto): Promise<Campaign> {
    const campaign = this.campaigns.create({
      name: dto.name,
      type: dto.type,
      segmentId: dto.segmentId ?? null,
      messagingProfileId: dto.messagingProfileId ?? null,
      sendingWindow: dto.sendingWindow ?? null,
      scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : null,
      abVariants: dto.abVariants ?? [],
      steps: (dto.steps ?? []).map((s) =>
        this.steps.create({
          stepOrder: s.stepOrder,
          delayMinutes: s.delayMinutes ?? 0,
          body: s.body ?? null,
          templateId: s.templateId ?? null,
        }),
      ),
    });
    return this.campaigns.save(campaign);
  }

  /**
   * Launch a campaign: fan out personalized, scheduled sends for every step to
   * every audience member. Returns a summary; actual delivery happens async.
   */
  async launch(id: string): Promise<LaunchResult> {
    const campaign = await this.get(id);
    if (campaign.status === CampaignStatus.Running) {
      throw new BadRequestException('Campaign is already running');
    }
    const orderedSteps = [...campaign.steps].sort((a, b) => a.stepOrder - b.stepOrder);
    if (orderedSteps.length === 0) {
      throw new BadRequestException('Campaign has no steps to send');
    }

    const contacts = await this.audience.resolve(campaign.segmentId);
    const templateCache = await this.loadTemplates(campaign, orderedSteps);
    const baseDelayMs = campaign.scheduledAt
      ? Math.max(0, campaign.scheduledAt.getTime() - Date.now())
      : 0;

    let enqueued = 0;
    for (const contact of contacts) {
      let cumulativeMinutes = 0;
      for (const step of orderedSteps) {
        cumulativeMinutes += step.delayMinutes;
        const variant = step.stepOrder === orderedSteps[0].stepOrder ? this.pickVariant(campaign.abVariants as unknown as AbVariant[]) : null;
        const rawBody = this.bodyFor(step, variant, templateCache);
        if (!rawBody) continue;
        await this.outbound.send({
          to: contact.phone,
          body: this.personalization.render(rawBody, contact),
          contactId: contact.id,
          campaignId: campaign.id,
          campaignStepId: step.id,
          messagingProfileId: campaign.messagingProfileId,
          abVariant: variant?.key ?? null,
          delayMs: baseDelayMs + cumulativeMinutes * 60_000,
        });
        enqueued++;
      }
    }

    campaign.status = CampaignStatus.Running;
    await this.campaigns.save(campaign);
    this.logger.log(`Launched campaign ${campaign.id}: ${enqueued} messages to ${contacts.length} contacts`);
    return { campaignId: campaign.id, audienceSize: contacts.length, enqueued, skippedOptedOut: 0 };
  }

  async pause(id: string) {
    await this.campaigns.update(id, { status: CampaignStatus.Paused });
    return this.get(id);
  }

  /** Resolve the message body for a step, honouring A/B variant + templates. */
  private bodyFor(step: CampaignStep, variant: AbVariant | null, templates: Map<string, string>): string | null {
    if (variant) {
      if (variant.body) return variant.body;
      if (variant.templateId) return templates.get(variant.templateId) ?? null;
    }
    if (step.body) return step.body;
    if (step.templateId) return templates.get(step.templateId) ?? null;
    return null;
  }

  /** Weighted random selection across A/B variants; null when none configured. */
  private pickVariant(variants: AbVariant[]): AbVariant | null {
    if (!variants?.length) return null;
    const total = variants.reduce((sum, v) => sum + (v.weight ?? 1), 0);
    let roll = Math.random() * total;
    for (const v of variants) {
      roll -= v.weight ?? 1;
      if (roll <= 0) return v;
    }
    return variants[0];
  }

  private async loadTemplates(campaign: Campaign, steps: CampaignStep[]): Promise<Map<string, string>> {
    const ids = new Set<string>();
    for (const s of steps) if (s.templateId) ids.add(s.templateId);
    for (const v of campaign.abVariants as unknown as AbVariant[]) if (v.templateId) ids.add(v.templateId);
    const map = new Map<string, string>();
    if (ids.size === 0) return map;
    const rows = await this.templates.find({ where: { id: In([...ids]) } });
    for (const t of rows) map.set(t.id, t.body);
    return map;
  }
}
