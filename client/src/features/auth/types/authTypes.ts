export interface User {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  status?: string;
  role?: string;
  createdAt?: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
  token?: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterCredentials {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
  name?: string;
}

export interface ChangePasswordCredentials {
  currentPassword: string;
  newPassword: string;
}
