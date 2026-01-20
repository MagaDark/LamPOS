import { Injectable } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { ConfigService } from "@nestjs/config";

type User = { id: string; role: string; phone: string; pinHash: string };

@Injectable()
export class AuthService {
  private readonly users: User[] = [
    { id: "u_owner", role: "OWNER", phone: "+70000000000", pinHash: "1111" },
    { id: "u_manager", role: "MANAGER", phone: "+70000000001", pinHash: "2222" },
    { id: "u_cashier", role: "CASHIER", phone: "+70000000002", pinHash: "3333" },
  ];
  private readonly refreshStore = new Map<string, string>();

  constructor(private readonly jwt: JwtService, private readonly config: ConfigService) {}

  async validateUser(phone: string, pin: string): Promise<User | null> {
    const user = this.users.find((entry) => entry.phone === phone && entry.pinHash === pin);
    return user || null;
  }

  async validateManagerPin(pin: string): Promise<User | null> {
    const user = this.users.find((entry) => entry.pinHash === pin && ["OWNER", "MANAGER"].includes(entry.role));
    return user || null;
  }

  async login(user: User) {
    const payload = { sub: user.id, role: user.role };
    const accessSecret =
      this.config.get("JWT_ACCESS_SECRET") || process.env.JWT_ACCESS_SECRET || "dev_access";
    const refreshSecret =
      this.config.get("JWT_REFRESH_SECRET") || process.env.JWT_REFRESH_SECRET || "dev_refresh";
    const accessToken = await this.jwt.signAsync(payload, {
      secret: accessSecret,
      expiresIn: "15m",
    });
    const refreshToken = await this.jwt.signAsync(payload, {
      secret: refreshSecret,
      expiresIn: "30d",
    });
    this.refreshStore.set(refreshToken, user.id);

    return { accessToken, refreshToken, user: { id: user.id, role: user.role, phone: user.phone } };
  }

  async refresh(refreshToken: string) {
    const stored = this.refreshStore.get(refreshToken);
    if (!stored) {
      return null;
    }

    const payload = await this.jwt.verifyAsync(refreshToken, {
      secret:
        this.config.get("JWT_REFRESH_SECRET") ||
        process.env.JWT_REFRESH_SECRET ||
        "dev_refresh",
    });

    const user = this.users.find((entry) => entry.id === payload.sub);
    if (!user) {
      return null;
    }

    this.refreshStore.delete(refreshToken);
    return this.login(user);
  }

  async logout(refreshToken: string) {
    this.refreshStore.delete(refreshToken);
  }
}
