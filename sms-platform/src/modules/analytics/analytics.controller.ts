import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service';

@ApiTags('analytics')
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get('campaigns/:id')
  campaign(@Param('id') id: string) {
    return this.analytics.campaignPerformance(id);
  }

  @Get('inbox')
  inbox() {
    return this.analytics.inboxMetrics();
  }

  @Get('contacts/:id')
  contact(@Param('id') id: string) {
    return this.analytics.contactEngagement(id);
  }
}
