export type User = {
  id: string;
  email: string;
  name: string;
  createdAt: Date;
};

// Only for checking credentials: never return it from an endpoint.
export type UserWithPasswordHash = User & {
  passwordHash: string;
};

export type UsersFilter = {
  email?: string;
  name?: string;
};

export type CreateUserInput = {
  email: string;
  name: string;
  password: string;
};
