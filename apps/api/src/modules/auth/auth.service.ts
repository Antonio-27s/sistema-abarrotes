import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import * as argon2 from "argon2";
import { createHash, randomBytes } from "node:crypto";
import type { AccessTokenPayload, AuthenticatedUser } from "./auth.types";
import { AuthRepository } from "./auth.repository";
@Injectable()
export class AuthService {
    constructor(
        private readonly repository: AuthRepository,
        private readonly jwt: JwtService,
        private readonly config: ConfigService,
    ) { }
    async login(
        identifier: string,
        password: string,
        ip?: string,
        userAgent?: string,
    ) {
        const user = await this.repository.findUser(identifier);
        if (
            !user ||
            (user.bloqueado_hasta && user.bloqueado_hasta > new Date()) ||
            !(await argon2.verify(user.password_hash, password))
        ) {
            if (user) await this.repository.registerFailure(user.id);
            throw new UnauthorizedException("Credenciales inválidas");
        }
        await this.repository.registerSuccess(user.id);
        return this.createSession(user, ip, userAgent);
    }
    async refresh(token: string | undefined, ip?: string, userAgent?: string) {
        if (!token) throw new UnauthorizedException("Sesión no disponible");
        const hash = this.hash(token);
        const session = await this.repository.findSession(hash);
        if (!session) throw new UnauthorizedException("Sesión vencida o revocada");
        await this.repository.revoke(hash);
        return this.createSession(
            {
                id: Number(session.usuario_id),
                uuid: session.uuid,
                username: session.username,
                name: session.nombre,
            },
            ip,
            userAgent,
        );
    }
    async logout(token?: string) {
        if (token) await this.repository.revoke(this.hash(token));
    }
    async getProfile(id: number) {
        const profile = await this.repository.profile(id);
        if (!profile) throw new UnauthorizedException();
        return profile;
    }
    async verifyAccessToken(token: string) {
        try {
            return await this.jwt.verifyAsync<AccessTokenPayload>(token, {
                secret: this.config.getOrThrow("JWT_ACCESS_SECRET"),
            });
        } catch {
            throw new UnauthorizedException("Token inválido o vencido");
        }
    }
    private async createSession(
        user: AuthenticatedUser,
        ip?: string,
        userAgent?: string,
    ) {
        const payload: AccessTokenPayload = {
            sub: Number(user.id),
            uid: user.uuid,
            username: user.username,
            type: "access",
        };
        const accessToken = await this.jwt.signAsync(payload, {
            secret: this.config.getOrThrow("JWT_ACCESS_SECRET"),
            expiresIn: this.config.get("ACCESS_TOKEN_TTL", "15m"),
        });
        const refreshToken = randomBytes(48).toString("base64url");
        await this.repository.createSession(
            user.id,
            this.hash(refreshToken),
            ip ?? null,
            userAgent ?? null,
            this.parseDays(this.config.get("REFRESH_TOKEN_TTL", "7d")),
        );
        return {
            accessToken,
            refreshToken,
            expiresIn: 900,
            user: { id: user.uuid, username: user.username, name: user.name },
        };
    }
    private hash(v: string) {
        return createHash("sha256").update(v).digest("hex");
    }
    private parseDays(v: string) {
        return Number(/^(\d+)d$/.exec(v)?.[1] ?? 7);
    }
}
