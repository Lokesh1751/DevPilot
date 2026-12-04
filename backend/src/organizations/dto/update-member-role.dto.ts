
import { IsEnum } from 'class-validator';
import { OrganizationRole } from '../../generated/prisma/client.js';

export class UpdateMemberRoleDto {
  @IsEnum(OrganizationRole)
  role: OrganizationRole;
}
