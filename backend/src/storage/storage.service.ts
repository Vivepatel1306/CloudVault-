import { Injectable } from "@nestjs/common";
import { FileKind } from "@prisma/client";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../prisma/prisma.service";

const includedKinds = [
  FileKind.PDF,
  FileKind.DOC,
  FileKind.SHEET,
  FileKind.IMAGE,
  FileKind.VIDEO,
  FileKind.ZIP,
  FileKind.TEXT,
];

type StorageKind = "pdf" | "doc" | "sheet" | "image" | "video" | "zip" | "text";

@Injectable()
export class StorageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async getUsage(userId: string) {
    const groups = await this.prisma.driveEntry.groupBy({
      by: ["kind"],
      where: { ownerId: userId, trashedAt: null, kind: { in: includedKinds } },
      _sum: { size: true },
    });
    const totalBytes = Number(this.config.get("TOTAL_STORAGE_BYTES", 15_000_000_000));
    const byKind = {
      folder: 0,
      pdf: 0,
      doc: 0,
      sheet: 0,
      image: 0,
      video: 0,
      zip: 0,
      text: 0,
    };
    for (const group of groups) {
      const uiKind = this.toUiKind(group.kind);
      if (uiKind) byKind[uiKind] = Number(group._sum.size ?? 0);
    }
    const usedBytes = Object.values(byKind).reduce((sum, size) => sum + size, 0);
    return {
      totalBytes,
      usedBytes,
      availableBytes: Math.max(0, totalBytes - usedBytes),
      byKind,
    };
  }

  private toUiKind(kind: FileKind): StorageKind | undefined {
    switch (kind) {
      case FileKind.PDF: return "pdf";
      case FileKind.DOC: return "doc";
      case FileKind.SHEET: return "sheet";
      case FileKind.IMAGE: return "image";
      case FileKind.VIDEO: return "video";
      case FileKind.ZIP: return "zip";
      case FileKind.TEXT: return "text";
      case FileKind.FOLDER: return undefined;
    }
  }
}

