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

  public get dbHost(): string {
    return this.settings.get('dbHost');
  }

  public get salt(): string {
    return this.settings.get('salt');
  }
}
