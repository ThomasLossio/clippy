export class DuplicateUserEmailError extends Error {
  constructor(public readonly email: string) {
    super("User email already exists");
    this.name = "DuplicateUserEmailError";
  }
}
