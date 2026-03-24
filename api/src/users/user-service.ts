import type { CreateUserInput, User, UserRepository } from "./user-repository.js";

export class UserService {
  constructor(private readonly userRepository: UserRepository) {}

  createUser(input: CreateUserInput): Promise<User> {
    return this.userRepository.create(input);
  }

  getUserById(id: string): Promise<User | null> {
    return this.userRepository.findById(id);
  }
}
