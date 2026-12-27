import type { Schema } from 'convict';

export interface Environment {
  port: string;
  dbUri: string;
  uploadDirectory: string;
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
  dbUri: {
    doc: 'URI MongoDB с параметрами подключения',
    format: (value: string) => {
      if (!/^mongodb(?:\+srv)?:\/\/[^\s/]+/.test(value)) {
        throw new Error('Укажите DB_URI для подключения к MongoDB');
      }
    },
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
    default: '',
    env: 'UPLOAD_DIRECTORY',
  },
};
