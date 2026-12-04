
import {
  IsEmail,
  IsEnum,
  IsOptional,
} from 'class-validator';

import { OrganizationRole } from '../../../generated/prisma/client.js';

export class AddOrganizationMemberDto {
  @IsEmail()
  email: string;

  @IsOptional()
  @IsEnum(OrganizationRole)
  role?: OrganizationRole;
}
