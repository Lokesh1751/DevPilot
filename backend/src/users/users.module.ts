import { Module } from '@nestjs/common';
import { UsersService } from './users.service.js';
import { DatabaseService } from '../database/database.service.js';

@Module({
  providers: [UsersService, DatabaseService],
  exports: [UsersService, DatabaseService],
})
export class UsersModule {}
