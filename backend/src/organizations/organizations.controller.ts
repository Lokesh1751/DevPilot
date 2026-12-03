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

  @Get('my')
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
}
