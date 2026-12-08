import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { createHash, randomBytes } from "node:crypto";
import { PrismaService } from "../prisma/prisma.service";
import type { AuthenticatedUser } from "../auth/types";
import { S3StorageService } from "../storage/s3-storage.service";
import { ConfigService } from "@nestjs/config";

@Injectable()
export class SharingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly objectStorage: S3StorageService,
  ) {}

  async list(user: AuthenticatedUser, entryId: string) {
    await this.getOwnedActiveEntry(user.id, entryId);
    const shares = await this.prisma.fileShare.findMany({
      where: { entryId },
      orderBy: { createdAt: "asc" },
    });
    return shares.map((share) => ({
      id: share.id,
      fileId: share.entryId,
      email: share.email,
      name: this.nameFromEmail(share.email),
      permission: share.permission,
      initials: this.initialsFromEmail(share.email),
    }));
  }

  async add(user: AuthenticatedUser, entryId: string, emailInput: string, permission: "VIEWER" | "EDITOR") {
    await this.getOwnedActiveEntry(user.id, entryId);
    const email = emailInput.trim().toLowerCase();
    if (email === user.email.toLowerCase()) {
      throw new ForbiddenException("You already own this file.");
    }
    const share = await this.prisma.fileShare.upsert({
      where: { entryId_email: { entryId, email } },
      create: { entryId, email, permission, createdById: user.id },
      update: { permission },
    });
    return {
      id: share.id,
      fileId: share.entryId,
      email: share.email,
      name: this.nameFromEmail(share.email),
      permission: share.permission,
      initials: this.initialsFromEmail(share.email),
    };
  }

  async update(user: AuthenticatedUser, entryId: string, shareId: string, permission: "VIEWER" | "EDITOR") {
    await this.getOwnedActiveEntry(user.id, entryId);
    const existing = await this.prisma.fileShare.findFirst({ where: { id: shareId, entryId } });
    if (!existing) throw new NotFoundException("Share not found.");
    const share = await this.prisma.fileShare.update({ where: { id: shareId }, data: { permission } });
    return { id: share.id, fileId: share.entryId, email: share.email, permission: share.permission };
  }

  async remove(user: AuthenticatedUser, entryId: string, shareId: string) {
    await this.getOwnedActiveEntry(user.id, entryId);
    const result = await this.prisma.fileShare.deleteMany({ where: { id: shareId, entryId } });
    if (result.count === 0) throw new NotFoundException("Share not found.");
    return { removed: true, id: shareId };
  }

  async listLinks(user: AuthenticatedUser, entryId: string) {
    await this.getOwnedActiveEntry(user.id, entryId);
    const links = await this.prisma.shareLink.findMany({
      where: { entryId, revokedAt: null },
      select: { id: true, permission: true, expiresAt: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    });
    return links;
  }

  async createLink(user: AuthenticatedUser, entryId: string, expiresAt?: string) {
    await this.getOwnedActiveEntry(user.id, entryId);
    const expiration = expiresAt ? new Date(expiresAt) : null;
    if (expiration && expiration.getTime() <= Date.now()) {
      throw new BadRequestException("The link expiration must be in the future.");
    }

    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const link = await this.prisma.shareLink.create({
      data: {
        entryId,
        tokenHash,
        expiresAt: expiration,
        createdById: user.id,
      },
      select: { id: true, permission: true, expiresAt: true, createdAt: true },
    });
    const webBase = this.config.get("PUBLIC_WEB_URL", "http://localhost:3000").replace(/\/$/, "");
    return { ...link, url: `${webBase}/share/${token}` };
  }

  async revokeLink(user: AuthenticatedUser, entryId: string, linkId: string) {
    await this.getOwnedActiveEntry(user.id, entryId);
    const result = await this.prisma.shareLink.updateMany({
      where: { id: linkId, entryId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (!result.count) throw new NotFoundException("Share link not found.");
    return { revoked: true, id: linkId };
  }

  async resolvePublicLink(token: string) {
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const link = await this.prisma.shareLink.findFirst({
      where: {
        tokenHash,
        revokedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        entry: { trashedAt: null },
      },
      include: {
        entry: {
          include: {
            owner: { select: { name: true } },
          },
        },
      },
    });
    if (!link) throw new NotFoundException("This share link is invalid, expired, or revoked.");
    return { link, item: {
      id: link.entry.id,
      name: link.entry.name,
      kind: link.entry.kind,
      size: Number(link.entry.size),
      owner: link.entry.owner.name,
      modifiedAt: link.entry.updatedAt,
      permission: link.permission,
      expiresAt: link.expiresAt,
    } };
  }

  async getPublicDownload(token: string) {
    const { link, item } = await this.resolvePublicLink(token);
    if (!link.entry.storageKey || link.entry.size === BigInt(0)) {
      throw new NotFoundException("The shared file has no completed upload.");
    }
    return {
      item,
      ...(await this.objectStorage.createDownloadUrl(link.entry.storageKey, link.entry.name)),
    };
  }

  private async getOwnedActiveEntry(userId: string, entryId: string) {
    const entry = await this.prisma.driveEntry.findFirst({
      where: { id: entryId, ownerId: userId, trashedAt: null },
      select: { id: true },
    });
    if (!entry) throw new NotFoundException("File or folder not found.");
    return entry;
  }

  private nameFromEmail(email: string) {
    return email.split("@")[0].replace(/[._-]/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
  }

  private initialsFromEmail(email: string) {
    return this.nameFromEmail(email).split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  }
}
