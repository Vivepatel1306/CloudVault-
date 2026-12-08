import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { FileKind, Prisma, SharePermission } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { toDriveItem } from "../common/entry-mapper";
import { S3StorageService } from "../storage/s3-storage.service";
import type { AuthenticatedUser } from "../auth/types";
import type { ListFilesDto } from "./dto/list-files.dto";
import type { MoveEntryDto } from "./dto/move-entry.dto";

const entryIncludes = {
  owner: { select: { name: true } },
  shares: { select: { email: true } },
  shareLinks: { where: { revokedAt: null }, select: { expiresAt: true } },
} satisfies Prisma.DriveEntryInclude;

@Injectable()
export class FilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly objectStorage: S3StorageService,
  ) {}

  async list(user: AuthenticatedUser, filters: ListFilesDto) {
    const section = filters.section ?? "my-drive";
    const conditions: Prisma.DriveEntryWhereInput[] = [];

    if (section === "shared-with-me") {
      conditions.push({ shares: { some: { email: user.email } }, ownerId: { not: user.id }, trashedAt: null });
    } else {
      conditions.push({ ownerId: user.id });
      if (section === "trash") conditions.push({ trashedAt: { not: null } });
      else conditions.push({ trashedAt: null });
      if (section === "starred") conditions.push({ isStarred: true });
      if (section === "my-drive" && !filters.q) conditions.push({ parentId: filters.parentId ?? null });
      if (section === "recent") conditions.push({ kind: { not: FileKind.FOLDER } });
    }

    if (filters.q) conditions.push({ name: { contains: filters.q, mode: "insensitive" } });
    if (filters.kind) conditions.push({ kind: filters.kind });
    if (filters.owner) conditions.push({ owner: { name: { contains: filters.owner, mode: "insensitive" } } });
    if (filters.minSize !== undefined || filters.maxSize !== undefined) {
      conditions.push({
        size: {
          ...(filters.minSize !== undefined ? { gte: BigInt(filters.minSize) } : {}),
          ...(filters.maxSize !== undefined ? { lte: BigInt(filters.maxSize) } : {}),
        },
      });
    }
    if (filters.modifiedAfter || filters.modifiedBefore) {
      conditions.push({
        updatedAt: {
          ...(filters.modifiedAfter ? { gte: new Date(filters.modifiedAfter) } : {}),
          ...(filters.modifiedBefore ? { lte: new Date(filters.modifiedBefore) } : {}),
        },
      });
    }

    const entries = await this.prisma.driveEntry.findMany({
      where: { AND: conditions },
      include: entryIncludes,
      orderBy: [
        { kind: "desc" },
        { [filters.sort ?? "updatedAt"]: filters.order ?? "desc" },
      ],
      take: 500,
    });
    return entries.map(toDriveItem);
  }

  async getOne(user: AuthenticatedUser, id: string) {
    const entry = await this.prisma.driveEntry.findFirst({
      where: {
        id,
        OR: [
          { ownerId: user.id },
          { shares: { some: { email: user.email } } },
        ],
      },
      include: entryIncludes,
    });
    if (!entry) throw new NotFoundException("File or folder not found.");
    return toDriveItem(entry);
  }

  async getOwnedEntry(userId: string, id: string) {
    const entry = await this.prisma.driveEntry.findFirst({
      where: { id, ownerId: userId },
    });
    if (!entry) throw new NotFoundException("File or folder not found.");
    return entry;
  }

  async rename(user: AuthenticatedUser, id: string, name: string) {
    const entry = await this.getEditableEntry(user, id);
    const updated = await this.prisma.driveEntry.update({
      where: { id: entry.id },
      data: { name: name.trim() },
      include: entryIncludes,
    });
    return toDriveItem(updated);
  }

  async move(user: AuthenticatedUser, id: string, input: MoveEntryDto) {
    const entry = await this.getEditableEntry(user, id);
    if (input.parentId === id) throw new BadRequestException("A folder cannot be moved inside itself.");
    if (input.parentId) {
      const parent = await this.getOwnedEntry(user.id, input.parentId);
      if (parent.kind !== FileKind.FOLDER || parent.trashedAt) {
        throw new BadRequestException("The destination must be an active folder in your drive.");
      }
      if (entry.kind === FileKind.FOLDER) {
        const descendantIds = await this.getDescendantFolderIds(id);
        if (descendantIds.has(input.parentId)) {
          throw new BadRequestException("A folder cannot be moved into one of its descendants.");
        }
      }
    }
    const updated = await this.prisma.driveEntry.update({
      where: { id: entry.id },
      data: { parentId: input.parentId },
      include: entryIncludes,
    });
    return toDriveItem(updated);
  }

  async setStarred(user: AuthenticatedUser, id: string, isStarred: boolean) {
    const entry = await this.getEditableEntry(user, id);
    const updated = await this.prisma.driveEntry.update({
      where: { id: entry.id },
      data: { isStarred },
      include: entryIncludes,
    });
    return toDriveItem(updated);
  }

  async trash(user: AuthenticatedUser, id: string) {
    const entry = await this.getEditableEntry(user, id);
    const updated = await this.prisma.driveEntry.update({
      where: { id: entry.id },
      data: { trashedAt: new Date(), parentId: null },
      include: entryIncludes,
    });
    return toDriveItem(updated);
  }

  async restore(user: AuthenticatedUser, id: string) {
    const entry = await this.getOwnedEntry(user.id, id);
    const updated = await this.prisma.driveEntry.update({
      where: { id: entry.id },
      data: { trashedAt: null, parentId: null },
      include: entryIncludes,
    });
    return toDriveItem(updated);
  }

  async permanentlyDelete(user: AuthenticatedUser, id: string) {
    const entry = await this.getOwnedEntry(user.id, id);
    if (!entry.trashedAt) throw new BadRequestException("Only trashed items can be permanently deleted.");
    if (entry.kind === FileKind.FOLDER) {
      const childCount = await this.prisma.driveEntry.count({ where: { parentId: entry.id } });
      if (childCount > 0) {
        throw new BadRequestException("Permanently delete or move the folder contents first.");
      }
    }
    if (entry.storageKey) await this.objectStorage.deleteObjects([entry.storageKey]);
    await this.prisma.driveEntry.delete({ where: { id } });
    return { deleted: true, id };
  }

  async emptyTrash(user: AuthenticatedUser) {
    const trashedEntries = await this.prisma.driveEntry.findMany({
      where: { ownerId: user.id, trashedAt: { not: null } },
      select: { id: true, storageKey: true },
    });
    if (!trashedEntries.length) return { deletedCount: 0 };

    await this.objectStorage.deleteObjects(
      trashedEntries.flatMap((entry) => entry.storageKey ? [entry.storageKey] : []),
    );
    const result = await this.prisma.driveEntry.deleteMany({
      where: { ownerId: user.id, trashedAt: { not: null } },
    });
    return { deletedCount: result.count };
  }

  async getEditableEntry(user: AuthenticatedUser, id: string) {
    const entry = await this.prisma.driveEntry.findFirst({
      where: {
        id,
        trashedAt: null,
        OR: [
          { ownerId: user.id },
          { shares: { some: { email: user.email, permission: SharePermission.EDITOR } } },
        ],
      },
    });
    if (!entry) {
      const exists = await this.prisma.driveEntry.findUnique({ where: { id }, select: { id: true } });
      if (!exists) throw new NotFoundException("File or folder not found.");
      throw new ForbiddenException("You do not have permission to change this file or folder.");
    }
    return entry;
  }

  async getDescendantFolderIds(folderId: string) {
    const descendants = new Set<string>();
    let parents = [folderId];
    while (parents.length) {
      const children = await this.prisma.driveEntry.findMany({
        where: { parentId: { in: parents }, kind: FileKind.FOLDER },
        select: { id: true },
      });
      parents = children.map((child) => child.id);
      parents.forEach((id) => descendants.add(id));
    }
    return descendants;
  }
}
