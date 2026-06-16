import 'reflect-metadata';
import { config as loadEnv } from 'dotenv';
import { DataSource } from 'typeorm';
import { entities } from '../database/entities';

loadEnv();

/**
 * Standalone TypeORM DataSource used by the TypeORM CLI for migrations.
 * The runtime app builds its connection from the same env in DatabaseModule,
 * but the CLI needs a concrete exported DataSource instance.
 */
export default new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL ?? 'postgres://sms:sms@localhost:5432/sms_platform',
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
  entities,
  migrations: ['src/database/migrations/*.ts'],
  synchronize: false,
  logging: ['error', 'warn', 'migration'],
});
