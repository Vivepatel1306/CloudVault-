import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { FileKind, Prisma } from "@prisma/client";
import { toDriveItem } from "../common/entry-mapper";
import { PrismaService } from "../prisma/prisma.service";
import type { AuthenticatedUser } from "../auth/types";
import type { ListFoldersDto } from "./dto/list-folders.dto";

const folderIncludes = {
  owner: { select: { name: true } },
  shares: { select: { email: true } },
  shareLinks: { where: { revokedAt: null }, select: { expiresAt: true } },
} satisfies Prisma.DriveEntryInclude;

@Injectable()
export class FoldersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(user: AuthenticatedUser, filters: ListFoldersDto) {
    const folders = await this.prisma.driveEntry.findMany({
      where: {
        ownerId: user.id,
        kind: FileKind.FOLDER,
        trashedAt: null,
        ...(filters.all ? {} : { parentId: filters.parentId ?? null }),
      },
      include: folderIncludes,
      orderBy: { name: "asc" },
      take: 500,
    });
    return folders.map(toDriveItem);
  }

  async rename(user: AuthenticatedUser, id: string, name: string) {
    const folder = await this.prisma.driveEntry.findFirst({
      where: { id, ownerId: user.id, kind: FileKind.FOLDER, trashedAt: null },
      select: { id: true },
    });
    if (!folder) throw new NotFoundException("Folder not found.");
    const updated = await this.prisma.driveEntry.update({
      where: { id },
      data: { name: name.trim() },
      include: folderIncludes,
    });
    return toDriveItem(updated);
  }

  async delete(user: AuthenticatedUser, id: string) {
    const folder = await this.prisma.driveEntry.findFirst({
      where: { id, ownerId: user.id, kind: FileKind.FOLDER, trashedAt: null },
      include: { _count: { select: { children: true } } },
    });
    if (!folder) throw new NotFoundException("Folder not found.");
    if (folder._count.children > 0) {
      throw new BadRequestException("Move or delete the folder contents before deleting this folder.");
    }
    await this.prisma.driveEntry.update({ where: { id }, data: { trashedAt: new Date(), parentId: null } });
    return { trashed: true, id };
  }
}
