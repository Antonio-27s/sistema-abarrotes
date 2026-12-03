import { BadRequestException } from '@nestjs/common';
import { z, type ZodTypeAny } from 'zod';

export function parseInput<S extends ZodTypeAny>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new BadRequestException({
      code: 'VALIDATION_ERROR',
      message: 'Revisa los datos ingresados',
      fields: result.error.flatten().fieldErrors,
    });
  }
  return result.data;
}
