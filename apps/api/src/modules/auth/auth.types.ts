export interface AuthenticatedUser {
  id: number;
  uuid: string;
  username: string;
  name: string;
}

export interface AccessTokenPayload {
  sub: number;
  uid: string;
  username: string;
  type: 'access';
}
