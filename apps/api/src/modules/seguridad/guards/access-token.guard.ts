import {
    CanActivate,
    ExecutionContext,
    Injectable,
    UnauthorizedException,
} from "@nestjs/common";
import { AuthService } from "../../auth/auth.service";
@Injectable()
export class AccessTokenGuard implements CanActivate {
    constructor(private readonly auth: AuthService) { }
    async canActivate(context: ExecutionContext) {
        const req = context.switchToHttp().getRequest();
        const header = req.headers.authorization as string | undefined;
        const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
        if (!token) throw new UnauthorizedException("Token requerido");
        const payload = await this.auth.verifyAccessToken(token);
        const userId = Number(payload.sub);

        if (!Number.isSafeInteger(userId) || userId <= 0) {
            throw new UnauthorizedException("Token con usuario inválido");
        }

        req.user = {
            id: userId,
            uuid: payload.uid,
            username: payload.username,
            name: payload.username,
        };
        return true;
    }
}
