export interface RegisterRequestDto {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role?: 'customer' | 'seller';
}

export interface LoginRequestDto {
  email: string;
  password: string;
}

export interface AuthUserDto {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  status: string;
}

export interface AuthResponseDto {
  user: AuthUserDto;
  accessToken: string;
  refreshToken: string;
}

export interface RefreshTokenRequestDto {
  refreshToken: string;
}

export interface TokenResponseDto {
  accessToken: string;
}

export interface SendOtpRequestDto {
  email: string;
}

export interface VerifyEmailRequestDto {
  email: string;
  otp: string;
}

export interface ForgotPasswordRequestDto {
  email: string;
}

export interface SendResetOtpRequestDto {
  email: string;
}

export interface ResetWithOtpRequestDto {
  email: string;
  otp: string;
  newPassword: string;
}

export interface ResetPasswordRequestDto {
  token: string;
  newPassword: string;
}

export interface MessageResponseDto {
  message: string;
}
