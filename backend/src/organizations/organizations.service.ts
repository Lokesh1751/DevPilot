import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { DatabaseService } from '../database/database.service.js';
import { CreateOrganizationDto } from './dto/create-organization.dto.js';
import { AddOrganizationMemberDto } from './dto/add-organization-member.dto/add-organization-member.dto.js';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto.js';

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

  async addMember(
    organizationId: string,
    userId: string,
    dto: AddOrganizationMemberDto,
  ) {
    // 1. Check whether the requester is an owner or admin
    const requester = await this.db.organizationMember.findFirst({
      where: {
        organizationId,
        userId,
        role: {
          in: ['OWNER', 'ADMIN'],
        },
      },
    });

    if (!requester) {
      throw new ForbiddenException('You do not have permission to add members');
    }

    // 2. Find the user by email
    const user = await this.db.user.findUnique({
      where: {
        email: dto.email.toLowerCase(),
      },
    });

    if (!user) {
      throw new NotFoundException(
        'User not found. They must create a DevPilot account first',
      );
    }

    // 3. Prevent duplicate membership
    const existingMember = await this.db.organizationMember.findUnique({
      where: {
        userId_organizationId: {
          userId: user.id,
          organizationId,
        },
      },
    });

    if (existingMember) {
      throw new ConflictException(
        'User is already a member of this organization',
      );
    }

    // 4. Prevent admins from assigning OWNER or ADMIN roles
    const role = dto.role ?? 'MEMBER';

    if (requester.role === 'ADMIN' && role !== 'MEMBER') {
      throw new ForbiddenException(
        'Admins can only add members with MEMBER role',
      );
    }

    if (role === 'OWNER') {
      throw new ForbiddenException(
        'OWNER role cannot be assigned through this API',
      );
    }

    // 5. Create organization membership
    const membership = await this.db.organizationMember.create({
      data: {
        userId: user.id,
        organizationId,
        role,
      },
      select: {
        id: true,
        userId: true,
        organizationId: true,
        role: true,
        joinedAt: true,
      },
    });

    return {
      message: 'Member added successfully',
      member: membership,
    };
  }

  async getMembers(userId: string, orgId: string) {
    const membership = await this.db.organizationMember.findFirst({
      where: {
        userId,
        organizationId: orgId,
      },
    });
    if (!membership) {
      throw new NotFoundException(
        "User is not part of organization and don't have rights to access members list",
      );
    }
    const members = await this.db.organizationMember.findMany({
      where: {
        organizationId: orgId,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: {
        joinedAt: 'asc',
      },
    });
    return {
      members,
      message: 'Members Retrieved Successfully',
    };
  }

  async updateMemberRole(
    userId: string,
    orgId: string,
    memberId: string,
    dto: UpdateMemberRoleDto,
  ) {
    // 1. Check requester permissions
    const requester = await this.db.organizationMember.findFirst({
      where: {
        userId,
        organizationId: orgId,
      },
    });

    if (!requester) {
      throw new NotFoundException('Organization membership not found');
    }

    if (requester.role !== 'OWNER') {
      throw new ForbiddenException(
        'Only the organization owner can update member roles',
      );
    }

    // 2. Find the target member
    const targetMember = await this.db.organizationMember.findFirst({
      where: {
        id: memberId,
        organizationId: orgId,
      },
    });

    if (!targetMember) {
      throw new NotFoundException('Organization member not found');
    }

    // 3. Prevent changing the owner's role
    if (targetMember.role === 'OWNER') {
      throw new ForbiddenException(
        'Owner role cannot be changed through this API',
      );
    }

    // 4. Prevent assigning OWNER through this API
    if (dto.role === 'OWNER') {
      throw new ForbiddenException(
        'Owner role cannot be assigned through this API',
      );
    }

    // 5. Update member role
    const updatedMember = await this.db.organizationMember.update({
      where: {
        id: memberId,
      },
      data: {
        role: dto.role,
      },
      select: {
        id: true,
        userId: true,
        organizationId: true,
        role: true,
        joinedAt: true,
      },
    });

    return {
      message: 'Member role updated successfully',
      member: updatedMember,
    };
  }

  async deleteMember(userId: string, deleteId: string, orgId: string) {
    // 1. Check requester permissions
    const requester = await this.db.organizationMember.findFirst({
      where: {
        userId,
        organizationId: orgId,
      },
    });

    if (!requester) {
      throw new NotFoundException('You are not part of this organization');
    }

    if (!['OWNER', 'ADMIN'].includes(requester.role)) {
      throw new ForbiddenException(
        'You do not have permission to remove members',
      );
    }

    // 2. Prevent removing yourself
    if (userId === deleteId) {
      throw new BadRequestException(
        'You cannot remove yourself using this API',
      );
    }

    // 3. Find the target member
    const targetMember = await this.db.organizationMember.findFirst({
      where: {
        userId: deleteId,
        organizationId: orgId,
      },
    });

    if (!targetMember) {
      throw new NotFoundException('Member not found in this organization');
    }

    // 4. Prevent removing the owner
    if (targetMember.role === 'OWNER') {
      throw new ForbiddenException('Organization owner cannot be removed');
    }

    // 5. Admin cannot remove another admin
    if (requester.role === 'ADMIN' && targetMember.role === 'ADMIN') {
      throw new ForbiddenException('Admins cannot remove other admins');
    }

    // 6. Delete membership
    await this.db.organizationMember.delete({
      where: {
        id: targetMember.id,
      },
    });

    return {
      message: 'Member removed successfully',
      removedUserId: deleteId,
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
