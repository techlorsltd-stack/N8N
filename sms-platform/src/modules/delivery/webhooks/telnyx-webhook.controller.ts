import {
  BadRequestException,
  Controller,
  Headers,
  HttpCode,
  Post,
  Req,
} from '@nestjs/common';
import { ApiExcludeEndpoint } from '@nestjs/swagger';
import { Request } from 'express';
import { RAW_BODY_KEY } from '../../../common/raw-body';
import { TelnyxClient } from '../telnyx/telnyx.client';
import { TelnyxWebhookService } from './telnyx-webhook.service';
import { TelnyxWebhookEvent } from '../telnyx/telnyx.types';

/**
 * Public webhook endpoint for Telnyx DLR + inbound events. The raw body is
 * captured in main.ts for Ed25519 signature verification; we ACK fast (200) and
 * let the event bus do downstream work so we never block the carrier.
 */
@Controller('webhooks/telnyx')
export class TelnyxWebhookController {
  constructor(
    private readonly telnyx: TelnyxClient,
    private readonly webhookService: TelnyxWebhookService,
  ) {}

  @Post()
  @HttpCode(200)
  @ApiExcludeEndpoint()
  async receive(
    @Req() req: Request,
    @Headers('telnyx-signature-ed25519') signature: string,
    @Headers('telnyx-timestamp') timestamp: string,
  ): Promise<{ received: true }> {
    const rawBody: Buffer = (req as unknown as Record<string, Buffer>)[RAW_BODY_KEY] ?? Buffer.from('');

    if (!this.telnyx.verifyWebhookSignature(rawBody, signature ?? '', timestamp ?? '')) {
      throw new BadRequestException('Invalid webhook signature');
    }

    const event = req.body as TelnyxWebhookEvent;
    // Fire-and-forget downstream processing; respond immediately.
    void this.webhookService.handle(event).catch(() => undefined);
    return { received: true };
  }
}
