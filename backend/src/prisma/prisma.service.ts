import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { PrismaClient } from "@prisma/client";

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  async onModuleInit() {
    const maxAttempts = 5;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        await this.$connect();
        return;
      } catch (error) {
        if (!this.isDatabaseUnavailable(error) || attempt === maxAttempts) {
          throw error;
        }

        const delayMs = 500 * 2 ** (attempt - 1);
        this.logger.warn(
          `Database connection failed (attempt ${attempt}/${maxAttempts}); retrying in ${delayMs}ms.`,
        );
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }

  private isDatabaseUnavailable(error: unknown): boolean {
    return typeof error === "object"
      && error !== null
      && "errorCode" in error
      && error.errorCode === "P1001";
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
