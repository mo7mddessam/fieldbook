import 'dotenv/config';
import { Sequelize } from 'sequelize';
import pg from 'pg';

const useSsl = process.env.DB_SSL === 'true';

const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASS,
  {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 5432,
    dialect: 'postgres',
    dialectModule: pg,
    logging: false,
    dialectOptions: useSsl ? { ssl: { require: true, rejectUnauthorized: true } } : {},
  }
);

export default sequelize;
