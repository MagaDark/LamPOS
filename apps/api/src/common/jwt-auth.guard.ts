import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { ConfigService } from "@nestjs/config";
import { PUBLIC_KEY } from "./public.decorator";

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly config: ConfigService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
    if (!token) {
      throw new UnauthorizedException("Missing token");
    }

    const secret =
      this.config.get("JWT_ACCESS_SECRET") || process.env.JWT_ACCESS_SECRET;
    if (!secret) {
      throw new UnauthorizedException("JWT secret not configured");
    }
    try {
      const payload = await this.jwt.verifyAsync(token, { secret });
      request.user = { id: payload.sub, role: payload.role };
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Invalid token";
      throw new UnauthorizedException(`Invalid token: ${message}`);
    }
  }
}
