import type { CreateUserInput, User, UserRepository } from "./user-repository.js";
import { UserNotFoundError } from "./user-errors.js";

export class UserService {
  constructor(private readonly userRepository: UserRepository) {}

  createUser(input: CreateUserInput): Promise<User> {
    return this.userRepository.create(input);
  }

  async getUserById(id: string): Promise<User> {
    const user = await this.userRepository.findById(id);

    if (!user) {
      throw new UserNotFoundError(id);
    }

    return user;
  }
}
