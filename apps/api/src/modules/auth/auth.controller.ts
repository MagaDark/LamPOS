import { Body, Controller, Post, UnauthorizedException } from "@nestjs/common";
import { AuthService } from "./auth.service";
import { LoginDto } from "./dto/login.dto";
import { RefreshDto } from "./dto/refresh.dto";
import { Public } from "../../common/public.decorator";

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post("login")
  async login(@Body() dto: LoginDto) {
    const user = await this.auth.validateUser(dto.phone, dto.pin);
    if (!user) {
      throw new UnauthorizedException("Invalid credentials");
    }
    return this.auth.login(user);
  }

  @Public()
  @Post("refresh")
  async refresh(@Body() dto: RefreshDto) {
    const session = await this.auth.refresh(dto.refreshToken);
    if (!session) {
      throw new UnauthorizedException("Invalid refresh token");
    }
    return session;
  }

  @Public()
  @Post("logout")
  async logout(@Body() dto: RefreshDto) {
    await this.auth.logout(dto.refreshToken);
    return { ok: true };
  }
}
