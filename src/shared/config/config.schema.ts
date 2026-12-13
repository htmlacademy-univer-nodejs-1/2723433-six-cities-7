import type { Schema } from 'convict';

export interface Environment {
  port: string;
  dbHost: string;
  dbUri: string;
  uploadDirectory: string;
  salt: string;
}

export const configSchema: Schema<Environment> = {
  port: {
    doc: 'Порт приложения',
    format: (value: string) => {
      const port = Number(value);
      if (!/^\d+$/.test(value) || port < 1 || port > 65535) {
        throw new Error('PORT должен быть целым числом от 1 до 65535');
      }
    },
    default: '',
    env: 'PORT',
  },
  dbHost: {
    doc: 'IP-адрес сервера базы данных',
    format: 'ipaddress',
    default: '',
    env: 'DB_HOST',
  },
  dbUri: {
    doc: 'URI MongoDB с параметрами подключения',
    format: String,
    default: '',
    env: 'DB_URI',
    sensitive: true,
  },
  uploadDirectory: {
    doc: 'Каталог для пользовательских файлов',
    format: (value: string) => {
      if (!value.trim()) {
        throw new Error('UPLOAD_DIRECTORY должен быть непустым путём');
      }
    },
    default: 'uploads',
    env: 'UPLOAD_DIRECTORY',
  },
  salt: {
    doc: 'Соль для хеширования',
    format: (value: string) => {
      if (!value.trim()) {
        throw new Error('SALT должен быть непустой строкой');
      }
    },
    default: '',
    env: 'SALT',
    sensitive: true,
  },
};
