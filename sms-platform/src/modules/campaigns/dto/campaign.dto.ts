import { Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { CampaignType } from '../../../database/entities';

export class CampaignStepDto {
  @IsInt() @Min(0) stepOrder!: number;
  @IsOptional() @IsInt() @Min(0) delayMinutes?: number;
  @IsOptional() @IsString() body?: string;
  @IsOptional() @IsString() templateId?: string;
}

export class CreateCampaignDto {
  @IsString() name!: string;
  @IsOptional() @IsEnum(CampaignType) type?: CampaignType;
  @IsOptional() @IsString() segmentId?: string;
  @IsOptional() @IsString() messagingProfileId?: string;
  @IsOptional() @IsObject() sendingWindow?: Record<string, unknown>;
  @IsOptional() @IsString() scheduledAt?: string;
  @IsOptional() @IsArray() abVariants?: Array<Record<string, unknown>>;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CampaignStepDto)
  steps?: CampaignStepDto[];
}
