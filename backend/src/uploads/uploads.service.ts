import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { FileKind, Prisma } from "@prisma/client";
import {
  CopyObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "node:crypto";
import { extname } from "node:path";
import { toDriveItem } from "../common/entry-mapper";
import type { AuthenticatedUser } from "../auth/types";
import { FilesService } from "../files/files.service";
import { PrismaService } from "../prisma/prisma.service";
import type { PresignUploadDto } from "./dto/presign-upload.dto";
import { S3StorageService } from "../storage/s3-storage.service";

const entryIncludes = {
  owner: { select: { name: true } },
  shares: { select: { email: true } },
  shareLinks: { where: { revokedAt: null }, select: { expiresAt: true } },
} satisfies Prisma.DriveEntryInclude;

const supportedExtensions: Record<string, FileKind> = {
  pdf: FileKind.PDF,
  doc: FileKind.DOC,
  docx: FileKind.DOC,
  xls: FileKind.SHEET,
  xlsx: FileKind.SHEET,
  csv: FileKind.SHEET,
  png: FileKind.IMAGE,
  jpg: FileKind.IMAGE,
  jpeg: FileKind.IMAGE,
  gif: FileKind.IMAGE,
  webp: FileKind.IMAGE,
  mp4: FileKind.VIDEO,
  mov: FileKind.VIDEO,
  webm: FileKind.VIDEO,
  zip: FileKind.ZIP,
  txt: FileKind.TEXT,
};

const previewContentTypes: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
  txt: "text/plain; charset=utf-8",
};

const previewContentTypesByKind: Partial<Record<FileKind, readonly string[]>> = {
  [FileKind.PDF]: ["application/pdf"],
  [FileKind.IMAGE]: ["image/png", "image/jpeg", "image/gif", "image/webp"],
  [FileKind.VIDEO]: ["video/mp4", "video/quicktime", "video/webm"],
  [FileKind.TEXT]: ["text/plain; charset=utf-8"],
};

function getPreviewContentType(entry: { kind: FileKind; mimeType: string | null; name: string }) {
  const allowedTypes = previewContentTypesByKind[entry.kind];
  if (!allowedTypes) return undefined;

  const declaredType = entry.mimeType?.split(";")[0].trim().toLowerCase();
  const byMimeType = allowedTypes.find((contentType) => contentType.split(";")[0] === declaredType);
  if (byMimeType) return byMimeType;

  const extensionType = previewContentTypes[extname(entry.name).slice(1).toLowerCase()];
  return allowedTypes.find((contentType) => contentType === extensionType);
}

