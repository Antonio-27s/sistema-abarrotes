import { SetMetadata } from '@nestjs/common';

export const ANY_PERMISSIONS_KEY = 'any_required_permissions';
export const RequireAnyPermission = (...permissions: string[]) =>
  SetMetadata(ANY_PERMISSIONS_KEY, permissions);
