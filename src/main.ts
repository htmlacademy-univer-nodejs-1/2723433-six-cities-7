import 'reflect-metadata';
import { Application } from './app/application.js';
import { createApplicationContainer } from './app/application.container.js';

const container = createApplicationContainer(process.argv.includes('--pretty'));
container.get(Application).init();
