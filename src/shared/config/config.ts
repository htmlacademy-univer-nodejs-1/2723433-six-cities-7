import { resolve } from 'node:path';
import convict, { type Config as ConvictConfig } from 'convict';
import validatorFormats from 'convict-format-with-validator';
import dotenv from 'dotenv';
import { injectable } from 'inversify';
import { configSchema, type Environment } from './config.schema.js';

convict.addFormats(validatorFormats);

@injectable()
export class Config {
  private readonly settings: ConvictConfig<Environment>;

  constructor() {
    dotenv.config();
    this.settings = convict(configSchema);
    this.settings.validate({ allowed: 'strict' });
  }

  public get port(): number {
    return Number(this.settings.get('port'));
  }

  public get dbUri(): string {
    return this.settings.get('dbUri');
  }

  public get avatarDirectory(): string {
    return resolve(this.settings.get('uploadDirectory'), 'avatars');
  }
}
