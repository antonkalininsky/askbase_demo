import { plainToInstance, Transform } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsString,
  Max,
  Min,
  validateSync,
} from 'class-validator';

export class EnvironmentVariables {
  @IsString()
  @IsNotEmpty()
  DATABASE_URL: string;

  @IsString()
  @IsNotEmpty()
  JWT_SECRET: string;

  // Not @Type(() => Number): that needs reflect-metadata, which only Nest
  // loads. Non-numeric strings become NaN and fail IsInt; "" becomes 0.
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? Number(value) : value,
  )
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 3001;
}

/**
 * Validator for ConfigModule.forRoot. `raw` is the .env file merged with all
 * of process.env, so undeclared variables are expected and ignored rather
 * than rejected. Throws one error naming every invalid variable; the messages
 * never include values, which may be secrets.
 */
export function validateEnv(
  raw: Record<string, unknown>,
): EnvironmentVariables {
  const env = plainToInstance(EnvironmentVariables, raw);
  const errors = validateSync(env, { skipMissingProperties: false });
  if (errors.length > 0) {
    const problems = errors.flatMap((error) =>
      Object.values(error.constraints ?? {}),
    );
    throw new Error(
      `Invalid environment variables:\n- ${problems.join('\n- ')}`,
    );
  }
  // Only the declared variables: ConfigService serves whatever this returns.
  return {
    DATABASE_URL: env.DATABASE_URL,
    JWT_SECRET: env.JWT_SECRET,
    PORT: env.PORT,
  };
}
