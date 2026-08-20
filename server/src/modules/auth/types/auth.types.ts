export interface AuthTokenPayload {
  userId: string;
  email: string;
  role: 'ADMIN' | 'MANAGER' | 'USER';
}
