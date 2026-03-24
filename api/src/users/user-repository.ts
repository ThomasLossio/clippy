export type User = {
  id: string;
  email: string;
  name: string;
};

export type CreateUserInput = {
  email: string;
  name: string;
};

export interface UserRepository {
  create(input: CreateUserInput): Promise<User>;
  findById(id: string): Promise<User | null>;
}
