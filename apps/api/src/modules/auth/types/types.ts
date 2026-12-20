export type LoginInput = {
  email: string;
  password: string;
};

export type LoginResult = {
  accessToken: string;
};

export type JwtPayload = {
  sub: string;
  email: string;
};
