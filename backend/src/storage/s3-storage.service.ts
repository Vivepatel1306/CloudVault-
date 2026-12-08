import {
  Injectable,
  OnModuleDestroy,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  DeleteObjectsCommand,
  GetObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

@Injectable()
export class S3StorageService implements OnModuleDestroy {
  private client?: S3Client;

  constructor(private readonly config: ConfigService) {}

  onModuleDestroy() {
    this.client?.destroy();
  }

  getClientAndBucket() {
    const region = this.config.get<string>("AWS_REGION");
    const bucket = this.config.get<string>("AWS_S3_BUCKET");
    if (!region || !bucket) {
      throw new ServiceUnavailableException(
        "Cloud uploads are unavailable until AWS_REGION and AWS_S3_BUCKET are configured.",
      );
    }
    if (!this.client) {
      const accessKeyId = this.config.get<string>("AWS_ACCESS_KEY_ID");
      const secretAccessKey = this.config.get<string>("AWS_SECRET_ACCESS_KEY");
      this.client = new S3Client({
        region,
        requestChecksumCalculation: "WHEN_REQUIRED",
        ...(accessKeyId && secretAccessKey
          ? { credentials: { accessKeyId, secretAccessKey } }
          : {}),
      });
    }
    return { client: this.client, bucket };
  }

  async deleteObjects(keys: string[]) {
    if (!keys.length) return;
    const { client, bucket } = this.getClientAndBucket();
    for (let index = 0; index < keys.length; index += 1000) {
      const batch = keys.slice(index, index + 1000);
      const result = await client.send(new DeleteObjectsCommand({
        Bucket: bucket,
        Delete: { Objects: batch.map((Key) => ({ Key })), Quiet: true },
      }));
      if (result.Errors?.length) {
        throw new ServiceUnavailableException(
          `Cloud storage failed to delete ${result.Errors.length} object(s).`,
        );
      }
    }
  }

  async createDownloadUrl(key: string, fileName: string, expiresIn = 300) {
    const { client, bucket } = this.getClientAndBucket();
    const safeName = fileName.replace(/["\\\r\n]/g, "_");
    const downloadUrl = await getSignedUrl(
      client,
      new GetObjectCommand({
        Bucket: bucket,
        Key: key,
        ResponseContentDisposition: `attachment; filename="${safeName}"`,
      }),
      { expiresIn },
    );
    return { downloadUrl, expiresInSeconds: expiresIn };
  }

  async createPreviewUrl(key: string, contentType: string, expiresIn = 300) {
    const { client, bucket } = this.getClientAndBucket();
    const previewUrl = await getSignedUrl(
      client,
      new GetObjectCommand({
        Bucket: bucket,
        Key: key,
        ResponseContentDisposition: "inline",
        ResponseContentType: contentType,
      }),
      { expiresIn },
    );
    return { previewUrl, expiresInSeconds: expiresIn };
  }
}