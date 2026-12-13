import { IsEmail, IsIn, IsString, Length } from 'class-validator';
import type { UserType } from '../types/user.js';
import type { CreateUserDto, LoginDto } from './user.dto.js';

export class LoginBody implements LoginDto {
  @IsEmail()
  public email!: string;

  @IsString()
  @Length(6, 12)
  public password!: string;
}

export class RegisterBody extends LoginBody implements CreateUserDto {
  @IsString()
  @Length(1, 15)
  public name!: string;

  @IsIn(['regular', 'pro'])
  public type!: UserType;
}
