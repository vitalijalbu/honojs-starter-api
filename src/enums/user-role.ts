export enum UserRole {
  User = 'user',
  Admin = 'admin',
}

export const userRoleValues = [UserRole.User, UserRole.Admin] as const
