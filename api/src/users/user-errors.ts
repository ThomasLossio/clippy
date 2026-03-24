export class DuplicateUserEmailError extends Error {
  constructor(public readonly email: string) {
    super("User email already exists");
    this.name = "DuplicateUserEmailError";
  }
}

export class UserNotFoundError extends Error {
  constructor(public readonly userId: string) {
    super("User not found");
    this.name = "UserNotFoundError";
  }
}