@Injectable()
export class UploadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly filesService: FilesService,
    private readonly objectStorage: S3StorageService,
  ) {}

  async createUpload(user: AuthenticatedUser, input: PresignUploadDto) {
    const { client, bucket } = this.objectStorage.getClientAndBucket();
    const maxBytes = Number(this.config.get("MAX_UPLOAD_BYTES", 524_288_000));
    if (input.size > maxBytes) {
      throw new BadRequestException(`The maximum allowed upload size is ${maxBytes} bytes.`);
    }
    const safeName = input.name.trim().split(/[\\/]/).pop()?.trim() ?? "";
    if (!safeName || /[\u0000-\u001f]/.test(safeName)) {
      throw new BadRequestException("File name must not be empty or contain control characters.");
    }
    const extension = extname(safeName).slice(1).toLowerCase();
    const kind = supportedExtensions[extension];
    if (!kind) {
      throw new BadRequestException("This file type is not supported for upload.");
    }

    if (input.parentId) {
      const parent = await this.prisma.driveEntry.findFirst({
        where: {
          id: input.parentId,
          ownerId: user.id,
          kind: FileKind.FOLDER,
          trashedAt: null,
        },
        select: { id: true },
      });
      if (!parent) throw new NotFoundException("The destination folder was not found.");
    }

    const objectKey = `${user.id}/${randomUUID()}.${extension}`;
    const contentType = input.mimeType?.trim() || "application/octet-stream";
    const uploadUrl = await getSignedUrl(
      client,
      new PutObjectCommand({ Bucket: bucket, Key: objectKey, ContentType: contentType }),
      { expiresIn: Number(this.config.get("UPLOAD_URL_EXPIRES_SECONDS", 600)) },
    );
    const totalStorageBytes = Number(this.config.get("TOTAL_STORAGE_BYTES", 15_000_000_000));
    const entry = await this.prisma.$transaction(async (transaction) => {
      const currentUsage = await transaction.driveEntry.aggregate({
        where: { ownerId: user.id, trashedAt: null, kind: { not: FileKind.FOLDER } },
        _sum: { size: true, expectedSize: true },
      });
      const reservedBytes = Number(currentUsage._sum.size ?? 0) + Number(currentUsage._sum.expectedSize ?? 0);
      if (reservedBytes + input.size > totalStorageBytes) {
        throw new BadRequestException("This upload exceeds the available storage in your account.");
      }
      return transaction.driveEntry.create({
        data: {
          name: safeName,
          kind,
          size: BigInt(0),
          expectedSize: BigInt(input.size),
          mimeType: contentType,
          storageKey: objectKey,
          ownerId: user.id,
          parentId: input.parentId ?? null,
        },
        select: { id: true },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return {
      entryId: entry.id,
      uploadUrl,
      method: "PUT",
      requiredHeaders: { "Content-Type": contentType },
      expiresInSeconds: Number(this.config.get("UPLOAD_URL_EXPIRES_SECONDS", 600)),
    };
  }

  async completeUpload(user: AuthenticatedUser, entryId: string) {
    const { client, bucket } = this.objectStorage.getClientAndBucket();
    const entry = await this.prisma.driveEntry.findFirst({
      where: { id: entryId, ownerId: user.id, trashedAt: null, storageKey: { not: null } },
    });
    if (!entry || !entry.storageKey) throw new NotFoundException("Upload session not found.");

    const object = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: entry.storageKey }));
    if (!object.ContentLength || object.ContentLength > Number(this.config.get("MAX_UPLOAD_BYTES", 524_288_000))) {
      throw new BadRequestException("The uploaded object is empty or exceeds the configured size limit.");
    }
    if (entry.expectedSize === null || BigInt(object.ContentLength) !== entry.expectedSize) {
      throw new BadRequestException("The uploaded object size does not match the reserved upload size.");
    }
    if (entry.mimeType && object.ContentType !== entry.mimeType) {
      throw new BadRequestException("The uploaded object content type does not match the upload request.");
    }

    const completed = await this.prisma.driveEntry.update({
      where: { id: entry.id },
      data: { size: BigInt(object.ContentLength), expectedSize: null },
      include: entryIncludes,
    });
    return toDriveItem(completed);
  }

  async getDownloadUrl(user: AuthenticatedUser, entryId: string) {
    const entry = await this.prisma.driveEntry.findFirst({
      where: {
        id: entryId,
        kind: { not: FileKind.FOLDER },
        trashedAt: null,
        OR: [
          { ownerId: user.id },
          { shares: { some: { email: user.email } } },
        ],
      },
    });
    if (!entry) throw new NotFoundException("File not found.");
    if (!entry.storageKey || entry.size === BigInt(0)) {
      throw new ServiceUnavailableException("This file has no completed cloud upload.");
    }
    return this.objectStorage.createDownloadUrl(entry.storageKey, entry.name, 300);
  }

  async getPreviewUrl(user: AuthenticatedUser, entryId: string) {
    const entry = await this.prisma.driveEntry.findFirst({
      where: {
        id: entryId,
        kind: { not: FileKind.FOLDER },
        trashedAt: null,
        OR: [
          { ownerId: user.id },
          { shares: { some: { email: user.email } } },
        ],
      },
    });
    if (!entry) throw new NotFoundException("File not found.");
    if (!entry.storageKey || entry.size === BigInt(0)) {
      throw new ServiceUnavailableException("This file has no completed cloud upload.");
    }
    const contentType = getPreviewContentType(entry);
    if (!contentType) throw new BadRequestException("Preview is not available for this file type.");
    return this.objectStorage.createPreviewUrl(entry.storageKey, contentType, 300);
  }

  async copyFile(user: AuthenticatedUser, entryId: string) {
    const { client, bucket } = this.objectStorage.getClientAndBucket();
    const entry = await this.filesService.getEditableEntry(user, entryId);
    if (entry.kind === FileKind.FOLDER || !entry.storageKey || entry.size === BigInt(0)) {
      throw new BadRequestException("Only completed cloud files can be copied.");
    }

    const extension = extname(entry.name).slice(1).toLowerCase();
    const objectKey = `${user.id}/${randomUUID()}.${extension}`;
    const totalStorageBytes = Number(this.config.get("TOTAL_STORAGE_BYTES", 15_000_000_000));
    const copy = await this.prisma.$transaction(async (transaction) => {
      const currentUsage = await transaction.driveEntry.aggregate({
        where: { ownerId: user.id, trashedAt: null, kind: { not: FileKind.FOLDER } },
        _sum: { size: true, expectedSize: true },
      });
      const reservedBytes = Number(currentUsage._sum.size ?? 0) + Number(currentUsage._sum.expectedSize ?? 0);
      if (reservedBytes + Number(entry.size) > totalStorageBytes) {
        throw new BadRequestException("This copy exceeds the available storage in your account.");
      }
      return transaction.driveEntry.create({
        data: {
          name: entry.name.replace(/(\.[^.]+)$/, " (copy)$1"),
          kind: entry.kind,
          size: BigInt(0),
          expectedSize: entry.size,
          mimeType: entry.mimeType,
          storageKey: objectKey,
          description: entry.description,
          parentId: entry.ownerId === user.id ? entry.parentId : null,
          ownerId: user.id,
        },
        select: { id: true },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    try {
      await client.send(new CopyObjectCommand({
        Bucket: bucket,
        Key: objectKey,
        CopySource: `${bucket}/${entry.storageKey}`,
        MetadataDirective: "COPY",
      }));
    } catch (error) {
      try {
        await this.prisma.driveEntry.delete({ where: { id: copy.id } });
      } catch (cleanupError) {
        console.error("Could not release the reserved file-copy record after S3 copy failure.", cleanupError);
      }
      throw error;
    }

    const completed = await this.prisma.driveEntry.update({
      where: { id: copy.id },
      data: { size: entry.size, expectedSize: null },
      include: entryIncludes,
    });
    return toDriveItem(completed);
  }

}
