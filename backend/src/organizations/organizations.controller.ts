import {
  Body,
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Param,
  UseGuards,
} from '@nestjs/common';

import { OrganizationsService } from './organizations.service.js';
import { CreateOrganizationDto } from './dto/create-organization.dto.js';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { AddOrganizationMemberDto } from './dto/add-organization-member.dto/add-organization-member.dto.js';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto.js';

@Controller('organizations')
@UseGuards(JwtAuthGuard)
export class OrganizationsController {
  constructor(private readonly organizationsService: OrganizationsService) {}

  @Post()
  createOrganization(
    @CurrentUser() user: { id: string },
    @Body() dto: CreateOrganizationDto,
  ) {
    return this.organizationsService.create(user.id, dto);
  }

  @Get()
  getMyOrganizations(@CurrentUser() user: { id: string }) {
    return this.organizationsService.getMyOrganizations(user.id);
  }

  @Get(':id')
  getOrganizationById(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
  ) {
    return this.organizationsService.getOrganizationById(user.id, id);
  }

  @Patch(':id')
  updateOrganization(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @Body() dto: CreateOrganizationDto,
  ) {
    return this.organizationsService.updateOrganization(user.id, id, dto);
  }

  @Delete(':id')
  deleteOrganization(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
  ) {
    return this.organizationsService.deleteOrganizationById(user.id, id);
  }

  @Post(':id/members')
  addMember(
    @CurrentUser() user: { id: string },
    @Param('id') orgId: string,
    @Body() dto: AddOrganizationMemberDto,
  ) {
    return this.organizationsService.addMember(orgId, user.id, dto);
  }

  // Get all members
  @Get(':id/members')
  getMembers(@CurrentUser() user: { id: string }, @Param('id') orgId: string) {
    return this.organizationsService.getMembers(user.id, orgId);
  }

  // Update member role
  @Patch(':id/members/:memberId')
  updateMemberRole(
    @CurrentUser() user: { id: string },
    @Param('id') orgId: string,
    @Param('memberId') memberId: string,
    @Body() dto: UpdateMemberRoleDto,
  ) {
    return this.organizationsService.updateMemberRole(
      user.id,
      orgId,
      memberId,
      dto,
    );
  }

  // Remove member
  @Delete(':id/members/:memberId')
  deleteMember(
    @CurrentUser() user: { id: string },
    @Param('id') orgId: string,
    @Param('memberId') memberId: string,
  ) {
    return this.organizationsService.deleteMember(user.id, memberId, orgId);
  }
}
