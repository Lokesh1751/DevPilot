import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { DatabaseService } from '../database/database.service.js';
import { CreateOrganizationDto } from './dto/create-organization.dto.js';

@Injectable()
export class OrganizationsService {
  constructor(private readonly db: DatabaseService) {}

  async create(userId: string, dto: CreateOrganizationDto) {
    const slug = this.generateSlug(dto.name);

    try {
      return await this.db.$transaction(async (tx) => {
        const organization = await tx.organization.create({
          data: {
            name: dto.name.trim(),
            slug,
            description: dto.description?.trim(),
          },
        });

        await tx.organizationMember.create({
          data: {
            userId,
            organizationId: organization.id,
            role: 'OWNER',
          },
        });

        return {
          message: 'Organization created successfully',
          organization,
          role: 'OWNER',
        };
      });
    } catch (error) {
      throw error;
    }
  }

  async getMyOrganizations(userId: string) {
    const memberships = await this.db.organizationMember.findMany({
      where: {
        userId,
      },
      include: {
        organization: true,
      },
      orderBy: {
        joinedAt: 'desc',
      },
    });

    return memberships.map((membership) => ({
      ...membership.organization,
      role: membership.role,
      joinedAt: membership.joinedAt,
    }));
  }

  async getOrganizationById(userId: string, id: string) {
    const membership = await this.db.organizationMember.findFirst({
      where: {
        userId,
        organizationId: id,
      },
      include: {
        organization: true,
      },
    });

    if (!membership) {
      throw new NotFoundException(
        'Organization not found or you do not have access',
      );
    }

    return {
      ...membership.organization,
      role: membership.role,
      joinedAt: membership.joinedAt,
    };
  }

  async deleteOrganizationById(userId: string, id: string) {
    const membership = await this.db.organizationMember.findFirst({
      where: {
        userId,
        organizationId: id,
        role: 'OWNER',
      },
    });

    if (!membership) {
      throw new NotFoundException(
        'Organization not found or you do not have permission to delete it',
      );
    }

    await this.db.organization.delete({
      where: {
        id,
      },
    });

    return {
      id,
      message: 'Organization deleted successfully',
    };
  }

  async updateOrganization(
    userId: string,
    id: string,
    dto: CreateOrganizationDto,
  ) {
    const membership = await this.db.organizationMember.findFirst({
      where: {
        userId,
        organizationId: id,
      },
      include: {
        organization: true,
      },
    });

    if (!membership) {
      throw new NotFoundException(
        'Organization not found or you do not have access to update it',
      );
    }
    const organization = await this.db.organization.update({
      where: {
        id,
      },
      data: {
        ...(dto.name !== undefined && {
          name: dto.name.trim(),
        }),
        ...(dto.description !== undefined && {
          description: dto.description?.trim(),
        }),
      },
    });

    return {
      message: 'Organization updated successfully',
      organization,
    };
  }

  private generateSlug(name: string): string {
    const baseSlug = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    return `${baseSlug}-${Date.now().toString(36)}`;
  }
}
