import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import type { AuthenticatedRequest, AuthenticatedUser } from "./types";

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.headers.authorization;
    const [scheme, token] = authorization?.split(" ") ?? [];

    if (scheme !== "Bearer" || !token) {
      throw new UnauthorizedException("A bearer access token is required.");
    }

    try {
      const payload = await this.jwtService.verifyAsync<AuthenticatedUser & { sub: string }>(token);
      if (!payload.sub || !payload.email || !payload.name) {
        throw new UnauthorizedException("The access token is invalid.");
      }
      request.user = { id: payload.sub, email: payload.email, name: payload.name };
      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      throw new UnauthorizedException("The access token is invalid or expired.");
    }
  }
}
